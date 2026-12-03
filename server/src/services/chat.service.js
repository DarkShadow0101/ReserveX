const { GoogleGenAI } = require('@google/genai');
const eventService = require('./event.service');
const bookingService = require('./booking.service');
const ticketService = require('./ticket.service');
const { isValidCoordinates } = require('../utils/geo');

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
const MAX_TOOL_ROUNDS = 3;

const CITY_TERMS = [
  { keyword: 'bengaluru', value: 'Bengaluru' },
  { keyword: 'bangalore', value: 'Bengaluru' },
  { keyword: 'mumbai', value: 'Mumbai' },
  { keyword: 'delhi', value: 'Delhi' },
  { keyword: 'pune', value: 'Pune' },
  { keyword: 'goa', value: 'Goa' },
  { keyword: 'hyderabad', value: 'Hyderabad' }
];

const CATEGORY_TERMS = [
  { pattern: /\b(concerts?|music|singer|live show|band|arijit|diljit)\b/i, value: 'concerts' },
  { pattern: /\b(festivals?|edm|sunburn|carnival)\b/i, value: 'festivals' },
  { pattern: /\b(comedy|stand[\s-]?up|laugh|comic|improv)\b/i, value: 'comedy' },
  { pattern: /\b(sports?|cricket|football|derby|match|stadium)\b/i, value: 'sports' },
  { pattern: /\b(workshops?|summit|conference|hackathon|tech|ai)\b/i, value: 'workshops' },
  { pattern: /\b(arts?|theatre|theater|exhibition|play|culture)\b/i, value: 'arts' }
];

const CONCIERGE_TOOLS = [
  {
    type: 'function',
    name: 'search_events',
    description:
      'Search published ReserveX events in MongoDB by keyword, city location, category, date window, or proximity to the user location.',
    parameters: {
      type: 'object',
      properties: {
        search: {
          type: 'string',
          description: 'Optional artist, title, or keyword search phrase'
        },
        location: {
          type: 'string',
          description: 'City name (e.g. Mumbai, Delhi, Bengaluru, Pune, Goa, Hyderabad)'
        },
        category: {
          type: 'string',
          enum: ['concerts', 'festivals', 'comedy', 'sports', 'workshops', 'arts'],
          description: 'Optional category filter'
        },
        date: {
          type: 'string',
          enum: ['weekend', 'month'],
          description: 'Optional date filter ("weekend" or "month")'
        },
        nearby: {
          type: 'boolean',
          description: 'Set true when searching events closest to the user current coordinates'
        },
        radiusKm: {
          type: 'number',
          description: 'Optional max distance radius in km when nearby is true'
        }
      }
    }
  },
  {
    type: 'function',
    name: 'get_my_status',
    description:
      'Fetch the currently authenticated customer recent bookings, active 10-minute payment holds, and issued ticket summaries without exposing QR tokens.',
    parameters: {
      type: 'object',
      properties: {}
    }
  }
];

function formatInrFromPaise(paise) {
  const num = Number(paise);
  if (!Number.isFinite(num)) return 'Price TBD';
  if (num === 0) return 'Free';
  return `₹${Math.round(num / 100).toLocaleString('en-IN')}`;
}

function summarizeEventCard(ev) {
  const activeTiers = (ev.ticketTypes || []).filter((t) => t.isActive !== false);
  const minPricePaise =
    activeTiers.length > 0 ? Math.min(...activeTiers.map((t) => Number(t.price || 0))) : null;
  const remainingSeats = activeTiers.reduce(
    (sum, t) => sum + Math.max(0, (t.totalCapacity || 0) - ((t.reservedCount || 0) + (t.soldCount || 0))),
    0
  );

  return {
    _id: String(ev._id),
    title: ev.title,
    venue: ev.venue || 'Venue TBD',
    startsAt: ev.startsAt,
    distanceKm: ev.distanceKm !== undefined ? ev.distanceKm : null,
    minPricePaise,
    minPriceFormatted: minPricePaise !== null ? formatInrFromPaise(minPricePaise) : 'View Tiers',
    availableSeats: activeTiers.length > 0 ? remainingSeats : null,
    ticketTypes: activeTiers.slice(0, 3)
  };
}

function addQuickLink(links, label, to) {
  if (!links.some((item) => item.to === to)) {
    links.push({ label, to });
  }
}

