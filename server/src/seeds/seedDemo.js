const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { validateEnv } = require('../config/env');
const connectDB = require('../config/db');
const User = require('../models/user.model');
const Organization = require('../models/organization.model');
const Membership = require('../models/membership.model');
const Event = require('../models/event.model');
const TicketType = require('../models/ticketType.model');
const Booking = require('../models/booking.model');
const Ticket = require('../models/ticket.model');
const { generateSignedQrToken } = require('../services/ticket.service');

function addDaysAtHour(daysFromNow, hour) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromNow);
  dt.setHours(hour, 0, 0, 0);
  return dt;
}

const DEMO_CATALOG = [
  {
    title: 'Arijit Singh Symphony Live',
    venue: 'Jio World Convention Centre, Mumbai',
    description:
      'Full orchestral arena concert featuring live acoustic medleys, symphony brass, and synced stage pyrotechnics.',
    startOffsetDays: 1,
    startHour: 19,
    durationHours: 3,
    status: 'published',
    tiers: [
      { name: 'Silver Stand', description: 'Elevated arena seating with stage sightlines', price: 199900, totalCapacity: 400 },
      { name: 'Fan Pit Access', description: 'Standing pitch pass directly facing main stage', price: 449900, totalCapacity: 150 }
    ]
  },
  {
    title: 'Sunburn Arena Underground',
    venue: 'Vagator Hilltop, Goa',
    description:
      'Open-air sunset electronic music festival with multi-stage laser production and coastal sundowner sets.',
    startOffsetDays: 2,
    startHour: 17,
    durationHours: 6,
    status: 'published',
    tiers: [
      { name: 'Festival GA Pass', description: 'Single-day festival grounds & mainstage access', price: 149900, totalCapacity: 500 },
      { name: 'VIP Elevated Deck', description: 'Dedicated bar lane and panoramic soundstage lounge', price: 399900, totalCapacity: 120 }
    ]
  },
  {
    title: 'Midnight Comedy Collective',
    venue: 'Canvas Laugh Club, Bengaluru',
    description:
      'Late-night stand-up comedy showcase bringing headliners and surprise crowd-work sets to Indiranagar.',
    startOffsetDays: 5,
    startHour: 20,
    durationHours: 2,
    status: 'published',
    tiers: [
      { name: 'Club Seating', description: 'Standard table seating with waiter service', price: 69900, totalCapacity: 180 },
      { name: 'Front Row Lounge', description: 'Reserved cabaret row near stage microphone', price: 119900, totalCapacity: 40 }
    ]
  },
  {
    title: 'Pro Kicks: Mumbai vs Bengaluru Derby',
    venue: 'Mumbai Football Arena, Mumbai',
    description:
      'Under-the-lights football stadium derby fixture with supporters blocks, fan plaza, and halftime entertainment.',
    startOffsetDays: 9,
    startHour: 19,
    durationHours: 2,
    status: 'published',
    tiers: [
      { name: 'West Stand', description: 'Covered bucket seat in supporters bowl', price: 49900, totalCapacity: 800 },
      { name: 'Hospitality Club Box', description: 'Pitchside box seating with lounge refreshments', price: 179900, totalCapacity: 90 }
    ]
  },
  {
    title: 'Frontend & AI Systems Summit Workshop',
    venue: 'HICC Novotel, Hyderabad',
    description:
      'Hands-on developer summit covering real-time web architecture, engineering demos, and interactive design labs.',
    startOffsetDays: 14,
    startHour: 10,
    durationHours: 7,
    status: 'published',
    tiers: [
      { name: 'Conference Pass', description: 'All main-hall talks, expo floor, and lunch', price: 129900, totalCapacity: 260 },
      { name: 'Workshop + Code Lab', description: 'Guided small-group architecture workshop access', price: 249900, totalCapacity: 80 }
    ]
  },
  {
    title: 'Monsoon Stage Theatre & Art Exhibition',
    venue: 'Kamani Auditorium, Delhi',
    description:
      'Evening contemporary play premiere paired with a curated gallery walkthrough of independent Indian visual artists.',
    startOffsetDays: 20,
    startHour: 18,
    durationHours: 3,
    status: 'published',
    tiers: [
      { name: 'Gallery + Balcony', description: 'Auditorium balcony seat plus exhibition entry', price: 59900, totalCapacity: 220 },
      { name: 'Orchestra Dress Circle', description: 'Center-stall acoustics and artist meet & greet', price: 109900, totalCapacity: 100 }
    ]
  },
  {
    title: 'Midnight Indie Acoustic Sessions',
    venue: 'AntiSocial, Lower Parel, Mumbai',
    description:
      'Intimate unplugged showcase with independent singer-songwriters and vinyl listening lounge.',
    startOffsetDays: 26,
    startHour: 21,
    durationHours: 3,
    status: 'draft',
    tiers: [
      { name: 'Early Acoustic Entry', description: 'Standing floor entry before 9:30 PM', price: 79900, totalCapacity: 140 },
      { name: 'Lounge Table Pass', description: 'Reserved booth near acoustic stage', price: 159900, totalCapacity: 40 }
    ]
  }
];

