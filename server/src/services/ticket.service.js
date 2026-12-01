const crypto = require('crypto');
const mongoose = require('mongoose');
const Ticket = require('../models/ticket.model');
const User = require('../models/user.model');
const Event = require('../models/event.model');
const Organization = require('../models/organization.model');
const Booking = require('../models/booking.model');
const Membership = require('../models/membership.model');
const AppError = require('../utils/errors');

function getQrSecret() {
  if (process.env.QR_SIGNING_SECRET?.trim()) {
    return process.env.QR_SIGNING_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new AppError('QR signing secret is not configured', 500);
  }
  return 'reservex-secret-qr-key-min-32-chars';
}

function timingSafeHexEqual(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const actualBuf = Buffer.from(actual, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

// Generates an HMAC-SHA256 cryptographically signed QR token
function generateSignedQrToken(ticketNumber, eventId, bookingId) {
  const payload = {
    ticketNumber,
    eventId: eventId.toString(),
    bookingId: bookingId.toString(),
    issuedAt: Date.now()
  };

  const secret = getQrSecret();
  const serialized = JSON.stringify(payload);
  const sig = crypto.createHmac('sha256', secret).update(serialized).digest('hex');

  const envelope = {
    payload,
    sig
  };

  return Buffer.from(JSON.stringify(envelope)).toString('base64url');
}

// Verifies the HMAC-SHA256 signature of a scanned QR token
function verifyQrToken(token) {
  try {
    if (!token || typeof token !== 'string') {
      throw new AppError('QR token is required', 400);
    }

    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const { payload, sig } = JSON.parse(raw);

    if (!payload || !sig || !payload.ticketNumber || !payload.eventId || !payload.bookingId) {
      throw new AppError('Malformed QR token structure', 400);
    }

    const secret = getQrSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');

    if (!timingSafeHexEqual(sig, expectedSig)) {
      throw new AppError('Forged or invalid ticket QR signature', 400);
    }

    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Invalid or corrupted QR token', 400);
  }
}

// 1. Generate tickets for a confirmed booking (idempotent)
async function generateTicketsForBooking(booking, session = null) {
  const existingQuery = Ticket.find({ booking: booking._id });
  if (session) existingQuery.session(session);
  const existingTickets = await existingQuery;

  if (existingTickets.length > 0) {
    return existingTickets;
  }

  const customerId = booking.user._id || booking.user;
  const userQuery = User.findById(customerId);
  if (session) userQuery.session(session);
  const user = await userQuery;

  const customerName = user ? user.fullName : 'Valued Attendee';
  const customerEmail = user ? user.email : 'attendee@reservex.local';

  const ticketsToCreate = [];
  let ticketIndex = 1;

  for (const item of booking.items) {
    for (let i = 0; i < item.quantity; i++) {
      const ticketNumber = `TKT-${booking.bookingReference}-${ticketIndex.toString().padStart(2, '0')}`;
      const qrToken = generateSignedQrToken(ticketNumber, booking.event, booking._id);

      ticketsToCreate.push({
        ticketNumber,
        booking: booking._id,
        event: booking.event,
        ticketType: item.ticketType,
        tierName: item.name,
        customer: customerId,
        customerName,
        customerEmail,
        qrToken,
        status: 'VALID'
      });

      ticketIndex++;
    }
  }

  const options = session ? { session, ordered: true } : {};
  const createdTickets = await Ticket.create(ticketsToCreate, options);
  return createdTickets;
}

// 2. Check-in validation endpoint (Staff/Owner scans QR token, atomic single-use enforcement)
async function checkInTicket(qrToken, scannerUserId) {
  // Verify token cryptographic signature
  const payload = verifyQrToken(qrToken);

  const ticket = await Ticket.findOne({ ticketNumber: payload.ticketNumber })
    .select('+qrToken')
    .populate('event', 'title startsAt endsAt venue status organization');

  if (!ticket) {
    throw new AppError('Ticket not found in system', 404);
  }

  // Verify scanner has owner or staff role in the event's parent organization
  const membership = await Membership.findOne({
    user: scannerUserId,
    organization: ticket.event.organization
  });

  if (!membership || !['owner', 'staff'].includes(membership.role)) {
    throw new AppError('Forbidden: You are not authorized to check in tickets for this event', 403);
  }

  // Verify token matches persisted ticket fields (prevents mismatched or stale tokens)
  if (
    ticket.qrToken !== qrToken ||
    payload.eventId !== ticket.event._id.toString() ||
    payload.bookingId !== ticket.booking.toString()
  ) {
    throw new AppError('Forged or mismatched ticket QR token', 400);
  }

  if (ticket.event.status === 'cancelled') {
    throw new AppError('This event has been cancelled; ticket cannot be used for entry', 400);
  }

  if (ticket.event.status !== 'published') {
    throw new AppError('Tickets can only be checked in for published events', 400);
  }

  const [org, booking] = await Promise.all([
    Organization.findById(ticket.event.organization).select('isActive'),
    Booking.findById(ticket.booking).select('status')
  ]);
  if (!org || !org.isActive) {
    throw new AppError('This organization is currently inactive', 403);
  }
  if (!booking || ['CANCELLED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED'].includes(booking.status)) {
    throw new AppError('Ticket booking is cancelled or refunded', 400);
  }

  // Atomic conditional single-use transition (prevents simultaneous gate scan TOCTOU race)
  const checkedInTicket = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'VALID' },
    {
      $set: {
        status: 'USED',
        usedAt: new Date(),
        checkedInBy: scannerUserId
      }
    },
    { returnDocument: 'after' }
  ).populate('event', 'title startsAt endsAt venue status organization');

  if (!checkedInTicket) {
    const latest = await Ticket.findById(ticket._id);
    if (latest && latest.status === 'USED') {
      await Ticket.findByIdAndUpdate(ticket._id, {
        $inc: { duplicateScanAttempts: 1 },
        $set: { lastDuplicateScanAt: new Date() }
      });
      console.warn(
        `[checkIn] Duplicate scan rejected for ticket=${ticket.ticketNumber} by scanner=${scannerUserId} (originally usedAt=${latest.usedAt?.toISOString()})`
      );
      throw new AppError(
        `Ticket has ALREADY been used (Checked in at ${latest.usedAt.toISOString()})`,
        409
      );
    }

    throw new AppError('This ticket was cancelled and cannot be used for entry', 400);
  }

  return checkedInTicket;
}

