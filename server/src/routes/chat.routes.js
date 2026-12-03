const express = require('express');
const router = express.Router();

const chatController = require('../controllers/chat.controller');
const { optionalAuthMiddleware } = require('../middleware/auth.middleware');
const { chatLimiter } = require('../middleware/rateLimit.middleware');
const validate = require('../middleware/validate.middleware');
const { chatMessageSchema } = require('../validators/chat.validator');

// POST /api/chat — ReserveX Concierge AI + Live DB discovery
router.post(
  '/',
  chatLimiter,
  optionalAuthMiddleware,
  validate(chatMessageSchema),
  chatController.postChatMessage
);

module.exports = router;