const SEED_CUSTOMERS = [
  { fullName: 'Priya Sharma', email: 'priya-demo@reservex.local' },
  { fullName: 'Rahul Mehta', email: 'rahul-demo@reservex.local' },
  { fullName: 'Ananya Singh', email: 'ananya-demo@reservex.local' },
  { fullName: 'Kabir Verma', email: 'kabir-demo@reservex.local' }
];

// Deterministic booking ledger entries spread across recent days so RevenueChart & Donut render rich curves
const SEED_BOOKINGS = [
  { ref: 'RX-DEMO-1001', customerIdx: 0, eventTitle: 'Arijit Singh Symphony Live', tierName: 'Silver Stand', qty: 140, daysAgo: 9, status: 'CONFIRMED', checkInCount: 3 },
  { ref: 'RX-DEMO-1002', customerIdx: 1, eventTitle: 'Sunburn Arena Underground', tierName: 'Festival GA Pass', qty: 165, daysAgo: 8, status: 'CONFIRMED', checkInCount: 2 },
  { ref: 'RX-DEMO-1003', customerIdx: 2, eventTitle: 'Arijit Singh Symphony Live', tierName: 'Fan Pit Access', qty: 110, daysAgo: 7, status: 'CONFIRMED', checkInCount: 2 },
  { ref: 'RX-DEMO-1004', customerIdx: 3, eventTitle: 'Midnight Comedy Collective', tierName: 'Club Seating', qty: 98, daysAgo: 6, status: 'CONFIRMED', checkInCount: 1 },
  { ref: 'RX-DEMO-1005', customerIdx: 0, eventTitle: 'Sunburn Arena Underground', tierName: 'VIP Elevated Deck', qty: 84, daysAgo: 5, status: 'CONFIRMED', checkInCount: 2 },
  { ref: 'RX-DEMO-1006', customerIdx: 1, eventTitle: 'Frontend & AI Systems Summit Workshop', tierName: 'Conference Pass', qty: 155, daysAgo: 4, status: 'CONFIRMED', checkInCount: 0 },
  { ref: 'RX-DEMO-1007', customerIdx: 2, eventTitle: 'Pro Kicks: Mumbai vs Bengaluru Derby', tierName: 'West Stand', qty: 240, daysAgo: 3, status: 'CONFIRMED', checkInCount: 0 },
  { ref: 'RX-DEMO-1008', customerIdx: 3, eventTitle: 'Arijit Singh Symphony Live', tierName: 'Silver Stand', qty: 180, daysAgo: 2, status: 'CONFIRMED', checkInCount: 0 },
  { ref: 'RX-DEMO-1009', customerIdx: 0, eventTitle: 'Sunburn Arena Underground', tierName: 'Festival GA Pass', qty: 135, daysAgo: 1, status: 'CONFIRMED', checkInCount: 0 },
  { ref: 'RX-DEMO-1010', customerIdx: 1, eventTitle: 'Monsoon Stage Theatre & Art Exhibition', tierName: 'Orchestra Dress Circle', qty: 64, daysAgo: 0, status: 'CONFIRMED', checkInCount: 0 },
  { ref: 'RX-DEMO-1011', customerIdx: 2, eventTitle: 'Midnight Comedy Collective', tierName: 'Front Row Lounge', qty: 4, daysAgo: 0, status: 'PENDING_PAYMENT', checkInCount: 0 },
  { ref: 'RX-DEMO-1012', customerIdx: 3, eventTitle: 'Frontend & AI Systems Summit Workshop', tierName: 'Workshop + Code Lab', qty: 3, daysAgo: 0, status: 'PENDING_PAYMENT', checkInCount: 0 }
];

async function upsertDemoUser({ fullName, email, password, role }) {
  let user = await User.findOne({ email });
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    user = await User.create({
      fullName,
      email,
      password: passwordHash,
      role
    });
  }
  return user;
}

