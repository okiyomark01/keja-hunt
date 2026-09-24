import React, { useState, useMemo } from 'react';
import { Property } from '../../types';
import { MapPin, Layers, ShieldCheck, Eye, Navigation } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MapActions } from './MapActions';
import {
  computeBounds,
  projectToPercent,
  hasValidCoords,
  googleMapsDirectionsUrl,
} from '../../utils/maps';

interface InteractiveMapProps {
  properties: Property[];
  onSelectProperty?: (propertyId: string) => void;
  height?: string;
  selectedArea?: string;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  properties,
  onSelectProperty,
  height = 'h-[500px]',
  selectedArea
}) => {
  const [activePropertyId, setActivePropertyId] = useState<string | null>(
    properties[0]?.id || null
  );
  const [mapType, setMapType] = useState<'streets' | 'satellite'>('streets');

  const activeProperty = properties.find(p => p.id === activePropertyId) || properties[0];

  // Bounding box over every mappable property, so pin placement reflects real
  // relative geography instead of position in the array.
  const bounds = useMemo(() => computeBounds(properties), [properties]);

  const activeCoords = activeProperty?.location?.coordinates;
  const mapDirectionsUrl = hasValidCoords(activeCoords)
    ? googleMapsDirectionsUrl(activeCoords)
    : null;

  return (
    <div className={`relative w-full ${height} rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xl group transition-all`}>
      {/* Stylised backdrop. This is decoration, not survey data — the real
          location lives behind the Google Maps links. */}
      <div className={`absolute inset-0 transition-all duration-500 ${
        mapType === 'satellite'
          ? 'bg-slate-900 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]'
          : 'bg-emerald-950/5 dark:bg-slate-950 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]'
      }`}>
        <svg className="absolute inset-0 w-full h-full opacity-20 dark:opacity-30 stroke-emerald-600/40 dark:stroke-emerald-400/20 fill-none" strokeWidth="2">
          <path d="M 0,150 Q 300,120 600,200 T 1200,180" strokeWidth="4" />
          <path d="M 100,0 Q 200,300 250,600 T 300,900" strokeWidth="3" />
          <path d="M 400,0 Q 450,250 550,600 T 700,900" strokeWidth="3" />
          <path d="M 0,350 Q 400,320 800,400 T 1400,380" strokeWidth="4" className="stroke-amber-500/40" />
          <circle cx="450" cy="280" r="120" strokeDasharray="4 4" />
          <circle cx="750" cy="180" r="90" strokeDasharray="4 4" />
        </svg>
      </div>

      {/* Whole map surface opens directions to the highlighted property. */}
      {mapDirectionsUrl && (
        <a
          href={mapDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open directions to ${activeProperty.title} in Google Maps`}
          className="absolute inset-0 z-10 cursor-pointer"
        >
          <span className="absolute inset-0 flex items-center justify-center px-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-slate-900/10 dark:bg-slate-950/30">
            <span className="max-w-full px-4 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 shadow-xl border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2 text-center">
              <Navigation className="w-3.5 h-3.5" />
              Open in Google Maps for directions
            </span>
          </span>
        </a>
      )}

      {/* Map style toggle */}
      <div className="absolute top-4 right-4 z-30 flex flex-col gap-2">
        <button
          onClick={() => setMapType(prev => (prev === 'streets' ? 'satellite' : 'streets'))}
          className="p-2.5 rounded-2xl glass-card text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 text-xs font-medium"
        >
          <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span className="hidden sm:inline capitalize">{mapType} View</span>
        </button>
      </div>

      {/* Map Badge Indicator */}
      <div className="absolute top-4 left-4 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full glass-card text-xs font-semibold text-emerald-700 dark:text-emerald-300 shadow-sm">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
        <span>Location Overview ({properties.length} Verified)</span>
      </div>

      {/* Price pins, positioned from real coordinates */}
      <div className="absolute inset-0 z-20 pointer-events-none">
        {properties.map((prop) => {
          const coords = prop.location?.coordinates;
          if (!bounds || !hasValidCoords(coords)) return null;

          const { top, left } = projectToPercent(coords, bounds);
          const isSelected = prop.id === activePropertyId;

          // A centred label runs off a narrow map, so pins near an edge hang
          // inwards from their coordinate instead of straddling it.
          const edgeShift =
            left < 18 ? 'translate-x-0' : left > 82 ? '-translate-x-full' : '-translate-x-1/2';

          return (
            <div
              key={prop.id}
              style={{ top: `${top}%`, left: `${left}%` }}
              className={`absolute pointer-events-auto ${edgeShift} -translate-y-1/2 transition-all duration-300`}
            >
              <button
                onClick={() => {
                  setActivePropertyId(prop.id);
                  if (onSelectProperty) onSelectProperty(prop.id);
                }}
                className={`group/pin flex items-center gap-1.5 px-3 py-1.5 rounded-full shadow-lg transition-all duration-300 ${
                  isSelected
                    ? 'bg-emerald-600 text-white scale-110 z-30 ring-4 ring-emerald-500/30'
                    : 'bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white hover:scale-105 border border-slate-200/80 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                <MapPin className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`} />
                <span className="text-xs font-bold whitespace-nowrap">
                  KSh {(prop.priceKsh / 1000).toFixed(0)}k
                </span>
                {prop.verified && (
                  <ShieldCheck className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-300' : 'text-emerald-500'}`} />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Property Card Hover Overlay */}
      <AnimatePresence>
        {activeProperty && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            key={activeProperty.id}
            className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-40 pointer-events-auto"
          >
            <div className="rounded-2xl glass-card p-3 border border-emerald-500/30 shadow-2xl bg-white/95 dark:bg-slate-900/95 flex gap-3 sm:gap-3.5 items-center">
              <div className="relative w-16 h-16 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0">
                <img
                  loading="lazy"
                  decoding="async"
                  src={activeProperty.images[0]}
                  alt={activeProperty.title}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-emerald-700/90 text-white text-[10px] font-bold">
                  {activeProperty.type}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{activeProperty.location.area}, {activeProperty.location.county}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {activeProperty.title}
                </h4>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeProperty.bedrooms === 0 ? 'Studio' : `${activeProperty.bedrooms} Bed`} • {activeProperty.waterSupply}
                </div>
                {/* Wraps rather than overflowing the card once the popup narrows on phones */}
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                    KSh {activeProperty.priceKsh.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">/mo</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <MapActions property={activeProperty} variant="compact" />
                    <button
                      onClick={() => onSelectProperty && onSelectProperty(activeProperty.id)}
                      className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors shadow-sm"
                    >
                      <span>Details</span>
                      <Eye className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
