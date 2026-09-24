import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { NoBuildingsYet } from '../common/NoBuildingsYet';
import { calculatePropertyStats } from '../../data/mockUnitsData';
import { PropertyHouseUnit } from '../../types';
import { UnitUploadModal } from '../common/UnitUploadModal';
import { UnitInventoryManager } from '../common/UnitInventoryManager';
import { PortalSidebar, PortalSidebarTrigger } from '../common/PortalSidebar';
import { usePublishPortalTabs, type PortalTab } from '../../context/PortalTabsContext';
import { EditBuildingModal } from '../common/EditBuildingModal';
import { AddBuildingModal } from '../common/AddBuildingModal';
import { EditListingCardModal } from '../common/EditListingCardModal';
import { UnitStatusSelect } from '../common/UnitStatusSelect';
import {
  HOT_FEE_KSH, HOT_DURATION_DAYS, isHotActive, hotExpiryLabel
} from '../../utils/hotListing';
import {
  MessageSquare, Building2, Search, Edit, Flame, Hourglass, ArrowLeft,
  Video, PlusCircle, Wrench, LayoutDashboard, ChevronRight, DoorOpen, Users,
  Image as ImageIcon
} from 'lucide-react';

/**
 * The sidebar picks one of two things: the portfolio-wide overview, or a
 * single building. Everything a building needs then lives inside that
 * building's own page, rather than as a separate top-level tab that could
 * disagree with whichever building was selected.
 */
type CaretakerView =
  | { kind: 'overview' }
  | { kind: 'building'; propertyId: string };

type BuildingTab = 'units' | 'inventory';

/** Who this hub is signed in as — stamped on hot requests to admin. */
/**
 * Fallback only. The signed-in caretaker's own name is used when there is one;
 * this stands in for the local prototype, which has no accounts.
 */
const CARETAKER_NAME = 'Juma Omondi';

