import React, { useState } from 'react';
import { Property, HouseType, HouseTypeInventory } from '../../types';
import { useApp } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import { SelectDropdown } from './SelectDropdown';
import {
  X, Building2, Layers, MapPin, CheckCircle2, Save, Plus, Trash2,
  Sparkles, ShieldCheck, Home, Key, AlertCircle, Image as ImageIcon,
  DollarSign, Droplets, Zap, Shield, Car, ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { bySize } from '../../utils/ordering';
import { createBuilding, validateBuildingDraft, type BuildingDraft } from '../../services/firebase/properties';
import { uploadBuildingImage } from '../../services/firebase/media';
import { record as recordActivity, summarise } from '../../services/firebase/activity';
import { friendlyError } from '../../services/firebase/errors';

/**
 * The amenity checkboxes are the list. Previously the form rendered five boxes
 * and then wrote all five amenities regardless of what was ticked, so the
 * control was decorative.
 */
const AMENITY_OPTIONS = [
  '24/7 Water', 'Prepaid Electricity', 'CCTV Security', 'Resident Parking',
  'Elevator', 'Backup Generator', 'Borehole', 'Perimeter Wall',
  'Gated Compound', 'Balcony', 'Fibre Internet', 'Garbage Collection',
  'Laundry Area', 'Rooftop Terrace', 'Kids Play Area', 'Lift Standby Power',
] as const;

const WATER_OPTIONS: Property['waterSupply'][] =
  ['Continuous 24/7', 'Borehole', 'Rationed (3 days/wk)', 'Water Tank'];
const POWER_OPTIONS: Property['electricityMeter'][] =
  ['Prepaid Token', 'Postpaid', 'Submeter'];
const FURNISHING_OPTIONS: Property['houseDetails']['furnishing'][] =
  ['Unfurnished', 'Semi-Furnished', 'Fully Furnished'];
const MANAGED_OPTIONS: NonNullable<Property['managedBy']>[] =
  ['On-Site Caretaker', 'Landlord Directly', 'Property Management Agent'];

const PRESET_BUILDING_PHOTOS = [
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80'
];

interface AddBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRoleTitle?: string;
  onBuildingAdded?: (newBuildingId: string) => void;
}

