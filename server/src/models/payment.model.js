const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking reference is required'],
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true
    },
    razorpayOrderId: {
      type: String,
      required: [true, 'Razorpay order ID is required'],
      unique: true,
      index: true
    },
    razorpayPaymentId: {
      type: String,
      default: null
    },
    razorpaySignature: {
      type: String,
      default: null
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount in paise is required'],
      min: [0, 'Amount cannot be negative']
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true
    },
    status: {
      type: String,
      enum: ['CREATED', 'CAPTURED', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED'],
      default: 'CREATED',
      index: true
    },
    failureReason: {
      type: String,
      default: null
    },
    refundId: {
      type: String,
      default: null
    },
    refundAmount: {
      type: Number,
      default: null
    },
    refundedAt: {
      type: Date,
      default: null
    },
    refundReason: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index(
  { booking: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'CREATED' },
    name: 'uniq_created_booking_payment'
  }
);
paymentSchema.index(
  { booking: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'CAPTURED' },
    name: 'uniq_captured_booking_payment'
  }
);
paymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayPaymentId: { $type: 'string' } },
    name: 'uniq_razorpay_payment_id'
  }
);

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = Payment;