async function executeSearchEvents(args = {}, { userLocation, collectedEvents, quickLinks }) {
  const params = { limit: 4 };
  if (typeof args.search === 'string' && args.search.trim()) params.search = args.search.trim();
  if (typeof args.location === 'string' && args.location.trim()) params.location = args.location.trim();
  if (typeof args.category === 'string' && args.category.trim()) params.category = args.category.trim();
  if (typeof args.date === 'string' && args.date.trim()) params.date = args.date.trim();

  const wantsNearby =
    Boolean(args.nearby) &&
    userLocation &&
    isValidCoordinates(Number(userLocation.lat), Number(userLocation.lng));

  if (wantsNearby && !params.location) {
    params.lat = Number(userLocation.lat);
    params.lng = Number(userLocation.lng);
    params.sort = 'nearest';
    if (args.radiusKm !== undefined && Number(args.radiusKm) > 0) {
      params.radiusKm = Number(args.radiusKm);
    }
    addQuickLink(quickLinks, 'Explore Nearby Events', '/events?nearby=1&sort=nearest');
  }

  const { events, meta } = await eventService.getPublicEvents(params);
  const cards = (events || []).slice(0, 4).map(summarizeEventCard);

  for (const card of cards) {
    if (!collectedEvents.some((existing) => existing._id === card._id)) {
      collectedEvents.push(card);
    }
  }

  if (cards.length > 0 && quickLinks.length === 0) {
    const qs = new URLSearchParams();
    if (params.location) qs.set('location', params.location);
    if (params.category) qs.set('category', params.category);
    if (params.date) qs.set('date', params.date);
    addQuickLink(quickLinks, 'Browse Full Catalog', qs.toString() ? `/events?${qs.toString()}` : '/events');
  }

  return {
    totalFound: cards.length,
    nearbyApplied: wantsNearby,
    detectedCity: meta?.userLocation?.nearestCity || userLocation?.label || null,
    events: cards.map((c) => ({
      id: c._id,
      title: c.title,
      venue: c.venue,
      startsAt: c.startsAt,
      distanceKm: c.distanceKm,
      startingPrice: c.minPriceFormatted,
      availableSeats: c.availableSeats,
      path: `/events/${c._id}`
    }))
  };
}

async function executeGetMyStatus({ user, quickLinks }) {
  if (!user) {
    addQuickLink(quickLinks, 'Sign In', '/login');
    return {
      authenticated: false,
      message: 'Visitor is not signed in. Invite them to sign in to check bookings or QR passes.'
    };
  }

  const [{ bookings }, tickets] = await Promise.all([
    bookingService.getMyBookings(user._id, { page: 1, limit: 5 }),
    ticketService.getMyTickets(user._id)
  ]);

  if (bookings.length > 0) addQuickLink(quickLinks, 'My Bookings', '/my-bookings');
  if (tickets.length > 0) addQuickLink(quickLinks, 'My Tickets (QR Passes)', '/my-tickets');

  // Strictly omit cryptographic qrToken and private fields before passing data to LLM
  return {
    authenticated: true,
    userName: user.fullName || 'Attendee',
    recentBookings: bookings.map((b) => ({
      bookingReference: b.bookingReference,
      status: b.status,
      eventTitle: b.event?.title || 'Event',
      venue: b.event?.venue || '',
      totalAmount: formatInrFromPaise(b.totalAmount),
      holdExpiresAt: b.holdExpiresAt
    })),
    ticketSummary: {
      totalCount: tickets.length,
      validCount: tickets.filter((t) => t.status === 'VALID').length,
      usedCount: tickets.filter((t) => t.status === 'USED').length,
      tickets: tickets.slice(0, 5).map((t) => ({
        ticketNumber: t.ticketNumber,
        eventTitle: t.event?.title || 'Event',
        tierName: t.tierName,
        status: t.status
      }))
    }
  };
}

