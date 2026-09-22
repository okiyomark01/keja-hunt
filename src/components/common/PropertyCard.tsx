import React, { useState } from 'react';
import { Property } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  Heart, MapPin, ShieldCheck, ChevronLeft, ChevronRight, Bed, Bath, Flame,
  Phone, MessageSquare, Lock, Navigation, Layers, Maximize2, Car,
  Droplets, Wifi, Dumbbell, Trees, Shield, Zap, Sparkles, type LucideIcon
} from 'lucide-react';
import { isHotActive } from '../../utils/hotListing';
import { useSwipe } from '../../utils/useSwipe';
import { slideVariants, slideTransition } from '../../utils/carouselMotion';
import { imageSrcSet, IMAGE_SIZES, MAX_WIDTH } from '../../utils/images';
import { motion, AnimatePresence } from 'motion/react';

interface PropertyCardProps {
  property: Property;
  compact?: boolean;
  /**
   * Position in the grid. Only the first few cards are above the fold, and
   * those load eagerly — everything below waits until the visitor scrolls
   * near it, so a 30-listing page no longer opens 30 connections at once.
   */
  index?: number;
}

/** 1 → 1st, 2 → 2nd, 3 → 3rd, 11 → 11th. */
const ordinal = (n: number): string => {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]}`;
};

/** '+254 712 345 678' → '0712 345 678', the form Kenyan tenants read. */
const toLocalPhone = (phone: string): string => phone.replace(/^\+254\s*/, '0').trim();

/** Landmark distances are authored as '400 meters (5 min walk)' — drop the aside. */
const shortDistance = (distance: string): string => distance.split('(')[0].trim();

/**
 * Amenity chips carry an icon where the wording makes one obvious, and a
 * generic sparkle otherwise. Ordered — first match wins.
 */
const AMENITY_ICONS: { match: RegExp; Icon: LucideIcon }[] = [
  { match: /park/i, Icon: Car },
  { match: /water|borehole|tank/i, Icon: Droplets },
  { match: /wifi|internet|fibre|fiber/i, Icon: Wifi },
  { match: /gym|fitness/i, Icon: Dumbbell },
  { match: /garden|tree|green|balcony/i, Icon: Trees },
  { match: /cctv|guard|security|gated/i, Icon: Shield },
  { match: /generator|power|electric|solar/i, Icon: Zap },
  { match: /lift|elevator|floor/i, Icon: Layers },
];

const amenityIcon = (label: string): LucideIcon =>
  AMENITY_ICONS.find(({ match }) => match.test(label))?.Icon ?? Sparkles;

export const PropertyCard: React.FC<PropertyCardProps> = ({ property, compact = false, index = 0 }) => {
  const { isSaved, toggleSaveProperty, navigateToProperty, setActivePage, isLoggedIn, addToast, startOrOpenChat } = useApp();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const saved = isSaved(property.id);
  const imageCount = property.images.length;

  const [direction, setDirection] = useState(1);

  /**
   * Whether this card's gallery has ever been moved.
   *
   * The slide animation needs AnimatePresence and a motion.img, and those cost
   * a motion instance per card — sixty of them on a full listings page, all
   * mounted to animate a transition most visitors never trigger. Until the
   * first swipe or arrow press there is nothing to animate, so the first
   * image renders as a plain <img> and the animated gallery is swapped in on
   * demand. The markup and classes are identical, so the swap is invisible.
   */
  const [galleryLive, setGalleryLive] = useState(false);

  // The gallery stops at both ends rather than looping, so reaching the last
  // image is unambiguous — you have to go back the way you came.
  const atFirst = currentImageIndex === 0;
  const atLast = currentImageIndex === imageCount - 1;

  const showNext = () => {
    setGalleryLive(true);
    setDirection(1);
    setCurrentImageIndex(prev => Math.min(prev + 1, imageCount - 1));
  };
  const showPrev = () => {
    setGalleryLive(true);
    setDirection(-1);
    setCurrentImageIndex(prev => Math.max(prev - 1, 0));
  };

  const { handlers: swipeHandlers, swiped } = useSwipe(showNext, showPrev);

  const nextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    showNext();
  };

  const prevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    showPrev();
  };

  const nearestLandmark = property.location.nearbyLandmarks?.[0];

  const specs = [
    {
      Icon: Bed,
      label: property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bed${property.bedrooms === 1 ? '' : 's'}`
    },
    { Icon: Bath, label: `${property.bathrooms} Bath${property.bathrooms === 1 ? '' : 's'}` },
    { Icon: Maximize2, label: `${property.squareMeters} m²` },
    {
      Icon: Layers,
      label: property.houseDetails.floorNumber
        ? `${ordinal(property.houseDetails.floorNumber)} Floor`
        : 'Ground'
    },
  ];

  // Parking leads because it is the amenity renters filter on hardest, then
  // whatever the listing itself claims. Only two fit; the rest become a count.
  const amenityLabels = [
    ...(property.houseDetails.parkingSpaces > 0 ? ['Parking'] : []),
    ...property.amenities,
  ];
  const visibleAmenities = amenityLabels.slice(0, 2);
  const hiddenAmenityCount = amenityLabels.length - visibleAmenities.length;

  const caretakerRole = property.managedBy === 'Landlord Directly' ? 'Landlord' : 'Caretaker';

  // The full number stays behind the login wall. Logged-out visitors see the
  // shape of a number and a lock, never the digits.
  const requireLogin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActivePage('login');
    addToast(
      'Login Required',
      `Please register or log in to see ${property.caretaker.name}'s full number and get in touch.`,
      'info'
    );
  };

  return (
    // @container: the card sits in a 1-, 2- or 3-across grid, so its internals
    // key off the card's own width rather than the viewport's.
    // The lift used to be `whileHover` on a motion.div. That mounted a motion
    // instance per card — sixty of them on a full listings page — to drive an
    // effect a phone cannot even trigger, since there is no hover on touch.
    // The CSS transform below is identical on a desktop and free on a phone.
    //
    // `content-visibility` lets the browser skip layout and paint for cards
    // that are off screen, which is most of them on a one-column phone layout.
    // `contain-intrinsic-size` supplies the height it would have had, so the
    // scrollbar does not lurch as cards are skipped and rendered.
    <div
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 520px' }}
      className="@container group rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-800 shadow-lg hover:shadow-2xl hover:border-emerald-500/40 motion-safe:hover:-translate-y-1.5 transition-all duration-250 flex flex-col h-full bg-white dark:bg-slate-900 cursor-pointer"
      onClick={() => {
        // Browsers still fire a click after a touch drag; ignore it so swiping
        // the gallery does not navigate away.
        if (swiped.current) {
          swiped.current = false;
          return;
        }
        navigateToProperty(property.id);
      }}
    >
      {/* Image Container with Carousel */}
      <div className="relative aspect-[3/2] sm:aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 touch-pan-y" {...swipeHandlers}>
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
          {galleryLive ? (
            <AnimatePresence initial={false} custom={direction}>
              <motion.img
                key={currentImageIndex}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
                src={property.images[currentImageIndex]}
                srcSet={imageSrcSet(property.images[currentImageIndex], MAX_WIDTH.card)}
                sizes={IMAGE_SIZES.card}
                alt={property.title}
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover"
                draggable={false}
              />
            </AnimatePresence>
          ) : (
            <img
              src={property.images[currentImageIndex]}
              srcSet={imageSrcSet(property.images[currentImageIndex], MAX_WIDTH.card)}
              sizes={IMAGE_SIZES.card}
              alt={property.title}
              /* The first row is above the fold on every breakpoint and is what
                 the visitor is waiting on; the rest of the grid can wait for a
                 scroll. Only index 0 gets `high` priority — promoting more
                 would just put them back in contention with each other. */
              loading={index < 3 ? 'eager' : 'lazy'}
              fetchPriority={index === 0 ? 'high' : 'auto'}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />
          )}
        </div>

        {/* Keeps the price tag and photo counter legible over bright rooms */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-slate-950/45 to-transparent pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-start justify-between gap-2 z-10 pointer-events-none">
          <div className="flex items-center gap-2 flex-wrap">
            {property.verified && (
              <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-full bg-white dark:bg-slate-900 sm:bg-white/95 sm:dark:bg-slate-900/95 sm:backdrop-blur-md text-emerald-700 dark:text-emerald-400 text-[9px] sm:text-[11px] font-extrabold tracking-wide flex items-center gap-1 sm:gap-1.5 shadow-md">
                <ShieldCheck className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400" />
                <span>VERIFIED</span>
              </span>
            )}
            {isHotActive(property) && (
              <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-full bg-white dark:bg-slate-900 sm:bg-white/95 sm:dark:bg-slate-900/95 sm:backdrop-blur-md text-rose-600 dark:text-rose-400 text-[9px] sm:text-[11px] font-extrabold tracking-wide flex items-center gap-1 sm:gap-1.5 shadow-md">
                <Flame className="w-3 h-3 sm:w-4 sm:h-4 text-rose-500" />
                <span>HOT</span>
              </span>
            )}
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleSaveProperty(property.id);
            }}
            title={saved ? 'Remove from favourites' : 'Save to favourites'}
            aria-label={saved ? 'Remove from favourites' : 'Save to favourites'}
            className="pointer-events-auto shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white dark:bg-slate-900 shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          >
            <Heart
              className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                saved ? 'text-rose-500 fill-current' : 'text-slate-900 dark:text-white'
              }`}
            />
          </button>
        </div>

        {/* Carousel Navigation Arrows */}
        {imageCount > 1 && (
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 flex justify-between items-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
            <button
              onClick={prevImage}
              disabled={atFirst}
              aria-label="Previous image"
              className={`p-1.5 sm:p-2 rounded-full bg-white text-slate-900 shadow-md transition-all pointer-events-auto sm:bg-white/90 sm:backdrop-blur-sm ${
                atFirst ? 'opacity-0 pointer-events-none' : 'hover:bg-white'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={nextImage}
              disabled={atLast}
              aria-label="Next image"
              className={`p-1.5 sm:p-2 rounded-full bg-white text-slate-900 shadow-md transition-all pointer-events-auto sm:bg-white/90 sm:backdrop-blur-sm ${
                atLast ? 'opacity-0 pointer-events-none' : 'hover:bg-white'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        )}

        {/* Price */}
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-10 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 sm:bg-white/95 sm:dark:bg-slate-900/95 sm:backdrop-blur-md text-slate-900 dark:text-white shadow-lg">
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">KSh </span>
          <span className="text-sm sm:text-base font-extrabold tracking-tight">{property.priceKsh.toLocaleString()}</span>
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400"> / month</span>
        </div>

        {/* Photo Counter */}
        {imageCount > 1 && (
          <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-900/90 sm:bg-slate-900/70 sm:backdrop-blur-md text-white text-[10px] sm:text-xs font-semibold flex items-center shadow-lg pointer-events-none">
            <span>{currentImageIndex + 1} / {imageCount}</span>
          </div>
        )}
      </div>

      {/* Card Content Details */}
      <div className="p-3 sm:p-3.5 flex-1 flex flex-col gap-1">
        {/* Location & nearest landmark */}
        <div className="flex flex-col gap-0.5 @md:flex-row @md:items-center @md:justify-between @md:gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {property.location.area}, {property.location.county}
            </span>
          </div>
          {nearestLandmark && (
            <div className="flex items-center gap-1.5 min-w-0 shrink text-slate-500 dark:text-slate-400">
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] @md:text-xs truncate">
                {shortDistance(nearestLandmark.distance)} to {nearestLandmark.name}
              </span>
            </div>
          )}
        </div>

        {/* Title */}
        <h3 className="text-base @md:text-lg font-extrabold text-slate-900 dark:text-white leading-tight line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
          {property.title}
        </h3>

        {/* Specs */}
        {/* One row at every width — stacking these was the single biggest
            source of dead height. Dividers appear once the card is wide. */}
        <div className="flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800 pt-1.5 mt-0.5">
          {specs.map(({ Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-1 min-w-0 @md:flex-1 @md:justify-center @md:border-l @md:border-slate-200 @md:dark:border-slate-800 @md:first:border-l-0"
            >
              <Icon className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[11px] @md:text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">{label}</span>
            </div>
          ))}
        </div>

        {/* Amenities. No pills: these are facts about the house, and a filled
            chip on each read as a control. The wider gap carries the separation
            the background used to. */}
        {amenityLabels.length > 0 && (
          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
            {visibleAmenities.map(label => {
              const Icon = amenityIcon(label);
              return (
                <span
                  key={label}
                  className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 min-w-0"
                >
                  <Icon className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span className="truncate">{label}</span>
                </span>
              );
            })}
            {hiddenAmenityCount > 0 && (
              <span
                title={amenityLabels.slice(2).join(', ')}
                className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"
              >
                +{hiddenAmenityCount} more
              </span>
            )}
          </div>
        )}

        {/* Footer: Caretaker & Action */}
        {/* One row, always: the caretaker on the left and the action on the
            right. Stacking them pushed the text block taller than the photo. */}
        <div className="mt-auto pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={property.caretaker.avatar}
              srcSet={imageSrcSet(property.caretaker.avatar, MAX_WIDTH.thumb)}
              sizes={IMAGE_SIZES.avatar}
              alt={property.caretaker.name}
              loading="lazy"
              decoding="async"
              width={36}
              height={36}
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {property.caretaker.name}
              </div>
              {/* Role and number share a line — two stacked rows made the card
                  taller than the photo it sits under. */}
              <div className="flex items-center gap-1.5 text-xs min-w-0">
                {/* A narrow card cannot fit role and number side by side: the
                    role clips to "Care…" and pushes the number under the
                    button. Below @sm the number gets the line to itself. */}
                <span className="hidden @sm:flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate">
                  {property.caretaker.verified && (
                    <ShieldCheck className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="truncate">
                    <span className="hidden @md:inline">
                      {property.caretaker.verified ? 'Verified ' : ''}
                    </span>
                    {caretakerRole}
                  </span>
                </span>
                <span className="hidden @sm:inline text-slate-300 dark:text-slate-700 shrink-0">•</span>
                {isLoggedIn ? (
                  <a
                    href={`tel:${property.caretaker.phone}`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1 min-w-0 font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <Phone className="w-3 h-3 shrink-0" />
                    <span className="truncate">{toLocalPhone(property.caretaker.phone)}</span>
                  </a>
                ) : (
                  <button
                    onClick={requireLogin}
                    title="Log in to see the full number"
                    className="flex items-center gap-1 min-w-0 font-bold text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    <Lock className="w-3 h-3 shrink-0" />
                    <span className="truncate">07XX XXX XXX</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={(e) => {
              if (!isLoggedIn) {
                requireLogin(e);
                return;
              }
              e.stopPropagation();
              // Opens the thread for this person about this building, rather
              // than dropping the tenant into a generic inbox.
              startOrOpenChat(
                property.managedBy === 'Landlord Directly'
                  ? {
                      id: property.landlord.id,
                      name: property.landlord.name,
                      role: 'landlord',
                      avatar: property.landlord.avatar,
                      phone: property.landlord.phone,
                      propertyId: property.id,
                      propertyTitle: property.title,
                    }
                  : {
                      id: property.caretaker.id,
                      name: property.caretaker.name,
                      role: 'caretaker',
                      avatar: property.caretaker.avatar,
                      phone: property.caretaker.phone,
                      propertyId: property.id,
                      propertyTitle: property.title,
                    }
              );
            }}
            className="shrink-0 px-3 @md:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all"
          >
            {isLoggedIn ? <MessageSquare className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-amber-300" />}
            {/* The role only fits once the card is wide. Below that the button
                gives its width back to the number, which must never clip. */}
            <span>Contact</span>
          </button>
        </div>
      </div>
    </div>
  );
};
