import React, { useState, useEffect } from 'react';
import { Property, HouseTypeInventory, HouseType } from '../../types';
import { useApp } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import { SelectDropdown } from './SelectDropdown';
import {
  X, Building2, Layers, MapPin, CheckCircle2, Save, Plus, Trash2,
  Sparkles, ShieldCheck, Home, Wrench, Users, Key, AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { bySize } from '../../utils/ordering';

interface EditBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  userRoleTitle?: string;
}

export const EditBuildingModal: React.FC<EditBuildingModalProps> = ({
  isOpen,
  onClose,
  property,
  userRoleTitle = 'Landlord / Caretaker'
}) => {
  const { updatePropertyDetails, addToast, houseTypes } = useApp();

  // Single site-wide source: whatever the admin has configured.
  const HOUSE_TYPES_OPTIONS: HouseType[] = bySize(
    houseTypes.filter(t => t.active !== false)
  ).map(t => t.name);

  // Basic Building Specs
  const [title, setTitle] = useState<string>(property.title || '');
  const [buildingName, setBuildingName] = useState<string>(property.buildingName || '');
  const [totalFloors, setTotalFloors] = useState<number>(property.houseDetails?.totalFloors || 5);
  const [area, setArea] = useState<string>(property.location?.area || '');
  const [county, setCounty] = useState<string>(property.location?.county || 'Nairobi');
  const [street, setStreet] = useState<string>(property.location?.street || '');

  // House Type Inventory Breakdown
  const getInitialInventory = (): HouseTypeInventory[] => {
    if (property.unitInventory && property.unitInventory.length > 0) {
      return property.unitInventory.map(item => {
        const avail = item.availableUnits || 0;
        const tot = item.totalUnits || 0;
        const occ = item.occupiedUnits !== undefined ? item.occupiedUnits : Math.max(0, tot - avail);
        const maint = item.maintenanceUnits !== undefined ? item.maintenanceUnits : 0;
        return {
          ...item,
          availableUnits: avail,
          occupiedUnits: occ,
          maintenanceUnits: maint,
          totalUnits: tot > 0 ? tot : (avail + occ + maint)
        };
      });
    }
    return [
      {
        houseType: property.type || HOUSE_TYPES_OPTIONS[0] || 'One Bedroom',
        availableUnits: property.availableUnitsCount || 3,
        occupiedUnits: Math.max(0, (property.totalUnitsInBuilding || 10) - (property.availableUnitsCount || 3)),
        maintenanceUnits: 1,
        totalUnits: property.totalUnitsInBuilding || 10,
        rentKsh: property.priceKsh || 25000
      }
    ];
  };

  const [inventoryList, setInventoryList] = useState<HouseTypeInventory[]>(getInitialInventory);
  const [selectedNewType, setSelectedNewType] = useState<HouseType>(HOUSE_TYPES_OPTIONS[0] || 'Studio');

  useEffect(() => {
    if (property) {
      setTitle(property.title || '');
      setBuildingName(property.buildingName || property.title || '');
      setTotalFloors(property.houseDetails?.totalFloors || 5);
      setArea(property.location?.area || '');
      setCounty(property.location?.county || 'Nairobi');
      setStreet(property.location?.street || '');
      setInventoryList(getInitialInventory());
    }
  }, [property, isOpen]);

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleCountsChange = (index: number, field: 'availableUnits' | 'occupiedUnits' | 'maintenanceUnits' | 'rentKsh', value: number) => {
    const validVal = Math.max(0, value);
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: validVal };

      // Recalculate total units for this house type
      const avail = item.availableUnits || 0;
      const occ = item.occupiedUnits || 0;
      const maint = item.maintenanceUnits || 0;
      item.totalUnits = avail + occ + maint;

      updated[index] = item;
      return updated;
    });
  };

  const handleTotalUnitsManualChange = (index: number, val: number) => {
    const newTotal = Math.max(0, val);
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      item.totalUnits = newTotal;

      // Adjust occupied if total drops below sum
      const sum = (item.availableUnits || 0) + (item.occupiedUnits || 0) + (item.maintenanceUnits || 0);
      if (sum > newTotal) {
        const diff = sum - newTotal;
        item.occupiedUnits = Math.max(0, (item.occupiedUnits || 0) - diff);
      }
      updated[index] = item;
      return updated;
    });
  };

  const addHouseTypeRow = () => {
    if (inventoryList.some(item => item.houseType === selectedNewType)) {
      addToast('Type Already Exists', `${selectedNewType} is already in the building unit breakdown.`, 'info');
      return;
    }

    const newItem: HouseTypeInventory = {
      houseType: selectedNewType,
      availableUnits: 2,
      occupiedUnits: 6,
      maintenanceUnits: 1,
      totalUnits: 9,
      rentKsh: property.priceKsh || 25000
    };

    setInventoryList(prev => [...prev, newItem]);
    addToast('House Type Added', `Added ${selectedNewType} to building breakdown.`, 'success');
  };

  const removeRow = (index: number) => {
    if (inventoryList.length <= 1) {
      addToast('Cannot Remove', 'Building must have at least one unit type breakdown.', 'error');
      return;
    }
    setInventoryList(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveBuilding = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      addToast('Name Required', 'Please provide a name for the story building.', 'error');
      return;
    }

    const totalBuildingUnits = inventoryList.reduce((acc, curr) => acc + (curr.totalUnits || 0), 0);
    const totalVacant = inventoryList.reduce((acc, curr) => acc + (curr.availableUnits || 0), 0);

    updatePropertyDetails(property.id, {
      title: title.trim(),
      buildingName: buildingName.trim() || title.trim(),
      floorsCount: totalFloors,
      area: area.trim(),
      county: county.trim(),
      street: street.trim(),
      totalUnitsInBuilding: totalBuildingUnits,
      unitInventory: inventoryList
    });

    addToast(
      'Building Specs Updated!',
      `Successfully updated ${title}. Total ${totalBuildingUnits} units (${totalVacant} vacant) across ${totalFloors} floors.`,
      'success'
    );

    onClose();
  };

  // Aggregated Stats
  const grandTotal = inventoryList.reduce((acc, c) => acc + (c.totalUnits || 0), 0);
  const grandVacant = inventoryList.reduce((acc, c) => acc + (c.availableUnits || 0), 0);
  const grandOccupied = inventoryList.reduce((acc, c) => acc + (c.occupiedUnits || 0), 0);
  const grandMaintenance = inventoryList.reduce((acc, c) => acc + (c.maintenanceUnits || 0), 0);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-3xl my-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-white overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between sticky top-0 z-10 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                    {userRoleTitle} Management
                  </span>
                  <span className="text-xs text-slate-400 font-bold">Story Building Specs</span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Update Building & Unit Inventory Breakdown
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

          <form onSubmit={handleSaveBuilding} className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
            {/* Live Stats Summary Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-[10px] font-extrabold text-slate-400 uppercase">Story Floors</div>
                <div className="text-base font-black text-amber-400 flex items-center gap-1 mt-0.5">
                  <Layers className="w-4 h-4" />
                  <span>{totalFloors} Floors</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-[10px] font-extrabold text-slate-400 uppercase">Total Building Units</div>
                <div className="text-base font-black text-white flex items-center gap-1 mt-0.5">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span>{grandTotal} Units</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-[10px] font-extrabold text-slate-400 uppercase">Vacant Available</div>
                <div className="text-base font-black text-emerald-400 flex items-center gap-1 mt-0.5">
                  <Key className="w-4 h-4" />
                  <span>{grandVacant} Ready</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-[10px] font-extrabold text-slate-400 uppercase">Occupied / Repairs</div>
                <div className="text-base font-black text-sky-400 flex items-center gap-1 mt-0.5">
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>{grandOccupied} / {grandMaintenance} Maint.</span>
                </div>
              </div>
            </div>

            {/* SECTION 1: STORY BUILDING BASIC DETAILS */}
            <div className="space-y-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4" />
                <span>1. Building Name, Floors & Address</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Story Building Title / Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Greenwood Heights Block B"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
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
                    Street Address / Landmark
                  </label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g. Argwings Kodhek Road, near Yaya"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: UNIT BREAKDOWN BY HOUSE TYPE (AVAILABLE, OCCUPIED & MAINTENANCE) */}
            <div className="space-y-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-4 h-4" />
                  <span>2. House Type Unit Breakdown (Available, Occupied & Maintenance)</span>
                </h4>
                <span className="text-[11px] text-slate-400">
                  Update live unit counts per house category
                </span>
              </div>

              <div className="space-y-3">
                {inventoryList.map((item, idx) => (
                  <div
                    key={item.houseType + idx}
                    className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 font-black text-xs flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        <span className="font-extrabold text-sm text-white">
                          {item.houseType}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          Total: <strong className="text-white">{item.totalUnits}</strong> units
                        </span>
                        {inventoryList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 transition-colors"
                            title="Delete type"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-extrabold text-emerald-400 uppercase mb-1">
                          🟢 Vacant / Available
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={item.availableUnits}
                          onChange={(e) => handleCountsChange(idx, 'availableUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-emerald-500/50 text-xs font-black text-emerald-300 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-extrabold text-sky-400 uppercase mb-1">
                          🔵 Rented / Occupied
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={item.occupiedUnits || 0}
                          onChange={(e) => handleCountsChange(idx, 'occupiedUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-sky-500/50 text-xs font-black text-sky-300 focus:outline-none focus:border-sky-400"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-extrabold text-amber-400 uppercase mb-1">
                          🟠 Under Maintenance
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={item.maintenanceUnits || 0}
                          onChange={(e) => handleCountsChange(idx, 'maintenanceUnits', parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/50 text-xs font-black text-amber-300 focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">
                          Monthly Rent (KSh)
                        </label>
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={item.rentKsh || 0}
                          onChange={(e) => handleCountsChange(idx, 'rentKsh', parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add New House Type Row */}
              <div className="flex items-center gap-2 pt-2">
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
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 transition-all"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Add House Category</span>
                </button>
              </div>
            </div>

            {/* Footer Form Actions */}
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
                <span>Save Building & Unit Breakdown</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
