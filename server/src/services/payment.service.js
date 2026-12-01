const crypto = require('crypto');
const mongoose = require('mongoose');
const Payment = require('../models/payment.model');
const Booking = require('../models/booking.model');
const Event = require('../models/event.model');
const Organization = require('../models/organization.model');
const TicketType = require('../models/ticketType.model');
const Ticket = require('../models/ticket.model');
const WebhookEvent = require('../models/webhookEvent.model');
const bookingService = require('./booking.service');
const ticketService = require('./ticket.service');
const { getRazorpayInstance } = require('../config/razorpay');
const AppError = require('../utils/errors');

const STALE_WEBHOOK_MS = 60 * 1000;

function getRazorpaySecret() {
  if (process.env.RAZORPAY_KEY_SECRET?.trim()) {
    return process.env.RAZORPAY_KEY_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new AppError('Payment gateway secret is not configured', 500);
  }
  return 'reservex_rzp_secret_local_test';
}

function getWebhookSecret() {
  if (process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
    return process.env.RAZORPAY_WEBHOOK_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new AppError('Payment webhook secret is not configured', 500);
  }
  return 'reservex_webhook_secret_local';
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

function isTransientMongoError(err) {
  return (
    err?.code === 112 ||
    (typeof err?.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError'))
  );
}

function formatOrderPayload(payment, booking, keyId) {
  return {
    orderId: payment.razorpayOrderId,
    amount: payment.amount,
    currency: payment.currency,
    bookingReference: booking.bookingReference,
    keyId: keyId || 'rzp_test_reservex_local',
    isDemoFallback: payment.razorpayOrderId.startsWith('order_test_')
  };
}

/**
 * Releases held inventory if the booking is still PENDING_PAYMENT and marks it REFUND_PENDING.
 * Used when payment was captured after hold expiry or event cancellation.
 */
async function flagBookingForRefund(booking, session) {
  if (booking.status === 'PENDING_PAYMENT') {
    const claimed = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'PENDING_PAYMENT' },
      { $set: { status: 'REFUND_PENDING' } },
      { session, returnDocument: 'after' }
    );
    if (claimed) {
      for (const item of claimed.items) {
        await TicketType.findOneAndUpdate(
          { _id: item.ticketType, reservedCount: { $gte: item.quantity } },
          { $inc: { reservedCount: -item.quantity } },
          { session }
        );
      }
      return claimed;
    }
  }

  return Booking.findByIdAndUpdate(
    booking._id,
    { $set: { status: 'REFUND_PENDING' } },
    { session, returnDocument: 'after' }
  );
}

/**
 * Executes a Razorpay refund (or non-production sandbox refund) for a CAPTURED payment
 * whose booking is in REFUND_PENDING state. Leaves status REFUND_PENDING if gateway fails.
 */
