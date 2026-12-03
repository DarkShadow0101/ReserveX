const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const chatService = require('../src/services/chat.service');
const User = require('../src/models/user.model');
const Organization = require('../src/models/organization.model');
const Membership = require('../src/models/membership.model');
const Event = require('../src/models/event.model');
const TicketType = require('../src/models/ticketType.model');
const Booking = require('../src/models/booking.model');
const Payment = require('../src/models/payment.model');
const Ticket = require('../src/models/ticket.model');

jest.setTimeout(30000);

describe('AI Concierge Chat API (/api/chat)', () => {
  const uniqueSuffix = Date.now();
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGoogleKey = process.env.GOOGLE_API_KEY;

  let owner;
  let customer;
  let orgId;
  let mumbaiEventId;
  let mumbaiTierId;
  let customerBookingId;
  let issuedQrToken;

  const createdUserIds = [];

  async function registerUser(fullName, prefix) {
    const res = await request(app).post('/api/auth/register').send({
      fullName,
      email: `${prefix}-${uniqueSuffix}@reservex.local`,
      password: 'StrongPassword123'
    });
    createdUserIds.push(res.body.user.id);
    return {
      user: res.body.user,
      token: res.body.token
    };
  }

  beforeAll(async () => {
    await connectDB();

    owner = await registerUser('Chat Org Owner', 'chat-owner');
    customer = await registerUser('Chat Customer', 'chat-customer');

    const orgRes = await request(app)
      .post('/api/organizations')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: `Chat Concierge Org ${uniqueSuffix}` });
    orgId = orgRes.body.data.organization._id;

    const evRes = await request(app)
      .post(`/api/organizations/${orgId}/events`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: `Mumbai Jazz Night ${uniqueSuffix}`,
        description: 'Live concert music night at BKC',
        venue: 'Jio World Garden, BKC, Mumbai',
        latitude: 19.0654,
        longitude: 72.8677,
        startsAt: new Date(Date.now() + 86400000 * 3).toISOString(),
        endsAt: new Date(Date.now() + 86400000 * 3 + 10800000).toISOString()
      });
    mumbaiEventId = evRes.body.data.event._id;

    const tierRes = await request(app)
      .post(`/api/events/${mumbaiEventId}/ticket-types`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Gold Concert Pass',
        price: 150000,
        totalCapacity: 50
      });
    mumbaiTierId = tierRes.body.data.ticketType._id;

    await request(app)
      .patch(`/api/events/${mumbaiEventId}/publish`)
      .set('Authorization', `Bearer ${owner.token}`);

    // Issue a confirmed booking + signed QR ticket for customer privacy test
    const bkRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        eventId: mumbaiEventId,
        items: [{ ticketTypeId: mumbaiTierId, quantity: 1 }]
      });
    customerBookingId = bkRes.body.data.booking._id;

    const ordRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ bookingId: customerBookingId });

    const demoPayRes = await request(app)
      .post('/api/payments/demo-complete')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        bookingId: customerBookingId,
        razorpayOrderId: ordRes.body.data.order.orderId
      });
    issuedQrToken = demoPayRes.body.data.tickets[0].qrToken;
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
    process.env.GOOGLE_API_KEY = originalGoogleKey;
  });

  afterAll(async () => {
    if (customerBookingId) {
      await Ticket.deleteMany({ booking: customerBookingId });
      await Payment.deleteMany({ booking: customerBookingId });
      await Booking.deleteMany({ _id: customerBookingId });
    }
    if (mumbaiTierId) await TicketType.deleteMany({ _id: mumbaiTierId });
    if (mumbaiEventId) await Event.deleteMany({ _id: mumbaiEventId });
    if (orgId) {
      await Membership.deleteMany({ organization: orgId });
      await Organization.deleteMany({ _id: orgId });
    }
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.connection.close();
  });

  describe('Validation Guardrails', () => {
    it('should reject empty or over-limit message and invalid coordinates with 400', async () => {
      const emptyRes = await request(app).post('/api/chat').send({ message: '   ' });
      expect(emptyRes.statusCode).toBe(400);

      const longRes = await request(app).post('/api/chat').send({ message: 'a'.repeat(501) });
      expect(longRes.statusCode).toBe(400);

      const badLocRes = await request(app)
        .post('/api/chat')
        .send({ message: 'Shows near me', userLocation: { lat: 999, lng: 72.87 } });
      expect(badLocRes.statusCode).toBe(400);
    });
  });

  describe('Grounded Fallback Discovery & Account Privacy', () => {
    beforeEach(() => {
      delete process.env.GEMINI_API_KEY;
      delete process.env.GOOGLE_API_KEY;
    });

    it('should discover real published concerts in Mumbai and nearby events when userLocation is sent', async () => {
      const cityRes = await request(app).post('/api/chat').send({
        message: 'Any concerts in Mumbai?'
      });

      expect(cityRes.statusCode).toBe(200);
      expect(cityRes.body.success).toBe(true);
      expect(cityRes.body.data.provider).toBe('fallback');
      const matched = cityRes.body.data.events.find((e) => e._id === mumbaiEventId);
      expect(matched).toBeDefined();
      expect(matched.minPriceFormatted).toBe('₹1,500');

      const nearbyRes = await request(app)
        .post('/api/chat')
        .send({
          message: 'Find shows near me',
          userLocation: { lat: 19.076, lng: 72.8777, label: 'Mumbai' }
        });

      expect(nearbyRes.statusCode).toBe(200);
      const nearbyMatch = nearbyRes.body.data.events.find((e) => e._id === mumbaiEventId);
      expect(nearbyMatch).toBeDefined();
      expect(nearbyMatch.distanceKm).toBeLessThan(10);
      expect(nearbyRes.body.data.quickLinks.some((q) => q.to.includes('nearby=1'))).toBe(true);
    });

    it('should prompt guest users to sign in when asking about bookings or tickets', async () => {
      const res = await request(app).post('/api/chat').send({
        message: 'Check my tickets and bookings'
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.reply.toLowerCase()).toContain('sign in');
      expect(res.body.data.quickLinks.some((q) => q.to === '/login')).toBe(true);
    });

    it('should summarize authenticated customer tickets/bookings without leaking raw qrToken', async () => {
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', `Bearer ${customer.token}`)
        .send({
          message: 'Check my bookings and tickets'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.reply).toContain('1 active QR pass');
      expect(res.body.data.quickLinks.some((q) => q.to === '/my-tickets')).toBe(true);
      expect(JSON.stringify(res.body)).not.toContain(issuedQrToken);
    });
  });

  describe('Gemini Interactions Function Calling Loop', () => {
    it('should execute search_events & get_my_status tool calls cleanly and omit qrToken from tool output', async () => {
      const customerDoc = await User.findById(customer.user.id).select('-password');
      const capturedToolPayloads = [];

      const mockAiClient = {
        interactions: {
          create: jest
            .fn()
            .mockResolvedValueOnce({
              steps: [
                {
                  type: 'function_call',
                  id: 'fc_events_1',
                  name: 'search_events',
                  arguments: { location: 'Mumbai', category: 'concerts' }
                },
                {
                  type: 'function_call',
                  id: 'fc_status_2',
                  name: 'get_my_status',
                  arguments: {}
                }
              ]
            })
            .mockImplementationOnce(async ({ input }) => {
              const fnResults = input.filter((step) => step.type === 'function_result');
              capturedToolPayloads.push(...fnResults);
              return {
                steps: [
                  {
                    type: 'model_output',
                    content: [{ type: 'text', text: 'Found Mumbai Jazz Night and verified your 1 active QR pass.' }]
                  }
                ],
                output_text: 'Found Mumbai Jazz Night and verified your 1 active QR pass.'
              };
            })
        }
      };

      process.env.GEMINI_API_KEY = 'test-mock-gemini-key';
      const result = await chatService.handleChatMessage({
        message: 'Find Mumbai concerts and check my ticket status',
        userLocation: { lat: 19.076, lng: 72.8777, label: 'Mumbai' },
        user: customerDoc,
        aiClient: mockAiClient
      });

      expect(mockAiClient.interactions.create).toHaveBeenCalledTimes(2);
      expect(result.provider).toBe('gemini');
      expect(result.reply).toBe('Found Mumbai Jazz Night and verified your 1 active QR pass.');
      expect(result.events.some((e) => e._id === mumbaiEventId)).toBe(true);

      // Verify exact call_ids matched and QR secret never passed to Gemini
      const statusResult = capturedToolPayloads.find((r) => r.call_id === 'fc_status_2');
      expect(statusResult).toBeDefined();
      expect(statusResult.result).toContain('Gold Concert Pass');
      expect(statusResult.result).not.toContain(issuedQrToken);
    });
  });
});
