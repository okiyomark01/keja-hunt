import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PROPERTIES, CARETAKERS } from '../../data/mockData';
import { getUnitsForProperty } from '../../data/mockUnitsData';
import { PropertyHouseUnit } from '../../types';
import { UnitUploadModal } from '../common/UnitUploadModal';
import { SiteCmsEditor } from '../admin/SiteCmsEditor';
import { LocationsManager } from '../admin/LocationsManager';
import { HouseTypesManager } from '../admin/HouseTypesManager';
import {
  HOT_FEE_KSH, HOT_DURATION_DAYS, isHotActive, hotExpiryLabel
} from '../../utils/hotListing';
import {
  ShieldCheck, Users, Building2, Banknote, AlertCircle, CheckCircle2, XCircle,
  TrendingUp, BarChart3, Settings, MapPin, Eye, LayoutDashboard, Film, Video,
  Search, Edit, Sparkles, Server, Activity, Wrench, Menu, X, Layout, Flame
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';

type AdminTab = 'overview' | 'hot' | 'verifications' | 'units' | 'users' | 'system' | 'cms' | 'taxonomy';

export const AdminDashboard: React.FC = () => {
  const { addToast, properties, hotRequests, approveHotRequest, rejectHotRequest } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [unitSearchQuery, setUnitSearchQuery] = useState<string>('');

  // Units state
  const [unitsMap, setUnitsMap] = useState<Record<string, PropertyHouseUnit[]>>(() => {
    const initial: Record<string, PropertyHouseUnit[]> = {};
    PROPERTIES.forEach(p => {
      initial[p.id] = getUnitsForProperty(p.id, p.priceKsh);
    });
    return initial;
  });

  const [editingUnit, setEditingUnit] = useState<PropertyHouseUnit | null>(null);
  const [isUnitModalOpen, setIsUnitModalOpen] = useState<boolean>(false);

  const pendingHotRequests = hotRequests.filter(r => r.status === 'pending');
  const activeHot = properties.filter(p => isHotActive(p));

  const platformGrowth = [
    { month: 'Jan', listings: 1200, users: 8500, GMV: 4200000 },
    { month: 'Feb', listings: 1800, users: 11200, GMV: 5800000 },
    { month: 'Mar', listings: 2400, users: 14800, GMV: 7100000 },
    { month: 'Apr', listings: 3100, users: 19500, GMV: 8900000 },
    { month: 'May', listings: 4200, users: 24100, GMV: 11200000 },
    { month: 'Jun', listings: 5300, users: 31000, GMV: 14500000 },
    { month: 'Jul', listings: 6800, users: 42000, GMV: 18900000 },
  ];

  const handleVerifyListing = (title: string) => {
    addToast('Listing Approved', `"${title}" granted green Verified badge.`, 'success');
  };

  const allUnitsList: PropertyHouseUnit[] = (Object.values(unitsMap) as PropertyHouseUnit[][]).flat();

  const displayedUnits = allUnitsList.filter(u =>
    u.unitNumber.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    u.houseType.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    (u.tenantName && u.tenantName.toLowerCase().includes(unitSearchQuery.toLowerCase()))
  );

  const handleSaveUnit = (savedUnit: PropertyHouseUnit) => {
    setUnitsMap(prev => {
      const propUnits = prev[savedUnit.propertyId] || [];
      const exists = propUnits.some(u => u.id === savedUnit.id);
      const updated = exists
        ? propUnits.map(u => u.id === savedUnit.id ? savedUnit : u)
        : [savedUnit, ...propUnits];

      return { ...prev, [savedUnit.propertyId]: updated };
    });

    addToast('Admin Audit Updated', `Unit ${savedUnit.unitNumber} updated in master database.`, 'success');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header — sticky under the site header (h-14) and one row deep, so
            the menu and health check stay reachable down a long audit list. */}
        <div className="sticky top-[3.75rem] z-30 rounded-2xl bg-slate-900 border border-slate-800 px-3 py-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 shadow-lg">
          <div className="min-w-0 flex items-baseline gap-2.5">
            <h1 className="text-sm sm:text-base font-extrabold text-white truncate">
              {/* The full title needs ~210px; a phone header has ~130. */}
              <span className="hidden sm:inline">Platform Executive Dashboard</span>
              <span className="sm:hidden">Admin Dashboard</span>
            </h1>
            <span className="hidden md:inline text-[11px] text-slate-400 truncate">
              Super Admin • 50,000+ units • <span className="font-bold text-amber-400">v2.4</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              aria-label="Open admin menu"
              className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800 text-white"
            >
              <LayoutDashboard className="w-4 h-4 text-emerald-400" />
            </button>

            <button
              onClick={() => addToast('System Health 100%', 'All Cloud Run containers, DB clusters, and SMS STK Push gateways operating normally.', 'info')}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition-colors"
            >
              <span className="hidden sm:inline">System Health 100%</span>
              <span className="sm:hidden">Health</span>
            </button>
          </div>
        </div>

        {/* Sidebar + Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ADMIN SIDEBAR */}
          <div
            className={`lg:col-span-4 xl:col-span-3 space-y-4 bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl lg:sticky lg:top-[7.5rem] ${
              isMobileSidebarOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                Admin Console Tabs
              </div>

              {[
                { id: 'overview' as AdminTab, label: 'Executive Overview', icon: LayoutDashboard, badge: 'Live' },
                { id: 'cms' as AdminTab, label: 'Website CMS & Pages', icon: Sparkles, badge: 'CMS' },
                { id: 'taxonomy' as AdminTab, label: 'Locations & House Types', icon: MapPin, badge: 'Edit' },
                { id: 'hot' as AdminTab, label: 'Paid Hot Requests', icon: Flame, badge: `${pendingHotRequests.length} new` },
                { id: 'verifications' as AdminTab, label: 'Pending Verifications', icon: ShieldCheck, badge: '14 New' },
                { id: 'units' as AdminTab, label: 'Unit Videos & Audits', icon: Film, badge: `${allUnitsList.length} u` },
                { id: 'users' as AdminTab, label: 'User Directory', icon: Users, badge: '42,000+' },
                { id: 'system' as AdminTab, label: 'System Config & Logs', icon: Server },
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
                        ? 'bg-emerald-600 text-white shadow-lg'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{tab.label}</span>
                    </div>
                    {tab.badge && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Video Policy Reminder */}
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-bold">
                <Video className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Unit Video Constraint</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                All uploaded unit videos are restricted to <strong>1 video max per unit</strong> and duration strictly <strong>&lt; 2 minutes (120s)</strong>.
              </p>
            </div>
          </div>

          {/* MAIN ADMIN PANEL */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {/* TAB 1: EXECUTIVE OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-xs text-slate-400 flex justify-between items-center">
                      <span>Total Platform Users</span>
                      <Users className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="text-2xl font-extrabold text-white">42,000+</div>
                    <div className="text-[11px] text-emerald-400">+18% growth this month</div>
                  </div>

                  <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-xs text-slate-400 flex justify-between items-center">
                      <span>Active Verified Listings</span>
                      <Building2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="text-2xl font-extrabold text-white">6,800</div>
                    <div className="text-[11px] text-emerald-400">98.2% verified accuracy</div>
                  </div>

                  <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-xs text-slate-400 flex justify-between items-center">
                      <span>Monthly Rent Processed</span>
                      <Banknote className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="text-2xl font-extrabold text-amber-400">KSh 18.9M</div>
                    <div className="text-[11px] text-slate-400">M-Pesa STK Push API</div>
                  </div>

                  <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-xs text-slate-400 flex justify-between items-center">
                      <span>Verification Queue</span>
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="text-2xl font-extrabold text-amber-400">14 Pending</div>
                    <div className="text-[11px] text-slate-400">Requires document audit</div>
                  </div>
                </div>

                {/* Growth Chart */}
                <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
                  <h3 className="text-sm font-bold text-white">Platform Growth & GMV Trajectory (KSh)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={platformGrowth}>
                        <defs>
                          <linearGradient id="gmvColor" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} />
                        <Tooltip />
                        <Area type="monotone" dataKey="GMV" stroke="#10b981" fillOpacity={1} fill="url(#gmvColor)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PAID HOT REQUESTS */}
            {activeTab === 'hot' && (
              <div className="space-y-4">
                <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">Paid Hot Requests</h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Approving bills the caretaker KSh {HOT_FEE_KSH.toLocaleString()} and promotes the unit on
                      the home page marquee for {HOT_DURATION_DAYS} days, after which it lapses on its own.
                    </p>
                  </div>
                  <span className="shrink-0 px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-black">
                    {pendingHotRequests.length} awaiting review
                  </span>
                </div>

                {pendingHotRequests.length === 0 ? (
                  <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                    No hot requests awaiting review.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingHotRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                              Pending
                            </span>
                            {req.isRenewal && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                                Renewal
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400">{req.propertyArea}</span>
                          </div>
                          <div className="text-xs font-bold text-white mt-1 truncate">{req.propertyTitle}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Requested by {req.requestedByName} • KSh {req.feeKsh.toLocaleString()}{' '}
                            {req.isRenewal
                              ? `adds ${HOT_DURATION_DAYS} days to the run still going`
                              : `for ${HOT_DURATION_DAYS} days`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => approveHotRequest(req.id)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                          >
                            Approve &amp; Bill
                          </button>
                          <button
                            onClick={() => rejectHotRequest(req.id, 'Did not meet current promotion criteria.')}
                            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Live slots, so an admin can see what is running and until when */}
                <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-white">Currently Hot ({activeHot.length})</h4>
                  {activeHot.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Nothing is hot right now.</p>
                  ) : (
                    activeHot.map(p => (
                      <div key={p.id} className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="text-slate-300 truncate">{p.title}</span>
                        <span className="shrink-0 text-emerald-400 font-bold">
                          {hotExpiryLabel(p.hotUntil)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: VERIFICATIONS */}
            {activeTab === 'verifications' && (
              <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white">Pending Landlord & Title Deed Audit Queue</h3>
                <div className="space-y-3">
                  {PROPERTIES.slice(0, 3).map((p) => (
                    <div key={p.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img src={p.images[0]} alt={p.title} className="w-12 h-12 rounded-xl object-cover" />
                        <div>
                          <div className="text-xs font-bold text-white">{p.title}</div>
                          <div className="text-[10px] text-slate-400">Landlord: {p.landlord.name} • KRA PIN Verified</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleVerifyListing(p.title)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500"
                        >
                          Approve Listing
                        </button>
                        <button className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700">
                          Reject / Flag
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: ALL UNITS & VIDEO AUDIT */}
            {activeTab === 'units' && (
              <div className="space-y-5">
                <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Film className="w-5 h-5 text-amber-400" />
                        <span>Master House Units & Video Walkthrough Audit</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Auditing unit videos across all listings for strict compliance (&lt; 2 mins / 120s max).
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setEditingUnit(null);
                        setIsUnitModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5 shrink-0"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Admin Upload Unit</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search unit number or house type..."
                      value={unitSearchQuery}
                      onChange={(e) => setUnitSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayedUnits.map((unit) => {
                    const parentProp = PROPERTIES.find(p => p.id === unit.propertyId);
                    return (
                      <div key={unit.id} className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[10px] text-slate-400 font-bold">{parentProp?.title}</div>
                            <h4 className="text-sm font-extrabold text-white">
                              {unit.unitNumber} ({unit.houseType})
                            </h4>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                            {unit.status}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                          {unit.unitVideoUrl ? (
                            <div className="flex items-center gap-1.5 text-amber-400 font-bold bg-amber-500/10 px-2.5 py-1 rounded-xl text-[11px]">
                              <Video className="w-3.5 h-3.5 fill-current" />
                              <span>1 Video Attached ({unit.unitVideoDurationSeconds || 85}s &lt; 2m)</span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-500 italic">No video clip uploaded</span>
                          )}

                          <button
                            onClick={() => {
                              setEditingUnit(unit);
                              setIsUnitModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-600 text-white text-xs font-bold transition-colors flex items-center gap-1"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Audit / Edit</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: USERS DIRECTORY */}
            {activeTab === 'users' && (
              <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
                <h3 className="text-sm font-bold text-white">Platform User Directory</h3>
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">Samuel Kariuki (Landlord)</div>
                      <div className="text-[10px] text-emerald-400">3 Properties • KRA Verified</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">Verified</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">Juma Omondi (Caretaker)</div>
                      <div className="text-[10px] text-amber-400">Kilimani & Westlands • Rating 4.9/5</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">On-Site</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: CMS & PAGE EDITOR */}
            {activeTab === 'cms' && <SiteCmsEditor />}

            {activeTab === 'taxonomy' && (
              <div className="space-y-6">
                <LocationsManager />
                <HouseTypesManager />
              </div>
            )}

            {/* TAB 5: SYSTEM & LOGS */}
            {activeTab === 'system' && (
              <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
                <h3 className="text-sm font-bold text-white">Cloud Systems & M-Pesa API Logs</h3>
                <div className="p-4 rounded-2xl bg-slate-950 font-mono text-[11px] text-emerald-400 space-y-1">
                  <div>[2026-08-10 23:55:01] M-PESA STK Push API: 200 OK - Callback success</div>
                  <div>[2026-08-10 23:55:04] Video Uploader: Duration check passed (85s &lt; 120s limit)</div>
                  <div>[2026-08-10 23:55:10] Cloud Run Container: 0% CPU throttle - Healthy</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin Unit Upload & Video Modal */}
      <UnitUploadModal
        isOpen={isUnitModalOpen}
        onClose={() => setIsUnitModalOpen(false)}
        initialUnit={editingUnit}
        defaultPropertyId="prop-1"
        onSaveUnit={handleSaveUnit}
      />
    </div>
  );
};
