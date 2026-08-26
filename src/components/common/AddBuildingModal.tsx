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
  const { addProperty, setSelectedPropertyId, addToast, houseTypes } = useApp();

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
  const [waterContinuous, setWaterContinuous] = useState(true);
  const [tokenElectricity, setTokenElectricity] = useState(true);
  const [hasCctv, setHasCctv] = useState(true);
  const [hasElevator, setHasElevator] = useState(true);
  const [hasParking, setHasParking] = useState(true);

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

  const handleCreateBuilding = (e: React.FormEvent) => {
    e.preventDefault();

    if (!buildingTitle.trim()) {
      addToast('Building Name Required', 'Please provide a name for the story building.', 'error');
      return;
    }

    const newId = `prop-building-${Date.now()}`;
    const heroImg = customPhotoUrl.trim() || selectedPhotoUrl;
    const totalBuildingUnits = inventoryList.reduce((acc, curr) => acc + (curr.totalUnits || 0), 0);
    const totalVacant = inventoryList.reduce((acc, curr) => acc + (curr.availableUnits || 0), 0);

    const newBuildingProperty: Property = {
      id: newId,
      title: buildingTitle.trim(),
      buildingName: buildingName.trim() || buildingTitle.trim(),
      description: `${buildingTitle.trim()} is a modern ${totalFloors}-storey property block located in ${area.trim()}, ${county.trim()}.`,
      type: inventoryList[0]?.houseType || HOUSE_TYPES_OPTIONS[0] || 'One Bedroom',
      priceKsh: priceKsh,
      depositKsh: depositKsh,
      bedrooms: 1,
      bathrooms: 1,
      squareMeters: 65,
      verified: true,
      // A new block has not paid for anything yet: a hot slot is requested from
      // the caretaker hub and starts only once an admin approves and bills it.
      hot: false,
      waterSupply: waterContinuous ? 'Continuous 24/7' : 'Water Tank',
      electricityMeter: tokenElectricity ? 'Prepaid Token' : 'Postpaid',
      amenities: ['24/7 Water', 'Prepaid Electricity', 'CCTV Security', 'Resident Parking', 'Elevator'],
      location: {
        county: county.trim(),
        area: area.trim(),
        street: street.trim() || `${area.trim()} Main Rd`,
        coordinates: { lat: -1.2921, lng: 36.8219 },
        nearbyLandmarks: [
          { name: 'Shopping Mall', distance: '400m', category: 'Shopping' },
          { name: 'Main Highway', distance: '200m', category: 'Transport' }
        ]
      },
      availableUnitsCount: totalVacant,
      totalUnitsInBuilding: totalBuildingUnits,
      images: [
        heroImg,
        'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80'
      ],
      houseDetails: {
        totalFloors: totalFloors,
        parkingSpaces: hasParking ? 12 : 0,
        furnishing: 'Unfurnished',
        petsAllowed: false,
        availableFrom: 'Immediate'
      },
      caretaker: {
        id: 'ct-new',
        name: 'Samuel Ochieng',
        phone: '+254 722 987654',
        whatsapp: '+254722987654',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        rating: 4.9,
        reviewsCount: 32,
        propertiesManaged: 5,
        verified: true,
        joinedYear: '2022',
        responseTime: '< 15 mins'
      },
      landlord: {
        id: 'll-new',
        name: 'Kariuki Heights Ltd',
        avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
        verified: true,
        kraVerified: true,
        propertiesListed: 6,
        rating: 4.9,
        joinedYear: '2020'
      },
      unitInventory: inventoryList,
      // Full timestamp, not just the date: notifications compare this against
      // the moment a tenant searched, so a house posted this afternoon has to
      // read as newer than a search made this morning.
      createdAt: new Date().toISOString()
    };

    addProperty(newBuildingProperty);
    setSelectedPropertyId(newId);

    addToast(
      '🏢 New Building Created!',
      `Successfully registered ${buildingTitle} (${totalFloors} floors, ${totalBuildingUnits} total units). You can now add unit video tours to it!`,
      'success'
    );

    if (onBuildingAdded) {
      onBuildingAdded(newId);
    }

    onClose();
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
                    <img src={img} alt={`Building exterior preset ${idx + 1}`} className="w-full h-full object-cover" />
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

            {/* SECTION 4: AMENITIES & UTILITIES */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>4. Utilities & Building Amenities</span>
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={waterContinuous}
                    onChange={(e) => setWaterContinuous(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>24/7 Water Supply</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tokenElectricity}
                    onChange={(e) => setTokenElectricity(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>Prepaid Electricity Tokens</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasCctv}
                    onChange={(e) => setHasCctv(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>CCTV & Security</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasElevator}
                    onChange={(e) => setHasElevator(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>High-Speed Elevator</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasParking}
                    onChange={(e) => setHasParking(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>Resident Parking</span>
                </label>
              </div>
            </div>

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
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Create Story Building First</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
