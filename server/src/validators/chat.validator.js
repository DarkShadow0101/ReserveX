const { z } = require('zod');

const historyTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(1200)
});

const chatMessageSchema = {
  body: z.object({
    message: z
      .string({ error: 'Message is required' })
      .trim()
      .min(1, 'Please enter a message')
      .max(500, 'Message cannot exceed 500 characters'),

    history: z.array(historyTurnSchema).max(12).optional().default([]),

    userLocation: z
      .object({
        lat: z.number().finite().min(-90).max(90),
        lng: z.number().finite().min(-180).max(180),
        label: z.string().trim().max(120).optional().nullable()
      })
      .nullable()
      .optional()
  })
};

module.exports = {
  chatMessageSchema
};