export const AddBuildingModal: React.FC<AddBuildingModalProps> = ({
  isOpen,
  onClose,
  userRoleTitle = 'Landlord / Caretaker',
  onBuildingAdded
}) => {
  const { addProperty, setSelectedPropertyId, addToast, houseTypes, backendLive, currentUser, currentUid, userRole } = useApp();

  // Single site-wide source: whatever the admin has configured.
  const HOUSE_TYPES_OPTIONS: HouseType[] = bySize(
    houseTypes.filter(t => t.active !== false)
  ).map(t => t.name);

  const [buildingTitle, setBuildingTitle] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [totalFloors, setTotalFloors] = useState<number>(5);
  const [area, setArea] = useState('Kilimani');
  const [county, setCounty] = useState('Nairobi');
  const [street, setStreet] = useState('Wood Avenue');
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState(PRESET_BUILDING_PHOTOS[0]);
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [priceKsh, setPriceKsh] = useState<number>(25000);
  const [depositKsh, setDepositKsh] = useState<number>(25000);

  // Initial Inventory Breakdown
  const [inventoryList, setInventoryList] = useState<HouseTypeInventory[]>([
    { houseType: 'One Bedroom', availableUnits: 3, occupiedUnits: 7, maintenanceUnits: 1, totalUnits: 11, rentKsh: 25000 },
    { houseType: 'Two Bedroom', availableUnits: 2, occupiedUnits: 5, maintenanceUnits: 0, totalUnits: 7, rentKsh: 38000 }
  ]);
  const [selectedNewType, setSelectedNewType] = useState<HouseType>(HOUSE_TYPES_OPTIONS[0] || 'Studio');

  // Key Amenities
  // Utilities are the real enum values now, not two booleans that the old form
  // collapsed every building in Nairobi into.
  const [waterSupply, setWaterSupply] = useState<Property['waterSupply']>('Continuous 24/7');
  const [electricityMeter, setElectricityMeter] = useState<Property['electricityMeter']>('Prepaid Token');
  const [amenities, setAmenities] = useState<string[]>(['24/7 Water', 'Prepaid Electricity']);

  // Everything below was previously hardcoded into every building the form made.
  const [description, setDescription] = useState('');
  const [bedrooms, setBedrooms] = useState<number>(1);
  const [bathrooms, setBathrooms] = useState<number>(1);
  const [squareMeters, setSquareMeters] = useState<number>(60);
  const [serviceChargeKsh, setServiceChargeKsh] = useState<number>(0);
  const [furnishing, setFurnishing] = useState<Property['houseDetails']['furnishing']>('Unfurnished');
  const [parkingSpaces, setParkingSpaces] = useState<number>(0);
  const [petsAllowed, setPetsAllowed] = useState(false);
  const [availableFrom, setAvailableFrom] = useState('Immediate');
  const [managedBy, setManagedBy] = useState<NonNullable<Property['managedBy']>>('On-Site Caretaker');
  const [lat, setLat] = useState<number>(-1.2921);
  const [lng, setLng] = useState<number>(36.8219);

  // A caretaker must say whose building this is. It is what puts the listing in
  // the admin review queue and what lets the real landlord claim it later.
  const [landlordName, setLandlordName] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [landlordEmail, setLandlordEmail] = useState('');

  const [uploads, setUploads] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Record<string, string>>({});

  const toggleAmenity = (name: string) =>
    setAmenities(prev => prev.includes(name) ? prev.filter(a => a !== name) : [...prev, name]);

  const errorFor = (field: string) => issues[field];

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleInventoryCountChange = (index: number, field: 'availableUnits' | 'occupiedUnits' | 'maintenanceUnits' | 'rentKsh', val: number) => {
    const validVal = Math.max(0, val);
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: validVal };
      item.totalUnits = (item.availableUnits || 0) + (item.occupiedUnits || 0) + (item.maintenanceUnits || 0);
      updated[index] = item;
      return updated;
    });
  };

  const addHouseTypeRow = () => {
    if (inventoryList.some(item => item.houseType === selectedNewType)) {
      addToast('Already Included', `${selectedNewType} is already in the building breakdown.`, 'info');
      return;
    }
    setInventoryList(prev => [
      ...prev,
      { houseType: selectedNewType, availableUnits: 2, occupiedUnits: 4, maintenanceUnits: 0, totalUnits: 6, rentKsh: priceKsh }
    ]);
  };

  const removeRow = (index: number) => {
    if (inventoryList.length <= 1) {
      addToast('Validation', 'Building must have at least one unit category breakdown.', 'error');
      return;
    }
    setInventoryList(prev => prev.filter((_, i) => i !== index));
  };

  /** Builds the draft the service validates. One shape, both modes. */
  const buildDraft = (): BuildingDraft => ({
    title: buildingTitle.trim(),
    buildingName: buildingName.trim() || buildingTitle.trim(),
    description: description.trim(),
    type: inventoryList[0]?.houseType || HOUSE_TYPES_OPTIONS[0] || 'One Bedroom',
    county: county.trim(),
    area: area.trim(),
    street: street.trim(),
    coordinates: { lat, lng },
    nearbyLandmarks: [],
    priceKsh,
    depositKsh,
    serviceChargeKsh: serviceChargeKsh || undefined,
    bedrooms,
    bathrooms,
    squareMeters,
    waterSupply,
    electricityMeter,
    amenities,
    totalFloors,
    furnishing,
    parkingSpaces,
    petsAllowed,
    availableFrom: availableFrom.trim(),
    images: uploads.length ? uploads : [customPhotoUrl.trim() || selectedPhotoUrl],
    buildingExteriorImage: uploads[0] ?? (customPhotoUrl.trim() || selectedPhotoUrl),
    inventory: inventoryList.map(row => ({
      houseType: row.houseType,
      availableUnits: row.availableUnits || 0,
      occupiedUnits: row.occupiedUnits || 0,
      maintenanceUnits: row.maintenanceUnits || 0,
      rentKsh: row.rentKsh || priceKsh,
    })),
    managedBy,
    landlordClaim: userRole === 'caretaker'
      ? { name: landlordName.trim(), phone: landlordPhone.trim(), email: landlordEmail.trim() || null }
      : undefined,
  });

  const handleCreateBuilding = async (e: React.FormEvent) => {
    e.preventDefault();

    const draft = buildDraft();

    // Validated with the same function the service uses, so the form cannot
    // disagree with the server about what a complete building is.
    const found = validateBuildingDraft(draft, userRole);
    if (found.length) {
      setIssues(Object.fromEntries(found.map(i => [i.field, i.message])));
      addToast('Check the form', found[0].message, 'error');
      return;
    }
    setIssues({});

    if (!backendLive) {
      // Local prototype mode. Note what is no longer invented: the caretaker
      // and landlord blocks below carry the signed-in person's own details
      // rather than the hardcoded "Samuel Ochieng" and "Kariuki Heights Ltd".
      const newId = `prop-building-${Date.now()}`;
      const totals = draft.inventory.reduce(
        (acc, r) => ({
          total: acc.total + r.availableUnits + r.occupiedUnits + r.maintenanceUnits,
          vacant: acc.vacant + r.availableUnits,
        }),
        { total: 0, vacant: 0 }
      );

      addProperty({
        id: newId,
        title: draft.title,
        buildingName: draft.buildingName,
        description: draft.description,
        type: draft.type,
        priceKsh: draft.priceKsh,
        depositKsh: draft.depositKsh,
        serviceChargeKsh: draft.serviceChargeKsh,
        bedrooms: draft.bedrooms,
        bathrooms: draft.bathrooms,
        squareMeters: draft.squareMeters,
        verified: false,
        hot: false,
        waterSupply: draft.waterSupply,
        electricityMeter: draft.electricityMeter,
        amenities: draft.amenities,
        location: {
          county: draft.county,
          area: draft.area,
          street: draft.street,
          coordinates: draft.coordinates,
          nearbyLandmarks: draft.nearbyLandmarks,
        },
        availableUnitsCount: totals.vacant,
        totalUnitsInBuilding: totals.total,
        images: draft.images,
        buildingExteriorImage: draft.buildingExteriorImage,
        houseDetails: {
          totalFloors: draft.totalFloors,
          parkingSpaces: draft.parkingSpaces,
          furnishing: draft.furnishing,
          petsAllowed: draft.petsAllowed,
          availableFrom: draft.availableFrom,
        },
        managedBy: draft.managedBy,
        caretaker: {
          id: 'ct-self', name: currentUser.name || 'Caretaker', phone: currentUser.phone,
          whatsapp: currentUser.phone.replace(/\s/g, ''), avatar: '', rating: 0,
          reviewsCount: 0, propertiesManaged: 1, verified: false,
          joinedYear: String(new Date().getFullYear()), responseTime: '—',
        },
        landlord: {
          id: 'll-self',
          name: userRole === 'caretaker' ? landlordName.trim() : (currentUser.name || 'Landlord'),
          phone: userRole === 'caretaker' ? landlordPhone.trim() : currentUser.phone,
          avatar: '', verified: false, propertiesListed: 1, rating: 0,
          joinedYear: String(new Date().getFullYear()),
        },
        unitInventory: draft.inventory.map(r => ({
          houseType: r.houseType,
          availableUnits: r.availableUnits,
          occupiedUnits: r.occupiedUnits,
          maintenanceUnits: r.maintenanceUnits,
          totalUnits: r.availableUnits + r.occupiedUnits + r.maintenanceUnits,
          rentKsh: r.rentKsh,
        })),
        createdAt: new Date().toISOString(),
      });
      setSelectedPropertyId(newId);
      addToast('Building created', `${draft.title} is saved on this device.`, 'success');
      onBuildingAdded?.(newId);
      onClose();
      return;
    }

    if (!currentUid) {
      addToast('Sign in first', 'You need to be signed in to add a building.', 'error');
      return;
    }

    setBusy(true);
    try {
      const actor = { uid: currentUid, name: currentUser.name, role: userRole };
      const newId = await createBuilding(draft, actor);

      // The trail the landlord reads. It never blocks the action it describes.
      await recordActivity(newId, actor, {
        action: 'building_added',
        summary: summarise.buildingAdded(draft.title),
      });

      setSelectedPropertyId(newId);
      addToast(
        'Building created',
        userRole === 'caretaker'
          ? `${draft.title} is live and flagged for admin review.`
          : `${draft.title} is live. You can add units and assign a caretaker now.`,
        'success'
      );
      onBuildingAdded?.(newId);
      onClose();
    } catch (err) {
      console.error('[keja-hunt] building creation failed:', err);
      addToast('Could not create the building', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  /** Photos go to Cloud Storage before the building exists, under a temp id. */
  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;

    if (!backendLive) {
      addToast('Uploads need a backend', 'Pick one of the preset photos or paste a URL instead.', 'info');
      return;
    }

    setBusy(true);
    try {
      // A draft folder, because the building has no id until it is created.
      const draftId = `drafts/${currentUid ?? 'anon'}`;
      const urls: string[] = [];
      for (const file of files.slice(0, 10 - uploads.length) as File[]) {
        urls.push(await uploadBuildingImage(draftId, file));
      }
      setUploads(prev => [...prev, ...urls]);
      addToast('Photos added', `${urls.length} photo${urls.length === 1 ? '' : 's'} uploaded.`, 'success');
    } catch (err) {
      addToast('Upload failed', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const totalBuildingUnits = inventoryList.reduce((acc, curr) => acc + (curr.totalUnits || 0), 0);
  const totalVacant = inventoryList.reduce((acc, curr) => acc + (curr.availableUnits || 0), 0);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-3xl my-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-white overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between sticky top-0 z-10 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                    {userRoleTitle} Portal
                  </span>
                  <span className="text-xs text-amber-400 font-extrabold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Step 1: Create Story Building First
                  </span>
                </div>
                <h3 className="text-xl font-black text-white mt-0.5">
                  Register New Story Building / Property Block
                </h3>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateBuilding} className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
            {/* Explanatory Distinction Notice */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300 font-bold block mb-0.5">
                  Building vs Unit Distinction:
                </strong>
                You are creating the <strong>parent Story Building</strong> (e.g. 6-Storey Apartment block). Once saved, you can immediately start uploading specific <strong>unit door numbers & video tours</strong> into this building.
              </div>
            </div>

            {/* SECTION 1: BUILDING IDENTIFICATION */}
            <div className="space-y-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4" />
                <span>1. Building Name & Story Floors</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Story Building Title / Block Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={buildingTitle}
                    onChange={(e) => {
                      setBuildingTitle(e.target.value);
                      if (!buildingName) setBuildingName(e.target.value);
                    }}
                    placeholder="e.g. Greenwood Heights Block C, Kilimani"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Description *
                    <span className="text-slate-500 font-normal ml-1">
                      ({description.trim().length}/40 minimum)
                    </span>
                  </label>
                  {/* This used to be generated from a template, so every listing
                      on keja-hunt read identically. It is the only prose a house
                      hunter gets about the building. */}
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this building like? Water, power backup, security, transport, who it suits."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500 resize-y"
                  />
                  {errorFor('description') && (
                    <p className="text-[11px] text-red-400 font-bold mt-1">{errorFor('description')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Number of Story Floors *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="1"
                      max="50"
                      value={totalFloors}
                      onChange={(e) => setTotalFloors(parseInt(e.target.value) || 1)}
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-amber-300 focus:outline-none focus:border-emerald-500"
                    />
                    <Layers className="w-4 h-4 text-amber-400 absolute left-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    County *
                  </label>
                  <input
                    type="text"
                    required
                    value={county}
                    onChange={(e) => setCounty(e.target.value)}
                    placeholder="e.g. Nairobi, Kiambu, Mombasa"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Area / Suburb *
                  </label>
                  <input
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Kilimani, Westlands, Ruaka"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Street / Landmark
                  </label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g. Wood Avenue, off Lenana Rd"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: BUILDING EXTERIOR HERO PHOTO */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4" />
                <span>2. Select Building Exterior Photo</span>
              </h4>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PRESET_BUILDING_PHOTOS.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedPhotoUrl(img);
                      setCustomPhotoUrl('');
                    }}
                    className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                      selectedPhotoUrl === img && !customPhotoUrl
                        ? 'border-emerald-500 ring-2 ring-emerald-500/40 scale-105'
                        : 'border-slate-800 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
  loading="lazy"
  decoding="async" src={img} alt={`Building exterior preset ${idx + 1}`} className="w-full h-full object-cover" />
                    {selectedPhotoUrl === img && !customPhotoUrl && (
                      <div className="absolute inset-0 bg-emerald-600/30 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  Or Paste Custom Building Photo Image URL:
                </label>
                <input
                  type="url"
                  value={customPhotoUrl}
                  onChange={(e) => setCustomPhotoUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {backendLive && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Upload real photos of this building ({uploads.length}/10)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={busy || uploads.length >= 10}
                    onChange={handlePhotoUpload}
                    className="w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-emerald-600 file:text-white file:text-xs file:font-bold hover:file:bg-emerald-500 disabled:opacity-50"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Uploaded photos replace the stock ones. The first is what shows on the listing card.
                  </p>

                  {uploads.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 mt-2">
                      {uploads.map((url, i) => (
                        <div key={url} className="relative group aspect-square">
                          <img
  loading="lazy"
  decoding="async" src={url} alt={`Building photo ${i + 1}`} className="w-full h-full object-cover rounded-xl border border-slate-800" />
                          {i === 0 && (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-black">
                              CARD
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setUploads(prev => prev.filter(u => u !== url))}
                            aria-label={`Remove photo ${i + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-red-600/90 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {errorFor('images') && (
                    <p className="text-[11px] text-red-400 font-bold mt-1">{errorFor('images')}</p>
                  )}
                </div>
              )}
            </div>

            {/* SECTION 3: HOUSE TYPE & UNIT BREAKDOWN */}
            <div className="space-y-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-4 h-4" />
                  <span>3. Unit Inventory Breakdown ({totalBuildingUnits} Total Units, {totalVacant} Vacant)</span>
                </h4>
                <span className="text-[11px] text-slate-400">
                  Total counts across all house types in building
                </span>
              </div>

              <div className="space-y-3">
                {inventoryList.map((item, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="font-extrabold text-xs text-white flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 font-black text-[10px] flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        {item.houseType}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-400">
                          Total: <strong className="text-white">{item.totalUnits}</strong>
                        </span>
                        {inventoryList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="text-slate-500 hover:text-rose-400 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] font-extrabold text-emerald-400 uppercase">Vacant</label>
                        <input
                          type="number"
                          min="0"
                          value={item.availableUnits}
                          onChange={(e) => handleInventoryCountChange(idx, 'availableUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-emerald-500/50 text-xs font-black text-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-extrabold text-sky-400 uppercase">Occupied</label>
                        <input
                          type="number"
                          min="0"
                          value={item.occupiedUnits || 0}
                          onChange={(e) => handleInventoryCountChange(idx, 'occupiedUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-sky-500/50 text-xs font-black text-sky-300"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-extrabold text-amber-400 uppercase">Maintenance</label>
                        <input
                          type="number"
                          min="0"
                          value={item.maintenanceUnits || 0}
                          onChange={(e) => handleInventoryCountChange(idx, 'maintenanceUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-500/50 text-xs font-black text-amber-300"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-extrabold text-slate-400 uppercase">Rent (KSh)</label>
                        <input
                          type="number"
                          step="500"
                          value={item.rentKsh || priceKsh}
                          onChange={(e) => handleInventoryCountChange(idx, 'rentKsh', parseInt(e.target.value) || 0)}
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <SelectDropdown
                  value={selectedNewType}
                  onChange={(v) => setSelectedNewType(v as HouseType)}
                  options={HOUSE_TYPES_OPTIONS.map(ht => ({ value: ht, label: ht }))}
                  variant="hero"
                  ariaLabel="House type to add"
                  className="w-44"
                />

                <button
                  type="button"
                  onClick={addHouseTypeRow}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Add House Category</span>
                </button>
              </div>
            </div>

            {/* SECTION 4: UTILITIES & AMENITIES */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>4. Utilities &amp; Building Amenities</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Water supply *</label>
                  <SelectDropdown
                    value={waterSupply}
                    onChange={(v) => setWaterSupply(v as Property['waterSupply'])}
                    options={WATER_OPTIONS.map(o => ({ value: o, label: o }))}
                    variant="sidebar"
                    ariaLabel="Water supply"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Electricity meter *</label>
                  <SelectDropdown
                    value={electricityMeter}
                    onChange={(v) => setElectricityMeter(v as Property['electricityMeter'])}
                    options={POWER_OPTIONS.map(o => ({ value: o, label: o }))}
                    variant="sidebar"
                    ariaLabel="Electricity meter"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Amenities * <span className="text-slate-500 font-normal">({amenities.length} selected)</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
                  {AMENITY_OPTIONS.map(name => {
                    const on = amenities.includes(name);
                    return (
                      <label
                        key={name}
                        className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-colors ${
                          on
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggleAmenity(name)}
                          className="rounded accent-emerald-500"
                        />
                        <span className="truncate">{name}</span>
                      </label>
                    );
                  })}
                </div>
                {errorFor('amenities') && (
                  <p className="text-[11px] text-red-400 font-bold mt-1.5">{errorFor('amenities')}</p>
                )}
              </div>
            </div>

            {/* SECTION 5: WHAT THE LISTING CARD SHOWS */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Home className="w-4 h-4" />
                <span>5. Unit specs shown on the listing card</span>
              </h4>
              <p className="text-[11px] text-slate-500 -mt-1">
                These appear on the card a house hunter sees before clicking through.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Bedrooms *</label>
                  <input
                    type="number" min={0} required value={bedrooms}
                    onChange={(e) => setBedrooms(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Bathrooms *</label>
                  <input
                    type="number" min={0} required value={bathrooms}
                    onChange={(e) => setBathrooms(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Floor area m² *</label>
                  <input
                    type="number" min={1} required value={squareMeters}
                    onChange={(e) => setSquareMeters(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Parking spaces</label>
                  <input
                    type="number" min={0} value={parkingSpaces}
                    onChange={(e) => setParkingSpaces(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Service charge (KSh)</label>
                  <input
                    type="number" min={0} value={serviceChargeKsh}
                    onChange={(e) => setServiceChargeKsh(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Furnishing *</label>
                  <SelectDropdown
                    value={furnishing}
                    onChange={(v) => setFurnishing(v as Property['houseDetails']['furnishing'])}
                    options={FURNISHING_OPTIONS.map(o => ({ value: o, label: o }))}
                    variant="sidebar"
                    ariaLabel="Furnishing"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Available from *</label>
                  <input
                    type="text" required value={availableFrom}
                    onChange={(e) => setAvailableFrom(e.target.value)}
                    placeholder="Immediate, or 1 Oct 2026"
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Managed by *</label>
                  <SelectDropdown
                    value={managedBy}
                    onChange={(v) => setManagedBy(v as NonNullable<Property['managedBy']>)}
                    options={MANAGED_OPTIONS.map(o => ({ value: o, label: o }))}
                    variant="sidebar"
                    ariaLabel="Managed by"
                  />
                </div>
                <label className="flex items-center gap-2 p-2.5 mt-5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer text-xs font-bold text-slate-300">
                  <input
                    type="checkbox"
                    checked={petsAllowed}
                    onChange={(e) => setPetsAllowed(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>Pets allowed</span>
                </label>
              </div>
            </div>

            {/* SECTION 6: MAP PIN */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                <span>6. Map pin</span>
              </h4>
              <p className="text-[11px] text-slate-500 -mt-1">
                Where the building actually is. Every listing used to carry the same CBD
                coordinates, so every map pin pointed at the wrong place.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Latitude *</label>
                  <input
                    type="number" step="0.0001" required value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Longitude *</label>
                  <input
                    type="number" step="0.0001" required value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                  />
                </div>
              </div>
              {errorFor('coordinates') && (
                <p className="text-[11px] text-red-400 font-bold">{errorFor('coordinates')}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!navigator.geolocation) {
                    addToast('Not supported', 'This device cannot share its location.', 'error');
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    pos => {
                      setLat(Number(pos.coords.latitude.toFixed(6)));
                      setLng(Number(pos.coords.longitude.toFixed(6)));
                      addToast('Pin set', 'Using your current location.', 'success');
                    },
                    () => addToast('Could not locate', 'Enter the coordinates by hand.', 'error')
                  );
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Use my current location</span>
              </button>
            </div>

            {/* SECTION 7: LANDLORD DETAILS — caretakers only */}
            {userRole === 'caretaker' && (
              <div className="space-y-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-4 h-4" />
                  <span>7. Who owns this building?</span>
                </h4>
                <p className="text-[11px] text-amber-200/80 -mt-1">
                  You are adding a building you do not own, so we need the landlord on record.
                  The listing goes live immediately and an admin reviews it. When the landlord
                  registers with this number, they can claim it.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-amber-200 mb-1">Landlord name *</label>
                    <input
                      type="text" required value={landlordName}
                      onChange={(e) => setLandlordName(e.target.value)}
                      placeholder="Jane Wairimu"
                      className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                    />
                    {errorFor('landlordClaim.name') && (
                      <p className="text-[11px] text-red-400 font-bold mt-1">{errorFor('landlordClaim.name')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-200 mb-1">Landlord phone *</label>
                    <input
                      type="tel" required value={landlordPhone}
                      onChange={(e) => setLandlordPhone(e.target.value)}
                      placeholder="0712 345 678"
                      className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                    />
                    {errorFor('landlordClaim.phone') && (
                      <p className="text-[11px] text-red-400 font-bold mt-1">{errorFor('landlordClaim.phone')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-200 mb-1">Landlord email</label>
                    <input
                      type="email" value={landlordEmail}
                      onChange={(e) => setLandlordEmail(e.target.value)}
                      placeholder="optional"
                      className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Submit Action */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-black shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{busy ? 'Saving…' : 'Create Story Building First'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
