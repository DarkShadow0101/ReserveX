const Razorpay = require('razorpay');

let razorpayInstance = null;

function getRazorpayInstance() {
  if (!razorpayInstance) {
    const key_id = process.env.RAZORPAY_KEY_ID?.trim();
    const key_secret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if ((!key_id || !key_secret) && process.env.NODE_ENV === 'production') {
      throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured in production');
    }

    razorpayInstance = new Razorpay({
      key_id: key_id || 'rzp_test_reservex_local',
      key_secret: key_secret || 'reservex_rzp_secret_local_test'
    });
  }
  return razorpayInstance;
}

module.exports = {
  getRazorpayInstance
};