export const CaretakerDashboard: React.FC = () => {
  // Aliased to the blocks this caretaker is actually assigned to. The page
  // already claimed to show "your assigned blocks" while listing every
  // building on the platform.
  const { setActivePage, addToast, managedProperties: properties, hotRequests,
          requestHotSlot, unitsMap, saveUnit, setUnitStatus, currentUser } = useApp();

  const [view, setView] = useState<CaretakerView>({ kind: 'overview' });
  const [buildingTab, setBuildingTab] = useState<BuildingTab>('units');
  const [sidebarSearch, setSidebarSearch] = useState<string>('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Switching view here never changes `activePage`, so App's scroll reset does
  // not fire: opening a building from halfway down the dashboard dropped you
  // halfway down the building. Every switch starts at the top, the same way a
  // page navigation does.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    // Same reason as the landlord dashboard: on a phone the sidebar stacks
    // above the content, so it has to get out of the way once a building or
    // tab is chosen, whichever control did the choosing.
    setIsMobileSidebarOpen(false);
  }, [view.kind, view.kind === 'building' ? view.propertyId : null, buildingTab]);

  const [unitSearchQuery, setUnitSearchQuery] = useState<string>('');

  // Unit Upload / Edit Modal state
  const [isUnitModalOpen, setIsUnitModalOpen] = useState<boolean>(false);
  const [editingUnit, setEditingUnit] = useState<PropertyHouseUnit | null>(null);

  // Edit Building Specs state
  const [isEditBuildingOpen, setIsEditBuildingOpen] = useState<boolean>(false);

  // Editor for the public-facing listing card (title, specs, amenities).
  const [isEditListingOpen, setIsEditListingOpen] = useState<boolean>(false);

  // Add New Story Building state
  const [isAddBuildingOpen, setIsAddBuildingOpen] = useState<boolean>(false);

  const filteredProperties = properties.filter(p => {
    const query = sidebarSearch.trim().toLowerCase();
    if (!query) return true;
    return (
      p.title.toLowerCase().includes(query) ||
      p.location.area.toLowerCase().includes(query) ||
      p.location.street.toLowerCase().includes(query) ||
      p.location.county.toLowerCase().includes(query) ||
      (p.buildingName || '').toLowerCase().includes(query)
    );
  });

  /** Per-building stats, computed once and reused by the sidebar and both views. */
  const statsByProperty = useMemo(() => {
    const map: Record<string, ReturnType<typeof calculatePropertyStats>> = {};
    properties.forEach(p => {
      map[p.id] = calculatePropertyStats(unitsMap[p.id] || []);
    });
    return map;
  }, [properties, unitsMap]);

  /** Portfolio totals across every assigned block. */
  const portfolio = useMemo(
    () =>
      properties.reduce(
        (acc, p) => {
          const s = statsByProperty[p.id];
          return {
            total: acc.total + s.total,
            occupied: acc.occupied + s.occupied,
            vacantReady: acc.vacantReady + s.vacantReady,
            cleaning: acc.cleaning + s.cleaning,
            maintenance: acc.maintenance + s.maintenance,
          };
        },
        { total: 0, occupied: 0, vacantReady: 0, cleaning: 0, maintenance: 0 }
      ),
    [properties, statsByProperty]
  );

  // A building is only "selected" while its page is open. The overview owns no
  // building, so nothing downstream has to guess which one it means.
  /** Every unit under repair across the blocks this caretaker manages. */
  const unitsUnderRepair = useMemo(
    () => properties.flatMap(p =>
      (unitsMap[p.id] ?? [])
        .filter(u => u.status === 'Maintenance / Repairs')
        .map(unit => ({ unit, buildingName: p.buildingName || p.title }))
    ),
    [properties, unitsMap]
  );

  const selectedProperty =
    view.kind === 'building'
      ? properties.find(p => p.id === view.propertyId) || properties[0]
      : null;
  const currentUnits = selectedProperty ? unitsMap[selectedProperty.id] || [] : [];
  const selectedStats = selectedProperty ? statsByProperty[selectedProperty.id] : null;

  const openBuilding = (propertyId: string) => {
    setView({ kind: 'building', propertyId });
    setBuildingTab('units');
    setUnitSearchQuery('');
    setIsMobileSidebarOpen(false);
  };

  /**
   * Promotion state for the selected building. Active and pending are tracked
   * separately rather than as one enum: a live run can have a renewal waiting
   * on the admin desk, and the caretaker needs to see both at once.
   */
  const isPromoted = !!selectedProperty && isHotActive(selectedProperty);
  const hasPendingRequest = !!selectedProperty && hotRequests.some(
    r => r.propertyId === selectedProperty.id && r.status === 'pending'
  );
  const hasLapsed = !isPromoted && !!selectedProperty?.hotUntil;

  const displayedUnits = currentUnits.filter(u =>
    u.unitNumber.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    u.houseType.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    (u.tenantName && u.tenantName.toLowerCase().includes(unitSearchQuery.toLowerCase()))
  );

  const updateUnitStatus = (unitId: string, newStatus: PropertyHouseUnit['status']) => {
    setUnitStatus(selectedProperty.id, unitId, newStatus);
    addToast('Status Updated', `House unit status changed to "${newStatus}"`, 'success');
  };

  const handleSaveUnit = (savedUnit: PropertyHouseUnit) => {
    saveUnit(savedUnit);

    addToast(
      'Unit Upload Saved',
      `Unit ${savedUnit.unitNumber} updated. ${savedUnit.unitVideoUrl ? '1 Video attached (< 2 mins)' : ''}`,
      'success'
    );
  };

  /* Published to the navbar's menu sheet.

     This portal has no tab bar to mirror — its navigation is the overview plus
     one entry per assigned building — so those are what it publishes. The
     drawer inside the page stays: it carries a search field over the same
     list, which is what makes it usable once a caretaker holds more buildings
     than a menu can reasonably show. */
  const caretakerTabs: PortalTab[] = [
    { id: 'overview', label: 'General Dashboard', Icon: LayoutDashboard },
    ...properties.map((prop): PortalTab => ({
      id: `building:${prop.id}`,
      label: prop.buildingName || prop.title,
      Icon: Building2,
      badge: `${statsByProperty[prop.id]?.vacantTotal ?? 0} vacant`,
      urgent: (statsByProperty[prop.id]?.vacantTotal ?? 0) > 0,
    })),
  ];

  usePublishPortalTabs({
    title: 'Assigned buildings',
    tabs: caretakerTabs,
    // The general dashboard is where the portal opens; Dashboard is it.
    rootTabId: 'overview',
    activeId: view.kind === 'overview' ? 'overview' : `building:${view.propertyId}`,
    onSelect: (id) => {
      if (id === 'overview') setView({ kind: 'overview' });
      else openBuilding(id.slice('building:'.length));
    },
  });

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Banner — sticky under the site header (h-14), so the two primary
            actions stay reachable however far down the unit list you are.
            One row instead of three: the badge and stats sit inline with the
            name rather than stacked above and below it. */}
        <div className="sticky top-[3.75rem] z-30 rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white px-2.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3 shadow-lg">
          <div className="min-w-0 flex items-center gap-2 sm:gap-2.5">
            <PortalSidebarTrigger
              onClick={() => setIsMobileSidebarOpen(true)}
              label="Assigned Buildings"
              tone="dark"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
                {currentUser.name || CARETAKER_NAME}
              </h1>
              <span className="block text-[10px] sm:text-[11px] text-emerald-100/70 truncate">
                {properties.length} blocks • <span className="font-bold text-amber-300">4.9★</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Only the building lives at this level — a unit is added from
                inside the open building, where its block is unambiguous. */}
            <button
              onClick={() => setIsAddBuildingOpen(true)}
              className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black shadow-sm transition-all flex items-center gap-1.5"
              aria-label="Add a story building"
              title="Create a new parent story building/property block first"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">+ Add Building</span>
            </button>
          </div>
        </div>

        {/* Sidebar + Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SIDEBAR — one job: pick the overview, or pick a building.
              A column from lg, a drawer below it. */}
          <PortalSidebar
            open={isMobileSidebarOpen}
            onClose={() => setIsMobileSidebarOpen(false)}
            title="Assigned Buildings"
          >
            <button
              onClick={() => {
                setView({ kind: 'overview' });
                setIsMobileSidebarOpen(false);
              }}
              className={`w-full text-left px-4 py-3 rounded-2xl flex items-center gap-3 transition-all ${
                view.kind === 'overview'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span className="text-sm font-extrabold">General Dashboard</span>
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Buildings
                </span>
                <span className="text-[10px] font-bold text-slate-400">{properties.length}</span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Find a building..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1 max-h-[26rem] overflow-y-auto pr-1">
                {filteredProperties.length === 0 && (
                  <p className="px-2 py-6 text-center text-xs text-slate-400">No building matches that search.</p>
                )}

                {filteredProperties.map((p) => {
                  const stats = statsByProperty[p.id];
                  const isOpen = view.kind === 'building' && view.propertyId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => openBuilding(p.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-2xl transition-all ${
                        isOpen
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/50'
                          : 'border border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold truncate ${isOpen ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'}`}>
                          {p.buildingName || p.title}
                        </span>
                        <span className="shrink-0 text-[10px] font-extrabold text-amber-600 dark:text-amber-400">
                          {stats.vacantTotal} vacant
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {p.location.area} • {stats.total} units
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* The way out of the portal. At the foot of the panel rather than
                above the header, where it cost a full row on a phone. */}
            <button
              onClick={() => setActivePage('home')}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-2.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Home</span>
            </button>
          </PortalSidebar>

          {/* MAIN CONTENT */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {/* A caretaker holds the role everywhere but can act only on the
                buildings they are attached to. Until a landlord assigns them —
                or they add a building themselves — there is nothing to manage. */}
            {properties.length === 0 && (
              <NoBuildingsYet role="caretaker" onAddBuilding={() => setIsAddBuildingOpen(true)} />
            )}

            {/* ---------------- GENERAL DASHBOARD ---------------- */}
            {properties.length > 0 && view.kind === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">General Dashboard</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Every unit across your {properties.length} assigned {properties.length === 1 ? 'block' : 'blocks'}, at a glance.
                  </p>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Units', value: portfolio.total, tone: 'text-slate-900 dark:text-white', Icon: Building2, iconTone: 'text-slate-400' },
                    { label: 'Available', value: portfolio.vacantReady, tone: 'text-emerald-600 dark:text-emerald-400', Icon: DoorOpen, iconTone: 'text-emerald-500' },
                    { label: 'Occupied', value: portfolio.occupied, tone: 'text-slate-900 dark:text-white', Icon: Users, iconTone: 'text-blue-500' },
                    { label: 'Maintenance', value: portfolio.maintenance + portfolio.cleaning, tone: 'text-amber-600 dark:text-amber-400', Icon: Wrench, iconTone: 'text-amber-500' },
                  ].map(({ label, value, tone, Icon, iconTone }) => (
                    <div key={label} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
                        <Icon className={`w-4 h-4 ${iconTone}`} />
                      </div>
                      <div className={`text-3xl font-black ${tone}`}>{value}</div>
                    </div>
                  ))}
                </div>

                {/* Per-building breakdown — the same numbers, one row each. */}
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Buildings</h3>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {properties.map((p) => {
                      const stats = statsByProperty[p.id];
                      return (
                        <button
                          key={p.id}
                          onClick={() => openBuilding(p.id)}
                          className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {p.buildingName || p.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {p.location.area}, {p.location.county}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-center">
                            <div>
                              <div className="text-sm font-black text-slate-900 dark:text-white">{stats.total}</div>
                              <div className="text-[10px] text-slate-400">Total</div>
                            </div>
                            <div>
                              <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">{stats.vacantReady}</div>
                              <div className="text-[10px] text-slate-400">Available</div>
                            </div>
                            <div>
                              <div className="text-sm font-black text-slate-900 dark:text-white">{stats.occupied}</div>
                              <div className="text-[10px] text-slate-400">Occupied</div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-300 hidden sm:block" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-amber-500" />
                      <span>Repairs &amp; Plumber Logs</span>
                    </h3>
                    {/* The units actually under repair, rather than a fixed
                        example. A caretaker opening this panel needs to know
                        which of their houses are out of service today. */}
                    {unitsUnderRepair.length === 0 ? (
                      <p className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs">
                        Nothing under repair across your blocks right now.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {unitsUnderRepair.map(({ unit, buildingName }) => (
                          <li
                            key={unit.id}
                            className="p-3.5 rounded-2xl bg-amber-500/10 text-amber-900 dark:text-amber-300 text-xs"
                          >
                            <span className="font-bold">Unit {unit.unitNumber}</span>
                            {' · '}{buildingName}
                            <span className="block text-[11px] opacity-80 mt-0.5">
                              {unit.houseType} on floor {unit.floor} — out of service until repairs finish.
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-emerald-600" />
                      <span>Tenant Inbox</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Direct messages from tenants in your assigned blocks.
                    </p>
                    <button
                      onClick={() => setActivePage('chat')}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                    >
                      Open Chat Room
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- ONE BUILDING ---------------- */}
            {view.kind === 'building' && selectedProperty && selectedStats && (
              <div className="space-y-5">
                <button
                  onClick={() => setView({ kind: 'overview' })}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-emerald-600 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>General Dashboard</span>
                </button>

                <div className="space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-xl font-black text-slate-900 dark:text-white">
                        {selectedProperty.buildingName || selectedProperty.title}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {selectedProperty.location.street}, {selectedProperty.location.area},{' '}
                        {selectedProperty.location.county}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {isPromoted && (
                        <span className="px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-black flex items-center gap-2">
                          <Flame className="w-3.5 h-3.5" />
                          <span>Hot • {hotExpiryLabel(selectedProperty.hotUntil)}</span>
                        </span>
                      )}

                      {hasPendingRequest ? (
                        <span className="px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-xs font-black flex items-center gap-2">
                          <Hourglass className="w-3.5 h-3.5" />
                          <span>{isPromoted ? 'Renewal Pending' : 'Hot Slot Pending'}</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => requestHotSlot(selectedProperty.id, currentUser.name || CARETAKER_NAME)}
                          title={
                            isPromoted
                              ? `KSh ${HOT_FEE_KSH.toLocaleString()} adds ${HOT_DURATION_DAYS} days on top of the days you have left — nothing is lost by renewing early`
                              : `KSh ${HOT_FEE_KSH.toLocaleString()} for ${HOT_DURATION_DAYS} days on the home page, once admin approves`
                          }
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-black shadow-sm flex items-center gap-2 transition-all"
                        >
                          <Flame className="w-3.5 h-3.5 text-rose-400" />
                          <span>{isPromoted || hasLapsed ? 'Renew Hot Slot' : 'Request Hot Slot'}</span>
                        </button>
                      )}

                      <button
                        onClick={() => setIsEditListingOpen(true)}
                        title="Edit the title, specs and amenities shown on the public listing card"
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-black shadow-sm flex items-center gap-2 transition-all"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Listing Card</span>
                      </button>

                      <button
                        onClick={() => setIsEditBuildingOpen(true)}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-sm flex items-center gap-2 transition-all"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Building Specs</span>
                      </button>

                      <button
                        onClick={() => {
                          setEditingUnit(null);
                          setIsUnitModalOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center gap-2"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Add Unit</span>
                      </button>
                    </div>
                  </div>

                  {/* The three numbers a caretaker is asked for on the phone. */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                    {[
                      { label: 'Total Apartments', value: selectedStats.total, tone: 'text-slate-900 dark:text-white' },
                      { label: 'Available', value: selectedStats.vacantReady, tone: 'text-emerald-600 dark:text-emerald-400' },
                      { label: 'Occupied', value: selectedStats.occupied, tone: 'text-slate-900 dark:text-white' },
                      { label: 'Cleaning / Repairs', value: selectedStats.cleaning + selectedStats.maintenance, tone: 'text-amber-600 dark:text-amber-400' },
                    ].map(({ label, value, tone }) => (
                      <div key={label} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</div>
                        <div className={`text-2xl font-black mt-1 ${tone}`}>{value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  {([
                    { id: 'units' as BuildingTab, label: 'Units & Videos' },
                    { id: 'inventory' as BuildingTab, label: 'Inventory Counter' },
                  ]).map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setBuildingTab(tab.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        buildingTab === tab.id
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>


                {buildingTab === 'inventory' && (
                  <UnitInventoryManager
                    property={selectedProperty}
                    userRoleTitle="On-Site Caretaker"
                  />
                )}

                {buildingTab === 'units' && (
                  <div className="space-y-5">

                {/* Filter */}
                <div className="p-4 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search unit number or tenant..."
                      value={unitSearchQuery}
                      onChange={(e) => setUnitSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Units List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayedUnits.map((unit) => (
                    <div
                      key={unit.id}
                      className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm hover:border-emerald-500/50 transition-all"
                    >
                      {/* Stacked until xl: the units grid goes two-up from md, so
                          from md to lg the card is only ~350px and the fixed
                          status select squeezed the house number until
                          "(Two Bedroom)" broke onto its own line. */}
                      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                            {unit.unitNumber} <span className="text-xs font-semibold text-slate-500">({unit.houseType})</span>
                          </h3>
                          <div className="text-xs text-slate-400">Floor {unit.floor} • KSh {unit.rentKsh.toLocaleString()}/mo</div>
                        </div>

                        <UnitStatusSelect
                          value={unit.status}
                          onChange={(status) => updateUnitStatus(unit.id, status)}
                          className="w-full xl:w-48 shrink-0"
                        />
                      </div>

                      {/* Images Gallery Thumbnail Preview */}
                      {unit.unitImages && unit.unitImages.length > 0 && (
                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                          <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400 mb-1">
                            <span className="flex items-center gap-1">
                              <ImageIcon className="w-3 h-3 text-emerald-500" />
                              <span>Unit Photos ({unit.unitImages.length}/12)</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                            {unit.unitImages.map((imgUrl, imgIdx) => (
                              <img
                                loading="lazy"
                                decoding="async"
                                key={imgIdx}
                                src={imgUrl}
                                alt={`Unit ${unit.unitNumber} photo ${imgIdx + 1}`}
                                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Video & Photo Badges */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {unit.unitImages && unit.unitImages.length > 0 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px] flex items-center gap-1">
                              <ImageIcon className="w-3 h-3" />
                              <span>{unit.unitImages.length} Photos</span>
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No photos</span>
                          )}

                          {unit.unitVideoUrl ? (
                            <div className="flex items-center gap-1 text-[10px] text-amber-500 font-extrabold bg-amber-500/10 px-2 py-0.5 rounded-lg">
                              <Video className="w-3 h-3 fill-current" />
                              <span>1 Video ({unit.unitVideoDurationSeconds || 85}s)</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No video</span>
                          )}
                        </div>

                        <button
                          onClick={() => {
                            setEditingUnit(unit);
                            setIsUnitModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Edit Photos & Video</span>
                        </button>
                      </div>
                    </div>
                  ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Unit Upload & Video Modal — needs a building to put the unit in, and a
          caretaker with no assignments has none. */}
      {(selectedProperty || properties.length > 0) && (
        <UnitUploadModal
          isOpen={isUnitModalOpen}
          onClose={() => setIsUnitModalOpen(false)}
          initialUnit={editingUnit}
          defaultPropertyId={selectedProperty?.id ?? properties[0].id}
          onSaveUnit={handleSaveUnit}
        />
      )}

      {/* Edit Building Specs Modal — only meaningful with a building open */}
      {selectedProperty && (
        <EditBuildingModal
          isOpen={isEditBuildingOpen}
          onClose={() => setIsEditBuildingOpen(false)}
          property={selectedProperty}
          userRoleTitle="On-Site Caretaker"
        />
      )}

      {/* Listing Card Editor — what the landing page shows */}
      {selectedProperty && (
        <EditListingCardModal
          isOpen={isEditListingOpen}
          onClose={() => setIsEditListingOpen(false)}
          property={selectedProperty}
          userRoleTitle="On-Site Caretaker"
          onDeleted={() => setView({ kind: 'overview' })}
        />
      )}

      {/* Add New Story Building Modal */}
      <AddBuildingModal
        isOpen={isAddBuildingOpen}
        onClose={() => setIsAddBuildingOpen(false)}
        userRoleTitle="On-Site Caretaker"
        onBuildingAdded={(newBuildingId) => openBuilding(newBuildingId)}
      />
    </div>
  );
};
