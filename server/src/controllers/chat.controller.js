const chatService = require('../services/chat.service');

// POST /api/chat (Public with optional auth for booking/ticket queries)
async function postChatMessage(req, res, next) {
  try {
    const { message, history, userLocation } = req.body;
    const result = await chatService.handleChatMessage({
      message,
      history,
      userLocation: userLocation || null,
      user: req.user || null
    });

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  postChatMessage
};