function buildSystemInstruction(user, userLocation) {
  const locationLine = userLocation
    ? `The user currently has location context active: ${userLocation.label || 'GPS coordinates'} (lat ${userLocation.lat}, lng ${userLocation.lng}). If they ask for events "near me" or nearby, set nearby=true in search_events.`
    : 'The user has not shared GPS/city location yet. If they ask for events near them, let them know they can click "Use My Location" in the Events Near You section or share their city name.';

  const authLine = user
    ? `The user is signed in as "${user.fullName || user.email}". You may call get_my_status when they ask about their bookings, active holds, or QR passes.`
    : 'The user is currently browsing as a guest (not logged in).';

  return [
    'You are the ReserveX Concierge — a helpful, concise, accurate assistant for the ReserveX event ticketing platform.',
    'Verified platform rules:',
    '- Ticket prices are in INR (formatted with ₹), stored on the server in integer paise.',
    '- Selecting seats creates a concurrency-safe 10-minute payment hold (PENDING_PAYMENT). Unpaid holds automatically expire after 10 minutes or can be cancelled in My Bookings / Checkout.',
    '- Payments run through Razorpay Checkout (plus Test/Sandbox completion in local development).',
    '- Confirmed bookings generate HMAC-SHA256 signed single-use QR entry passes inside My Tickets (valid once at gate check-in; duplicate scans return 409 Conflict).',
    '- Event organizers can manage org teams, create events, pin GPS coordinates, configure ticket tiers, and scan QR passes in Organizer Studio (/organizer).',
    locationLine,
    authLine,
    'Strict truthfulness rules:',
    '- NEVER invent events, ticket prices, dates, or booking statuses. Always call search_events or get_my_status before recommending events or quoting booking details.',
    '- Keep responses concise (2-5 short sentences or clean bullet points) because clickable event cards appear below your reply.'
  ].join('\n');
}

function extractReplyText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const chunks = [];
  for (const step of interaction?.steps || []) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && typeof block.text === 'string') {
          chunks.push(block.text);
        }
      }
    }
  }
  return chunks.join('\n').trim();
}

function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

async function generateFallbackReply({ message, user, userLocation }) {
  const lower = message.toLowerCase();
  const collectedEvents = [];
  const quickLinks = [];

  if (/\b(my tickets?|my bookings?|my pass(?:es)?|my holds?|my orders?|ticket status|booking status)\b/i.test(lower)) {
    const statusData = await executeGetMyStatus({ user, quickLinks });
    if (!statusData.authenticated) {
      return {
        reply:
          'You are currently browsing as a guest. Sign in first to view your active 10-minute booking holds and digital QR passes.',
        events: [],
        quickLinks,
        provider: 'fallback'
      };
    }

    const activeHold = statusData.recentBookings.find((b) => b.status === 'PENDING_PAYMENT');
    const summaryParts = [
      `Hi ${statusData.userName}! You have ${statusData.ticketSummary.validCount} active QR pass(es) (${statusData.ticketSummary.totalCount} total) and ${statusData.recentBookings.length} recent booking(s).`
    ];
    if (activeHold) {
      summaryParts.push(
        `Your hold ${activeHold.bookingReference} for "${activeHold.eventTitle}" (${activeHold.totalAmount}) is awaiting payment.`
      );
    }
    return {
      reply: summaryParts.join(' '),
      events: [],
      quickLinks,
      provider: 'fallback'
    };
  }

  if (/\b(how.*work|hold|expire|cancel|refund|qr|razorpay|pay|organizer|create event)\b/i.test(lower)) {
    if (/\borganizer|create event|scanner|check[\s-]?in\b/i.test(lower)) {
      addQuickLink(quickLinks, 'Open Organizer Studio', '/organizer');
      return {
        reply:
          'Organizers can create organizations, invite co-owners/staff, publish events with optional GPS pinning, set INR ticket tiers, and scan single-use QR passes inside Organizer Studio.',
        events: [],
        quickLinks,
        provider: 'fallback'
      };
    }
    if (/\bqr|pass|scan|ticket\b/i.test(lower)) {
      addQuickLink(quickLinks, 'Open My Tickets', '/my-tickets');
      return {
        reply:
          'Every confirmed booking issues HMAC-SHA256 signed single-use QR passes in My Tickets. At the gate, staff scan the QR once to admit (`VALID` → `USED`), blocking duplicate screenshots automatically.',
        events: [],
        quickLinks,
        provider: 'fallback'
      };
    }
    addQuickLink(quickLinks, 'View My Bookings', '/my-bookings');
    return {
      reply:
        'Selecting tickets creates an atomic 10-minute reservation hold (`PENDING_PAYMENT`) so seats cannot be oversold. You can finish payment via Razorpay Checkout, cancel early to release seats, or let unpaid holds auto-expire after 10 minutes.',
      events: [],
      quickLinks,
      provider: 'fallback'
    };
  }

  const matchedCity = CITY_TERMS.find((c) => lower.includes(c.keyword))?.value;
  const matchedCat = CATEGORY_TERMS.find((c) => c.pattern.test(lower))?.value;
  const matchedDate = /\bweekend\b/i.test(lower) ? 'weekend' : /\bmonth\b/i.test(lower) ? 'month' : undefined;
  const wantsNearby = /\b(near me|nearby|closest|around me|my location|near)\b/i.test(lower) && !matchedCity;

  if (wantsNearby && !userLocation) {
    addQuickLink(quickLinks, 'Explore Events Near Me', '/events?nearby=1');
    return {
      reply:
        'Share your location using "Use My Location" in Events Near You (or tap a city hub pill), or tell me a city like Mumbai, Bengaluru, Delhi, Pune, Goa, or Hyderabad so I can find live events!',
      events: [],
      quickLinks,
      provider: 'fallback'
    };
  }

  const searchResult = await executeSearchEvents(
    {
      location: matchedCity,
      category: matchedCat,
      date: matchedDate,
      nearby: wantsNearby
    },
    { userLocation, collectedEvents, quickLinks }
  );

  if (searchResult.events.length === 0) {
    addQuickLink(quickLinks, 'Browse All Events', '/events');
    return {
      reply:
        'I could not find published events matching that exact filter right now. Try broadening your city/category or browse the full catalog below.',
      events: [],
      quickLinks,
      provider: 'fallback'
    };
  }

  const contextLabel = wantsNearby
    ? `closest to ${userLocation.label || 'your location'}`
    : matchedCity
    ? `in ${matchedCity}`
    : matchedCat
    ? `in ${matchedCat}`
    : 'upcoming on ReserveX';

  return {
    reply: `Here ${searchResult.events.length === 1 ? 'is' : 'are'} ${searchResult.events.length} live event(s) ${contextLabel}. Click any card below to inspect ticket tiers and reserve seats:`,
    events: collectedEvents,
    quickLinks,
    provider: 'fallback'
  };
}