async function attemptPaymentRefund(paymentId, reason = 'booking_cancelled') {
  // Atomically claim the payment before calling Razorpay to prevent concurrent double refunds
  const payment = await Payment.findOneAndUpdate(
    { _id: paymentId, status: 'CAPTURED', razorpayPaymentId: { $ne: null } },
    { $set: { status: 'REFUND_PENDING', refundReason: reason } },
    { returnDocument: 'after' }
  );
  if (!payment) {
    return Payment.findById(paymentId);
  }

  const isSandboxPayment =
    process.env.NODE_ENV !== 'production' &&
    (process.env.PAYMENT_MODE === 'demo' ||
      payment.razorpayOrderId?.startsWith('order_test_') ||
      payment.razorpayPaymentId?.startsWith('pay_demo_') ||
      payment.razorpayPaymentId?.startsWith('pay_sim_'));

  try {
    let refund;
    if (isSandboxPayment) {
      refund = {
        id: `rfnd_demo_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        amount: payment.amount
      };
    } else {
      const razorpay = getRazorpayInstance();
      refund = await razorpay.payments.refund(payment.razorpayPaymentId, {
        amount: payment.amount,
        notes: {
          bookingId: payment.booking.toString(),
          reason
        }
      });
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Payment.findOneAndUpdate(
          { _id: payment._id, status: 'REFUND_PENDING' },
          {
            $set: {
              status: 'REFUNDED',
              refundId: refund.id,
              refundAmount: refund.amount ?? payment.amount,
              refundedAt: new Date(),
              refundReason: reason,
              failureReason: null
            }
          },
          { session }
        );

        await Booking.findOneAndUpdate(
          { _id: payment.booking, status: 'REFUND_PENDING' },
          { $set: { status: 'CANCELLED' } },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    return Payment.findById(payment._id);
  } catch (err) {
    // Release claim back to CAPTURED so reconciliation can retry the refund
    await Payment.findOneAndUpdate(
      { _id: payment._id, status: 'REFUND_PENDING' },
      {
        $set: {
          status: 'CAPTURED',
          refundReason: reason,
          failureReason: `Refund pending: ${err?.error?.description || err?.message || 'Gateway error'}`
        }
      }
    );
    return Payment.findById(payment._id);
  }
}

async function processRefundsForBookings(bookingIds, reason = 'event_cancelled') {
  if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
    return;
  }

  const payments = await Payment.find({
    booking: { $in: bookingIds },
    status: 'CAPTURED'
  });

  for (const payment of payments) {
    await attemptPaymentRefund(payment._id, reason);
  }
}

/**
 * Shared transactional capture helper used by /verify, /webhook, and reconciliation.
 * Ensures expired holds or cancelled events never issue tickets and instead record REFUND_PENDING.
 */
async function settleCapturedPayment({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature = null,
  expectedUserId = null,
  expectedBookingId = null,
  webhookAmount = null,
  webhookCurrency = null
}) {
  const session = await mongoose.startSession();
  let outcome = null;

  try {
    await session.withTransaction(async () => {
      const payment = await Payment.findOne({ razorpayOrderId }).session(session);
      if (!payment) {
        throw new AppError('Payment order not found or untrusted. Please initiate payment through checkout.', 404);
      }

      if (expectedUserId && payment.user.toString() !== expectedUserId.toString()) {
        throw new AppError('Forbidden: This payment order does not belong to you', 403);
      }

      if (expectedBookingId && payment.booking.toString() !== expectedBookingId.toString()) {
        throw new AppError('Payment order does not match the provided booking reservation', 400);
      }

      if (typeof webhookAmount === 'number' && webhookAmount !== payment.amount) {
        throw new AppError('Payment amount mismatch with recorded order', 400);
      }

      if (webhookCurrency && webhookCurrency.toUpperCase() !== payment.currency) {
        throw new AppError('Payment currency mismatch with recorded order', 400);
      }

      const booking = await Booking.findById(payment.booking).session(session);
      if (!booking) {
        throw new AppError('Booking associated with payment not found', 404);
      }

      if (payment.status === 'CAPTURED') {
        if (booking.status === 'CONFIRMED') {
          const tickets = await ticketService.getTicketsForBooking(booking._id, session);
          outcome = { kind: 'CONFIRMED', booking, payment, tickets };
          return;
        }
        outcome = { kind: 'REFUND_REQUIRED', booking, payment };
        return;
      }

      if (payment.status !== 'CREATED') {
        throw new AppError(`Cannot verify payment in status "${payment.status}"`, 400);
      }

      const event = await Event.findById(booking.event).session(session);
      const now = new Date();

      // Prevent double-capture if booking was already confirmed by another order
      if (booking.status === 'CONFIRMED') {
        if (booking.paymentId === razorpayPaymentId) {
          payment.razorpayPaymentId = razorpayPaymentId;
          if (razorpaySignature) payment.razorpaySignature = razorpaySignature;
          payment.status = 'CAPTURED';
          await payment.save({ session });
          const tickets = await ticketService.getTicketsForBooking(booking._id, session);
          outcome = { kind: 'CONFIRMED', booking, payment, tickets };
          return;
        }
        throw new AppError('Booking is already confirmed under a different payment order', 409);
      }

      const isLateOrInvalidated =
        booking.status !== 'PENDING_PAYMENT' ||
        booking.holdExpiresAt < now ||
        !event ||
        event.status === 'cancelled';

      if (isLateOrInvalidated) {
        const flaggedBooking = await flagBookingForRefund(booking, session);
        payment.razorpayPaymentId = razorpayPaymentId;
        if (razorpaySignature) payment.razorpaySignature = razorpaySignature;
        payment.status = 'CAPTURED';
        payment.refundReason = !event || event.status === 'cancelled'
          ? 'event_cancelled'
          : 'hold_expired_before_confirmation';
        payment.failureReason = 'Captured after booking hold expiry or event cancellation; refund queued';
        await payment.save({ session });

        outcome = {
          kind: 'REFUND_REQUIRED',
          booking: flaggedBooking,
          payment,
          reason: payment.refundReason
        };
        return;
      }

      payment.razorpayPaymentId = razorpayPaymentId;
      if (razorpaySignature) payment.razorpaySignature = razorpaySignature;
      payment.status = 'CAPTURED';
      await payment.save({ session });

      const confirmedBooking = await bookingService.confirmBookingPayment(
        booking._id,
        razorpayPaymentId,
        session
      );
      const tickets = await ticketService.generateTicketsForBooking(confirmedBooking, session);

      outcome = {
        kind: 'CONFIRMED',
        booking: confirmedBooking,
        payment,
        tickets
      };
    });
  } finally {
    await session.endSession();
  }

  if (outcome?.kind === 'REFUND_REQUIRED') {
    await attemptPaymentRefund(outcome.payment._id, outcome.reason || 'late_capture');
  }

  return outcome;
}

// 1. Create (or reuse) a Razorpay Order for an active booking hold
async function createPaymentOrder(bookingId, userId) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID', 400);
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.user.toString() !== userId.toString()) {
    throw new AppError('Forbidden: You can only pay for your own bookings', 403);
  }

  if (booking.status !== 'PENDING_PAYMENT') {
    throw new AppError(`Cannot create payment for booking in status "${booking.status}"`, 400);
  }

  if (booking.holdExpiresAt < new Date()) {
    throw new AppError('Booking hold has expired. Please create a new booking reservation.', 400);
  }

  const event = await Event.findById(booking.event);
  if (!event || event.status === 'cancelled') {
    throw new AppError('Cannot create payment for a cancelled event', 400);
  }

  const org = await Organization.findById(event.organization);
  if (!org || !org.isActive) {
    throw new AppError('This organization is currently inactive', 403);
  }

  if (booking.totalAmount <= 0) {
    throw new AppError('Free bookings do not require a payment order', 400);
  }

  const keyId = process.env.RAZORPAY_KEY_ID || '';

  // Enforce 1 active CREATED payment order per booking (prevents double-charging)
  const existingCreated = await Payment.findOne({ booking: booking._id, status: 'CREATED' });
  if (existingCreated) {
    return formatOrderPayload(existingCreated, booking, keyId);
  }

  let order;
  const isProd = process.env.NODE_ENV === 'production';

  try {
    if (!isProd && (process.env.PAYMENT_MODE === 'demo' || !keyId || keyId.includes('placeholder') || keyId.includes('local'))) {
      throw new Error('Using sandbox order simulator');
    }
    const razorpay = getRazorpayInstance();
    order = await razorpay.orders.create({
      amount: booking.totalAmount, // in paise
      currency: 'INR',
      receipt: booking.bookingReference,
      notes: {
        bookingId: booking._id.toString()
      }
    });
  } catch (err) {
    if (!isProd) {
      order = {
        id: `order_test_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        amount: booking.totalAmount,
        currency: 'INR',
        receipt: booking.bookingReference
      };
    } else {
      const providerMsg = err?.error?.description || err?.description || err?.message || 'Gateway unavailable';
      throw new AppError(`Payment provider error: ${providerMsg}`, 502);
    }
  }

  try {
    const payment = await Payment.create({
      booking: booking._id,
      user: userId,
      razorpayOrderId: order.id,
      amount: booking.totalAmount,
      currency: 'INR',
      status: 'CREATED'
    });
    return formatOrderPayload(payment, booking, keyId);
  } catch (err) {
    if (err.code === 11000) {
      const concurrentCreated = await Payment.findOne({ booking: booking._id, status: 'CREATED' });
      if (concurrentCreated) {
        return formatOrderPayload(concurrentCreated, booking, keyId);
      }
    }
    throw err;
  }
}

