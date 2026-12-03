const mongoose = require('mongoose');
const Event = require('../models/event.model');
const Organization = require('../models/organization.model');
const Membership = require('../models/membership.model');
const TicketType = require('../models/ticketType.model');
const Booking = require('../models/booking.model');
const Ticket = require('../models/ticket.model');
const Payment = require('../models/payment.model');
const paymentService = require('./payment.service');
const AppError = require('../utils/errors');
const {
  isValidCoordinates,
  haversineDistanceKm,
  toGeoJsonPoint,
  inferVenueCoordinates,
  resolveEventCoordinates,
  resolveNearestCity
} = require('../utils/geo');

const CATEGORY_KEYWORDS = {
  concerts: '\\b(?:concerts?|tour|live|arijit|diljit|acoustic|symphony|orchestra|band|music)\\b',
  festivals: '\\b(?:festivals?|sunburn|carnival|solstice|edm|rave|weekender|multi-stage)\\b',
  comedy: '\\b(?:comedy|standup|stand-up|laughter|improv|comic|open mic)\\b',
  sports: '\\b(?:sports?|cricket|football|marathon|league|cup|match|stadium|derby)\\b',
  workshops: '\\b(?:workshops?|summit|conference|hackathon|bootcamp|seminar|talks?|session)\\b',
  arts: '\\b(?:art|arts|exhibition|theatre|theater|gallery|museum|play|cultural|culture)\\b'
};

/** Escapes user-supplied regex metacharacters for safe MongoDB pattern queries. */
function escapeRegex(value) {
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildLocationRegex(location) {
  const normalized = location.trim().toLowerCase();
  if (normalized === 'bengaluru' || normalized === 'bangalore') {
    return new RegExp('bengaluru|bangalore', 'i');
  }
  return new RegExp(escapeRegex(location), 'i');
}

function buildCategoryClause(category) {
  const normalized = category.trim().toLowerCase();
  const pattern = CATEGORY_KEYWORDS[normalized] || escapeRegex(category);
  const regex = new RegExp(pattern, 'i');
  return { $or: [{ title: regex }, { description: regex }] };
}

function buildDateWindow(windowKey) {
  const now = new Date();
  if (windowKey === 'weekend') {
    const day = now.getDay(); // 0 Sun .. 6 Sat
    let rangeStart = now;
    if (day >= 1 && day <= 4) {
      rangeStart = new Date(now);
      rangeStart.setDate(now.getDate() + (5 - day));
      rangeStart.setHours(0, 0, 0, 0);
    }
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    const rangeEnd = new Date(now);
    rangeEnd.setDate(now.getDate() + daysUntilSunday);
    rangeEnd.setHours(23, 59, 59, 999);
    return { $gte: rangeStart, $lte: rangeEnd };
  }
  if (windowKey === 'month') {
    return { $gte: now, $lte: new Date(now.getTime() + 30 * 86400000) };
  }
  return null;
}

// Helper to verify that an organizer has permission to manage an event
async function verifyEventOrganizerAccess(eventId, userId, allowedRoles = ['owner', 'staff']) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Invalid event ID', 400);
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const membership = await Membership.findOne({
    user: userId,
    organization: event.organization
  });

  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new AppError('Forbidden: You do not have permission to manage this event', 403);
  }

  return { event, membership };
}

/** Resolves explicit GeoJSON Point from API payload (returns null when cleared, undefined when omitted). */
function resolveInputGeoLocation(data) {
  if (!data || typeof data !== 'object') return undefined;

  if (data.latitude === null || data.longitude === null || data.coordinates === null) {
    return null;
  }

  if (data.latitude !== undefined && data.longitude !== undefined) {
    return toGeoJsonPoint(data.latitude, data.longitude);
  }

  if (data.coordinates && data.coordinates.lat !== undefined && data.coordinates.lng !== undefined) {
    return toGeoJsonPoint(data.coordinates.lat, data.coordinates.lng);
  }

  return undefined;
}

/** Attaches active ticket tiers cleanly to an array of plain event objects. */
async function attachTicketTypesToEvents(eventObjects) {
  if (!Array.isArray(eventObjects) || eventObjects.length === 0) {
    return [];
  }

  const eventIds = eventObjects.map((e) => e._id);
  const ticketTypes = await TicketType.find({
    event: { $in: eventIds },
    isActive: true
  })
    .select('event name price currency totalCapacity reservedCount soldCount isActive')
    .sort({ price: 1 })
    .lean();

  const ticketMap = new Map();
  for (const tier of ticketTypes) {
    const key = String(tier.event);
    if (!ticketMap.has(key)) ticketMap.set(key, []);
    ticketMap.get(key).push(tier);
  }

  return eventObjects.map((ev) => ({
    ...ev,
    ticketTypes: ticketMap.get(String(ev._id)) || []
  }));
}

