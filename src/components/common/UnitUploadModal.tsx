import React, { useState, useRef, useEffect } from 'react';
import {
  saveUnit as saveUnitToFirestore, validateUnitDraft, type UnitDraft,
} from '../../services/firebase/units';
import { uploadUnitImage, uploadUnitVideo, MediaError } from '../../services/firebase/media';
import { record as recordActivity, summarise } from '../../services/firebase/activity';
import { friendlyError } from '../../services/firebase/errors';
import { UnitStatusSelect } from './UnitStatusSelect';
import { SelectDropdown } from './SelectDropdown';
import { PropertyHouseUnit, HouseType } from '../../types';
import { PROPERTIES } from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import {
  X, Video, Upload, CheckCircle2, AlertTriangle, Sparkles,
  Building2, Film, Clock, Play, Trash2, Info, Image as ImageIcon, Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { bySize } from '../../utils/ordering';

interface UnitUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialUnit?: PropertyHouseUnit | null;
  defaultPropertyId?: string;
  onSaveUnit: (unit: PropertyHouseUnit) => void;
}

/** Durations are the real length of each file, measured, not assumed. */
const SAMPLE_DEMO_VIDEOS = [
  {
    title: 'Bedroom with city view',
    url: 'https://assets.mixkit.co/videos/3112/3112-720.mp4',
    duration: 10,
  },
  {
    title: 'Studio with balcony',
    url: 'https://assets.mixkit.co/videos/4046/4046-720.mp4',
    duration: 8,
  },
  {
    title: 'Living & dining area',
    url: 'https://assets.mixkit.co/videos/3113/3113-720.mp4',
    duration: 10,
  },
];

/**
 * No free stock clip runs past the two-minute rule, so the rejection path gets
 * a button that says plainly it is a stand-in rather than a short file wearing
 * a fake duration. Mirrors what handleFileUpload does with an over-length file.
 */
const OVERSIZE_DEMO_SECONDS = 165;