// 2. Verify Razorpay Payment Signature and confirm booking + issue digital tickets
async function verifyPayment(userId, { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new AppError('Missing payment verification parameters', 400);
  }

  const secret = getRazorpaySecret();
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto.createHmac('sha256', secret).update(body).digest('hex');

  if (!timingSafeHexEqual(razorpaySignature, expectedSignature)) {
    throw new AppError('Invalid payment signature. Transaction could not be verified.', 400);
  }

  try {
    const outcome = await settleCapturedPayment({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      expectedUserId: userId,
      expectedBookingId: bookingId
    });

    if (outcome.kind === 'REFUND_REQUIRED') {
      throw new AppError(
        'Booking hold expired or event cancelled before confirmation. Your payment has been recorded for refund.',
        409
      );
    }

    return {
      booking: outcome.booking,
      payment: outcome.payment,
      tickets: outcome.tickets
    };
  } catch (err) {
    if (isTransientMongoError(err)) {
      console.warn(
        `[verifyPayment] Concurrent transaction conflict for order ${razorpayOrderId} (code=${err.code}); checking final state.`
      );
      const payment = await Payment.findOne({ razorpayOrderId });
      if (payment && payment.user.toString() === userId.toString() && payment.status === 'CAPTURED') {
        const confirmedBooking = await Booking.findById(payment.booking);
        if (confirmedBooking && confirmedBooking.status === 'CONFIRMED') {
          const tickets = await ticketService.getTicketsForBooking(payment.booking);
          return {
            booking: confirmedBooking,
            payment,
            tickets
          };
        }
        if (confirmedBooking && ['REFUND_PENDING', 'CANCELLED', 'EXPIRED'].includes(confirmedBooking.status)) {
          throw new AppError(
            'Booking hold expired or event cancelled before confirmation. Your payment has been recorded for refund.',
            409
          );
        }
      }
      throw new AppError('Concurrent payment update in progress; please retry verification', 409);
    }

    console.error(
      `[verifyPayment] Error for order=${razorpayOrderId} booking=${bookingId}: ${err.name} (${err.code || err.statusCode || 500}) ${err.message}`
    );
    throw err;
  }
}

