const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const User = require('../src/models/user.model');
const Organization = require('../src/models/organization.model');
const Membership = require('../src/models/membership.model');
const Event = require('../src/models/event.model');
const TicketType = require('../src/models/ticketType.model');
const Booking = require('../src/models/booking.model');
const Payment = require('../src/models/payment.model');
const Ticket = require('../src/models/ticket.model');

jest.setTimeout(25000);

describe('Event Management API (/api/events & /api/organizations/:id/events)', () => {
  const uniqueSuffix = Date.now();

  let owner;
  let staff;
  let outsider;
  let organizationId;
  let draftEventId;
  let publishedEventId;

  const createdUserIds = [];
  const createdOrgIds = [];
  const createdEventIds = [];
  const createdTierIds = [];
  const createdBookingIds = [];

  async function registerTestUser(name, prefix) {
    const res = await request(app).post('/api/auth/register').send({
      fullName: name,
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

    owner = await registerTestUser('Org Owner', 'evt-owner');
    staff = await registerTestUser('Org Staff', 'evt-staff');
    outsider = await registerTestUser('Outsider User', 'evt-outsider');

    // Create an organization for testing
    const orgRes = await request(app)
      .post('/api/organizations')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: `Tech Fest Org ${uniqueSuffix}`,
        description: 'Tech fest team'
      });

    organizationId = orgRes.body.data.organization._id;
    createdOrgIds.push(organizationId);

    // Add staff member to the organization
    await request(app)
      .post(`/api/organizations/${organizationId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        email: staff.user.email,
        role: 'staff'
      });
  });

  afterAll(async () => {
    // Scoped cleanup
    if (createdBookingIds.length > 0) {
      await Ticket.deleteMany({ booking: { $in: createdBookingIds } });
      await Payment.deleteMany({ booking: { $in: createdBookingIds } });
      await Booking.deleteMany({ _id: { $in: createdBookingIds } });
    }
    if (createdTierIds.length > 0) {
      await TicketType.deleteMany({ _id: { $in: createdTierIds } });
    }
    if (createdEventIds.length > 0) {
      await Event.deleteMany({ _id: { $in: createdEventIds } });
    }
    if (createdOrgIds.length > 0) {
      await Membership.deleteMany({ organization: { $in: createdOrgIds } });
      await Organization.deleteMany({ _id: { $in: createdOrgIds } });
    }
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.connection.close();
  });

  describe('Event Creation (POST /api/organizations/:id/events)', () => {
    it('should block unauthenticated requests with 401', async () => {
      const res = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .send({
          title: 'Hackathon 2026',
          startsAt: '2026-12-01T10:00:00.000Z',
          endsAt: '2026-12-01T18:00:00.000Z'
        });

      expect(res.statusCode).toBe(401);
    });

    it('should reject non-member with 403', async () => {
      const res = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({
          title: 'Hackathon 2026',
          startsAt: '2026-12-01T10:00:00.000Z',
          endsAt: '2026-12-01T18:00:00.000Z'
        });

      expect(res.statusCode).toBe(403);
    });

    it('should reject invalid date range where endsAt is before startsAt with 400', async () => {
      const res = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Hackathon 2026',
          startsAt: '2026-12-02T10:00:00.000Z',
          endsAt: '2026-12-01T10:00:00.000Z'
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      const endsAtError = res.body.details.find((d) => d.field === 'endsAt');
      expect(endsAtError).toBeDefined();
      expect(endsAtError.message).toContain('endsAt must be after startsAt');
    });

    it('should allow owner to create a draft event with 201', async () => {
      const res = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: `Annual Hackathon ${uniqueSuffix}`,
          description: '48-hour student hackathon',
          venue: 'Auditorium Hall A',
          startsAt: '2026-12-10T09:00:00.000Z',
          endsAt: '2026-12-12T17:00:00.000Z'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toHaveProperty('_id');
      expect(res.body.data.event.status).toBe('draft');
      expect(res.body.data.event.title).toBe(`Annual Hackathon ${uniqueSuffix}`);

      draftEventId = res.body.data.event._id;
      createdEventIds.push(draftEventId);
    });

    it('should allow staff to create another draft event with 201', async () => {
      const res = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${staff.token}`)
        .send({
          title: `Robotics Workshop ${uniqueSuffix}`,
          description: 'Hands-on robotics sessions',
          venue: 'Lab 4',
          startsAt: '2026-12-15T10:00:00.000Z',
          endsAt: '2026-12-15T16:00:00.000Z'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.event.status).toBe('draft');

      publishedEventId = res.body.data.event._id;
      createdEventIds.push(publishedEventId);
    });
  });

  describe('Organizer Event Management & Updates', () => {
    it('GET /api/organizations/:id/events should list all org events for staff/owner', async () => {
      const res = await request(app)
        .get(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${staff.token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.events)).toBe(true);
      expect(res.body.data.events.length).toBeGreaterThanOrEqual(2);
    });

    it('GET /api/events/:id/manage should return full details for organizer', async () => {
      const res = await request(app)
        .get(`/api/events/${draftEventId}/manage`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.event._id).toBe(draftEventId);
      expect(res.body.data.myRole).toBe('owner');
    });

    it('PATCH /api/events/:id should block outsider with 403', async () => {
      const res = await request(app)
        .patch(`/api/events/${draftEventId}`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ title: 'Hacked Title' });

      expect(res.statusCode).toBe(403);
    });

    it('PATCH /api/events/:id should allow organizer to update details', async () => {
      const res = await request(app)
        .patch(`/api/events/${draftEventId}`)
        .set('Authorization', `Bearer ${staff.token}`)
        .send({
          venue: 'Auditorium Hall B (Updated)'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.event.venue).toBe('Auditorium Hall B (Updated)');
    });

    it('PATCH /api/events/:id/publish should publish the event', async () => {
      const res = await request(app)
        .patch(`/api/events/${publishedEventId}/publish`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.event.status).toBe('published');
    });
  });

  describe('Public Event Discovery (/api/events)', () => {
    it('GET /api/events should list published events, but omit drafts', async () => {
      const res = await request(app).get('/api/events');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      const returnedIds = res.body.data.events.map((e) => e._id);

      expect(returnedIds).toContain(publishedEventId);
      expect(returnedIds).not.toContain(draftEventId);
    });

    it('GET /api/events should filter by location, category, and date on the server', async () => {
      const matchRes = await request(app).get('/api/events').query({
        search: 'Robotics',
        location: 'Lab 4',
        category: 'workshops'
      });

      expect(matchRes.statusCode).toBe(200);
      const matchedIds = matchRes.body.data.events.map((e) => e._id);
      expect(matchedIds).toContain(publishedEventId);

      const missRes = await request(app).get('/api/events').query({
        location: 'Mumbai',
        category: 'comedy',
        search: `Robotics Workshop ${uniqueSuffix}`
      });
      expect(missRes.statusCode).toBe(200);
      expect(missRes.body.data.events).toHaveLength(0);
    });

    it('GET /api/events should filter by geo proximity (lat, lng, radiusKm) and auto-infer city coordinates', async () => {
      // Event 1: Explicit GPS coordinates in BKC, Mumbai
      const mumbaiRes = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: `Mumbai Geo Concert ${uniqueSuffix}`,
          venue: 'Jio World Garden, BKC, Mumbai',
          latitude: 19.0654,
          longitude: 72.8677,
          startsAt: '2026-12-20T18:00:00.000Z',
          endsAt: '2026-12-20T22:00:00.000Z'
        });
      expect(mumbaiRes.statusCode).toBe(201);
      const mumbaiId = mumbaiRes.body.data.event._id;
      createdEventIds.push(mumbaiId);
      expect(mumbaiRes.body.data.event.location.coordinates).toEqual([72.8677, 19.0654]);

      // Event 2: Venue contains city name without explicit coordinates (auto-inferred Pune)
      const puneRes = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: `Pune Geo Sunset ${uniqueSuffix}`,
          venue: 'Mahalakshmi Lawns, Pune',
          startsAt: '2026-12-19T18:00:00.000Z',
          endsAt: '2026-12-19T22:00:00.000Z'
        });
      expect(puneRes.statusCode).toBe(201);
      const puneId = puneRes.body.data.event._id;
      createdEventIds.push(puneId);
      expect(puneRes.body.data.event.location.coordinates).toHaveLength(2);

      await Promise.all([
        request(app)
          .patch(`/api/events/${mumbaiId}/publish`)
          .set('Authorization', `Bearer ${owner.token}`),
        request(app)
          .patch(`/api/events/${puneId}/publish`)
          .set('Authorization', `Bearer ${owner.token}`)
      ]);

      // Search near Central Mumbai (19.076, 72.8777) sorted nearest first
      const nearbyRes = await request(app).get('/api/events').query({
        search: String(uniqueSuffix),
        lat: 19.076,
        lng: 72.8777,
        sort: 'nearest'
      });

      expect(nearbyRes.statusCode).toBe(200);
      expect(nearbyRes.body.data.meta.userLocation.nearestCity).toBe('Mumbai');
      const returned = nearbyRes.body.data.events;
      const mumbaiIdx = returned.findIndex((e) => e._id === mumbaiId);
      const puneIdx = returned.findIndex((e) => e._id === puneId);
      expect(mumbaiIdx).toBeGreaterThanOrEqual(0);
      expect(puneIdx).toBeGreaterThan(mumbaiIdx);
      expect(returned[mumbaiIdx].distanceKm).toBeLessThan(10);
      expect(returned[puneIdx].distanceKm).toBeGreaterThan(100);

      // Radius filter (within 25 km of Central Mumbai excludes Pune)
      const radiusRes = await request(app).get('/api/events').query({
        search: String(uniqueSuffix),
        lat: 19.076,
        lng: 72.8777,
        radiusKm: 25
      });
      expect(radiusRes.statusCode).toBe(200);
      const radiusIds = radiusRes.body.data.events.map((e) => e._id);
      expect(radiusIds).toContain(mumbaiId);
      expect(radiusIds).not.toContain(puneId);

      // Clean up test events cleanly from public discovery
      await Event.updateMany({ _id: { $in: [mumbaiId, puneId] } }, { $set: { status: 'draft' } });
    });

    it('GET /api/events and POST /events should reject invalid or partial geo parameters with 400', async () => {
      const partialRes = await request(app).get('/api/events').query({ lat: 19.076 });
      expect(partialRes.statusCode).toBe(400);

      const rangeRes = await request(app).get('/api/events').query({ lat: 999, lng: 72.87 });
      expect(rangeRes.statusCode).toBe(400);

      const badRadiusRes = await request(app)
        .get('/api/events')
        .query({ lat: 19.076, lng: 72.8777, radiusKm: -10 });
      expect(badRadiusRes.statusCode).toBe(400);

      const badCreateRes = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: `Partial Geo ${uniqueSuffix}`,
          latitude: 19.076,
          startsAt: '2026-12-20T18:00:00.000Z',
          endsAt: '2026-12-20T22:00:00.000Z'
        });
      expect(badCreateRes.statusCode).toBe(400);
    });

    it('GET /api/events/:id should return 404 for draft event', async () => {
      const res = await request(app).get(`/api/events/${draftEventId}`);
      expect(res.statusCode).toBe(404);
    });

    it('GET /api/events/:id should return 200 with populated organization for published event', async () => {
      const res = await request(app).get(`/api/events/${publishedEventId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.event._id).toBe(publishedEventId);
      expect(res.body.data.event.status).toBe('published');
      expect(res.body.data.event.organization).toHaveProperty('name');
      expect(res.body.data.event.organization).toHaveProperty('slug');
    });
  });

  describe('Event Cancellation', () => {
    it('PATCH /api/events/:id/cancel should cancel the event and block republishing', async () => {
      const cancelRes = await request(app)
        .patch(`/api/events/${publishedEventId}/cancel`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(cancelRes.statusCode).toBe(200);
      expect(cancelRes.body.data.event.status).toBe('cancelled');

      // Attempting to publish cancelled event should fail
      const publishRes = await request(app)
        .patch(`/api/events/${publishedEventId}/publish`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(publishRes.statusCode).toBe(400);
      expect(publishRes.body.message).toContain('Cannot publish a cancelled event');
    });

    it('should block cross-organization organizer from /manage endpoint with 403', async () => {
      const otherOwner = await registerTestUser('Other Tenant Owner', 'evt-other-tenant');
      const otherOrgRes = await request(app)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${otherOwner.token}`)
        .send({ name: `Other Tenant ${uniqueSuffix}` });
      createdOrgIds.push(otherOrgRes.body.data.organization._id);

      const res = await request(app)
        .get(`/api/events/${draftEventId}/manage`)
        .set('Authorization', `Bearer ${otherOwner.token}`);
      expect(res.statusCode).toBe(403);
    });

    it('should cascade event cancellation to pending holds, paid bookings, tickets, refunds, and block check-in', async () => {
      // Create & publish fresh event with tier
      const evRes = await request(app)
        .post(`/api/organizations/${organizationId}/events`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: `Paid Cancel Event ${uniqueSuffix}`,
          startsAt: '2026-12-26T10:00:00.000Z',
          endsAt: '2026-12-26T18:00:00.000Z'
        });
      const paidEvId = evRes.body.data.event._id;
      createdEventIds.push(paidEvId);

      await request(app)
        .patch(`/api/events/${paidEvId}/publish`)
        .set('Authorization', `Bearer ${owner.token}`);

      const tierRes = await request(app)
        .post(`/api/events/${paidEvId}/ticket-types`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Paid Tier', price: 30000, totalCapacity: 10 });
      const paidTierId = tierRes.body.data.ticketType._id;
      createdTierIds.push(paidTierId);

      // Customer 1: paid booking (confirmed + ticket issued)
      const cust1 = await registerTestUser('Paid Buyer', 'evt-paid-buyer');
      const bk1Res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${cust1.token}`)
        .send({ eventId: paidEvId, items: [{ ticketTypeId: paidTierId, quantity: 2 }] });
      const bk1Id = bk1Res.body.data.booking._id;
      createdBookingIds.push(bk1Id);

      const ordRes = await request(app)
        .post('/api/payments/create-order')
        .set('Authorization', `Bearer ${cust1.token}`)
        .send({ bookingId: bk1Id });
      const demoRes = await request(app)
        .post('/api/payments/demo-complete')
        .set('Authorization', `Bearer ${cust1.token}`)
        .send({ bookingId: bk1Id, razorpayOrderId: ordRes.body.data.order.orderId });
      expect(demoRes.statusCode).toBe(200);
      const issuedTicketToken = demoRes.body.data.tickets[0].qrToken;

      // Customer 2: pending unpaid hold
      const cust2 = await registerTestUser('Pending Buyer', 'evt-pend-buyer');
      const bk2Res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${cust2.token}`)
        .send({ eventId: paidEvId, items: [{ ticketTypeId: paidTierId, quantity: 3 }] });
      const bk2Id = bk2Res.body.data.booking._id;
      createdBookingIds.push(bk2Id);

      // Cancel the event
      const cancelRes = await request(app)
        .patch(`/api/events/${paidEvId}/cancel`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(cancelRes.statusCode).toBe(200);
      expect(cancelRes.body.data.event.status).toBe('cancelled');

      // Verify pending hold cancelled & reserved inventory released
      const pendingAfter = await Booking.findById(bk2Id);
      expect(pendingAfter.status).toBe('CANCELLED');
      const tierAfter = await TicketType.findById(paidTierId);
      expect(tierAfter.reservedCount).toBe(0);
      expect(tierAfter.isActive).toBe(false);

      // Verify paid booking refunded & tickets invalidated
      const paidAfter = await Booking.findById(bk1Id);
      expect(paidAfter.status).toBe('CANCELLED');
      const paymentAfter = await Payment.findOne({ booking: bk1Id });
      expect(paymentAfter.status).toBe('REFUNDED');
      expect(paymentAfter.refundId).toMatch(/^rfnd_demo_/);

      const ticketsAfter = await Ticket.find({ booking: bk1Id });
      expect(ticketsAfter.every((t) => t.status === 'CANCELLED')).toBe(true);

      // Verify QR check-in for cancelled event ticket is rejected with 400
      const checkInRes = await request(app)
        .post('/api/tickets/checkin')
        .set('Authorization', `Bearer ${staff.token}`)
        .send({ qrToken: issuedTicketToken });
      expect(checkInRes.statusCode).toBe(400);

      // Verify pending buyer cannot create payment order after cancellation
      const postCancelOrd = await request(app)
        .post('/api/payments/create-order')
        .set('Authorization', `Bearer ${cust2.token}`)
        .send({ bookingId: bk2Id });
      expect(postCancelOrd.statusCode).toBe(400);
    });
  });
});
