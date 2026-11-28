const mongoose = require('mongoose');
const TicketType = require('../models/ticketType.model');
const Event = require('../models/event.model');
const Membership = require('../models/membership.model');
const AppError = require('../utils/errors');

// Helper to verify that the requesting user is an owner or staff of the event's organization
async function verifyEventOrganizerAccess(eventId, userId) {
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

  if (!membership || !['owner', 'staff'].includes(membership.role)) {
    throw new AppError('Forbidden: You do not have permission to manage this event', 403);
  }

  return { event, membership };
}

// Helper to verify organizer access directly from a ticketTypeId
async function verifyTicketTypeOrganizerAccess(ticketTypeId, userId) {
  if (!mongoose.Types.ObjectId.isValid(ticketTypeId)) {
    throw new AppError('Invalid ticket type ID', 400);
  }

  const ticketType = await TicketType.findById(ticketTypeId);
  if (!ticketType) {
    throw new AppError('Ticket tier not found', 404);
  }

  const { event, membership } = await verifyEventOrganizerAccess(ticketType.event, userId);
  return { ticketType, event, membership };
}

// 1. Create a ticket tier for an event
async function createTicketType(eventId, userId, data) {
  const { event } = await verifyEventOrganizerAccess(eventId, userId);

  if (event.status === 'cancelled') {
    throw new AppError('Cannot add ticket tiers to a cancelled event', 400);
  }
  if (event.status === 'completed') {
    throw new AppError('Cannot add ticket tiers to a completed event', 400);
  }

  const ticketType = await TicketType.create({
    event: eventId,
    name: data.name,
    description: data.description || '',
    price: data.price,
    totalCapacity: data.totalCapacity,
    salesStartsAt: data.salesStartsAt ? new Date(data.salesStartsAt) : undefined,
    salesEndsAt: data.salesEndsAt ? new Date(data.salesEndsAt) : undefined,
    isActive: true
  });

  return ticketType;
}

// 2. Get ticket types for an event
async function getTicketTypesForEvent(eventId, isOrganizer = false) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Invalid event ID', 400);
  }

  const filter = { event: eventId };

  if (!isOrganizer) {
    const event = await Event.findOne({ _id: eventId, status: 'published' });
    if (!event) {
      throw new AppError('Event not found or not published', 404);
    }
    filter.isActive = true;
  }

  const ticketTypes = await TicketType.find(filter).sort({ price: 1, createdAt: 1 });
  return ticketTypes;
}

// 3. Update a ticket tier (with atomic capacity guardrail)
async function updateTicketType(ticketTypeId, userId, updateData) {
  const { ticketType, event } = await verifyTicketTypeOrganizerAccess(ticketTypeId, userId);

  if (event.status === 'cancelled' || event.status === 'completed') {
    throw new AppError(`Cannot modify ticket tiers of a ${event.status} event`, 400);
  }

  const updates = {};
  if (updateData.name !== undefined) updates.name = updateData.name;
  if (updateData.description !== undefined) updates.description = updateData.description;
  if (updateData.price !== undefined) updates.price = updateData.price;
  if (updateData.salesStartsAt !== undefined) {
    updates.salesStartsAt = updateData.salesStartsAt ? new Date(updateData.salesStartsAt) : undefined;
  }
  if (updateData.salesEndsAt !== undefined) {
    updates.salesEndsAt = updateData.salesEndsAt ? new Date(updateData.salesEndsAt) : undefined;
  }

  if (updateData.totalCapacity !== undefined) {
    updates.totalCapacity = updateData.totalCapacity;

    // Atomic conditional update: only reduce capacity if new totalCapacity >= reservedCount + soldCount
    const updated = await TicketType.findOneAndUpdate(
      {
        _id: ticketTypeId,
        $expr: {
          $gte: [updateData.totalCapacity, { $add: ['$reservedCount', '$soldCount'] }]
        }
      },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updated) {
      const latest = await TicketType.findById(ticketTypeId);
      const committedCount = latest.reservedCount + latest.soldCount;
      throw new AppError(
        `Cannot reduce total capacity to ${updateData.totalCapacity}. There are already ${committedCount} tickets committed (${latest.reservedCount} reserved, ${latest.soldCount} sold).`,
        400
      );
    }

    return updated;
  }

  Object.assign(ticketType, updates);
  await ticketType.save();
  return ticketType;
}

// 4. Toggle active/inactive status of a ticket tier
async function toggleTicketTypeStatus(ticketTypeId, userId) {
  const { ticketType, event } = await verifyTicketTypeOrganizerAccess(ticketTypeId, userId);

  if (event.status === 'cancelled' || event.status === 'completed') {
    throw new AppError(`Cannot toggle ticket tiers of a ${event.status} event`, 400);
  }

  ticketType.isActive = !ticketType.isActive;
  await ticketType.save();

  return ticketType;
}

module.exports = {
  createTicketType,
  getTicketTypesForEvent,
  updateTicketType,
  toggleTicketTypeStatus
};