/** Idempotently seeds realistic organizer data: org, team, events, ticket tiers, bookings, and QR tickets. */
async function seedDemoCatalog() {
  validateEnv();
  await connectDB();

  const organizerUser = await upsertDemoUser({
    fullName: 'ReserveX Live Curator',
    email: 'demo-organizer@reservex.local',
    password: 'DemoOrganizer#2026',
    role: 'owner'
  });

  const staffUser = await upsertDemoUser({
    fullName: 'Aarav Gate Lead',
    email: 'gate-staff@reservex.local',
    password: 'GateStaff#2026',
    role: 'staff'
  });

  const customerUsers = [];
  for (const c of SEED_CUSTOMERS) {
    const cu = await upsertDemoUser({
      fullName: c.fullName,
      email: c.email,
      password: 'DemoCustomer#2026',
      role: 'customer'
    });
    customerUsers.push(cu);
  }

  let org = await Organization.findOne({ slug: 'reservex-live-events' });
  if (!org) {
    org = await Organization.create({
      name: 'ReserveX Live',
      slug: 'reservex-live-events',
      description: 'Verified flagship stages across concerts, festivals, comedy, sports, and arts.',
      createdBy: organizerUser._id,
      ownerCount: 1
    });
  }

  await Membership.findOneAndUpdate(
    { user: organizerUser._id, organization: org._id },
    { $setOnInsert: { user: organizerUser._id, organization: org._id, role: 'owner' } },
    { upsert: true, new: true }
  );

  await Membership.findOneAndUpdate(
    { user: staffUser._id, organization: org._id },
    { $setOnInsert: { user: staffUser._id, organization: org._id, role: 'staff' } },
    { upsert: true, new: true }
  );

  let createdEvents = 0;
  let syncedTiers = 0;
  const eventMap = {};
  const tierMap = {};

  for (const item of DEMO_CATALOG) {
    const startsAt = addDaysAtHour(item.startOffsetDays, item.startHour);
    const endsAt = new Date(startsAt.getTime() + item.durationHours * 3600000);

    let event = await Event.findOne({ organization: org._id, title: item.title });
    if (!event) {
      event = await Event.create({
        organization: org._id,
        title: item.title,
        description: item.description,
        venue: item.venue,
        startsAt,
        endsAt,
        status: item.status || 'published',
        createdBy: organizerUser._id
      });
      createdEvents += 1;
    }
    eventMap[item.title] = event;

    for (const tier of item.tiers) {
      let tierDoc = await TicketType.findOne({ event: event._id, name: tier.name });
      if (!tierDoc) {
        tierDoc = await TicketType.create({
          event: event._id,
          name: tier.name,
          description: tier.description,
          price: tier.price,
          currency: 'INR',
          totalCapacity: tier.totalCapacity,
          salesStartsAt: new Date(Date.now() - 86400000 * 14),
          salesEndsAt: startsAt,
          isActive: true
        });
        syncedTiers += 1;
      }
      tierMap[`${item.title}::${tier.name}`] = tierDoc;
    }
  }

  let createdBookings = 0;
  let createdTickets = 0;

  for (const bSpec of SEED_BOOKINGS) {
    const eventDoc = eventMap[bSpec.eventTitle];
    const tierDoc = tierMap[`${bSpec.eventTitle}::${bSpec.tierName}`];
    const customer = customerUsers[bSpec.customerIdx];
    if (!eventDoc || !tierDoc || !customer) continue;

    const existingBooking = await Booking.findOne({ bookingReference: bSpec.ref });
    if (existingBooking) continue;

    const createdDate = new Date(Date.now() - bSpec.daysAgo * 86400000);
    const holdExpiresAt =
      bSpec.status === 'PENDING_PAYMENT'
        ? new Date(Date.now() + 3600 * 1000)
        : createdDate;

    const subtotal = bSpec.qty * tierDoc.price;
    const booking = await Booking.create({
      bookingReference: bSpec.ref,
      user: customer._id,
      event: eventDoc._id,
      items: [
        {
          ticketType: tierDoc._id,
          name: tierDoc.name,
          quantity: bSpec.qty,
          pricePerUnit: tierDoc.price,
          subtotal
        }
      ],
      totalAmount: subtotal,
      currency: 'INR',
      status: bSpec.status,
      holdExpiresAt,
      paymentId: bSpec.status === 'CONFIRMED' ? `pay_demo_${bSpec.ref.toLowerCase()}` : null
    });

    // Backdate createdAt cleanly so the RevenueChart plots across multiple days
    await Booking.updateOne(
      { _id: booking._id },
      { $set: { createdAt: createdDate, updatedAt: createdDate } },
      { timestamps: false }
    );
    createdBookings += 1;

    if (bSpec.status === 'CONFIRMED') {
      await TicketType.updateOne(
        { _id: tierDoc._id },
        { $inc: { soldCount: bSpec.qty } }
      );

      // Issue up to 6 digital QR passes per demo booking for TicketsManage & CheckInScanner
      const passCount = Math.min(bSpec.qty, 6);
      for (let i = 1; i <= passCount; i += 1) {
        const ticketNumber = `${bSpec.ref}-T${String(i).padStart(2, '0')}`;
        const isUsed = i <= bSpec.checkInCount;
        await Ticket.create({
          ticketNumber,
          booking: booking._id,
          event: eventDoc._id,
          ticketType: tierDoc._id,
          tierName: tierDoc.name,
          customer: customer._id,
          customerName: customer.fullName,
          customerEmail: customer.email,
          qrToken: generateSignedQrToken(ticketNumber, eventDoc._id, booking._id),
          status: isUsed ? 'USED' : 'VALID',
          usedAt: isUsed ? new Date(createdDate.getTime() + 3600000) : null,
          checkedInBy: isUsed ? staffUser._id : null
        });
        createdTickets += 1;
      }
    } else if (bSpec.status === 'PENDING_PAYMENT') {
      await TicketType.updateOne(
        { _id: tierDoc._id },
        { $inc: { reservedCount: bSpec.qty } }
      );
    }
  }

  console.log(
    `[seed] ReserveX demo catalog ready (org="${org.name}", createdEvents=${createdEvents}, createdTiers=${syncedTiers}, createdBookings=${createdBookings}, createdTickets=${createdTickets})`
  );
}

seedDemoCatalog()
  .catch((err) => {
    console.error('[seed] Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
