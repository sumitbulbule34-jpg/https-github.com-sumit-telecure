const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Compute great-circle distance in kilometers between two lat/lng coordinates.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Sort candidates having { location: { lat, lng } } or { currentLocation: { lat, lng } }
 * by ascending distance from target { lat, lng }.
 */
export function sortByDistance(candidates, targetLat, targetLng, locationKey = 'location') {
  return candidates
    .map((item) => {
      const coords = item[locationKey] || {};
      const distanceKm = haversineKm(targetLat, targetLng, coords.lat, coords.lng);
      return { item, distanceKm };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
