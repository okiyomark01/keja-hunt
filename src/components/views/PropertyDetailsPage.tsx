import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyCard } from '../common/PropertyCard';
import { BackBar } from '../common/BackBar';
import {
  MapPin, ShieldCheck, Heart, Share2, Phone, MessageSquare,
  CheckCircle2, Play, Clock,
  Bed, Building2, ChevronLeft, ChevronRight, X, Lock,
  Navigation, Flag
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MapActions } from '../common/MapActions';
import { ShareSheet } from '../common/ShareSheet';
import { propertyShareUrl } from '../../utils/share';
import { hasValidCoords, formatAddress, googleMapsLandmarkUrl } from '../../utils/maps';
import { imageSrcSet, IMAGE_SIZES, MAX_WIDTH } from '../../utils/images';
import { useSwipe } from '../../utils/useSwipe';
import { slideVariants, slideTransition } from '../../utils/carouselMotion';
import { ReportUserModal, type ReportTarget } from '../common/ReportUserModal';

export const PropertyDetailsPage: React.FC = () => {
  const {
    selectedProperty,
    isSaved,
    toggleSaveProperty,
    setActivePage,
    addToast,
    isLoggedIn,
    properties,
    startOrOpenChat
  } = useApp();

  const property = selectedProperty || properties[0];

  /**
   * Who the viewer is reporting, or null.
   *
   * The target is the real account uid off the building — `landlordId` /
   * `caretakerIds` — never the display-only `landlord.id`, which on seeded
   * mock data is not an account at all. Where those are missing the link does
   * not render: a report filed against an id nobody holds is a complaint the
   * admin can never act on.
   */
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  // Gallery state
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const galleryCount = property?.images?.length ?? 0;
  const [galleryDirection, setGalleryDirection] = useState(1);

  // The gallery stops at both ends rather than looping, so reaching the last
  // image is unambiguous — you have to go back the way you came.
  const atFirstImage = activeImageIndex === 0;
  const atLastImage = activeImageIndex === galleryCount - 1;

  const showNextImage = () => {
    setGalleryDirection(1);
    setActiveImageIndex(prev => Math.min(prev + 1, galleryCount - 1));
  };
  const showPrevImage = () => {
    setGalleryDirection(-1);
    setActiveImageIndex(prev => Math.max(prev - 1, 0));
  };

  const { handlers: gallerySwipe } = useSwipe(showNextImage, showPrevImage);

  // The thumbnail column is a quarter of the gallery width and as tall as the
  // main image, which fits two 4:3 tiles stacked. Past that, pack them tighter
  // rather than letting the column scroll: two per row holds up to eight,
  // three per row beyond. Full-width class names so Tailwind emits them.
  const thumbnailColumnClass =
    galleryCount <= 2 ? 'md:grid-cols-1' : galleryCount <= 8 ? 'md:grid-cols-2' : 'md:grid-cols-3';
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [isFullscreenGalleryOpen, setIsFullscreenGalleryOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const saved = isSaved(property.id);

  // Rooms in this unit. Authored data wins; otherwise build the list from the
  // unit's own fields so it never claims a room the listing has not recorded.
  const isStudio = property.bedrooms === 0;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const unitRooms = property.unitLayout ?? [
    isStudio ? 'Open-plan studio living area' : plural(property.bedrooms, 'bedroom'),
    ...(isStudio ? [] : ['Living & dining area']),
    isStudio ? 'Kitchenette' : 'Fitted kitchen',
    plural(property.bathrooms, 'bathroom'),
    ...(property.amenities.includes('Balcony') ? ['Balcony'] : []),
  ];

  const unitFacts = [
    { label: 'Floor area', value: `${property.squareMeters} m²` },
    {
      label: 'Floor',
      value: property.houseDetails.floorNumber
        ? `${property.houseDetails.floorNumber} of ${property.houseDetails.totalFloors ?? '—'}`
        : 'Ground'
    },
    { label: 'Furnishing', value: property.houseDetails.furnishing },
    {
      label: 'Parking',
      value: property.houseDetails.parkingSpaces > 0
        ? plural(property.houseDetails.parkingSpaces, 'space')
        : 'None'
    },
    { label: 'Electricity', value: property.electricityMeter },
    { label: 'Pets', value: property.houseDetails.petsAllowed ? 'Allowed' : 'Not allowed' },
    { label: 'Available from', value: property.houseDetails.availableFrom },
  ];

  // The share sheet is offered first rather than the OS share dialog: it names
  // the networks explicitly and works over plain http, where navigator.share
  // is not available at all.
  const shareUrl = propertyShareUrl(property.id);
  const shareText =
    `${property.title} — KSh ${property.priceKsh.toLocaleString()}/month in ` +
    `${property.location.area}, ${property.location.county}. Found on keja-hunt:`;

  // Houses in the same area first, topped up from elsewhere. When nothing in
  // the area matches, the heading has to say so rather than promising the area.
  /**
   * Tapping anywhere off the player closes it again, so the page does not keep
   * a video open behind whatever the reader moved on to. Pause first — a
   * removed <video> element goes on playing its audio in some browsers.
   */
  const videoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isVideoOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      if (videoRef.current?.contains(e.target as Node)) return;
      videoRef.current?.querySelector('video')?.pause();
      setIsVideoOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isVideoOpen]);

  /** A stored clip plays inline; a YouTube or Vimeo link has to be framed. */
  const isEmbeddedVideo = /youtube\.com|youtu\.be|vimeo\.com/.test(property.videoTourUrl || '');

  const similarInArea = properties.filter(
    p => p.id !== property.id && p.location.area === property.location.area
  );
  const similarProperties = similarInArea.concat(
    properties.filter(p => p.id !== property.id && p.location.area !== property.location.area)
  ).slice(0, 3);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-5 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Top Breadcrumb & Back */}
        <div className="flex items-center justify-between gap-3">
          {/* One way out, and it is the listings.
              A second bar back to the signed-in role's own portal used to sit
              beside this one. It was answering a real question — an account
              that reached a details page from its dashboard had no route back
              — but two stacked "Back to…" rows read as a choice about where
              you came from, which is not a thing a visitor should have to
              answer. The portal is in the account dropdown, which is where
              somebody already looks for it. */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
            <BackBar to="property_list" />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsShareOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isShareOpen}
              className="p-2.5 rounded-2xl glass-card text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 text-xs font-bold shadow-sm"
            >
              <Share2 className="w-4 h-4 text-emerald-600" />
              <span>Share</span>
            </button>
            <button
              onClick={() => toggleSaveProperty(property.id)}
              className={`p-2.5 rounded-2xl glass-card transition-colors flex items-center gap-1.5 text-xs font-bold shadow-sm ${
                saved ? 'bg-rose-500 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              <span>{saved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Title Header */}
        <div className="space-y-1.5 sm:space-y-2">
          {/* Status badges only — building name and water supply read as facts below the title */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {property.verified && (
              <span className="px-2 py-0.5 sm:px-3 sm:py-1 rounded-full bg-emerald-600 text-white text-[10px] sm:text-xs font-bold flex items-center gap-1 shadow-sm">
                <ShieldCheck className="w-3 h-3 sm:w-4 sm:h-4 text-amber-300" />
                <span className="sm:hidden">VERIFIED</span>
                <span className="hidden sm:inline">VERIFIED LANDLORD &amp; CARETAKER</span>
              </span>
            )}
            <span className="px-2 py-0.5 sm:px-3 sm:py-1 rounded-full bg-rose-600 text-white text-[10px] sm:text-xs font-extrabold shadow-sm">
              ONLY {property.availableUnitsCount || 2} UNITS LEFT
            </span>
          </div>

          <h1 className="text-xl sm:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
            {property.title}
          </h1>

          <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-1 sm:gap-x-4 text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
              <span>{property.location.street}, {property.location.area}, {property.location.county}</span>
            </span>
            {property.buildingName && (
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
                <span>{property.buildingName}</span>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true">💧</span>
              <span>{property.waterSupply}</span>
            </span>
          </div>
        </div>

        {/* Gallery Display */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Main Image */}
          <div className="md:col-span-3 relative aspect-[3/2] sm:aspect-[16/9] rounded-3xl overflow-hidden glass-card border border-slate-200/80 dark:border-slate-800 group touch-pan-y" {...gallerySwipe}>
            <div
              className="absolute inset-0 transition-transform duration-500 group-hover:scale-102 cursor-pointer"
              onClick={() => setIsFullscreenGalleryOpen(true)}
            >
              <AnimatePresence initial={false} custom={galleryDirection}>
                <motion.img
                  key={activeImageIndex}
                  custom={galleryDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={slideTransition}
                  src={property.images[activeImageIndex]}
                  srcSet={imageSrcSet(property.images[activeImageIndex], MAX_WIDTH.hero)}
                  sizes={IMAGE_SIZES.hero}
                  alt={property.title}
                  /* The gallery is the reason the visitor opened this page —
                     it is the one image on the site worth contending for
                     bandwidth ahead of everything else. */
                  fetchPriority="high"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                  draggable={false}
                />
              </AnimatePresence>
            </div>

            {/* Prev / Next Scroll Navigation Buttons */}
            {property.images.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={atFirstImage}
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevImage();
                  }}
                  className={`absolute left-3 top-1/2 -translate-y-1/2 p-2.5 sm:p-3 rounded-full bg-slate-950/75 text-white backdrop-blur-md transition-all shadow-xl z-10 border border-white/20 ${
                    atFirstImage
                      ? 'opacity-0 pointer-events-none'
                      : 'hover:bg-emerald-600 hover:scale-110'
                  }`}
                  title="Previous Image"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={atLastImage}
                  onClick={(e) => {
                    e.stopPropagation();
                    showNextImage();
                  }}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 p-2.5 sm:p-3 rounded-full bg-slate-950/75 text-white backdrop-blur-md transition-all shadow-xl z-10 border border-white/20 ${
                    atLastImage
                      ? 'opacity-0 pointer-events-none'
                      : 'hover:bg-emerald-600 hover:scale-110'
                  }`}
                  title="Next Image"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Image Counter Badge */}
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-slate-950/80 backdrop-blur-md text-white text-xs font-extrabold z-10 border border-slate-700/60 shadow-lg flex items-center">
                  <span>{activeImageIndex + 1} / {property.images.length}</span>
                </div>
              </>
            )}
          </div>

          {/* Thumbnail Column — every image is on screen at once, no scrolling.
              More images means more per row and smaller tiles, so the grid
              always fits beside the main image. */}
          <div className={`grid grid-cols-4 ${thumbnailColumnClass} gap-2.5 md:gap-3 md:content-start`}>
            {property.images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImageIndex(idx)}
                className={`relative aspect-[4/3] w-full rounded-2xl overflow-hidden border-2 transition-all ${
                  activeImageIndex === idx ? 'border-emerald-500 scale-102 shadow-lg' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                {/* A tile is ~120px at its largest. Left alone it pulled the
                    same full-size file as the main image, once per tile. */}
                <img
                  src={img}
                  srcSet={imageSrcSet(img, MAX_WIDTH.thumb)}
                  sizes="160px"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Video Walkthrough. The button shows on every listing so the reader
            can tell a unit has no clip from one that does — live and emerald
            when there is one, dead and grey when there is not. */}
        <div ref={videoRef} className="space-y-3">
            <button
              type="button"
              onClick={() => setIsVideoOpen(open => !open)}
              disabled={!property.videoTourUrl}
              aria-expanded={property.videoTourUrl ? isVideoOpen : undefined}
              title={property.videoTourUrl ? undefined : 'This unit has no video walkthrough yet'}
              className={`w-full sm:w-auto px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                property.videoTourUrl
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600 shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-slate-800 cursor-not-allowed'
              }`}
            >
              <Play
                className={`w-4 h-4 ${
                  property.videoTourUrl
                    ? 'text-white heartbeat'
                    : 'text-slate-400 dark:text-slate-600'
                }`}
              />
              <span>
                {!property.videoTourUrl
                  ? 'No video walkthrough'
                  : isVideoOpen
                    ? 'Hide video walkthrough'
                    : 'Watch video walkthrough'}
              </span>
            </button>

            {isVideoOpen && property.videoTourUrl && (
              <div className="space-y-2">
                <div className="relative aspect-[16/9] rounded-3xl overflow-hidden bg-slate-950 border border-slate-800">
                  {isEmbeddedVideo ? (
                    <iframe
                      src={property.videoTourUrl}
                      title={`Video walkthrough of ${property.title}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full"
                    />
                  ) : (
                    <video
                      src={property.videoTourUrl}
                      poster={property.images[0]}
                      controls
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Recorded by caretaker {property.caretaker.name} — water pressure, the compound gate, and the parking space.
                </p>
              </div>
            )}
        </div>

        {/* Unit Details */}
        <div>
          <div className="space-y-8">
            {/* Price & Deposit Summary Card */}
            <div className="p-4 sm:p-5 rounded-2xl glass-card border border-emerald-500/30 bg-gradient-to-r from-emerald-950/20 via-slate-900/40 to-slate-900/20 dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Monthly Rent</div>
                  <div className="text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    KSh {property.priceKsh.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">/ month</span>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Refundable Deposit</div>
                  <div className="text-base font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                    KSh {property.depositKsh.toLocaleString()}
                  </div>
                </div>
              </div>

              {property.serviceChargeKsh && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>Service Charge (Garbage, Guard, Lift, Water Pump)</span>
                  <span className="font-bold">KSh {property.serviceChargeKsh.toLocaleString()} / mo</span>
                </div>
              )}
            </div>

            {/* What this unit contains */}
            <div className="p-5 sm:p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex items-center gap-2">
                <Bed className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Inside this unit
                </h3>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {property.description}
              </p>

              {/* A plain ticked list: each room is a fact, not something to
                  press, and a box around every line implied otherwise. */}
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                {unitRooms.map((room) => (
                  <li
                    key={room}
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{room}</span>
                  </li>
                ))}
              </ul>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                {unitFacts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{fact.label}</dt>
                    <dd className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Management & Building */}
            <div className="space-y-8">
              {/* Property Management Info */}
              <div className="p-5 rounded-3xl glass-card border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                      Building Management
                    </h4>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow-sm">
                    {property.managedBy || (property.caretaker ? 'Managed by On-Site Caretaker' : 'Managed Directly by Landlord')}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {property.managedBy === 'Landlord Directly' ? (
                    <>
                      This property is managed <strong>directly by Landlord ({property.landlord.name})</strong>. The landlord personally conducts physical viewings, handles key handover, collects rent, and responds to tenant maintenance requests.
                    </>
                  ) : (
                    <>
                      This property is managed on-site by <strong>Caretaker {property.caretaker.name}</strong> on behalf of Landlord <strong>{property.landlord.name}</strong>. Caretaker {property.caretaker.name} resides on the premises, handles physical house viewings, key distribution, gate security, and daily maintenance support.
                    </>
                  )}
                </p>

                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                  {/* Caretaker */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={property.caretaker.avatar}
                        srcSet={imageSrcSet(property.caretaker.avatar, MAX_WIDTH.thumb)}
                        sizes={IMAGE_SIZES.avatar}
                        alt={property.caretaker.name}
                        loading="lazy"
                        decoding="async"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-full object-cover border-2 border-emerald-500 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-extrabold text-emerald-600 dark:text-emerald-400">
                          On-site caretaker • ★ {property.caretaker.rating}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {property.caretaker.name}
                        </div>
                      </div>
                    </div>

                    {isLoggedIn ? (
                      <div className="flex items-center gap-2 sm:ml-auto">
                        <a
                          href={`tel:${property.caretaker.phone}`}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{property.caretaker.phone}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => startOrOpenChat({
                            id: property.caretaker.id,
                            name: property.caretaker.name,
                            role: 'caretaker',
                            avatar: property.caretaker.avatar,
                            phone: property.caretaker.phone,
                            propertyId: property.id,
                            propertyTitle: property.title,
                          })}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Message</span>
                        </button>
                        <a
                          href={`https://wa.me/${property.caretaker.whatsapp}?text=Habari%20${encodeURIComponent(property.caretaker.name)},%20I%20am%20interested%20in%20viewing%20${encodeURIComponent(property.title)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${property.caretaker.name} about ${property.title}`}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-400" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-slate-400 flex items-center gap-1 sm:ml-auto">
                        <Lock className="w-3 h-3" /> 07XX XXX XXX
                      </span>
                    )}

                    {/* Report link. Quiet by design — it sits below the contact
                        row rather than beside it, because the common case on
                        this page is calling someone, not reporting them. */}
                    {(property.caretakerIds?.[0]) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLoggedIn) {
                            setActivePage('login');
                            addToast(
                              'Sign in to report',
                              'Reports go to a site admin, so we need to know who filed them.',
                              'info'
                            );
                            return;
                          }
                          setReportTarget({
                            uid: property.caretakerIds![0],
                            name: property.caretaker.name,
                            role: 'caretaker',
                            propertyId: property.id,
                            propertyTitle: property.title,
                          });
                        }}
                        className="w-full text-left text-[10.5px] text-slate-400 hover:text-amber-500 font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Report a problem with {property.caretaker.name}</span>
                      </button>
                    )}
                  </div>

                  {/* Landlord */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={property.landlord.avatar}
                        srcSet={imageSrcSet(property.landlord.avatar, MAX_WIDTH.thumb)}
                        sizes={IMAGE_SIZES.avatar}
                        alt={property.landlord.name}
                        loading="lazy"
                        decoding="async"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-full object-cover border-2 border-amber-500 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-extrabold text-amber-500">
                          Verified landlord • Joined {property.landlord.joinedYear} • {property.landlord.propertiesListed} listed
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {property.landlord.name}
                        </div>
                      </div>
                    </div>

                    {isLoggedIn ? (
                      <div className="flex items-center gap-2 sm:ml-auto">
                        <a
                          href={`tel:${property.landlord.phone || '+254720111222'}`}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{property.landlord.phone || '+254 720 111 222'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => startOrOpenChat({
                            id: property.landlord.id,
                            name: property.landlord.name,
                            role: 'landlord',
                            avatar: property.landlord.avatar,
                            phone: property.landlord.phone,
                            propertyId: property.id,
                            propertyTitle: property.title,
                          })}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-950 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <MessageSquare className="w-3 h-3 text-amber-500" />
                          <span>Message</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-slate-400 flex items-center gap-1 sm:ml-auto">
                        <Lock className="w-3 h-3" /> 07XX XXX XXX
                      </span>
                    )}

                    {/* Report link. Quiet by design — it sits below the contact
                        row rather than beside it, because the common case on
                        this page is calling someone, not reporting them. */}
                    {property.landlordId && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLoggedIn) {
                            setActivePage('login');
                            addToast(
                              'Sign in to report',
                              'Reports go to a site admin, so we need to know who filed them.',
                              'info'
                            );
                            return;
                          }
                          setReportTarget({
                            uid: property.landlordId!,
                            name: property.landlord.name,
                            role: 'landlord',
                            propertyId: property.id,
                            propertyTitle: property.title,
                          });
                        }}
                        className="w-full text-left text-[10.5px] text-slate-400 hover:text-amber-500 font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Report a problem with {property.landlord.name}</span>
                      </button>
                    )}
                  </div>

                  {!isLoggedIn && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('login');
                        addToast('Login Required', 'Please register or log in to view caretaker and landlord phone numbers.', 'info');
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                      <span>Log in to see phone numbers</span>
                    </button>
                  )}

                  <div className="flex items-center gap-1.5 text-slate-500 text-[11px] pt-1">
                    <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Viewing Hours: Mon - Sat (8:00 AM - 6:30 PM)</span>
                  </div>
                </div>
              </div>

              {/* Storey Building Recognition & Locating Card */}
              <div className="p-5 rounded-3xl glass-card border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/5 to-slate-900/10 dark:bg-slate-900 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                      The Building
                    </h4>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-[11px] font-extrabold shadow-sm">
                    🏢 {property.houseDetails.totalFloors || 5}-Storey Building
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border-2 border-amber-500/40 shadow-lg group">
                    <img
                      src={property.buildingExteriorImage || property.images[0]}
                      srcSet={imageSrcSet(property.buildingExteriorImage || property.images[0], MAX_WIDTH.card)}
                      sizes={IMAGE_SIZES.card}
                      alt={property.buildingName || 'Building Exterior'}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-3">
                      <span className="text-[11px] font-extrabold text-amber-300 drop-shadow">
                        Look for this building façade when visiting
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-2 space-y-2.5 text-xs">
                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-500 font-medium uppercase">Building Name & Landmark</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{property.buildingName || 'Kasarani Heights Plaza'}</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 leading-snug">
                        💡 <strong>Visits & Directions Tip:</strong> When arriving at {property.location.street}, look out for the {property.houseDetails.totalFloors || 5}-storey building matching the photo above labeled <strong>"{property.buildingName || 'Heights Court'}"</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Amenities sit in this card because they describe the building itself */}
                <div className="pt-4 border-t border-amber-500/20 space-y-3">
                  <h5 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                    Amenities &amp; Features
                  </h5>
                  <ul className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                    {property.amenities.map((amenity, idx) => (
                      <li
                        key={idx}
                        className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{amenity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Location & Nearby Places — Google Maps is the map, no preview needed */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Location & Nearby Places</h3>

              {hasValidCoords(property.location.coordinates) && (
                <div className="p-4 rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatAddress(property)}
                    </span>
                  </div>
                  <MapActions property={property} variant="full" />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {property.location.nearbyLandmarks.map((lm, idx) => {
                  const landmarkCard = (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                        <span>{lm.name}</span>
                        {hasValidCoords(property.location.coordinates) && (
                          <Navigation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
                        )}
                      </div>
                      <div className="text-emerald-600 dark:text-emerald-400 mt-0.5">{lm.distance} • {lm.category}</div>
                    </>
                  );

                  // Landmarks carry no coordinates, so the route is resolved by
                  // name qualified with the property's area and county.
                  if (!hasValidCoords(property.location.coordinates)) {
                    return (
                      <div key={idx} className="p-3 rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 text-xs">
                        {landmarkCard}
                      </div>
                    );
                  }

                  return (
                    <a
                      key={idx}
                      href={googleMapsLandmarkUrl(
                        property.location.coordinates,
                        lm.name,
                        property.location.area,
                        property.location.county
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Directions from ${property.title} to ${lm.name} in Google Maps`}
                      className="group p-3 rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 text-xs hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors"
                    >
                      {landmarkCard}
                    </a>
                  );
                })}
              </div>
            </div>

          </div>

        </div>

        {/* Similar Houses Section — dropped entirely when there is nothing to
            show, rather than leaving a heading over an empty grid. */}
        {similarProperties.length > 0 && (
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {similarInArea.length > 0
                ? `Similar Houses in ${property.location.area}`
                : 'Similar Houses in Other Areas'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Foot of a long page — never above the fold, so the offset
                  keeps all of these lazy. */}
              {similarProperties.map((p, i) => (
                <PropertyCard key={p.id} property={p} index={i + 3} />
              ))}
            </div>
          </div>
        )}
        {/* Fullscreen Image Lightbox Modal */}
        <AnimatePresence>
          {isFullscreenGalleryOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-xl flex flex-col justify-between p-4 sm:p-8"
            >
              {/* Top Controls */}
              <div className="flex items-center justify-between text-white z-10">
                <div className="text-sm font-bold flex items-center gap-2">
                  <span>{property.title}</span>
                  <span className="text-xs text-slate-400">
                    ({activeImageIndex + 1} of {property.images.length})
                  </span>
                </div>
                <button
                  onClick={() => setIsFullscreenGalleryOpen(false)}
                  className="p-2.5 rounded-full bg-slate-800/80 hover:bg-slate-700 text-white transition-colors"
                  title="Close Gallery"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Main Image with Prev/Next Navigation */}
              <div className="relative flex-1 flex items-center justify-center my-4 overflow-hidden">
                <motion.img
                  key={activeImageIndex}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                  src={property.images[activeImageIndex]}
                  alt={property.title}
                  className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl"
                />

                {property.images.length > 1 && (
                  <>
                    <button
                      disabled={atFirstImage}
                      onClick={() =>
                        setActiveImageIndex((prev) => Math.max(prev - 1, 0))
                      }
                      className={`absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 p-3 sm:p-4 rounded-full bg-slate-900/80 text-white transition-all shadow-2xl ${
                        atFirstImage
                          ? 'opacity-0 pointer-events-none'
                          : 'hover:bg-emerald-600 hover:scale-110'
                      }`}
                      title="Previous Image"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>

                    <button
                      disabled={atLastImage}
                      onClick={() =>
                        setActiveImageIndex((prev) => Math.min(prev + 1, property.images.length - 1))
                      }
                      className={`absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 p-3 sm:p-4 rounded-full bg-slate-900/80 text-white transition-all shadow-2xl ${
                        atLastImage
                          ? 'opacity-0 pointer-events-none'
                          : 'hover:bg-emerald-600 hover:scale-110'
                      }`}
                      title="Next Image"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </>
                )}
              </div>

              {/* Bottom Thumbnail Strip */}
              <div className="flex items-center justify-center gap-2 overflow-x-auto py-2 z-10">
                {property.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                      activeImageIndex === idx
                        ? 'border-emerald-500 scale-105 shadow-lg'
                        : 'border-transparent opacity-50 hover:opacity-100'
                    }`}
                  >
                    {/* Rendered at 64×48. Without a srcSet each tile pulled the
                        same full-size file the main image does. */}
                    <img
                      src={img}
                      srcSet={imageSrcSet(img, MAX_WIDTH.thumb)}
                      sizes="160px"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <ShareSheet
          open={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          url={shareUrl}
          title={property.title}
          text={shareText}
        />

        <ReportUserModal target={reportTarget} onClose={() => setReportTarget(null)} />
      </div>
    </div>
  );
};