async function handleChatMessage({ message, history = [], userLocation = null, user = null, aiClient = null }) {
  const apiKey = getGeminiApiKey();

  if (!apiKey && !aiClient) {
    return generateFallbackReply({ message, user, userLocation });
  }

  const ai = aiClient || new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const systemInstruction = buildSystemInstruction(user, userLocation);

  const collectedEvents = [];
  const quickLinks = [];

  const conversationSteps = (history || []).slice(-8).map((turn) => ({
    type: turn.role === 'assistant' ? 'model_output' : 'user_input',
    content: [{ type: 'text', text: turn.text }]
  }));
  conversationSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: message }]
  });

  try {
    let response = await ai.interactions.create({
      model,
      system_instruction: systemInstruction,
      input: conversationSteps,
      tools: CONCIERGE_TOOLS,
      store: false
    });

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const steps = response?.steps || [];
      const functionCalls = steps.filter((s) => s.type === 'function_call');
      if (functionCalls.length === 0) {
        break;
      }

      conversationSteps.push(...steps);

      for (const call of functionCalls) {
        let toolOutput;
        try {
          if (call.name === 'search_events') {
            toolOutput = await executeSearchEvents(call.arguments || {}, {
              userLocation,
              collectedEvents,
              quickLinks
            });
          } else if (call.name === 'get_my_status') {
            toolOutput = await executeGetMyStatus({ user, quickLinks });
          } else {
            toolOutput = { error: `Unknown tool: ${call.name}` };
          }
        } catch (toolErr) {
          toolOutput = { error: toolErr.message || 'Tool execution failed' };
        }

        conversationSteps.push({
          type: 'function_result',
          name: call.name,
          call_id: call.id,
          result: JSON.stringify(toolOutput)
        });
      }

      response = await ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: conversationSteps,
        tools: CONCIERGE_TOOLS,
        store: false
      });
    }

    const reply = extractReplyText(response);
    if (!reply) {
      return generateFallbackReply({ message, user, userLocation });
    }

    return {
      reply,
      events: collectedEvents,
      quickLinks,
      provider: 'gemini'
    };
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[chat.service] Gemini request failed, using DB fallback:', err.message);
    }
    return generateFallbackReply({ message, user, userLocation });
  }
}

module.exports = {
  handleChatMessage,
  CONCIERGE_TOOLS,
  DEFAULT_GEMINI_MODEL
};
