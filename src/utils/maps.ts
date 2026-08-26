import { Property } from '../types';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * Smallest span (in degrees) a bounding box is allowed to have. Without this a
 * cluster of units on the same street would be stretched across the whole map,
 * turning metres of real separation into a misleading sprawl.
 */
const MIN_SPAN_DEGREES = 0.02;

/** Fraction of the map box kept clear at the edges so pins are never clipped. */
const EDGE_PADDING = 0.12;

/**
 * Guards against absent or placeholder coordinates. `0,0` is a real point in the
 * Gulf of Guinea, so a property that lost its coordinates must not produce a
 * link at all rather than sending a tenant into the Atlantic.
 */
export const hasValidCoords = (coords?: Coordinates | null): coords is Coordinates => {
  if (!coords) return false;
  const { lat, lng } = coords;
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};

const formatCoords = ({ lat, lng }: Coordinates): string => `${lat},${lng}`;

/**
 * Opens Google Maps centred on a dropped pin at the exact coordinates.
 * Uses the keyless Google Maps URLs API.
 */
export const googleMapsPlaceUrl = (coords: Coordinates): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatCoords(coords))}`;

/**
 * Opens turn-by-turn directions to the property. `origin` is deliberately
 * omitted so Google routes from the tenant's current location, and on mobile
 * this hands off to the native Google Maps app.
 */
export const googleMapsDirectionsUrl = (
  coords: Coordinates,
  travelMode: 'driving' | 'walking' | 'transit' = 'driving'
): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    formatCoords(coords)
  )}&travelmode=${travelMode}`;

/**
 * Directions from the property to a nearby landmark. Landmarks carry no
 * coordinates of their own, so the destination is a text query qualified with
 * the area and county to keep Google from matching a same-named place
 * elsewhere in the country.
 */
export const googleMapsLandmarkUrl = (
  coords: Coordinates,
  landmarkName: string,
  area: string,
  county: string
): string => {
  const destination = [landmarkName, area, county].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    formatCoords(coords)
  )}&destination=${encodeURIComponent(destination)}`;
};

/** Human-readable one-line address used as link text and aria labels. */
export const formatAddress = (property: Property): string =>
  [property.location.street, property.location.area, property.location.county]
    .filter(Boolean)
    .join(', ');

/**
 * Bounding box covering every property with valid coordinates, widened to at
 * least MIN_SPAN_DEGREES on both axes. Returns null when nothing is mappable.
 */
export const computeBounds = (properties: Property[]): MapBounds | null => {
  const points = properties
    .map(p => p.location?.coordinates)
    .filter(hasValidCoords);

  if (points.length === 0) return null;

  const lats = points.map(p => p.lat);
  const lngs = points.map(p => p.lng);

  let minLat = Math.min(...lats);
  let maxLat = Math.max(...lats);
  let minLng = Math.min(...lngs);
  let maxLng = Math.max(...lngs);

  // A single property — or several at one address — collapses the box to a
  // point. Expanding around the centre keeps the projection well-defined and
  // renders the pin dead centre instead of dividing by zero.
  const latSpan = maxLat - minLat;
  if (latSpan < MIN_SPAN_DEGREES) {
    const centre = (minLat + maxLat) / 2;
    minLat = centre - MIN_SPAN_DEGREES / 2;
    maxLat = centre + MIN_SPAN_DEGREES / 2;
  }

  const lngSpan = maxLng - minLng;
  if (lngSpan < MIN_SPAN_DEGREES) {
    const centre = (minLng + maxLng) / 2;
    minLng = centre - MIN_SPAN_DEGREES / 2;
    maxLng = centre + MIN_SPAN_DEGREES / 2;
  }

  return { minLat, maxLat, minLng, maxLng };
};

/**
 * Projects a coordinate into percentage offsets within the map box.
 *
 * Latitude is inverted on the way out: north is a higher latitude but a *lower*
 * CSS `top`, so a naive mapping would flip the map upside down.
 */
export const projectToPercent = (
  coords: Coordinates,
  bounds: MapBounds
): { top: number; left: number } => {
  const latRange = bounds.maxLat - bounds.minLat;
  const lngRange = bounds.maxLng - bounds.minLng;

  const normalisedX = lngRange === 0 ? 0.5 : (coords.lng - bounds.minLng) / lngRange;
  const normalisedY = latRange === 0 ? 0.5 : (coords.lat - bounds.minLat) / latRange;

  const usable = 1 - EDGE_PADDING * 2;

  return {
    left: (EDGE_PADDING + normalisedX * usable) * 100,
    top: (EDGE_PADDING + (1 - normalisedY) * usable) * 100,
  };
};
