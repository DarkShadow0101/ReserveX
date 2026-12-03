const EARTH_RADIUS_KM = 6371;

export const CITY_COORDINATES = [
  { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Goa', lat: 15.4909, lng: 73.8278 },
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { name: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  { name: 'Kochi', lat: 9.9312, lng: 76.2673 },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462 },
  { name: 'Indore', lat: 22.7196, lng: 75.8577 },
  { name: 'Bhopal', lat: 23.2599, lng: 77.4126 },
  { name: 'Nagpur', lat: 21.1458, lng: 79.0882 },
  { name: 'Surat', lat: 21.1702, lng: 72.8311 },
  { name: 'Udaipur', lat: 24.5854, lng: 73.7125 },
  { name: 'Thane', lat: 19.2183, lng: 72.9781 },
  { name: 'Navi Mumbai', lat: 19.033, lng: 73.0297 },
  { name: 'Noida', lat: 28.5355, lng: 77.391 },
  { name: 'Gurgaon', lat: 28.4595, lng: 77.0266 }
];

export const FEATURED_HUB_CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Goa', 'Hyderabad'];

export const RADIUS_OPTIONS = [
  { value: '', label: 'Any Distance' },
  { value: '25', label: 'Within 25 km' },
  { value: '50', label: 'Within 50 km' },
  { value: '100', label: 'Within 100 km' },
  { value: '250', label: 'Within 250 km' }
];

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function isValidCoordPair(lat, lng) {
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

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoordPair(lat1, lng1) || !isValidCoordPair(lat2, lng2)) {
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

export function resolveNearestCity(lat, lng, maxKm = 80) {
  if (!isValidCoordPair(lat, lng)) return null;
  let best = null;
  for (const city of CITY_COORDINATES) {
    const distanceKm = haversineDistanceKm(lat, lng, city.lat, city.lng);
    if (distanceKm !== null && distanceKm <= maxKm && (!best || distanceKm < best.distanceKm)) {
      best = { name: city.name, distanceKm };
    }
  }
  return best;
}

export function extractEventLatLng(event) {
  if (!event) return null;
  if (isValidCoordPair(Number(event.coordinates?.lat), Number(event.coordinates?.lng))) {
    return { lat: Number(event.coordinates.lat), lng: Number(event.coordinates.lng) };
  }
  const geoCoords = event.location?.coordinates;
  if (Array.isArray(geoCoords) && geoCoords.length === 2) {
    const lat = Number(geoCoords[1]);
    const lng = Number(geoCoords[0]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }
  return null;
}

export function formatDistanceLabel(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(Number(distanceKm))) {
    return null;
  }
  const d = Number(distanceKm);
  if (d < 1) {
    const meters = Math.max(100, Math.round(d * 1000));
    return `${meters} m away`;
  }
  if (d < 10) {
    return `${d.toFixed(1)} km away`;
  }
  return `${Math.round(d)} km away`;
}

export function getGoogleMapsUrl(event) {
  const coords = extractEventLatLng(event);
  if (coords) {
    return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
  }
  if (event?.venue) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`;
  }
  return null;
}