// 1. Create a draft event under an organization
async function createEvent(orgId, userId, data) {
  const organization = await Organization.findById(orgId);
  if (!organization || !organization.isActive) {
    throw new AppError('Organization not found or inactive', 404);
  }

  const startsAt = new Date(data.startsAt);
  const endsAt = new Date(data.endsAt);

  if (endsAt <= startsAt) {
    throw new AppError('Event end date must be after start date', 400);
  }

  const explicitGeo = resolveInputGeoLocation(data);
  const inferred = explicitGeo === undefined ? inferVenueCoordinates(data.venue) : null;
  const locationGeo =
    explicitGeo && explicitGeo !== null
      ? explicitGeo
      : inferred
      ? toGeoJsonPoint(inferred.lat, inferred.lng)
      : undefined;

  const eventPayload = {
    organization: orgId,
    title: data.title,
    description: data.description || '',
    venue: data.venue || '',
    startsAt,
    endsAt,
    status: 'draft',
    createdBy: userId
  };

  if (locationGeo) {
    eventPayload.location = locationGeo;
  }

  const event = await Event.create(eventPayload);

  return event;
}

// 2. List all events under an organization (for organizers)
async function getEventsByOrganization(orgId, query = {}) {
  const filter = { organization: orgId };

  if (query.status) {
    filter.status = query.status;
  }

  const events = await Event.find(filter).sort({ startsAt: 1 });
  return events;
}