// 3. Idempotent Webhook Handler for Razorpay events
async function handleRazorpayWebhook(rawBody, signature, eventData, headerEventId = null) {
  if (!signature || !rawBody) {
    throw new AppError('Missing webhook signature or payload', 400);
  }

  const secret = getWebhookSecret();
  const expectedSignature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  if (!timingSafeHexEqual(signature, expectedSignature)) {
    throw new AppError('Invalid webhook signature', 400);
  }

  const eventType = eventData.event;
  const paymentEntity = eventData.payload?.payment?.entity;
  const refundEntity = eventData.payload?.refund?.entity;

  // Prefer Razorpay's x-razorpay-event-id header; never use a random fallback that defeats deduplication
  const eventId =
    (typeof headerEventId === 'string' && headerEventId.trim()) ||
    eventData.event_id ||
    eventData.id ||
    (eventType && (paymentEntity?.id || refundEntity?.id)
      ? `${eventType}:${paymentEntity?.id || refundEntity?.id}`
      : null);

  if (!eventId) {
    throw new AppError('Missing webhook event identifier', 400);
  }

  let webhookDoc;
  try {
    webhookDoc = await WebhookEvent.create({
      eventId,
      eventType,
      payload: eventData,
      status: 'PROCESSING',
      attempts: 1
    });
  } catch (err) {
    if (err.code !== 11000) throw err;

    const existing = await WebhookEvent.findOne({ eventId });
    if (!existing) throw err;

    if (existing.status === 'PROCESSED') {
      return { status: 'ignored', message: 'Webhook event already processed' };
    }

    if (existing.status === 'PROCESSING') {
      const isStaleLease =
        existing.updatedAt && Date.now() - existing.updatedAt.getTime() > STALE_WEBHOOK_MS;

      if (!isStaleLease) {
        return { status: 'ignored', message: 'Webhook event is currently being processed' };
      }

      const reclaimed = await WebhookEvent.findOneAndUpdate(
        { eventId, status: 'PROCESSING', updatedAt: existing.updatedAt },
        {
          $set: { status: 'PROCESSING', errorMessage: 'Recovered stale processing lock' },
          $inc: { attempts: 1 }
        },
        { returnDocument: 'after' }
      );
      if (!reclaimed) {
        return { status: 'ignored', message: 'Webhook event is currently being processed' };
      }
      webhookDoc = reclaimed;
    } else if (existing.status === 'FAILED') {
      const claimed = await WebhookEvent.findOneAndUpdate(
        { eventId, status: 'FAILED' },
        {
          $set: { status: 'PROCESSING', errorMessage: null },
          $inc: { attempts: 1 }
        },
        { returnDocument: 'after' }
      );
      if (!claimed) {
        return { status: 'ignored', message: 'Webhook event is currently being processed' };
      }
      webhookDoc = claimed;
    } else {
      return { status: 'ignored', message: `Webhook event in status "${existing.status}"` };
    }
  }

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (paymentEntity?.order_id) {
        try {
          await settleCapturedPayment({
            razorpayOrderId: paymentEntity.order_id,
            razorpayPaymentId: paymentEntity.id,
            webhookAmount: paymentEntity.amount,
            webhookCurrency: paymentEntity.currency
          });
        } catch (txErr) {
          if (txErr.statusCode === 404) {
            // Untrusted/unknown order ID from external test webhook — ignore safely
          } else if (isTransientMongoError(txErr)) {
            const settled = await Payment.findOne({ razorpayOrderId: paymentEntity.order_id });
            if (settled && ['CAPTURED', 'REFUNDED'].includes(settled.status)) {
              console.warn(`[webhook] Concurrent capture already settled for order ${paymentEntity.order_id}`);
            } else {
              throw txErr;
            }
          } else {
            throw txErr;
          }
        }
      }
    }

    if (eventType === 'payment.failed' && paymentEntity?.order_id) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: paymentEntity.order_id, status: 'CREATED' },
        {
          $set: {
            status: 'FAILED',
            failureReason: paymentEntity.error_description || 'Payment failed at bank gateway'
          }
        }
      );
    }

    if ((eventType === 'payment.refunded' || eventType === 'refund.processed') && paymentEntity?.id) {
      const refundedPayment = await Payment.findOneAndUpdate(
        { razorpayPaymentId: paymentEntity.id, status: { $in: ['CAPTURED', 'REFUND_PENDING', 'REFUNDED'] } },
        {
          $set: {
            status: 'REFUNDED',
            refundId: refundEntity?.id || null,
            refundAmount: refundEntity?.amount ?? paymentEntity.amount ?? null,
            refundedAt: new Date()
          }
        },
        { returnDocument: 'after' }
      );
      if (refundedPayment) {
        await Booking.findOneAndUpdate(
          { _id: refundedPayment.booking, status: { $in: ['CONFIRMED', 'REFUND_PENDING'] } },
          { $set: { status: 'CANCELLED' } }
        );
        await Ticket.updateMany(
          { booking: refundedPayment.booking, status: 'VALID' },
          { $set: { status: 'CANCELLED' } }
        );
      }
    }

    await WebhookEvent.findByIdAndUpdate(webhookDoc._id, {
      status: 'PROCESSED',
      processedAt: new Date(),
      errorMessage: null
    });

    return {
      status: 'processed',
      eventType
    };
  } catch (error) {
    await WebhookEvent.findByIdAndUpdate(webhookDoc._id, {
      status: 'FAILED',
      errorMessage: error.message
    });
    throw error;
  }
}

