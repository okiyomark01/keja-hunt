import React, { useState, useEffect } from 'react';
import { Property, HouseTypeInventory, HouseType } from '../../types';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from './SelectDropdown';
import {
  Building2, Plus, Trash2, CheckCircle2, Save, Minus, Layers,
  Key, Users, Wrench, Sparkles, AlertCircle, Home, MapPin
} from 'lucide-react';

interface UnitInventoryManagerProps {
  property: Property;
  onInventorySaved?: () => void;
  userRoleTitle?: string;
}

export const UnitInventoryManager: React.FC<UnitInventoryManagerProps> = ({
  property,
  onInventorySaved,
  userRoleTitle = 'Landlord / Caretaker'
}) => {
  const { updatePropertyDetails, addToast, houseTypes } = useApp();

  // Single site-wide source: whatever the admin has configured.
  const HOUSE_TYPES_OPTIONS: HouseType[] = houseTypes
    .filter(t => t.active !== false)
    .sort((a, b) => a.order - b.order)
    .map(t => t.name);

  // Building metadata state
  const [buildingTitle, setBuildingTitle] = useState<string>(property.title || '');
  const [totalFloors, setTotalFloors] = useState<number>(property.houseDetails?.totalFloors || 5);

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
        houseType: property.type || 'One Bedroom',
        availableUnits: property.availableUnitsCount || 3,
        occupiedUnits: Math.max(0, (property.totalUnitsInBuilding || 10) - (property.availableUnitsCount || 3)),
        maintenanceUnits: 1,
        totalUnits: property.totalUnitsInBuilding || 10,
        rentKsh: property.priceKsh || 25000,
      }
    ];
  };

  const [inventoryList, setInventoryList] = useState<HouseTypeInventory[]>(getInitialInventory);
  const [selectedNewType, setSelectedNewType] = useState<HouseType>(HOUSE_TYPES_OPTIONS[0] || 'Studio');

  useEffect(() => {
    setBuildingTitle(property.title || '');
    setTotalFloors(property.houseDetails?.totalFloors || 5);
    setInventoryList(getInitialInventory());
  }, [property.id, property.unitInventory, property.title]);

  const handleCountChange = (index: number, field: 'availableUnits' | 'occupiedUnits' | 'maintenanceUnits' | 'rentKsh', val: number) => {
    const validVal = Math.max(0, val);
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: validVal };

      // Recalculate total units for this category
      const avail = item.availableUnits || 0;
      const occ = item.occupiedUnits || 0;
      const maint = item.maintenanceUnits || 0;
      item.totalUnits = avail + occ + maint;

      updated[index] = item;
      return updated;
    });
  };

  const quickOccupy = (index: number) => {
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      if (item.availableUnits > 0) {
        item.availableUnits -= 1;
        item.occupiedUnits = (item.occupiedUnits || 0) + 1;
        item.totalUnits = item.availableUnits + item.occupiedUnits + (item.maintenanceUnits || 0);
        updated[index] = item;
        addToast('Tenant Moved In', `Marked 1 ${item.houseType} unit occupied. ${item.availableUnits} remaining vacant.`, 'info');
      } else {
        addToast('All Occupied', `No vacant ${item.houseType} units remaining!`, 'error');
      }
      return updated;
    });
  };

  const quickVacate = (index: number) => {
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      item.availableUnits += 1;
      if ((item.occupiedUnits || 0) > 0) {
        item.occupiedUnits = (item.occupiedUnits || 0) - 1;
      }
      item.totalUnits = item.availableUnits + (item.occupiedUnits || 0) + (item.maintenanceUnits || 0);
      updated[index] = item;
      addToast('Unit Marked Vacant', `1 ${item.houseType} unit marked vacant. ${item.availableUnits} ready for viewing.`, 'success');
      return updated;
    });
  };

  const quickMaintenance = (index: number) => {
    setInventoryList(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      item.maintenanceUnits = (item.maintenanceUnits || 0) + 1;
      if (item.availableUnits > 0) {
        item.availableUnits -= 1;
      }
      item.totalUnits = item.availableUnits + (item.occupiedUnits || 0) + item.maintenanceUnits;
      updated[index] = item;
      addToast('Under Maintenance', `1 ${item.houseType} unit logged for cleaning / repairs.`, 'info');
      return updated;
    });
  };

  const addHouseTypeRow = () => {
    if (inventoryList.some(item => item.houseType === selectedNewType)) {
      addToast('Already Exists', `${selectedNewType} is already in the building breakdown.`, 'info');
      return;
    }

    const newItem: HouseTypeInventory = {
      houseType: selectedNewType,
      availableUnits: 2,
      occupiedUnits: 6,
      maintenanceUnits: 1,
      totalUnits: 9,
      rentKsh: property.priceKsh || 20000,
    };

    setInventoryList(prev => [...prev, newItem]);
    addToast('House Type Added', `Added ${selectedNewType} to property inventory.`, 'success');
  };

  const removeRow = (index: number) => {
    if (inventoryList.length <= 1) {
      addToast('Cannot Remove', 'Building must have at least one unit inventory record.', 'error');
      return;
    }
    setInventoryList(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveAll = () => {
    const totalBuildingUnits = inventoryList.reduce((acc, curr) => acc + (curr.totalUnits || 0), 0);

    updatePropertyDetails(property.id, {
      title: buildingTitle.trim() || property.title,
      buildingName: buildingTitle.trim() || property.buildingName || property.title,
      floorsCount: totalFloors,
      totalUnitsInBuilding: totalBuildingUnits,
      unitInventory: inventoryList
    });

    addToast(
      'Building Specs & Inventory Saved!',
      `Updated ${buildingTitle} (${totalFloors} floors, ${totalBuildingUnits} total units) across all views.`,
      'success'
    );

    if (onInventorySaved) onInventorySaved();
  };

  const grandTotalUnits = inventoryList.reduce((acc, curr) => acc + (curr.totalUnits || 0), 0);
  const grandAvailableUnits = inventoryList.reduce((acc, curr) => acc + (curr.availableUnits || 0), 0);
  const grandOccupiedUnits = inventoryList.reduce((acc, curr) => acc + (curr.occupiedUnits || 0), 0);
  const grandMaintenanceUnits = inventoryList.reduce((acc, curr) => acc + (curr.maintenanceUnits || 0), 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-extrabold uppercase tracking-wider border border-emerald-500/20">
              {userRoleTitle} Tool
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Live Story Building Sync</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Story Building Specs & Unit Inventory Counter</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Update building name, floors, and unit counts by status (Available, Occupied, Under Maintenance).
          </p>
        </div>

        {/* Live Status Aggregation Chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-black flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-amber-500" />
            <span>{totalFloors} Floors</span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black flex items-center gap-1.5">
            <Key className="w-4 h-4" />
            <span>{grandAvailableUnits} Vacant</span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-black flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            <span>{grandOccupiedUnits} Occupied</span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center gap-1.5">
            <Wrench className="w-4 h-4" />
            <span>{grandMaintenanceUnits} Maint.</span>
          </div>
        </div>
      </div>

      {/* Building Overview Inputs (Name & Floors) */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
            Story Building Name
          </label>
          <input
            type="text"
            value={buildingTitle}
            onChange={(e) => setBuildingTitle(e.target.value)}
            placeholder="e.g. Greenwood Apartments Block A"
            className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
            Number of Floors / Stories
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              max="50"
              value={totalFloors}
              onChange={(e) => setTotalFloors(parseInt(e.target.value) || 1)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-extrabold text-amber-600 dark:text-amber-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <Layers className="w-4 h-4 text-amber-500 absolute left-3 top-2.5" />
          </div>
        </div>
      </div>

      {/* Rows of House Types */}
      <div className="space-y-4">
        {inventoryList.map((item, idx) => {
          const occupancyRate = item.totalUnits > 0
            ? Math.round(((item.occupiedUnits || 0) / item.totalUnits) * 100)
            : 0;

          return (
            <div
              key={item.houseType + idx}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 transition-all hover:border-emerald-500/30"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-xs">
                    #{idx + 1}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.houseType}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>Occupancy: {occupancyRate}% occupied</span>
                      <span>•</span>
                      <span className={item.availableUnits > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                        {item.availableUnits > 0 ? `${item.availableUnits} Vacant` : '0 Vacant'}
                      </span>
                      <span>•</span>
                      <span>Total: {item.totalUnits} units</span>
                    </div>
                  </div>
                </div>

                {/* Quick Caretaker Action Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => quickOccupy(idx)}
                    title="Tenant moved in - Mark 1 unit occupied"
                    className="px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500 hover:text-white text-sky-700 dark:text-sky-300 text-xs font-bold transition-all flex items-center gap-1"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>+ Occupied</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickVacate(idx)}
                    title="Unit vacated - Mark 1 unit vacant"
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Vacant</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickMaintenance(idx)}
                    title="Flag unit under maintenance"
                    className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-300 text-xs font-bold transition-all flex items-center gap-1"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>+ Maint.</span>
                  </button>
                </div>
              </div>

              {/* Number Inputs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                <div>
                  <label className="block text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
                    🟢 Vacant / Available
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={item.availableUnits}
                    onChange={(e) => handleCountChange(idx, 'availableUnits', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500 text-xs font-black text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="e.g. 3"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-1">
                    🔵 Rented / Occupied
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={item.occupiedUnits || 0}
                    onChange={(e) => handleCountChange(idx, 'occupiedUnits', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-500 text-xs font-black text-sky-600 dark:text-sky-400 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    placeholder="e.g. 6"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1">
                    🟠 Under Maintenance
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={item.maintenanceUnits || 0}
                    onChange={(e) => handleCountChange(idx, 'maintenanceUnits', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-500 text-xs font-black text-amber-600 dark:text-amber-400 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    placeholder="e.g. 1"
                  />
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                      Monthly Rent (KSh)
                    </label>
                    <input
                      type="number"
                      step="500"
                      min="0"
                      value={item.rentKsh || ''}
                      onChange={(e) => handleCountChange(idx, 'rentKsh', parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      placeholder="e.g. 25000"
                    />
                  </div>

                  {inventoryList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 mb-0.5"
                      title="Remove house type"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New House Type Row Bar & Save Button */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <SelectDropdown
            value={selectedNewType}
            onChange={(v) => setSelectedNewType(v as HouseType)}
            options={HOUSE_TYPES_OPTIONS.map(ht => ({ value: ht, label: ht }))}
            variant="sidebar"
            ariaLabel="House type to add"
            className="w-44"
          />

          <button
            type="button"
            onClick={addHouseTypeRow}
            className="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            <span>Add House Type</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveAll}
          className="w-full sm:w-auto px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg hover:shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>Save Building & Unit Breakdown</span>
        </button>
      </div>
    </div>
  );
};
