import React from 'react';
import { Property } from '../../types';
import { Navigation, Map as MapIcon } from 'lucide-react';
import {
  hasValidCoords,
  googleMapsPlaceUrl,
  googleMapsDirectionsUrl,
  formatAddress,
} from '../../utils/maps';

type MapActionsVariant = 'full' | 'compact' | 'icon';

interface MapActionsProps {
  property: Property;
  variant?: MapActionsVariant;
  className?: string;
}

/**
 * Google Maps deep links for a property. Rendered as real anchors so long-press
 * and middle-click behave normally, and stopPropagation keeps a tap from also
 * triggering the surrounding card's own click handler.
 */
export const MapActions: React.FC<MapActionsProps> = ({
  property,
  variant = 'full',
  className = '',
}) => {
  const coords = property.location?.coordinates;

  // No trustworthy coordinates means no link at all.
  if (!hasValidCoords(coords)) return null;

  const address = formatAddress(property);
  const placeUrl = googleMapsPlaceUrl(coords);
  const directionsUrl = googleMapsDirectionsUrl(coords);
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  if (variant === 'icon') {
    return (
      <a
        href={placeUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={stop}
        aria-label={`View ${property.title} on Google Maps`}
        title="View on Google Maps"
        className={`inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors ${className}`}
      >
        <MapIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[11px] font-semibold">Map</span>
      </a>
    );
  }

  if (variant === 'compact') {
    return (
      <a
        href={directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={stop}
        aria-label={`Get directions to ${property.title} in Google Maps`}
        className={`px-3 py-1 rounded-xl bg-white dark:bg-slate-800 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors shadow-sm ${className}`}
      >
        <Navigation className="w-3 h-3" />
        <span>Directions</span>
      </a>
    );
  }

  // Both former buttons opened Google Maps for the same pin, so this is one action.
  return (
    <a
      href={directionsUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={stop}
      aria-label={`Get directions to ${address} in Google Maps`}
      className={`w-full px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-md ${className}`}
    >
      <Navigation className="w-4 h-4" />
      <span>Get directions in Google Maps</span>
    </a>
  );
};
