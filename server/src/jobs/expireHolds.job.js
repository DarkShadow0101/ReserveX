const { cleanupExpiredHolds } = require('../services/booking.service');
const { reconcilePendingPayments } = require('../services/payment.service');

let intervalId = null;
let isRunning = false;

async function runMaintenanceTick() {
  if (isRunning) return { expiredCount: 0, reconciledCount: 0, refundedCount: 0 };
  isRunning = true;
  try {
    // Reconcile captured Razorpay payments BEFORE expiring holds so crash-window payments aren't lost
    const rec = await reconcilePendingPayments();
    const exp = await cleanupExpiredHolds();

    if (rec.reconciledCount > 0 || rec.refundedCount > 0) {
      console.log(
        `[maintenanceJob] Reconciled ${rec.reconciledCount} payment(s), retried ${rec.refundedCount} refund(s).`
      );
    }
    if (exp.expiredCount > 0) {
      console.log(`[expireHoldsJob] Cleaned up ${exp.expiredCount} expired booking hold(s).`);
    }
    return { ...exp, ...rec };
  } catch (err) {
    console.error('[expireHoldsJob] Error during maintenance tick:', err.message);
    return { expiredCount: 0, reconciledCount: 0, refundedCount: 0 };
  } finally {
    isRunning = false;
  }
}

// Starts recurring background job to reconcile payments and clean up expired booking holds
function startHoldCleanupJob(intervalMs = 60000) {
  if (intervalId) return;

  // Run an initial non-blocking sweep right after startup to recover from any restart/downtime
  setImmediate(() => {
    void runMaintenanceTick();
  });

  intervalId = setInterval(() => {
    void runMaintenanceTick();
  }, intervalMs);
}

function stopHoldCleanupJob() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

module.exports = {
  startHoldCleanupJob,
  stopHoldCleanupJob,
  runCleanupNow: cleanupExpiredHolds,
  runMaintenanceTick
};
