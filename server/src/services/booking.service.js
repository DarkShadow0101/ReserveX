const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../models/booking.model');
const TicketType = require('../models/ticketType.model');
const Event = require('../models/event.model');
const Organization = require('../models/organization.model');
const Payment = require('../models/payment.model');
const Membership = require('../models/membership.model');
const AppError = require('../utils/errors');

function generateBookingReference() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BK-${timePart}-${randomPart}`;
}

// 1. Create a temporary booking hold with concurrency-safe conditional atomic inventory reservation
async function createBookingHold(userId, { eventId, items }) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Invalid event ID', 400);
  }

  // Reclaim any overdue holds for this event on-demand before allocating new capacity
  const hasExpired = await Booking.exists({
    event: eventId,
    status: 'PENDING_PAYMENT',
    holdExpiresAt: { $lte: new Date() }
  });
  if (hasExpired) {
    await cleanupExpiredHolds({ eventId });
  }

  const holdTtlMinutes = parseInt(process.env.HOLD_TTL_MINUTES, 10) || 10;
  const holdExpiresAt = new Date(Date.now() + holdTtlMinutes * 60 * 1000);

  const session = await mongoose.startSession();
  let createdBooking;

  try {
    await session.withTransaction(async () => {
      const event = await Event.findById(eventId).session(session);
      if (!event || event.status !== 'published') {
        throw new AppError('Event not found or not currently open for bookings', 404);
      }

      const org = await Organization.findById(event.organization).session(session);
      if (!org || !org.isActive) {
        throw new AppError('This organization is currently inactive', 403);
      }

      if (new Date(event.startsAt) <= new Date()) {
        throw new AppError('Cannot book tickets for an event that has already started or ended', 400);
      }

      const snapshotItems = [];
      let totalAmount = 0;

      // Sort items by ticketTypeId so concurrent multi-tier bookings acquire locks in a consistent order
      const sortedItems = [...items].sort((a, b) =>
        String(a.ticketTypeId).localeCompare(String(b.ticketTypeId))
      );

      for (const item of sortedItems) {
        if (!mongoose.Types.ObjectId.isValid(item.ticketTypeId)) {
          throw new AppError('Invalid ticket type ID format', 400);
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1) {
          throw new AppError('Ticket quantity must be a positive integer', 400);
        }

        // ATOMIC CONDITIONAL UPDATE:
        // Subtract (reservedCount + soldCount) from totalCapacity atomically.
        // Only updates IF available tickets >= requested quantity.
        // If 100 users try to hold the last 2 tickets simultaneously, exactly one succeeds!
        const updatedTier = await TicketType.findOneAndUpdate(
          {
            _id: item.ticketTypeId,
            event: eventId,
            isActive: true,
            $expr: {
              $gte: [
                { $subtract: ['$totalCapacity', { $add: ['$reservedCount', '$soldCount'] }] },
                item.quantity
              ]
            }
          },
          {
            $inc: { reservedCount: item.quantity }
          },
          {
            session,
            returnDocument: 'after'
          }
        );

        if (!updatedTier) {
          // Check why the atomic update failed to give a clear error message
          const tier = await TicketType.findById(item.ticketTypeId).session(session);
          if (!tier || !tier.isActive || tier.event.toString() !== eventId.toString()) {
            throw new AppError('One or more selected ticket tiers are unavailable or inactive', 400);
          }
          const available = Math.max(0, tier.totalCapacity - (tier.reservedCount + tier.soldCount));
          throw new AppError(
            `Insufficient tickets available for "${tier.name}". Requested ${item.quantity}, but only ${available} remaining.`,
            400
          );
        }

        // Check sales window if set on this tier
        const now = new Date();
        if (updatedTier.salesStartsAt && now < updatedTier.salesStartsAt) {
          throw new AppError(`Ticket sales for "${updatedTier.name}" have not started yet`, 400);
        }
        if (updatedTier.salesEndsAt && now > updatedTier.salesEndsAt) {
          throw new AppError(`Ticket sales for "${updatedTier.name}" have already closed`, 400);
        }

        const subtotal = item.quantity * updatedTier.price;
        totalAmount += subtotal;

        snapshotItems.push({
          ticketType: updatedTier._id,
          name: updatedTier.name,
          quantity: item.quantity,
          pricePerUnit: updatedTier.price,
          subtotal
        });
      }

      const bookingReference = generateBookingReference();

      const [booking] = await Booking.create(
        [
          {
            bookingReference,
            user: userId,
            event: eventId,
            items: snapshotItems,
            totalAmount,
            currency: 'INR',
            status: 'PENDING_PAYMENT',
            holdExpiresAt
          }
        ],
        { session }
      );

      createdBooking = booking;
    });
  } finally {
    await session.endSession();
  }

  return createdBooking;
}

// 2. Customer manual cancellation of a pending hold
async function cancelBookingHold(bookingId, userId) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID', 400);
  }

  const session = await mongoose.startSession();
  let cancelledBooking;
  try {
    await session.withTransaction(async () => {
      const claimed = await Booking.findOneAndUpdate(
        { _id: bookingId, user: userId, status: 'PENDING_PAYMENT' },
        { $set: { status: 'CANCELLED' } },
        { session, returnDocument: 'after' }
      );

      if (!claimed) {
        const existing = await Booking.findById(bookingId).session(session);
        if (!existing) {
          throw new AppError('Booking not found', 404);
        }
        if (existing.user.toString() !== userId.toString()) {
          throw new AppError('Forbidden: You can only cancel your own bookings', 403);
        }
        throw new AppError(`Cannot cancel a booking with status ${existing.status}`, 400);
      }

      // Atomically release held capacity back to inventory (guards against negative reservedCount)
      for (const item of claimed.items) {
        const updatedTier = await TicketType.findOneAndUpdate(
          { _id: item.ticketType, reservedCount: { $gte: item.quantity } },
          { $inc: { reservedCount: -item.quantity } },
          { session }
        );
        if (!updatedTier) {
          throw new AppError('Inventory state mismatch while releasing booking hold', 409);
        }
      }

      await Payment.updateMany(
        { booking: claimed._id, status: 'CREATED' },
        { $set: { status: 'CANCELLED', failureReason: 'Booking cancelled by customer' } },
        { session }
      );

      cancelledBooking = claimed;
    });
  } finally {
    await session.endSession();
  }

  return cancelledBooking;
}

// 3. Confirm booking (transition PENDING_PAYMENT -> CONFIRMED, reservedCount -> soldCount)
async function confirmBookingPayment(bookingId, paymentId = null, existingSession = null) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID', 400);
  }

  async function executeConfirmation(session) {
    const existing = await Booking.findById(bookingId).session(session);
    if (!existing) {
      throw new AppError('Booking not found', 404);
    }

    if (existing.status === 'CONFIRMED') {
      if (paymentId && existing.paymentId && existing.paymentId !== paymentId) {
        throw new AppError('Booking is already confirmed under a different payment', 409);
      }
      return existing;
    }

    if (existing.status !== 'PENDING_PAYMENT') {
      throw new AppError(`Cannot confirm payment for a booking with status "${existing.status}"`, 400);
    }

    const event = await Event.findById(existing.event).session(session);
    if (!event || event.status === 'cancelled') {
      throw new AppError('Cannot confirm payment for a cancelled event', 400);
    }

    const now = new Date();
    if (existing.holdExpiresAt < now) {
      throw new AppError('Booking hold has expired. The inventory has been released.', 400);
    }

    if (!paymentId && existing.totalAmount > 0 && process.env.NODE_ENV === 'production') {
      throw new AppError('Payment ID is required to confirm paid bookings', 400);
    }

    const resolvedPaymentId =
      paymentId || (existing.totalAmount === 0 ? `free_${Date.now()}` : `pay_sim_${Date.now()}`);

    const confirmed = await Booking.findOneAndUpdate(
      { _id: bookingId, status: 'PENDING_PAYMENT', holdExpiresAt: { $gte: now } },
      { $set: { status: 'CONFIRMED', paymentId: resolvedPaymentId } },
      { session, returnDocument: 'after' }
    );

    if (!confirmed) {
      throw new AppError('Booking hold could not be confirmed due to a concurrent state change', 409);
    }

    for (const item of confirmed.items) {
      const updatedTier = await TicketType.findOneAndUpdate(
        { _id: item.ticketType, reservedCount: { $gte: item.quantity } },
        {
          $inc: {
            reservedCount: -item.quantity, // release hold
            soldCount: item.quantity       // convert to permanently sold
          }
        },
        { session }
      );
      if (!updatedTier) {
        throw new AppError('Inventory state mismatch while confirming booking', 409);
      }
    }

    return confirmed;
  }

  if (existingSession) {
    return executeConfirmation(existingSession);
  }

  const session = await mongoose.startSession();
  let confirmedBooking;
  try {
    await session.withTransaction(async () => {
      confirmedBooking = await executeConfirmation(session);
    });
  } finally {
    await session.endSession();
  }

  return confirmedBooking;
}

// 4. Background cleaner job: Releases inventory holds for expired bookings
async function cleanupExpiredHolds({ eventId } = {}) {
  const filter = {
    status: 'PENDING_PAYMENT',
    holdExpiresAt: { $lte: new Date() }
  };
  if (eventId) {
    filter.event = eventId;
  }

  const expiredBookings = await Booking.find(filter).limit(100);

  let expiredCount = 0;

  for (const booking of expiredBookings) {
    const session = await mongoose.startSession();
    let didExpire = false;
    try {
      await session.withTransaction(async () => {
        const claimed = await Booking.findOneAndUpdate(
          {
            _id: booking._id,
            status: 'PENDING_PAYMENT',
            holdExpiresAt: { $lte: new Date() }
          },
          { $set: { status: 'EXPIRED' } },
          { session, returnDocument: 'after' }
        );
        if (!claimed) return;

        for (const item of claimed.items) {
          const updatedTier = await TicketType.findOneAndUpdate(
            { _id: item.ticketType, reservedCount: { $gte: item.quantity } },
            { $inc: { reservedCount: -item.quantity } },
            { session }
          );
          if (!updatedTier) {
            throw new AppError(`Inventory mismatch while expiring booking ${booking._id}`, 409);
          }
        }

        await Payment.updateMany(
          { booking: claimed._id, status: 'CREATED' },
          { $set: { status: 'EXPIRED', failureReason: 'Booking hold expired' } },
          { session }
        );

        didExpire = true;
      });
      if (didExpire) {
        expiredCount++;
      }
    } catch (err) {
      console.error(`Failed to expire booking ${booking._id}:`, err.message);
    } finally {
      await session.endSession();
    }
  }

  return { expiredCount };
}

// 5. Get details of a single booking
async function getBookingById(bookingId, userId) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID', 400);
  }

  const booking = await Booking.findById(bookingId)
    .populate('event', 'title startsAt endsAt venue status organization')
    .populate('user', 'fullName email');

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  // Authorization check: customer who booked it OR organizer of the event
  const isOwner = booking.user._id.toString() === userId.toString();
  if (!isOwner) {
    const membership = await Membership.findOne({
      user: userId,
      organization: booking.event.organization
    });
    if (!membership || !['owner', 'staff'].includes(membership.role)) {
      throw new AppError('Forbidden: You do not have permission to view this booking', 403);
    }
  }

  return booking;
}

// 6. Get my bookings (Customer)
async function getMyBookings(userId, { page = 1, limit = 20 } = {}) {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const [bookings, total] = await Promise.all([
    Booking.find({ user: userId })
      .populate('event', 'title startsAt endsAt venue status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit),
    Booking.countDocuments({ user: userId })
  ]);

  return {
    bookings,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
}

// 7. Get all bookings for an event (Organizer)
async function getEventBookings(eventId, userId, { page = 1, limit = 20, status } = {}) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Invalid event ID', 400);
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const membership = await Membership.findOne({
    user: userId,
    organization: event.organization
  });
  if (!membership || !['owner', 'staff'].includes(membership.role)) {
    throw new AppError('Forbidden: You do not have permission to view event bookings', 403);
  }

  const filter = { event: eventId };
  if (status) {
    filter.status = status;
  }

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('user', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit),
    Booking.countDocuments(filter)
  ]);

  return {
    bookings,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
}

module.exports = {
  createBookingHold,
  cancelBookingHold,
  confirmBookingPayment,
  cleanupExpiredHolds,
  getBookingById,
  getMyBookings,
  getEventBookings
};
