const EARTH_RADIUS_KM = 6371;

// Specific venues/neighborhoods checked first so events inside the same metro show distinct distances
const VENUE_HUBS = [
  { name: 'BKC / Jio World, Mumbai', patterns: ['jio world', 'bkc', 'bandra kurla'], lat: 19.0654, lng: 72.8677 },
  { name: 'Lower Parel, Mumbai', patterns: ['lower parel', 'antisocial'], lat: 18.9946, lng: 72.8258 },
  { name: 'Andheri, Mumbai', patterns: ['football arena', 'andheri'], lat: 19.1288, lng: 72.8364 },
  { name: 'Vagator, Goa', patterns: ['vagator', 'hilltop'], lat: 15.603, lng: 73.7436 },
  { name: 'Indiranagar, Bengaluru', patterns: ['canvas laugh', 'indiranagar'], lat: 12.9784, lng: 77.6408 },
  { name: 'HITEC City, Hyderabad', patterns: ['hicc', 'novotel', 'hitec'], lat: 17.4726, lng: 78.3728 },
  { name: 'Mandi House, Delhi', patterns: ['kamani auditorium', 'mandi house'], lat: 28.6285, lng: 77.2323 }
];

const CITY_CENTERS = [
  { name: 'Mumbai', patterns: ['mumbai', 'bombay'], lat: 19.076, lng: 72.8777 },
  { name: 'Navi Mumbai', patterns: ['navi mumbai', 'vashi', 'dy patil'], lat: 19.033, lng: 73.0297 },
  { name: 'Thane', patterns: ['thane'], lat: 19.2183, lng: 72.9781 },
  { name: 'Pune', patterns: ['pune'], lat: 18.5204, lng: 73.8567 },
  { name: 'Bengaluru', patterns: ['bengaluru', 'bangalore'], lat: 12.9716, lng: 77.5946 },
  { name: 'Delhi', patterns: ['new delhi', 'delhi', 'delhi ncr'], lat: 28.6139, lng: 77.209 },
  { name: 'Noida', patterns: ['noida'], lat: 28.5355, lng: 77.391 },
  { name: 'Gurgaon', patterns: ['gurgaon', 'gurugram'], lat: 28.4595, lng: 77.0266 },
  { name: 'Goa', patterns: ['goa', 'panaji'], lat: 15.4909, lng: 73.8278 },
  { name: 'Hyderabad', patterns: ['hyderabad'], lat: 17.385, lng: 78.4867 },
  { name: 'Chennai', patterns: ['chennai'], lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', patterns: ['kolkata', 'calcutta'], lat: 22.5726, lng: 88.3639 },
  { name: 'Ahmedabad', patterns: ['ahmedabad'], lat: 23.0225, lng: 72.5714 },
  { name: 'Jaipur', patterns: ['jaipur'], lat: 26.9124, lng: 75.7873 },
  { name: 'Chandigarh', patterns: ['chandigarh'], lat: 30.7333, lng: 76.7794 },
  { name: 'Kochi', patterns: ['kochi', 'cochin'], lat: 9.9312, lng: 76.2673 },
  { name: 'Lucknow', patterns: ['lucknow'], lat: 26.8467, lng: 80.9462 },
  { name: 'Indore', patterns: ['indore'], lat: 22.7196, lng: 75.8577 },
  { name: 'Bhopal', patterns: ['bhopal'], lat: 23.2599, lng: 77.4126 },
  { name: 'Nagpur', patterns: ['nagpur'], lat: 21.1458, lng: 79.0882 },
  { name: 'Surat', patterns: ['surat'], lat: 21.1702, lng: 72.8311 },
  { name: 'Udaipur', patterns: ['udaipur'], lat: 24.5854, lng: 73.7125 },
  { name: 'Coimbatore', patterns: ['coimbatore'], lat: 11.0168, lng: 76.9558 },
  { name: 'Vadodara', patterns: ['vadodara'], lat: 22.3072, lng: 73.1812 },
  { name: 'Guwahati', patterns: ['guwahati'], lat: 26.1445, lng: 91.7362 },
  { name: 'Visakhapatnam', patterns: ['visakhapatnam', 'vizag'], lat: 17.6868, lng: 83.2185 },
  { name: 'Patna', patterns: ['patna'], lat: 25.5941, lng: 85.1376 },
  { name: 'Bhubaneswar', patterns: ['bhubaneswar'], lat: 20.2961, lng: 85.8245 }
];

function isValidCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers, rounded to 1 decimal place.
 */
function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoordinates(lat1, lng1) || !isValidCoordinates(lat2, lng2)) {
    return null;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

function toGeoJsonPoint(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoordinates(numLat, numLng)) {
    return null;
  }
  return {
    type: 'Point',
    coordinates: [numLng, numLat]
  };
}

function fromGeoJsonPoint(geo) {
  if (!geo || !Array.isArray(geo.coordinates) || geo.coordinates.length !== 2) {
    return null;
  }
  const [lng, lat] = geo.coordinates;
  if (!isValidCoordinates(Number(lat), Number(lng))) {
    return null;
  }
  return { lat: Number(lat), lng: Number(lng) };
}

function matchPatternList(textLower, entries) {
  for (const entry of entries) {
    for (const pattern of entry.patterns) {
      const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(textLower)) {
        return { lat: entry.lat, lng: entry.lng, label: entry.name, inferred: true };
      }
    }
  }
  return null;
}

function inferVenueCoordinates(venue) {
  if (typeof venue !== 'string' || !venue.trim()) {
    return null;
  }
  const lower = venue.trim().toLowerCase();
  return matchPatternList(lower, VENUE_HUBS) || matchPatternList(lower, CITY_CENTERS);
}

function resolveEventCoordinates(eventDoc) {
  const explicit = fromGeoJsonPoint(eventDoc?.location);
  if (explicit) {
    return { ...explicit, inferred: false };
  }
  return inferVenueCoordinates(eventDoc?.venue);
}

function resolveNearestCity(lat, lng, maxKm = 80) {
  if (!isValidCoordinates(lat, lng)) return null;
  let best = null;
  for (const city of CITY_CENTERS) {
    const dist = haversineDistanceKm(lat, lng, city.lat, city.lng);
    if (dist !== null && dist <= maxKm && (!best || dist < best.distanceKm)) {
      best = { name: city.name, distanceKm: dist };
    }
  }
  return best;
}

module.exports = {
  CITY_CENTERS,
  isValidCoordinates,
  haversineDistanceKm,
  toGeoJsonPoint,
  fromGeoJsonPoint,
  inferVenueCoordinates,
  resolveEventCoordinates,
  resolveNearestCity
};