// 3. Customer retrieves their own tickets
async function getMyTickets(userId, { eventId } = {}) {
  const filter = { customer: userId };
  if (eventId) {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      throw new AppError('Invalid event ID', 400);
    }
    filter.event = eventId;
  }

  const tickets = await Ticket.find(filter)
    .select('+qrToken')
    .populate('event', 'title startsAt endsAt venue status')
    .sort({ createdAt: -1 });

  return tickets;
}

// 4. Retrieve single ticket detail
async function getTicketById(ticketId, userId) {
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new AppError('Invalid ticket ID', 400);
  }

  const ticket = await Ticket.findById(ticketId)
    .select('+qrToken')
    .populate('event', 'title startsAt endsAt venue status organization');

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  const isCustomer = ticket.customer.toString() === userId.toString();
  if (!isCustomer) {
    const membership = await Membership.findOne({
      user: userId,
      organization: ticket.event.organization
    });
    if (!membership || !['owner', 'staff'].includes(membership.role)) {
      throw new AppError('Forbidden: You do not have permission to view this ticket', 403);
    }
    // Strip raw qrToken so organizer/staff cannot harvest customer QR tokens
    ticket.qrToken = undefined;
  }

  return ticket;
}

// 5. Organizer lists all tickets for an event
async function getEventTickets(eventId, userId, { status, page = 1, limit = 50 } = {}) {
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
    throw new AppError('Forbidden: You do not have permission to view event tickets', 403);
  }

  const filter = { event: eventId };
  if (status) {
    filter.status = status;
  }

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
  const skip = (parsedPage - 1) * parsedLimit;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .select('-qrToken')
      .populate('customer', 'fullName email')
      .populate('checkedInBy', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit),
    Ticket.countDocuments(filter)
  ]);

  return {
    tickets,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
}

// Helper used by payment service during idempotent confirmation/recovery
async function getTicketsForBooking(bookingId, session = null) {
  const query = Ticket.find({ booking: bookingId }).sort({ ticketNumber: 1 });
  if (session) query.session(session);
  return query;
}

module.exports = {
  generateSignedQrToken,
  verifyQrToken,
  generateTicketsForBooking,
  getTicketsForBooking,
  checkInTicket,
  getMyTickets,
  getTicketById,
  getEventTickets
};