const SAMPLE_UNIT_PHOTOS = [
  { label: 'Living Room', url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80' },
  { label: 'Modern Kitchen', url: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80' },
  { label: 'Master Bedroom', url: 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80' },
  { label: 'Bathroom Finishes', url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80' },
  { label: 'Balcony View', url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80' },
  { label: 'Dining Area', url: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80' },
  { label: 'Second Bedroom', url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80' },
  { label: 'Corridor & Storage', url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80' },
];

export const UnitUploadModal: React.FC<UnitUploadModalProps> = ({
  isOpen,
  onClose,
  initialUnit,
  defaultPropertyId = 'prop-1',
  onSaveUnit,
}) => {
  const { properties, addToast, houseTypes, backendLive, currentUid, currentUser, userRole } = useApp();
  /**
   * The unit's id, fixed for the life of this dialog.
   *
   * Media uploads need a folder path before the unit document exists, and the
   * id cannot be regenerated on re-render or one unit's photos end up
   * scattered across several folders with nothing pointing at them.
   */
  const unitIdRef = useRef<string>(initialUnit?.id ?? `u-${Date.now()}`);
  const [isSaving, setIsSaving] = useState(false);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  // Single site-wide source: whatever the admin has configured.
  const typeOptions: HouseType[] = bySize(
    houseTypes.filter(t => t.active !== false)
  ).map(t => t.name);

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    initialUnit?.propertyId || defaultPropertyId
  );
  const [unitNumber, setUnitNumber] = useState<string>(initialUnit?.unitNumber || '');
  const [houseType, setHouseType] = useState<HouseType>(initialUnit?.houseType || 'Two Bedroom');
  const [rentKsh, setRentKsh] = useState<number>(initialUnit?.rentKsh || 45000);
  const [depositKsh, setDepositKsh] = useState<number>(initialUnit?.depositKsh || 45000);
  const [floor, setFloor] = useState<number>(initialUnit?.floor || 1);
  const [status, setStatus] = useState<PropertyHouseUnit['status']>(
    initialUnit?.status || 'Vacant - Ready for Viewing'
  );
  const [tenantName, setTenantName] = useState<string>(initialUnit?.tenantName || '');
  const [tenantPhone, setTenantPhone] = useState<string>(initialUnit?.tenantPhone || '');

  // Unit Images state - enforce MAX 12 images per unit
  const [unitImages, setUnitImages] = useState<string[]>(initialUnit?.unitImages || []);

  // Video walkthrough state - enforce max 1 video, max 120s duration
  const [videoUrl, setVideoUrl] = useState<string>(initialUnit?.unitVideoUrl || '');
  const [videoDuration, setVideoDuration] = useState<number>(initialUnit?.unitVideoDurationSeconds || 0);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isInspectingVideo, setIsInspectingVideo] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialUnit) {
      setSelectedPropertyId(initialUnit.propertyId);
      setUnitNumber(initialUnit.unitNumber);
      setHouseType(initialUnit.houseType);
      setRentKsh(initialUnit.rentKsh);
      setDepositKsh(initialUnit.depositKsh);
      setFloor(initialUnit.floor);
      setStatus(initialUnit.status);
      setTenantName(initialUnit.tenantName || '');
      setTenantPhone(initialUnit.tenantPhone || '');
      setUnitImages(initialUnit.unitImages || []);
      setVideoUrl(initialUnit.unitVideoUrl || '');
      setVideoDuration(initialUnit.unitVideoDurationSeconds || 0);
      setVideoError(null);
    } else {
      // The building has to be re-applied, not just seeded: this modal stays
      // mounted between openings, so the useState initialiser above runs once
      // and every later "Add Unit" kept whichever block was picked the first
      // time. Opening it from inside a building then filed the unit under the
      // wrong one unless the landlord noticed the dropdown.
      setSelectedPropertyId(defaultPropertyId);
      setUnitNumber(`Apt ${Math.floor(100 + Math.random() * 800)}`);
      setUnitImages([
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80'
      ]);
      setVideoUrl('');
      setVideoDuration(0);
      setVideoError(null);
    }
  }, [initialUnit, isOpen, defaultPropertyId]);

  const handleAddUnitImage = (url: string) => {
    if (unitImages.length >= 12) {
      addToast('Maximum 12 Images Limit', 'You can upload a maximum of 12 images per unit. Please remove an image first.', 'error');
      return;
    }
    setUnitImages(prev => [...prev, url]);
    addToast('Image Added', `Photo added to unit gallery (${unitImages.length + 1}/12).`, 'success');
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (backendLive) {
      const files = Array.from(e.target.files ?? []) as File[];
      e.target.value = '';
      if (!files.length) return;

      const room = 12 - unitImages.length;
      if (room <= 0) {
        addToast('Limit Reached', 'Unit already has 12 images attached (maximum allowed).', 'error');
        return;
      }

      setIsSaving(true);
      try {
        const added: string[] = [];
        for (const file of files.slice(0, room)) {
          added.push(await uploadUnitImage(
            selectedPropertyId, unitIdRef.current, file, unitImages.length + added.length
          ));
        }
        setUnitImages(prev => [...prev, ...added]);
        addToast(
          'Images Uploaded',
          files.length > room
            ? `Added ${added.length} photos. Maximum limit is 12 images per unit.`
            : `Successfully added ${added.length} unit photos.`,
          files.length > room ? 'info' : 'success'
        );
      } catch (err) {
        const message = err instanceof MediaError ? err.message : friendlyError(err);
        addToast('Upload failed', message, 'error');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    return handleLocalImageFileUpload(e);
  };

  /** Local prototype path: data URLs, capped by the browser's storage quota. */
  const handleLocalImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const availableSlots = 12 - unitImages.length;
    if (availableSlots <= 0) {
      addToast('Limit Reached', 'Unit already has 12 images attached (maximum allowed).', 'error');
      return;
    }

    const filesToProcess = Array.from(files).slice(0, availableSlots);

    // Read rather than URL.createObjectURL: an object URL lives only as long
    // as the page that made it, so a photo attached this way came back broken
    // once units started surviving a reload. A data URL is the picture itself
    // and travels with the unit record.
    Promise.all(
      filesToProcess.map(
        (file: File) =>
          new Promise<string | null>(resolve => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then(results => {
      const newUrls = results.filter((url): url is string => !!url);
      if (newUrls.length === 0) {
        addToast('Upload Failed', 'Those photos could not be read. Please try again.', 'error');
        return;
      }

      setUnitImages(prev => [...prev, ...newUrls]);

      if (files.length > availableSlots) {
        addToast('Partial Upload', `Added ${availableSlots} photos. Maximum limit is 12 images per unit.`, 'info');
      } else {
        addToast('Images Uploaded', `Successfully added ${newUrls.length} unit photos.`, 'success');
      }
    });
  };

  const handleRemoveUnitImage = (index: number) => {
    setUnitImages(prev => prev.filter((_, i) => i !== index));
    addToast('Image Removed', 'Unit photo removed.', 'info');
  };

  const validateAndSetVideo = (url: string, durationSec: number) => {
    // Check constraint 1: Video duration under 2 minutes (120 seconds)
    if (durationSec > 120) {
      const minutesFormatted = (durationSec / 60).toFixed(1);
      const errorMsg = `Video rejected! Length is ${minutesFormatted} mins (${durationSec}s). Unit videos MUST be under 2:00 mins (120s).`;
      setVideoError(errorMsg);
      addToast('Video Exceeds 2 Min Limit', errorMsg, 'error');
      return false;
    }

    setVideoUrl(url);
    setVideoDuration(durationSec);
    setVideoError(null);
    addToast('Video Attached', `1 Walkthrough video attached (${durationSec}s). Compliant with < 2 min rule.`, 'success');
    return true;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (videoUrl) {
      addToast('Single Video Limit', 'Only 1 video clip is allowed per unit upload. Please delete existing video first.', 'error');
      return;
    }

    // Local prototype: an object URL, which dies with the page that made it.
    // This is exactly the limitation Cloud Storage removes.
    if (!backendLive) {
      setIsInspectingVideo(true);
      const objectUrl = URL.createObjectURL(file);
      const videoElem = document.createElement('video');
      videoElem.preload = 'metadata';
      videoElem.src = objectUrl;
      videoElem.onloadedmetadata = () => {
        window.URL.revokeObjectURL(objectUrl);
        const duration = Math.round(videoElem.duration);
        setIsInspectingVideo(false);
        validateAndSetVideo(duration > 120 ? '' : objectUrl, duration);
      };
      videoElem.onerror = () => {
        setIsInspectingVideo(false);
        addToast('Video Error', 'Could not parse video metadata.', 'error');
      };
      return;
    }

    setIsInspectingVideo(true);
    setVideoProgress(0);
    try {
      // uploadUnitVideo reads the duration and rejects an over-long clip before
      // uploading a single byte, so a rejected video costs no data bundle.
      const uploaded = await uploadUnitVideo(
        selectedPropertyId, unitIdRef.current, file, pct => setVideoProgress(pct)
      );
      validateAndSetVideo(uploaded.url, uploaded.durationSeconds);
      addToast('Walkthrough uploaded', `${uploaded.durationSeconds}s video attached to this unit.`, 'success');
    } catch (err) {
      const message = err instanceof MediaError ? err.message : friendlyError(err);
      setVideoError(message);
      addToast('Video not uploaded', message, 'error');
    } finally {
      setIsInspectingVideo(false);
      setVideoProgress(null);
    }
  };

  const handleSelectDemoVideo = (demo: typeof SAMPLE_DEMO_VIDEOS[0]) => {
    if (videoUrl && videoUrl !== demo.url) {
      addToast('Single Video Limit', 'Only 1 video allowed per unit upload. Remove current video before choosing another.', 'error');
      return;
    }
    validateAndSetVideo(demo.url, demo.duration);
  };

  const handleRemoveVideo = () => {
    setVideoUrl('');
    setVideoDuration(0);
    setVideoError(null);
    addToast('Video Removed', 'Unit video walkthrough removed.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (videoError) {
      addToast('Fix Video Error', 'Please resolve the video duration error before saving.', 'error');
      return;
    }

    const unitId = initialUnit ? initialUnit.id : unitIdRef.current;
    const draft: UnitDraft = {
      unitNumber: unitNumber.trim(),
      houseType,
      rentKsh: Number(rentKsh),
      depositKsh: Number(depositKsh),
      floor: Number(floor),
      status,
      unitImages,
      unitVideoUrl: videoUrl || undefined,
      unitVideoDurationSeconds: videoUrl ? videoDuration : undefined,
      tenantName: status === 'Occupied' ? tenantName : undefined,
      tenantPhone: status === 'Occupied' ? tenantPhone : undefined,
    };

    const building = properties.find(p => p.id === selectedPropertyId);

    // Same validator the service runs, so the form and the server agree on
    // what a complete unit is.
    const found = validateUnitDraft(draft, building?.houseDetails?.totalFloors);
    if (found.length) {
      addToast('Check the form', found[0].message, 'error');
      return;
    }

    if (!backendLive) {
      onSaveUnit({
        id: unitId,
        propertyId: selectedPropertyId,
        unitNumber: draft.unitNumber,
        houseType: draft.houseType,
        rentKsh: draft.rentKsh,
        depositKsh: draft.depositKsh,
        floor: draft.floor,
        status: draft.status,
        tenantName: draft.tenantName,
        tenantPhone: draft.tenantPhone,
        unitImages: draft.unitImages,
        unitVideoUrl: draft.unitVideoUrl,
        unitVideoDurationSeconds: draft.unitVideoDurationSeconds,
      });
      onClose();
      return;
    }

    if (!currentUid) {
      addToast('Sign in first', 'You need to be signed in to save a unit.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await saveUnitToFirestore(
        selectedPropertyId, unitId, draft, building?.houseDetails?.totalFloors
      );

      const actor = { uid: currentUid, name: currentUser.name, role: userRole };
      await recordActivity(selectedPropertyId, actor, {
        action: initialUnit ? 'unit_edited' : 'unit_added',
        targetId: unitId,
        summary: initialUnit
          ? summarise.unitEdited(draft.unitNumber)
          : summarise.unitAdded(draft.unitNumber),
      });

      addToast(
        initialUnit ? 'Unit updated' : 'Unit added',
        `${draft.unitNumber} saved with ${draft.unitImages.length} photo${draft.unitImages.length === 1 ? '' : 's'}` +
        `${draft.unitVideoUrl ? ' and a walkthrough' : ''}.`,
        'success'
      );
      onClose();
    } catch (err) {
      console.error('[keja-hunt] unit save failed:', err);
      addToast('Could not save the unit', friendlyError(err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 my-8 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold uppercase tracking-wider">
                Unit Management Portal
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {initialUnit ? `Edit Unit (${initialUnit.unitNumber})` : 'Upload & List New House Unit'}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 text-xs">
            {/* Step 2 Notice */}
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-extrabold text-[10px] uppercase">
                  Step 2
                </span>
                <span>Adding Unit Video & Details to an Existing Story Building</span>
              </div>
            </div>

            {/* Property Selector */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Select Story Building / Parent Property *</span>
              </label>
              <SelectDropdown
                value={selectedPropertyId}
                onChange={setSelectedPropertyId}
                variant="sidebar"
                ariaLabel="Parent story building"
                options={properties.map((p) => ({
                  value: p.id,
                  label: `${p.title} (${p.location.area}) — ${p.houseDetails?.totalFloors || 5} Floors`,
                }))}
              />
            </div>

            {/* Basic Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Unit Number / Tag</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apt 304, Unit B1"
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">House Type</label>
                <SelectDropdown
                  value={houseType}
                  onChange={(v) => setHouseType(v as HouseType)}
                  variant="sidebar"
                  ariaLabel="House type"
                  options={typeOptions.map(ht => ({ value: ht, label: ht }))}
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Floor Level</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  required
                  value={floor}
                  onChange={(e) => setFloor(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Financials & Status Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Monthly Rent (KSh)</label>
                <input
                  type="number"
                  step={500}
                  required
                  value={rentKsh}
                  onChange={(e) => setRentKsh(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-bold text-emerald-600 dark:text-emerald-400"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Security Deposit (KSh)</label>
                <input
                  type="number"
                  step={500}
                  required
                  value={depositKsh}
                  onChange={(e) => setDepositKsh(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Occupancy Status</label>
                <UnitStatusSelect value={status} onChange={setStatus} />
              </div>
            </div>

            {/* Tenant Details if Occupied */}
            {status === 'Occupied' && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Tenant Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Samuel Otieno"
                    value={tenantName}
                    onChange={(e) => setTenantName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Tenant Phone Number</label>
                  <input
                    type="text"
                    placeholder="+254 7XX XXX XXX"
                    value={tenantPhone}
                    onChange={(e) => setTenantPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* UNIT PHOTOS SECTION (MAX 12 IMAGES ALLOWED) */}
            <div className="p-5 rounded-3xl bg-slate-900 text-white space-y-4 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <h4 className="font-extrabold text-sm text-white">Unit Gallery Photos</h4>
                    <p className="text-[11px] text-slate-400">Upload photos of rooms, kitchen, bathroom & balcony</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1 border ${
                    unitImages.length >= 12
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  }`}>
                    <span>{unitImages.length} / 12 Photos Max</span>
                  </span>
                </div>
              </div>

              {/* Upload & Thumbnails Grid */}
              <div className="space-y-3">
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {/* Upload Trigger Button */}
                  {unitImages.length < 12 && (
                    <div
                      onClick={() => imageFileInputRef.current?.click()}
                      className="aspect-square rounded-2xl border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 hover:bg-emerald-500/10 cursor-pointer flex flex-col items-center justify-center p-2 text-center transition-all group"
                    >
                      <input
                        type="file"
                        ref={imageFileInputRef}
                        onChange={handleImageFileUpload}
                        accept="image/*"
                        multiple
                        className="hidden"
                      />
                      <Plus className="w-6 h-6 text-emerald-400 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] font-extrabold text-emerald-300 mt-1">Add Photos</span>
                    </div>
                  )}

                  {/* Uploaded Image Thumbnails */}
                  {unitImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative group aspect-square rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 shadow-sm"
                    >
                      <img
                        loading="lazy"
                        decoding="async"
                        src={imgUrl}
                        alt={`Unit photo ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1">
                        <button
                          type="button"
                          onClick={() => handleRemoveUnitImage(idx)}
                          className="p-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-500 transition-colors shadow-lg"
                          title="Delete photo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <span className="absolute bottom-1 left-1 bg-slate-950/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Preset Room Photo Selector for fast testing */}
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <label className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                    <Info className="w-3 h-3 text-emerald-400" />
                    <span>Quick-add room interior photo presets (click to add up to 12 max):</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_UNIT_PHOTOS.map((photo, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => handleAddUnitImage(photo.url)}
                        disabled={unitImages.length >= 12}
                        className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-emerald-950/60 border border-slate-700 hover:border-emerald-500/50 text-slate-200 text-[11px] font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-emerald-400" />
                        <span>{photo.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* STRICT VIDEO WALKTHROUGH SECTION */}
            <div className="p-5 rounded-3xl bg-slate-900 text-white space-y-4 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Video className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <h4 className="font-extrabold text-sm text-white">Unit Video Walkthrough Upload</h4>
                    <p className="text-[11px] text-slate-400">Provide a quick video tour of room finishes, kitchen & bathroom</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-extrabold flex items-center gap-1 border border-amber-500/30">
                    <Film className="w-3 h-3" />
                    <span>Max 1 Video</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold flex items-center gap-1 border border-emerald-500/30">
                    <Clock className="w-3 h-3" />
                    <span>Must be &lt; 2:00 mins</span>
                  </span>
                </div>
              </div>

              {/* Error Box if Duration Exceeds 120s */}
              {videoError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs">Video Validation Failed</div>
                    <div className="text-[11px] text-rose-200">{videoError}</div>
                  </div>
                </div>
              )}

              {/* Attached Video Preview */}
              {videoUrl ? (
                <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>1 Video Attached ({videoDuration}s)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                      Verified &lt; 120s
                    </span>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden bg-black max-h-48 flex items-center justify-center">
                    <video
                      src={videoUrl}
                      controls
                      className="w-full max-h-44 object-contain rounded-xl"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">
                      Duration: <strong className="text-white">{Math.floor(videoDuration / 60)}m {videoDuration % 60}s</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveVideo}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Video</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Upload Drop Zone */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer border-2 border-dashed border-slate-700 hover:border-emerald-500/80 rounded-2xl p-6 text-center hover:bg-slate-800/50 transition-all space-y-2 group"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                    />
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-bold text-white">Click to upload 1 video file</div>
                    <div className="text-[10px] text-slate-400">
                      MP4, WEBM, MOV • <span className="text-amber-400 font-bold">Duration strictly under 2 minutes (120s)</span>
                    </div>
                  </div>

                  {/* Preset Demo Videos selector for instant testing */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                      <Info className="w-3 h-3 text-amber-400" />
                      <span>Or pick a demo walkthrough clip to test duration checks:</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {SAMPLE_DEMO_VIDEOS.map((demo, idx) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => handleSelectDemoVideo(demo)}
                          className="p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-emerald-950/40 hover:border-emerald-500/60"
                        >
                          <span className="text-[11px] font-bold truncate">{demo.title}</span>
                          <span className="text-[10px] font-extrabold mt-1 text-emerald-400">
                            ✅ {demo.duration}s (&lt; 2m)
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => validateAndSetVideo('', OVERSIZE_DEMO_SECONDS)}
                        className="p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between bg-rose-950/40 border-rose-800/60 text-rose-200 hover:bg-rose-900/50"
                      >
                        <span className="text-[11px] font-bold truncate">Simulate an over-length clip</span>
                        <span className="text-[10px] font-extrabold mt-1 text-rose-400">
                          ❌ {OVERSIZE_DEMO_SECONDS}s (&gt; 2m Limit)
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Form Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isInspectingVideo}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold shadow-lg flex items-center gap-2 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Saving…'
                    : initialUnit ? 'Save Changes' : 'Save & Publish House Unit'}
                </span>
              </button>
            </div>

            {/* A 60MB walkthrough on Kenyan mobile data is not instant, and a
                dialog that looks frozen reads as a broken one. */}
            {videoProgress !== null && (
              <div className="pt-2" role="status" aria-live="polite">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
                  <span>Uploading walkthrough…</span>
                  <span>{videoProgress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>
              </div>
            )}
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
