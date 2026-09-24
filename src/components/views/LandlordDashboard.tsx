import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CARETAKERS } from '../../data/mockData';
import { calculatePropertyStats } from '../../data/mockUnitsData';
import { PropertyHouseUnit } from '../../types';
import { UnitUploadModal } from '../common/UnitUploadModal';
import { UnitInventoryManager } from '../common/UnitInventoryManager';
import { EditBuildingModal } from '../common/EditBuildingModal';
import { AddBuildingModal } from '../common/AddBuildingModal';
import { EditListingCardModal } from '../common/EditListingCardModal';
import { SelectDropdown } from '../common/SelectDropdown';
import { BuildingTeamPanel } from '../common/BuildingTeamPanel';
import { NoBuildingsYet } from '../common/NoBuildingsYet';
import { PortalSidebar, PortalSidebarTrigger } from '../common/PortalSidebar';
import { usePublishPortalTabs, type PortalTab } from '../../context/PortalTabsContext';
import {
  Building2, Banknote, Users, TrendingUp, CheckCircle2, Clock, PlusCircle,
  Eye, Edit, ShieldCheck, Key, AlertCircle, ArrowUpRight, Search, Filter,
  Home, MapPin, Phone, MessageSquare, ChevronRight, X, Sparkles, SlidersHorizontal, ArrowLeft,
  Video, Film, Layers, Play, LayoutDashboard, Sliders, Image as ImageIcon
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

type LandlordTab = 'buildingView' | 'overview' | 'portfolio' | 'caretakers' | 'tenants';

export const LandlordDashboard: React.FC = () => {
  // Aliased, so every use below is scoped to this landlord's own blocks rather
  // than every listing on the platform. With mock data the two were the same
  // thing; with real accounts they are not.
  const { setActivePage, addToast, managedProperties: properties, currentUser,
          unitsMap, saveUnit, backendLive,
          setSelectedPropertyId: selectPropertyGlobally } = useApp();

  const [activeTab, setActiveTab] = useState<LandlordTab>('buildingView');
  // 'prop-1' is a mock id and does not exist once there is a backend, so the
  // selection falls back to the first building actually in the catalogue.
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('prop-1');

  useEffect(() => {
    if (properties.length && !properties.some(p => p.id === selectedPropertyId)) {
      setSelectedPropertyId(properties[0].id);
    }
  }, [properties, selectedPropertyId]);

  /**
   * Mirrors the local selection into the app-wide one.
   *
   * This dashboard tracks which building is open in its own state and never
   * told the rest of the app, which was fine when every building came from the
   * mock catalogue and its units were already in memory. With a backend the
   * units are fetched per building, and the fetch keys off the app-wide
   * selection — so without this the dashboard shows a building and none of its
   * units.
   */
  useEffect(() => {
    if (selectedPropertyId && selectedPropertyId !== 'all') {
      selectPropertyGlobally(selectedPropertyId);
    }
  }, [selectedPropertyId, selectPropertyGlobally]);
  const [buildingSubTab, setBuildingSubTab] = useState<'units' | 'inventory' | 'details'>('units');

  // Changing tab here never changes `activePage`, so App's scroll reset does
  // not fire: picking a tab from the bottom of a long portfolio grid opened
  // the next one already scrolled past its heading. Every tab starts at the
  // top, the same way a page navigation does.
  //
  // selectedPropertyId is in the deps because opening a different building
  // from the sidebar leaves the tab on 'buildingView' — only the id changes,
  // and that is still a new screen to the reader.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    // On a phone the sidebar sits above the content rather than beside it, so
    // leaving it open after a tab is picked buries the tab that was just
    // opened. Closing here catches every route in — the sidebar's own tools,
    // the pill bar in the content column, and the building switcher — instead
    // of each handler having to remember.
    setIsMobileSidebarOpen(false);
  }, [activeTab, selectedPropertyId, buildingSubTab]);
  const [sidebarSearch, setSidebarSearch] = useState<string>('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Units state management
  // Unit filters
  const [unitStatusFilter, setUnitStatusFilter] = useState<string>('all');
  const [unitSearchQuery, setUnitSearchQuery] = useState<string>('');

  // Unit Upload / Edit Modal state
  const [isUnitModalOpen, setIsUnitModalOpen] = useState<boolean>(false);
  const [editingUnit, setEditingUnit] = useState<PropertyHouseUnit | null>(null);

  // Edit Building Specs state
  const [isEditBuildingOpen, setIsEditBuildingOpen] = useState<boolean>(false);

  // Editor for the public-facing listing card (title, specs, amenities).
  const [isEditListingOpen, setIsEditListingOpen] = useState<boolean>(false);

  // Add New Story Building modal state
  const [isAddBuildingOpen, setIsAddBuildingOpen] = useState<boolean>(false);

  const revenueData = [
    { month: 'Mar', revenue: 420000 },
    { month: 'Apr', revenue: 450000 },
    { month: 'May', revenue: 480000 },
    { month: 'Jun', revenue: 510000 },
    { month: 'Jul', revenue: 580000 },
    { month: 'Aug', revenue: 620000 },
  ];


  /**
   * The sidebar lists buildings, not areas — a building card carries its own
   * location badge and the open building shows the full address, so the search
   * box is the only filter. It still matches on area, street and county, which
   * is what the removed location chips were for.
   */
  const filteredProperties = properties.filter(p => {
    const query = sidebarSearch.toLowerCase();
    return (
      p.title.toLowerCase().includes(query) ||
      p.location.area.toLowerCase().includes(query) ||
      p.location.street.toLowerCase().includes(query) ||
      p.location.county.toLowerCase().includes(query) ||
      (p.buildingName ? p.buildingName.toLowerCase().includes(query) : false)
    );
  });

  /**
   * Whoever registered as the landlord owns this portfolio, so the header
   * carries their account name rather than a fixed company. Falls back to the
   * role if the account somehow has no name on it.
   */
  const ownerName = currentUser.name.trim() || 'Landlord';
  const ownerFirstName = ownerName.split(' ')[0];

  const selectedProperty = properties.find(p => p.id === selectedPropertyId);

  /**
   * Distinct caretakers across this landlord's own blocks.
   *
   * The badge used to read the mock roster's length, so a landlord with no
   * buildings at all was told they had three caretakers. Falls back to the
   * mock roster only in local prototype mode, where there are no assignments
   * to count.
   */
  const caretakerCount = backendLive
    ? new Set(properties.flatMap(p => p.caretakerIds ?? [])).size
    : CARETAKERS.length;
  const currentUnits = selectedPropertyId !== 'all' ? (unitsMap[selectedPropertyId] || []) : Object.values(unitsMap).flat();
  const selectedStats = selectedPropertyId !== 'all' ? calculatePropertyStats(currentUnits) : null;

  // Filter units
  const displayedUnits = currentUnits.filter(u => {
    const matchesStatus =
      unitStatusFilter === 'all' ? true :
      unitStatusFilter === 'occupied' ? u.status === 'Occupied' :
      unitStatusFilter === 'vacant' ? (u.status === 'Vacant - Ready for Viewing' || u.status === 'Cleaning in Progress') :
      unitStatusFilter === 'maintenance' ? u.status === 'Maintenance / Repairs' : true;

    const matchesSearch =
      u.unitNumber.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
      u.houseType.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
      (u.tenantName && u.tenantName.toLowerCase().includes(unitSearchQuery.toLowerCase()));

    return matchesStatus && matchesSearch;
  });

  /**
   * Every occupied unit in the portfolio, not just the block the switcher
   * happens to sit on: the tab badge counts all of them, so the directory
   * under it has to list all of them too.
   *
   * Each row carries its building, because unit numbers restart in every
   * block — "Apt 101" on its own does not say which house a tenant lives in.
   * Sorted by building, then by unit number read as a number so Apt 9 comes
   * before Apt 10.
   */
  const tenantRows = useMemo(() => {
    return Object.entries(unitsMap)
      .flatMap(([propertyId, units]) => {
        const property = properties.find(p => p.id === propertyId);
        const buildingName = property?.buildingName || property?.title || 'Unassigned block';
        const buildingAddress = property
          ? `${property.location.street}, ${property.location.area}`
          : '';
        return units
          .filter(u => u.status === 'Occupied')
          .map(unit => ({ unit, buildingName, buildingAddress }));
      })
      .sort((a, b) =>
        a.buildingName.localeCompare(b.buildingName) ||
        a.unit.unitNumber.localeCompare(b.unit.unitNumber, undefined, { numeric: true })
      );
  }, [unitsMap, properties]);

  const handleSaveUnit = (savedUnit: PropertyHouseUnit) => {
    // The units live in context now: the caretaker console and the admin audit
    // see this the moment it lands, and it survives a reload.
    saveUnit(savedUnit);

    addToast(
      'Unit Saved',
      `Unit ${savedUnit.unitNumber} (${savedUnit.houseType}) saved successfully with ${savedUnit.unitVideoUrl ? '1 video walkthrough attached (< 2 mins)' : 'no video'}.`,
      'success'
    );
  };

  const handleOpenAddUnit = () => {
    setEditingUnit(null);
    setIsUnitModalOpen(true);
  };

  const handleOpenEditUnit = (unit: PropertyHouseUnit) => {
    setEditingUnit(unit);
    setIsUnitModalOpen(true);
  };

  // Calculate global portfolio stats
  let totalPortfolioUnits = 0;
  let totalPortfolioOccupied = 0;
  let totalPortfolioVacant = 0;
  let totalPortfolioMonthlyRev = 0;

  (Object.values(unitsMap) as PropertyHouseUnit[][]).forEach(units => {
    const stats = calculatePropertyStats(units);
    totalPortfolioUnits += stats.total;
    totalPortfolioOccupied += stats.occupied;
    totalPortfolioVacant += stats.vacantTotal;
    totalPortfolioMonthlyRev += stats.totalMonthlyRent;
  });

  /* Published to the navbar's menu sheet, so the portal's tabs are reachable
     from the site menu on a phone rather than only from the pill bar and the
     drawer inside the page. The drawer itself stays: it is a searchable
     building picker, not a tab list, and a search field does not belong in a
     menu sheet. */
  const landlordTabs: PortalTab[] = [
    { id: 'buildingView', label: 'Building Units', Icon: Building2 },
    { id: 'overview', label: 'Revenue Overview', Icon: LayoutDashboard },
    { id: 'portfolio', label: 'Properties Overview', Icon: Layers, badge: `${properties.length}` },
    { id: 'caretakers', label: 'On-Site Caretakers', Icon: Key, badge: `${caretakerCount}` },
    { id: 'tenants', label: 'Tenant Directory', Icon: Users, badge: `${totalPortfolioOccupied}` },
  ];

  usePublishPortalTabs({
    title: 'Portfolio tools',
    tabs: landlordTabs,
    activeId: activeTab,
    // The landing tab, and therefore what Dashboard already means.
    rootTabId: 'buildingView',
    onSelect: (id) => setActiveTab(id as LandlordTab),
  });

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Header — sticky under the site header (h-14) and one row deep:
            the menu, who is signed in, and the two upload actions. The way out
            lives at the foot of the sidebar rather than costing a row here. */}
        <div className="sticky top-[3.75rem] z-30 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3 shadow-lg">
          <div className="min-w-0 flex items-center gap-2 sm:gap-2.5">
            <PortalSidebarTrigger
              onClick={() => setIsMobileSidebarOpen(true)}
              label="Buildings & Portfolio Tools"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                {/* The surname is the first thing to go when the row is tight. */}
                <span className="hidden sm:inline">{ownerName}</span>
                <span className="sm:hidden">{ownerFirstName}</span>
              </h1>
              <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className="hidden sm:inline">Verified Owner • </span>
                {properties.length} blocks • {totalPortfolioUnits} units
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Only the building lives at this level. A unit belongs to a
                block, so it is added from inside the open building — where the
                block it lands in is unambiguous — not from a portal-wide bar. */}
            <button
              onClick={() => setIsAddBuildingOpen(true)}
              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black shadow-sm transition-all flex items-center gap-1.5"
              aria-label="Add a story building"
              title="Create a new parent story building/property block first"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">+ Add Building</span>
            </button>
          </div>
        </div>

        {/* Sidebar + Main Dashboard Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LANDLORD NAVIGATION SIDEBAR — a column from lg, a drawer below it */}
          <PortalSidebar
            open={isMobileSidebarOpen}
            onClose={() => setIsMobileSidebarOpen(false)}
            title="Buildings & Portfolio Tools"
          >
            {/* Primary Section: Building Names */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Managed Building Blocks</span>
                </span>
                <span className="text-[10px] text-slate-400 font-bold">
                  {filteredProperties.length} of {properties.length}
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search building, area, street..."
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* List of Building Names with Prominent Location Badges */}
              <div className="space-y-2 max-h-[30rem] overflow-y-auto pr-1">
                {filteredProperties.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400 italic">
                    No buildings found matching filters.
                  </div>
                ) : (
                  filteredProperties.map((p) => {
                    const pUnits = unitsMap[p.id] || [];
                    const isSelected = selectedPropertyId === p.id && activeTab === 'buildingView';
                    const vacantCount = p.unitInventory && p.unitInventory.length > 0
                      ? p.unitInventory.reduce((acc, curr) => acc + (curr.availableUnits || 0), 0)
                      : (p.availableUnitsCount || 3);

                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPropertyId(p.id);
                          setActiveTab('buildingView');
                          setIsMobileSidebarOpen(false);
                        }}
                        className={`w-full text-left p-3 rounded-2xl text-xs transition-all flex flex-col gap-2 group ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-bold ring-2 ring-emerald-400/50'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            }`}>
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div className="truncate">
                              <div className="truncate font-extrabold text-xs leading-snug">{p.title}</div>
                              <div className={`text-[10px] font-medium mt-0.5 ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                                {pUnits.length} total units
                              </div>
                            </div>
                          </div>

                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : vacantCount > 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                          }`}>
                            {vacantCount} vacant
                          </span>
                        </div>

                        {/* PROMINENT HIGHLIGHTED LOCATION TAG */}
                        <div className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-white/15 text-white border border-white/20'
                            : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                        }`}>
                          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="truncate">📍 {p.location.area}, {p.location.county} ({p.location.street})</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Global Portfolio Navigation */}
            <div className="space-y-1 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                Portfolio Tools
              </div>

              {[
                { id: 'overview' as LandlordTab, label: 'Revenue Overview', icon: LayoutDashboard },
                { id: 'portfolio' as LandlordTab, label: 'Properties Overview', icon: Layers, badge: `${properties.length}` },
                { id: 'caretakers' as LandlordTab, label: 'On-Site Caretakers', icon: Key, badge: `${caretakerCount}` },
                { id: 'tenants' as LandlordTab, label: 'Tenant Directory', icon: Users, badge: `${totalPortfolioOccupied}` },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between transition-all ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-md'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{tab.label}</span>
                    </div>
                    {tab.badge && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Video Rules Callout */}
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Video className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Unit Video Constraint</span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                Max <strong>1 video clip</strong> per unit upload, strictly <strong>&lt; 2 minutes (120s max)</strong>.
              </p>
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

          {/* MAIN TAB CONTENT DISPLAY */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {/* A new landlord owns nothing yet. Every control below assumes a
                building to act on, so they get the empty state instead of a
                switcher with nothing in it. */}
            {properties.length === 0 ? (
              <NoBuildingsYet role="landlord" onAddBuilding={() => setIsAddBuildingOpen(true)} />
            ) : (
            <>
            {/* TOP QUICK NAVIGATION & BUILDING SWITCHER BAR */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-sm space-y-2.5 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                {/* Building Switcher Dropdown */}
                <div className="flex items-center gap-2.5 flex-1 min-w-0 sm:min-w-[240px]">
                  <div className="hidden sm:flex w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 items-center justify-center shrink-0 font-bold">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                      <span className="sm:hidden">Building</span>
                      <span className="hidden sm:inline">Quick Building Switcher</span>
                    </label>
                    <SelectDropdown
                      value={selectedPropertyId}
                      onChange={(v) => {
                        setSelectedPropertyId(v);
                        setActiveTab('buildingView');
                      }}
                      options={properties.map(p => ({
                        value: p.id,
                        label: `${p.title} — ${p.location.area} (${p.availableUnitsCount ?? 0} vacant)`,
                      }))}
                      variant="sidebar"
                      ariaLabel="Quick building switcher"
                    />
                  </div>
                </div>

                {/* Quick Action Buttons */}
                {/* "+ Add Building" is missing on a phone on purpose — the
                    header above already carries it, and repeating it here was
                    half the clutter in this card. */}
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <button
                    onClick={() => setIsAddBuildingOpen(true)}
                    className="hidden sm:flex px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-sm items-center gap-1.5 transition-all"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>+ Add Building</span>
                  </button>
                  <button
                    onClick={() => setIsEditBuildingOpen(true)}
                    className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-all"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Specs</span>
                  </button>
                  <button
                    onClick={handleOpenAddUnit}
                    className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-black shadow-sm flex items-center gap-1.5 transition-all"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>+ Unit &amp; Video</span>
                  </button>
                </div>
              </div>

              {/* Horizontal Tab Navigation Pill Bar */}
              {/* One row at every width. Five equal columns rather than a wrap,
                  no icons, and a short label on the phone — the icons and the
                  full titles together could not fit five abreast anywhere. */}
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5 pb-0.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                {[
                  { id: 'buildingView' as LandlordTab, label: 'Building Units', short: 'Units' },
                  { id: 'overview' as LandlordTab, label: 'Revenue', short: 'Revenue' },
                  { id: 'portfolio' as LandlordTab, label: 'Portfolio', short: 'Blocks', badge: `${properties.length}` },
                  { id: 'caretakers' as LandlordTab, label: 'Caretakers', short: 'Staff', badge: `${caretakerCount}` },
                  { id: 'tenants' as LandlordTab, label: 'Tenants', short: 'Tenants', badge: `${totalPortfolioOccupied}` },
                ].map(tab => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      title={tab.label}
                      className={`min-w-0 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-black'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span className="sm:hidden truncate">{tab.short}</span>
                      <span className="hidden sm:inline truncate">{tab.label}</span>
                      {tab.badge && (
                        <span className={`hidden sm:inline px-1.5 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                        }`}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BUILDING VIEW (Opened directly when clicking a Building Name in the sidebar) */}
            {activeTab === 'buildingView' && selectedProperty && (
              <div className="space-y-6">
                {/* Building Banner Header */}
                <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-900 text-white space-y-3 sm:space-y-5 shadow-xl border border-slate-800 relative overflow-hidden">
                  {/* Breaks at lg, not md: the action buttons never shrink, so
                      at tablet widths the row left the title a sliver and the
                      building name stacked one word per line. */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
                    {/* On a phone this is a compact identity block: no
                        "Building Block" chip (the card is plainly a building),
                        a title clamped to two lines, and the address and
                        caretaker on one line each instead of a wrapped
                        paragraph. Everything returns in full from `sm`. */}
                    <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
                      <img
                        loading="lazy"
                        decoding="async"
                        src={selectedProperty.images[0]}
                        alt={selectedProperty.title}
                        className="w-11 h-11 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl object-cover border-2 border-emerald-500/50 shrink-0 shadow-md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[11px] font-extrabold uppercase tracking-wider">
                            Building Block
                          </span>
                          <span className="px-2 py-0.5 sm:px-3 rounded-full bg-amber-500/20 text-amber-300 text-[10px] sm:text-xs font-black flex items-center gap-1 border border-amber-500/30 max-w-full truncate">
                            <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{selectedProperty.location.area}, {selectedProperty.location.county}</span>
                          </span>
                        </div>
                        <h2 className="text-sm sm:text-2xl font-black text-white mt-1 break-words leading-snug line-clamp-2 sm:line-clamp-none">
                          {selectedProperty.title}
                        </h2>
                        <div className="text-[10px] sm:text-xs text-slate-300 mt-1 space-y-0.5 sm:space-y-0 sm:flex sm:items-center sm:gap-x-3 sm:flex-wrap">
                          <div className="font-extrabold text-amber-400 truncate sm:overflow-visible sm:whitespace-normal">
                            <span className="hidden sm:inline">Street: </span>
                            {selectedProperty.location.street}
                          </div>
                          <span className="hidden sm:inline">•</span>
                          <div className="text-slate-400 truncate sm:overflow-visible sm:whitespace-normal">
                            <span className="hidden sm:inline">On-Site Caretaker: </span>
                            <strong className="text-white">{selectedProperty.caretaker.name}</strong> ({selectedProperty.caretaker.phone})
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        onClick={() => setIsEditListingOpen(true)}
                        title="Edit the title, specs and amenities shown on the public listing card"
                        className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] sm:text-xs font-black shadow-md flex items-center gap-1.5 sm:gap-2 transition-all"
                      >
                        <Edit className="w-4 h-4" />
                        <span>Listing Card</span>
                      </button>

                      <button
                        onClick={() => setIsEditBuildingOpen(true)}
                        className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] sm:text-xs font-black shadow-md flex items-center gap-1.5 sm:gap-2 transition-all"
                      >
                        <Building2 className="w-4 h-4" />
                        <span className="sm:hidden">Specs</span>
                        <span className="hidden sm:inline">Update Building Specs</span>
                      </button>

                      <button
                        onClick={handleOpenAddUnit}
                        className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-black shadow-md flex items-center gap-1.5 sm:gap-2 transition-all"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span className="sm:hidden">Add Unit</span>
                        <span className="hidden sm:inline">Add Unit + Video</span>
                      </button>
                    </div>
                  </div>

                  {/* Video Limit Banner */}
                  {/* Three lines of policy on a phone is more than a rule of
                      thumb deserves — it says the same thing in one. */}
                  <div className="px-2.5 py-2 sm:p-3 rounded-xl sm:rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] sm:text-xs flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                      <span className="sm:hidden">1 video per unit, under 2 minutes.</span>
                      <span className="hidden sm:inline"><strong>Unit Video Policy:</strong> Max 1 video clip per unit • Duration strictly <strong>&lt; 2 minutes (120s max)</strong>.</span>
                    </div>
                    <span className="hidden sm:inline text-[10px] font-extrabold uppercase bg-amber-500/20 px-2.5 py-0.5 rounded-full text-amber-300">
                      Enforced
                    </span>
                  </div>

                  {/* Building Sub-Navigation Tabs */}
                  <div className="grid grid-cols-3 sm:flex sm:flex-wrap sm:items-center gap-1 sm:gap-2 pt-2 border-t border-slate-800">
                    {[
                      { id: 'units' as const, label: 'House Units & Videos', short: 'Units', icon: Film, badge: `${displayedUnits.length} units` },
                      { id: 'inventory' as const, label: 'Unit Inventory & Vacant Count', short: 'Inventory', icon: SlidersHorizontal, badge: 'Live Count' },
                      { id: 'details' as const, label: 'Building Features & Caretaker Info', short: 'Features', icon: Building2 },
                    ].map((st) => {
                      const Icon = st.icon;
                      const isActive = buildingSubTab === st.id;
                      return (
                        <button
                          key={st.id}
                          onClick={() => setBuildingSubTab(st.id)}
                          title={st.label}
                          className={`min-w-0 sm:min-w-fit sm:shrink-0 px-1.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[10px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${
                            isActive
                              ? 'bg-emerald-500 text-white shadow-md'
                              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <Icon className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                          <span className="sm:hidden truncate">{st.short}</span>
                          <span className="hidden sm:inline sm:whitespace-nowrap">{st.label}</span>
                          {st.badge && (
                            <span className={`hidden sm:inline text-[10px] px-2 py-0.5 rounded-full shrink-0 ${isActive ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-300'}`}>
                              {st.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* SUB-TAB 1: HOUSE UNITS & VIDEOS */}
                {buildingSubTab === 'units' && (
                  <div className="space-y-4">
                    {/* Search & Status Filters */}
                    <div className="p-4 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 shadow-sm">
                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Filter unit A1, studio, tenant name..."
                          value={unitSearchQuery}
                          onChange={(e) => setUnitSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        {[
                          { id: 'all', label: 'All Units' },
                          { id: 'vacant', label: 'Vacant Units' },
                          { id: 'occupied', label: 'Occupied' },
                          { id: 'maintenance', label: 'Maintenance' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setUnitStatusFilter(f.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                              unitStatusFilter === f.id
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Units Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {displayedUnits.length === 0 ? (
                        <div className="col-span-full p-8 rounded-3xl glass-card text-center text-slate-500 text-xs space-y-2 bg-white dark:bg-slate-900">
                          <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
                          <div>No house units matching the filter in this building.</div>
                        </div>
                      ) : (
                        displayedUnits.map((unit) => (
                          <div
                            key={unit.id}
                            className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900 shadow-sm hover:border-emerald-500/50 transition-all"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{selectedProperty.title}</div>
                                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                                  {unit.unitNumber} <span className="text-xs font-semibold text-slate-500">({unit.houseType})</span>
                                </h3>
                              </div>

                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${
                                unit.status === 'Occupied' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                                unit.status === 'Vacant - Ready for Viewing' ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' :
                                'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}>
                                {unit.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100 dark:border-slate-800">
                              <div>
                                <span className="text-[10px] text-slate-400">Rent per Month:</span>
                                <div className="font-extrabold text-emerald-600 dark:text-emerald-400">KSh {unit.rentKsh.toLocaleString()}</div>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400">Floor Level:</span>
                                <div className="font-bold text-slate-800 dark:text-slate-200">Floor {unit.floor}</div>
                              </div>
                            </div>

                            {/* Images Gallery Thumbnail Preview */}
                            {unit.unitImages && unit.unitImages.length > 0 && (
                              <div className="pt-1">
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

                            {/* Video & Photo Badges & Edit Button */}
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
                                onClick={() => handleOpenEditUnit(unit)}
                                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>Edit Photos & Video</span>
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: INVENTORY & COUNTS */}
                {buildingSubTab === 'inventory' && (
                  <UnitInventoryManager
                    property={selectedProperty}
                    userRoleTitle="Landlord / Property Manager"
                  />
                )}

                {/* SUB-TAB 3: BUILDING DETAILS & CARETAKER */}
                {buildingSubTab === 'details' && (
                  <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 shadow-sm">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span>{selectedProperty.title} Specifications & Contacts</span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-slate-400 font-bold">Location & Address</span>
                        <div className="font-extrabold text-slate-900 dark:text-white text-sm">{selectedProperty.location.area}</div>
                        <div className="text-slate-500">{selectedProperty.location.street}</div>
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-slate-400 font-bold">On-Site Caretaker</span>
                        <div className="font-extrabold text-slate-900 dark:text-white text-sm">{selectedProperty.caretaker.name}</div>
                        <div className="text-emerald-600 dark:text-emerald-400 font-bold">{selectedProperty.caretaker.phone}</div>
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-slate-400 font-bold">Rent Payment Account</span>
                        <div className="font-extrabold text-slate-900 dark:text-white text-sm">M-Pesa STK Push / Paybill</div>
                        <div className="text-amber-500 font-bold">Paybill: 400200 • Acc: {selectedProperty.id.toUpperCase()}</div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">Property Amenities & Features:</span>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {selectedProperty.amenities.map(a => (
                          <span key={a} className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold border border-slate-200 dark:border-slate-700">
                            ✓ {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: OVERVIEW & REVENUE */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-2 bg-white dark:bg-slate-900">
                    <div className="text-xs text-slate-400 font-bold flex justify-between items-center">
                      <span>Total Portfolio Units</span>
                      <Building2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">{totalPortfolioUnits}</div>
                    <div className="text-[11px] text-emerald-600 font-bold">{totalPortfolioOccupied} currently occupied</div>
                  </div>

                  <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-2 bg-white dark:bg-slate-900">
                    <div className="text-xs text-slate-400 font-bold flex justify-between items-center">
                      <span>Monthly Rent Revenue</span>
                      <Banknote className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      KSh {totalPortfolioMonthlyRev.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">Auto M-Pesa STK push collects on 1st</div>
                  </div>

                  <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-2 bg-white dark:bg-slate-900">
                    <div className="text-xs text-slate-400 font-bold flex justify-between items-center">
                      <span>Occupancy Rate</span>
                      <TrendingUp className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {Math.round((totalPortfolioOccupied / (totalPortfolioUnits || 1)) * 100)}%
                    </div>
                    <div className="text-[11px] text-amber-500 font-bold">{totalPortfolioVacant} vacant units available</div>
                  </div>

                  <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-2 bg-white dark:bg-slate-900">
                    <div className="text-xs text-slate-400 font-bold flex justify-between items-center">
                      <span>Assigned Caretakers</span>
                      <Key className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">{caretakerCount}</div>
                    <div className="text-[11px] text-emerald-600 font-bold">100% on-site coverage</div>
                  </div>
                </div>

                {/* Revenue Chart */}
                <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-4 bg-white dark:bg-slate-900">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">6-Month Rent Collection Trajectory (KSh)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={revenueData}>
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip />
                        <Bar dataKey="revenue" fill="#10b981" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PORTFOLIO properties */}
            {activeTab === 'portfolio' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Properties Portfolio Blocks</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {properties.map((p) => {
                    const pUnits = unitsMap[p.id] || [];
                    const pStats = calculatePropertyStats(pUnits);
                    return (
                      <div key={p.id} className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900">
                        <div className="relative rounded-2xl overflow-hidden h-36">
                          <img
  loading="lazy"
  decoding="async" src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
                          <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-slate-950/80 text-white text-[10px] font-bold">
                            {pStats.total} Units
                          </span>
                        </div>
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{p.title}</h4>
                          <p className="text-xs text-slate-400">{p.location.area}, {p.location.county}</p>
                        </div>
                        <div className="flex items-center justify-between text-xs text-emerald-600 font-bold pt-2 border-t border-slate-100 dark:border-slate-800">
                          <span>Monthly Rent: KSh {pStats.totalMonthlyRent.toLocaleString()}</span>
                          <button
                            onClick={() => {
                              setSelectedPropertyId(p.id);
                              setActiveTab('units');
                            }}
                            className="text-slate-900 dark:text-white underline hover:text-emerald-500"
                          >
                            Manage Units & Videos &rarr;
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: CARETAKERS */}
            {activeTab === 'caretakers' && (
              <div className="space-y-4">
                {/* Real assignment and the audit trail for the selected block.
                    The mock roster below is kept for the local prototype, where
                    there are no accounts to assign. */}
                {backendLive && selectedProperty && (
                  <BuildingTeamPanel property={selectedProperty} />
                )}
                {backendLive && !selectedProperty && (
                  <p className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    Pick a building first — caretakers are assigned per building, not to your whole portfolio.
                  </p>
                )}

                {!backendLive && (
                  <>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Assigned On-Site Caretakers</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {CARETAKERS.map((ct) => (
                    <div key={ct.id} className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900">
                      <div className="flex items-center gap-3">
                        <img
  loading="lazy"
  decoding="async" src={ct.avatar} alt={ct.name} className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{ct.name}</h4>
                          <div className="text-xs text-emerald-600 font-bold">{ct.phone}</div>
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Assigned to: <strong>{ct.assignedPropertyTitles?.join(', ') || 'Kilimani & Westlands Blocks'}</strong>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <span className="text-amber-500 font-bold">★ {ct.rating}/5.0 Rating</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Active Duty</span>
                      </div>
                    </div>
                  ))}
                </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 5: TENANTS DIRECTORY */}
            {activeTab === 'tenants' && (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Tenant Directory &amp; Leases</h3>
                  <span className="text-[11px] font-bold text-slate-400">
                    {tenantRows.length} occupied {tenantRows.length === 1 ? 'unit' : 'units'} across {properties.length} blocks
                  </span>
                </div>
                <div className="p-4 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                  {/* min-w keeps the columns from crushing into each other on a
                      phone; the card scrolls sideways instead of wrapping the
                      house number away from the tenant it belongs to. */}
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold">
                        <th className="pb-3 pr-4">Building</th>
                        <th className="pb-3 pr-4">House No.</th>
                        <th className="pb-3 pr-4">Tenant Name</th>
                        <th className="pb-3 pr-4">Contact</th>
                        <th className="pb-3 pr-4 whitespace-nowrap">Monthly Rent</th>
                        <th className="pb-3 whitespace-nowrap">Lease End</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {tenantRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            No occupied units yet — tenants appear here once a unit is marked Occupied.
                          </td>
                        </tr>
                      ) : tenantRows.map(({ unit, buildingName, buildingAddress }) => (
                        <tr key={unit.id} className="align-top">
                          <td className="py-3 pr-4">
                            <div className="font-bold text-slate-900 dark:text-white">{buildingName}</div>
                            {buildingAddress && (
                              <div className="text-[10px] text-slate-400 mt-0.5">{buildingAddress}</div>
                            )}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span className="font-black text-slate-900 dark:text-white">{unit.unitNumber}</span>
                            <div className="text-[10px] text-slate-400 mt-0.5">Floor {unit.floor} • {unit.houseType}</div>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-700 dark:text-slate-200">{unit.tenantName || 'Tenant'}</td>
                          <td className="py-3 pr-4 text-emerald-600 font-bold whitespace-nowrap">{unit.tenantPhone || '+254 7XX XXX XXX'}</td>
                          <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">KSh {unit.rentKsh.toLocaleString()}</td>
                          <td className="py-3 text-slate-400 whitespace-nowrap">{unit.leaseEnd || '2027-01-01'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            </>
            )}
          </div>
        </div>
      </div>

      {/* Unit Upload & Video Modal */}
      <UnitUploadModal
        isOpen={isUnitModalOpen}
        onClose={() => setIsUnitModalOpen(false)}
        initialUnit={editingUnit}
        defaultPropertyId={selectedPropertyId !== 'all' ? selectedPropertyId : (properties[0]?.id ?? '')}
        onSaveUnit={handleSaveUnit}
      />

      {/* Edit Building Specs Modal */}
      {selectedProperty && (
        <EditBuildingModal
          isOpen={isEditBuildingOpen}
          onClose={() => setIsEditBuildingOpen(false)}
          property={selectedProperty}
          userRoleTitle="Landlord"
        />
      )}

      {/* Listing Card Editor — what the landing page shows */}
      {selectedProperty && (
        <EditListingCardModal
          isOpen={isEditListingOpen}
          onClose={() => setIsEditListingOpen(false)}
          property={selectedProperty}
          userRoleTitle="Landlord"
          onDeleted={() => {
            // The open building no longer exists; fall back to the first one.
            const next = properties.find(p => p.id !== selectedPropertyId);
            if (next) setSelectedPropertyId(next.id);
            setActiveTab('overview');
          }}
        />
      )}

      {/* Add New Story Building Modal */}
      <AddBuildingModal
        isOpen={isAddBuildingOpen}
        onClose={() => setIsAddBuildingOpen(false)}
        userRoleTitle="Landlord"
        onBuildingAdded={(newBuildingId) => {
          setSelectedPropertyId(newBuildingId);
          setActiveTab('buildingView');
        }}
      />
    </div>
  );
};