/**
 * Background payment reconciliation:
 * 1. Recovers CREATED Razorpay orders that were captured at gateway during server downtime.
 * 2. Retries pending refunds for REFUND_PENDING bookings.
 */
async function reconcilePendingPayments() {
  let reconciledCount = 0;
  let refundedCount = 0;

  // Skip live gateway polling when running local demo/test-only orders
  const isDemoMode = process.env.PAYMENT_MODE === 'demo';
  if (!isDemoMode) {
    const staleThreshold = new Date(Date.now() - 30 * 1000);
    const pendingPayments = await Payment.find({
      status: 'CREATED',
      razorpayOrderId: { $not: /^order_test_/ },
      createdAt: { $lte: staleThreshold }
    })
      .sort({ createdAt: 1 })
      .limit(25);

    if (pendingPayments.length > 0) {
      const razorpay = getRazorpayInstance();
      for (const payment of pendingPayments) {
        try {
          const resp = await razorpay.orders.fetchPayments(payment.razorpayOrderId);
          const captured = (resp?.items || []).find((item) => item.status === 'captured');
          if (captured) {
            await settleCapturedPayment({
              razorpayOrderId: payment.razorpayOrderId,
              razorpayPaymentId: captured.id,
              webhookAmount: captured.amount,
              webhookCurrency: captured.currency
            });
            reconciledCount++;
          } else {
            // Close abandoned CREATED payments for expired/cancelled bookings so they don't starve the queue
            const booking = await Booking.findById(payment.booking).select('status');
            if (!booking || ['EXPIRED', 'CANCELLED'].includes(booking.status)) {
              await Payment.findOneAndUpdate(
                { _id: payment._id, status: 'CREATED' },
                { $set: { status: 'EXPIRED', failureReason: 'Booking expired or cancelled without payment' } }
              );
            }
          }
        } catch (err) {
          console.error(`[reconcile] Order ${payment.razorpayOrderId} check failed:`, err.message);
        }
      }
    }
  }

  const refundBookings = await Booking.find({ status: 'REFUND_PENDING' }).select('_id').limit(25);
  if (refundBookings.length > 0) {
    await processRefundsForBookings(refundBookings.map((b) => b._id), 'reconciliation_retry');
    refundedCount = refundBookings.length;
  }

  return { reconciledCount, refundedCount };
}

/**
 * Non-production sandbox confirmation for `order_test_` orders when live Razorpay keys
 * are inactive/unconfigured locally. Strictly disabled in production.
 */
async function completeDemoPayment(userId, { bookingId, razorpayOrderId }) {
  if (process.env.NODE_ENV === 'production' || process.env.PAYMENT_MODE === 'live') {
    throw new AppError('Demo payment simulation is disabled in production', 403);
  }

  if (!razorpayOrderId || !razorpayOrderId.startsWith('order_test_')) {
    throw new AppError('Only local sandbox orders (order_test_*) can use demo confirmation', 400);
  }

  const razorpayPaymentId = `pay_demo_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const razorpaySignature = crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  return verifyPayment(userId, {
    bookingId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
  });
}

module.exports = {
  createPaymentOrder,
  verifyPayment,
  completeDemoPayment,
  handleRazorpayWebhook,
  attemptPaymentRefund,
  processRefundsForBookings,
  reconcilePendingPayments
};