// 3. Public event discovery (published events only, with optional geo proximity & distance sort)
async function getPublicEvents({
  search,
  organizationId,
  location,
  date,
  category,
  lat,
  lng,
  radiusKm,
  sort,
  page = 1,
  limit = 20
} = {}) {
  const hasLatParam = lat !== undefined && lat !== null && String(lat).trim() !== '';
  const hasLngParam = lng !== undefined && lng !== null && String(lng).trim() !== '';
  let userLat = null;
  let userLng = null;

  if (hasLatParam || hasLngParam) {
    if (!hasLatParam || !hasLngParam) {
      throw new AppError('Both lat and lng query parameters are required together', 400);
    }
    userLat = Number(lat);
    userLng = Number(lng);
    if (!isValidCoordinates(userLat, userLng)) {
      throw new AppError('Invalid latitude or longitude coordinates', 400);
    }
  }

  let maxRadiusKm = null;
  if (radiusKm !== undefined && radiusKm !== null && String(radiusKm).trim() !== '') {
    maxRadiusKm = Number(radiusKm);
    if (!Number.isFinite(maxRadiusKm) || maxRadiusKm <= 0) {
      throw new AppError('radiusKm must be a positive number', 400);
    }
  }

  const filter = { status: 'published' };
  const andClauses = [];

  // Only show events from active organizations
  const activeOrgIds = await Organization.find({ isActive: true }).distinct('_id');
  if (organizationId) {
    if (!mongoose.Types.ObjectId.isValid(organizationId)) {
      throw new AppError('Invalid organization ID', 400);
    }
    const isActiveOrg = activeOrgIds.some((id) => id.toString() === organizationId.toString());
    filter.organization = isActiveOrg ? organizationId : null;
  } else {
    filter.organization = { $in: activeOrgIds };
  }

  const locationStr = typeof location === 'string' ? location.trim() : '';
  const dateStr = typeof date === 'string' ? date.trim() : '';
  const searchStr = typeof search === 'string' ? search.trim() : '';
  const categoryStr = typeof category === 'string' ? category.trim() : '';

  if (locationStr) {
    filter.venue = buildLocationRegex(locationStr);
  }

  if (dateStr) {
    const dateRange = buildDateWindow(dateStr.toLowerCase());
    if (dateRange) {
      filter.startsAt = dateRange;
    }
  }

  if (searchStr) {
    const searchRegex = new RegExp(escapeRegex(searchStr), 'i');
    andClauses.push({
      $or: [{ title: searchRegex }, { venue: searchRegex }, { description: searchRegex }]
    });
  }

  if (categoryStr) {
    andClauses.push(buildCategoryClause(categoryStr));
  }

  if (andClauses.length === 1) {
    Object.assign(filter, andClauses[0]);
  } else if (andClauses.length > 1) {
    filter.$and = andClauses;
  }

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;
  const requestedSort = typeof sort === 'string' ? sort.trim().toLowerCase() : '';

  if (userLat !== null && userLng !== null) {
    const rawCandidates = await Event.find(filter)
      .populate('organization', 'name slug')
      .sort({ startsAt: 1 });

    const enriched = rawCandidates.map((doc) => {
      const obj = doc.toObject();
      const coords = resolveEventCoordinates(obj);
      const distanceKm = coords
        ? haversineDistanceKm(userLat, userLng, coords.lat, coords.lng)
        : null;
      return {
        ...obj,
        ...(coords ? { coordinates: { lat: coords.lat, lng: coords.lng } } : {}),
        distanceKm
      };
    });

    const filteredByRadius =
      maxRadiusKm !== null
        ? enriched.filter((ev) => ev.distanceKm !== null && ev.distanceKm <= maxRadiusKm)
        : enriched;

    const effectiveSort = requestedSort || 'nearest';
    if (effectiveSort === 'title') {
      filteredByRadius.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (effectiveSort === 'latest') {
      filteredByRadius.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (effectiveSort === 'soonest') {
      filteredByRadius.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
    } else {
      filteredByRadius.sort((a, b) => {
        const aHas = a.distanceKm !== null;
        const bHas = b.distanceKm !== null;
        if (aHas !== bHas) return aHas ? -1 : 1;
        if (aHas && bHas && a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        return new Date(a.startsAt || 0) - new Date(b.startsAt || 0);
      });
    }

    const total = filteredByRadius.length;
    const pagedSlice = filteredByRadius.slice(skip, skip + parsedLimit);
    const events = await attachTicketTypesToEvents(pagedSlice);
    const nearestCity = resolveNearestCity(userLat, userLng);

    return {
      events,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: Math.ceil(total / parsedLimit) || 1
      },
      meta: {
        userLocation: {
          lat: userLat,
          lng: userLng,
          nearestCity: nearestCity?.name || null
        },
        radiusKm: maxRadiusKm,
        sort: effectiveSort
      }
    };
  }

  const dbSort =
    requestedSort === 'latest'
      ? { createdAt: -1 }
      : requestedSort === 'title'
      ? { title: 1 }
      : { startsAt: 1 };

  const [rawEvents, total] = await Promise.all([
    Event.find(filter)
      .populate('organization', 'name slug')
      .sort(dbSort)
      .skip(skip)
      .limit(parsedLimit),
    Event.countDocuments(filter)
  ]);

  const plainEvents = rawEvents.map((doc) => {
    const obj = doc.toObject();
    const coords = resolveEventCoordinates(obj);
    return coords ? { ...obj, coordinates: { lat: coords.lat, lng: coords.lng } } : obj;
  });

  const events = await attachTicketTypesToEvents(plainEvents);

  return {
    events,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
}

// 4. Public single event details (must be published)
async function getPublicEventById(eventId) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Invalid event ID', 400);
  }

  const event = await Event.findOne({
    _id: eventId,
    status: 'published'
  }).populate('organization', 'name slug description isActive');

  if (!event || !event.organization || !event.organization.isActive) {
    throw new AppError('Event not found or not published', 404);
  }

  const obj = event.toObject();
  const coords = resolveEventCoordinates(obj);
  return coords ? { ...obj, coordinates: { lat: coords.lat, lng: coords.lng } } : obj;
}

// 5. Organizer event details (draft, published, cancelled)
async function getEventForOrganizer(eventId, userId) {
  const { event, membership } = await verifyEventOrganizerAccess(eventId, userId, ['owner', 'staff']);
  await event.populate('organization', 'name slug description');
  return { event, myRole: membership.role };
}

// 6. Update event details
async function updateEvent(eventId, userId, updateData) {
  const { event } = await verifyEventOrganizerAccess(eventId, userId, ['owner', 'staff']);

  if (event.status === 'cancelled') {
    throw new AppError('Cannot update a cancelled event', 400);
  }
  if (event.status === 'completed') {
    throw new AppError('Cannot update a completed event', 400);
  }

  const newStartsAt = updateData.startsAt ? new Date(updateData.startsAt) : event.startsAt;
  const newEndsAt = updateData.endsAt ? new Date(updateData.endsAt) : event.endsAt;

  if (newEndsAt <= newStartsAt) {
    throw new AppError('Event end date must be after start date', 400);
  }

  if (updateData.title !== undefined) event.title = updateData.title;
  if (updateData.description !== undefined) event.description = updateData.description;
  if (updateData.venue !== undefined) event.venue = updateData.venue;
  if (updateData.startsAt !== undefined) event.startsAt = newStartsAt;
  if (updateData.endsAt !== undefined) event.endsAt = newEndsAt;

  const explicitGeo = resolveInputGeoLocation(updateData);
  if (explicitGeo !== undefined) {
    event.location = explicitGeo === null ? undefined : explicitGeo;
  } else if (updateData.venue !== undefined) {
    const inferred = inferVenueCoordinates(updateData.venue);
    if (inferred) {
      event.location = toGeoJsonPoint(inferred.lat, inferred.lng);
    }
  }

  await event.save();
  return event;
}

// 7. Publish event (transitions status from 'draft' to 'published')
async function publishEvent(eventId, userId) {
  const { event } = await verifyEventOrganizerAccess(eventId, userId, ['owner', 'staff']);

  if (event.status === 'published') {
    return event;
  }

  if (event.status === 'cancelled' || event.status === 'completed') {
    throw new AppError(`Cannot publish a ${event.status} event`, 400);
  }

  event.status = 'published';
  await event.save();
  return event;
}

// 8. Cancel event (cascades to pending holds, paid bookings, issued tickets, and refunds)
async function cancelEvent(eventId, userId) {
  const { event } = await verifyEventOrganizerAccess(eventId, userId, ['owner', 'staff']);

  if (event.status === 'cancelled') {
    return event;
  }

  if (event.status === 'completed' || new Date(event.endsAt) < new Date()) {
    throw new AppError('Cannot cancel an event that has already completed', 400);
  }

  const session = await mongoose.startSession();
  let cancelledEvent;
  let paidBookingIds = [];

  try {
    await session.withTransaction(async () => {
      const updated = await Event.findOneAndUpdate(
        { _id: eventId, status: { $ne: 'cancelled' } },
        { $set: { status: 'cancelled' } },
        { session, returnDocument: 'after' }
      );
      if (!updated) {
        cancelledEvent = await Event.findById(eventId).session(session);
        return;
      }
      cancelledEvent = updated;

      // Deactivate all ticket tiers for this event
      await TicketType.updateMany(
        { event: eventId },
        { $set: { isActive: false } },
        { session }
      );

      // Cancel active pending holds and release their reserved inventory
      const pendingBookings = await Booking.find({
        event: eventId,
        status: 'PENDING_PAYMENT'
      }).session(session);

      for (const pending of pendingBookings) {
        const claimedPending = await Booking.findOneAndUpdate(
          { _id: pending._id, status: 'PENDING_PAYMENT' },
          { $set: { status: 'CANCELLED' } },
          { session }
        );
        if (!claimedPending) continue;

        for (const item of claimedPending.items) {
          await TicketType.findOneAndUpdate(
            { _id: item.ticketType, reservedCount: { $gte: item.quantity } },
            { $inc: { reservedCount: -item.quantity } },
            { session }
          );
        }

        await Payment.updateMany(
          { booking: claimedPending._id, status: 'CREATED' },
          { $set: { status: 'CANCELLED', failureReason: 'Event cancelled by organizer' } },
          { session }
        );
      }

      // Transition paid bookings to REFUND_PENDING and invalidate unused tickets
      const confirmedBookings = await Booking.find({
        event: eventId,
        status: 'CONFIRMED'
      })
        .select('_id')
        .session(session);

      paidBookingIds = confirmedBookings.map((b) => b._id);

      if (paidBookingIds.length > 0) {
        await Booking.updateMany(
          { _id: { $in: paidBookingIds }, status: 'CONFIRMED' },
          { $set: { status: 'REFUND_PENDING' } },
          { session }
        );
      }

      await Ticket.updateMany(
        { event: eventId, status: 'VALID' },
        { $set: { status: 'CANCELLED' } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  // Trigger refunds post-commit (stays REFUND_PENDING for retry if gateway is unreachable)
  if (paidBookingIds.length > 0) {
    await paymentService.processRefundsForBookings(paidBookingIds, 'event_cancelled');
  }

  return cancelledEvent;
}

module.exports = {
  createEvent,
  getEventsByOrganization,
  getPublicEvents,
  getPublicEventById,
  getEventForOrganizer,
  updateEvent,
  publishEvent,
  cancelEvent
};
