const paymentService = require('../services/payment.service');
const AppError = require('../utils/errors');

// POST /api/payments/create-order (Customer)
async function createPaymentOrder(req, res, next) {
  try {
    const order = await paymentService.createPaymentOrder(req.body.bookingId, req.user._id);

    res.status(200).json({
      success: true,
      message: 'Razorpay order created successfully',
      data: { order }
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/payments/verify (Customer)
async function verifyPayment(req, res, next) {
  try {
    const result = await paymentService.verifyPayment(req.user._id, req.body);

    res.status(200).json({
      success: true,
      message: 'Payment verified successfully and tickets generated',
      data: result
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/payments/demo-complete (Customer - non-production sandbox fallback only)
async function demoCompletePayment(req, res, next) {
  try {
    const result = await paymentService.completeDemoPayment(req.user._id, req.body);

    res.status(200).json({
      success: true,
      message: 'Sandbox payment verified and digital tickets generated',
      data: result
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/payments/webhook (Razorpay Server-to-Server Webhook)
async function handleWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const headerEventId = req.headers['x-razorpay-event-id'];
    if (!req.rawBody) {
      return next(new AppError('Missing raw request body for webhook verification', 400));
    }

    const result = await paymentService.handleRazorpayWebhook(
      req.rawBody,
      signature,
      req.body,
      headerEventId
    );

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createPaymentOrder,
  verifyPayment,
  demoCompletePayment,
  handleWebhook
};
