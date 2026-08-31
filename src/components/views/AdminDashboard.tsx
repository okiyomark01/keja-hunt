import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyHouseUnit } from '../../types';
import { UnitUploadModal } from '../common/UnitUploadModal';
import { BackBar } from '../common/BackBar';
import { SiteCmsEditor } from '../admin/SiteCmsEditor';
import { LocationsManager } from '../admin/LocationsManager';
import { HouseTypesManager } from '../admin/HouseTypesManager';
import { UsersManager } from '../admin/UsersManager';
import { ReviewQueue } from '../admin/ReviewQueue';
import { BuildingVerification } from '../admin/BuildingVerification';
import { BuildingsDirectory } from '../admin/BuildingsDirectory';
import { ComplaintsQueue } from '../admin/ComplaintsQueue';
import { SiteActivityFeed } from '../admin/SiteActivityFeed';
import { adminStats, type AdminStats } from '../../services/firebase/admin';
import { listComplaints, countByAccount } from '../../services/firebase/complaints';
import { COMPLAINT_THRESHOLD } from '../../types/backend';
import { friendlyError } from '../../services/firebase/errors';
import {
  HOT_FEE_KSH, HOT_DURATION_DAYS, isHotActive, hotExpiryLabel
} from '../../utils/hotListing';
import {
  ShieldCheck, Users, Building2, Banknote, AlertCircle, CheckCircle2, XCircle,
  TrendingUp, BarChart3, Settings, MapPin, Eye, LayoutDashboard, Film, Video,
  Search, Edit, Sparkles, Server, Activity, Wrench, Menu, X, Layout, Flame,
  Flag, AlertTriangle, ShieldOff, Loader2, RefreshCw, UserCheck
} from 'lucide-react';

type AdminTab =
  | 'overview' | 'complaints' | 'buildings' | 'hot' | 'verifications' | 'units'
  | 'users' | 'system' | 'cms' | 'taxonomy';

export const AdminDashboard: React.FC = () => {
  const {
    addToast, properties, hotRequests, approveHotRequest, rejectHotRequest,
    unitsMap, saveUnit, backendLive,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  /**
   * Real counts, replacing the figures that used to be hardcoded here —
   * "42,000+ users", "KSh 18.9M processed", a growth chart built from literals.
   * A dashboard reporting confident fiction is worse than one reporting a
   * small true number, because the operator acts on it either way.
   */
  const [stats, setStats] = useState<AdminStats | null>(null);
  /** null when the complaints read failed — distinct from a true zero. */
  const [openComplaints, setOpenComplaints] = useState<number | null>(0);
  const [complaintsError, setComplaintsError] = useState<string | null>(null);
  const [flaggedAccounts, setFlaggedAccounts] = useState<number>(0);
  const [statsLoading, setStatsLoading] = useState<boolean>(true);
  /**
   * Set when the read failed — a denial, a dropped connection, a missing
   * index. It has to be distinguishable from a genuine zero: rendering "0
   * accounts" because the query was refused is the same lie as the hardcoded
   * "42,000+" it replaced, only in the other direction.
   */
  const [statsError, setStatsError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    if (!backendLive) { setStatsLoading(false); return; }
    setStatsLoading(true);
    setStatsError(null);

    // Settled, not all. These are two independent reads of two collections,
    // and joining them meant a denied complaints read also blanked the account
    // and building counts — three panels dark because of one.
    const [statsRes, complaintsRes] = await Promise.allSettled([
      adminStats(), listComplaints('open'),
    ]);

    if (statsRes.status === 'fulfilled') {
      setStats(statsRes.value);
      setStatsError(null);
    } else {
      console.error('[keja-hunt] could not load admin stats:', statsRes.reason);
      setStats(null);
      setStatsError(friendlyError(statsRes.reason));
    }

    if (complaintsRes.status === 'fulfilled') {
      const open = complaintsRes.value;
      setOpenComplaints(open.length);
      setFlaggedAccounts(
        [...countByAccount(open).values()].filter(n => n >= COMPLAINT_THRESHOLD).length
      );
      setComplaintsError(null);
    } else {
      console.error('[keja-hunt] could not load complaints:', complaintsRes.reason);
      setOpenComplaints(null);
      setFlaggedAccounts(0);
      setComplaintsError(friendlyError(complaintsRes.reason));
    }

    // One toast naming what actually failed, rather than one per read.
    const failed = [
      statsRes.status === 'rejected' ? 'platform stats' : null,
      complaintsRes.status === 'rejected' ? 'complaints' : null,
    ].filter(Boolean);
    if (failed.length) {
      addToast(
        `Could not load ${failed.join(' or ')}`,
        friendlyError(
          statsRes.status === 'rejected' ? statsRes.reason : (complaintsRes as PromiseRejectedResult).reason
        ),
        'error'
      );
    }

    setStatsLoading(false);
  }, [backendLive, addToast]);

  useEffect(() => { void loadStats(); }, [loadStats]);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [unitSearchQuery, setUnitSearchQuery] = useState<string>('');

  const [editingUnit, setEditingUnit] = useState<PropertyHouseUnit | null>(null);
  const [isUnitModalOpen, setIsUnitModalOpen] = useState<boolean>(false);

  const pendingHotRequests = hotRequests.filter(r => r.status === 'pending');
  const activeHot = properties.filter(p => isHotActive(p));

  const allUnitsList: PropertyHouseUnit[] = (Object.values(unitsMap) as PropertyHouseUnit[][]).flat();

  const displayedUnits = allUnitsList.filter(u =>
    u.unitNumber.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    u.houseType.toLowerCase().includes(unitSearchQuery.toLowerCase()) ||
    (u.tenantName && u.tenantName.toLowerCase().includes(unitSearchQuery.toLowerCase()))
  );

  const handleSaveUnit = (savedUnit: PropertyHouseUnit) => {
    // Shared with both portals: an audit edit here is what the landlord and
    // the caretaker see, and it outlives the reload.
    saveUnit(savedUnit);

    // Only reached when there is no backend: with one live, UnitUploadModal
    // writes to Firestore itself and raises its own toast.
    addToast('Unit updated', `Unit ${savedUnit.unitNumber} updated in this browser's demo data.`, 'success');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <BackBar to="home" label="Back to Home" tone="dark" />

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
              Super Admin
              {stats ? ` • ${stats.totalUsers} account${stats.totalUsers === 1 ? '' : 's'} • ${stats.totalBuildings} building${stats.totalBuildings === 1 ? '' : 's'}` : ''}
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

            {/* Refreshes what is actually measured, rather than asserting a
                health figure nothing on this page checks. */}
            <button
              onClick={() => void loadStats()}
              disabled={statsLoading}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh stats</span>
              <span className="sm:hidden">Refresh</span>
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
                { id: 'overview' as AdminTab, label: 'Overview & Live Activity', icon: LayoutDashboard, badge: 'Live' },
                {
                  id: 'complaints' as AdminTab,
                  label: 'Complaints & Enforcement',
                  icon: Flag,
                  // Flagged accounts are what an admin must act on; the raw
                  // open count is only how much reading that involves.
                  badge: complaintsError
                    ? '!'
                    : flaggedAccounts > 0
                      ? `${flaggedAccounts} flagged`
                      : (openComplaints ?? 0) > 0 ? `${openComplaints} open` : undefined,
                  urgent: flaggedAccounts > 0 || Boolean(complaintsError),
                },
                {
                  id: 'buildings' as AdminTab,
                  label: 'Buildings & Owners',
                  icon: Building2,
                  badge: stats ? `${stats.totalBuildings}` : undefined,
                },
                { id: 'cms' as AdminTab, label: 'Website CMS & Pages', icon: Sparkles, badge: 'CMS' },
                { id: 'taxonomy' as AdminTab, label: 'Locations & House Types', icon: MapPin, badge: 'Edit' },
                { id: 'hot' as AdminTab, label: 'Paid Hot Requests', icon: Flame, badge: `${pendingHotRequests.length} new` },
                {
                  id: 'verifications' as AdminTab,
                  label: 'Pending Verifications',
                  icon: ShieldCheck,
                  badge: stats ? `${stats.pendingReview} new` : undefined,
                },
                { id: 'units' as AdminTab, label: 'Unit Videos & Audits', icon: Film, badge: `${allUnitsList.length} u` },
                {
                  id: 'users' as AdminTab,
                  label: 'User Directory',
                  icon: Users,
                  badge: stats
                    ? (stats.awaitingApproval > 0 ? `${stats.awaitingApproval} waiting` : `${stats.totalUsers}`)
                    : undefined,
                  urgent: (stats?.awaitingApproval ?? 0) > 0,
                },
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
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : (tab as { urgent?: boolean }).urgent
                            ? 'bg-red-500/25 text-red-300'
                            : 'bg-slate-800 text-slate-400'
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
            {/* TAB 1: OVERVIEW — real counts and the live feed.
                Every figure here is read from Firestore. The numbers that used
                to sit in this block were literals written for a demo, and an
                operator cannot tell an invented number from a measured one. */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {!backendLive ? (
                  <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white mb-1">Platform stats need a backend</p>
                      <p>Set the VITE_FIREBASE_* values in .env.local to see real numbers here.</p>
                    </div>
                  </div>
                ) : statsError ? (
                  <div className="p-6 rounded-3xl bg-slate-900 border border-red-900/60 text-xs space-y-2">
                    <p className="font-bold text-red-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      Platform stats could not be read
                    </p>
                    <p className="text-slate-400 leading-relaxed">{statsError}</p>
                    <p className="text-slate-500 text-[11px]">
                      These figures are admin-only. Nothing is shown rather than a zero,
                      because a refused query and an empty database look identical once
                      they are both rendered as "0".
                    </p>
                    <button
                      onClick={() => void loadStats()}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Try again</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* What needs a decision, before what is merely true. */}
                    {(flaggedAccounts > 0 || (stats?.awaitingApproval ?? 0) > 0 || (stats?.pendingReview ?? 0) > 0 || complaintsError) && (
                      <div className="p-4 sm:p-5 rounded-3xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                        <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Waiting on you</span>
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {complaintsError && (
                            <button
                              onClick={() => setActiveTab('complaints')}
                              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Flag className="w-3.5 h-3.5 text-amber-400" />
                              Complaints could not be read — an account may be flagged without showing here
                            </button>
                          )}
                          {flaggedAccounts > 0 && (
                            <button
                              onClick={() => setActiveTab('complaints')}
                              className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Flag className="w-3.5 h-3.5" />
                              {flaggedAccounts} account{flaggedAccounts === 1 ? '' : 's'} with {COMPLAINT_THRESHOLD}+ complaints
                            </button>
                          )}
                          {(stats?.awaitingApproval ?? 0) > 0 && (
                            <button
                              onClick={() => setActiveTab('users')}
                              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              {stats!.awaitingApproval} account{stats!.awaitingApproval === 1 ? '' : 's'} awaiting approval
                            </button>
                          )}
                          {(stats?.pendingReview ?? 0) > 0 && (
                            <button
                              onClick={() => setActiveTab('users')}
                              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Building2 className="w-3.5 h-3.5" />
                              {stats!.pendingReview} building{stats!.pendingReview === 1 ? '' : 's'} awaiting review
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: 'Accounts',
                          icon: Users,
                          value: stats?.totalUsers,
                          sub: stats
                            ? `${stats.byRole.landlord} landlords • ${stats.byRole.caretaker} caretakers • ${stats.byRole.tenant} tenants`
                            : '',
                          tone: 'text-white',
                        },
                        {
                          label: 'Buildings listed',
                          icon: Building2,
                          value: stats?.totalBuildings,
                          sub: stats
                            ? `${stats.publicBuildings} public • ${stats.hiddenBuildings} hidden • ${stats.verifiedBuildings} verified`
                            : '',
                          tone: 'text-white',
                        },
                        {
                          label: 'Open complaints',
                          icon: Flag,
                          value: openComplaints ?? undefined,
                          sub: complaintsError
                            ? 'Could not be read — see the Complaints tab'
                            : flaggedAccounts > 0
                              ? `${flaggedAccounts} account${flaggedAccounts === 1 ? '' : 's'} at or past ${COMPLAINT_THRESHOLD}`
                              : 'No account is flagged',
                          tone: complaintsError
                            ? 'text-slate-500'
                            : flaggedAccounts > 0 ? 'text-red-400' : 'text-white',
                        },
                        {
                          label: 'Suspended accounts',
                          icon: ShieldOff,
                          value: stats?.suspended,
                          sub: stats ? `${stats.awaitingApproval} awaiting approval` : '',
                          tone: (stats?.suspended ?? 0) > 0 ? 'text-amber-400' : 'text-white',
                        },
                      ].map(card => {
                        const Icon = card.icon;
                        return (
                          <div key={card.label} className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
                            <div className="text-xs text-slate-400 flex justify-between items-center">
                              <span>{card.label}</span>
                              <Icon className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div className={`text-2xl font-extrabold ${card.tone}`}>
                              {card.value === undefined
                                ? (statsLoading
                                    ? <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
                                    : <span className="text-slate-600">—</span>)
                                : card.value.toLocaleString()}
                            </div>
                            <div className="text-[11px] text-slate-400">{card.sub}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* The feed that replaced the invented growth chart. There
                        is no trend to plot: nothing records daily snapshots, so
                        a chart here could only be made up. */}
                    <SiteActivityFeed />
                  </>
                )}
              </div>
            )}

            {/* TAB: PAID HOT REQUESTS */}
            {activeTab === 'hot' && (
              <div className="space-y-4">
                {/* This queue is React state seeded from MOCK_HOT_REQUESTS and
                    is never written to Firestore, so a decision made here does
                    not survive a reload and is invisible to the caretaker who
                    asked. Saying so is the difference between a demo and a
                    dashboard that quietly loses an admin's work. */}
                {backendLive && (
                  <div className="p-4 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-amber-100 leading-relaxed">
                      <span className="font-bold">Not saved to the backend yet.</span>{' '}
                      Hot requests live only in this browser tab — approving one promotes the
                      listing on screen but is lost on reload, and the caretaker is never told.
                      There is also no payment integration, so no fee is collected automatically.
                    </div>
                  </div>
                )}

                <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">Paid Hot Requests</h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Approving marks KSh {HOT_FEE_KSH.toLocaleString()} as due from the caretaker and promotes
                      the unit on the home page marquee for {HOT_DURATION_DAYS} days, after which it lapses
                      on its own.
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
                            Approve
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

            {/* TAB 2: VERIFICATIONS — real queues.
                What used to be here mapped over PROPERTIES.slice(0, 3) from
                mockData and "approved" a listing by raising a toast: three
                fictional buildings and a button that wrote nothing. The badge
                on this tab was already reading a real count, so the tab was
                advertising a true number over invented contents. */}
            {activeTab === 'verifications' && (
              <div className="space-y-6">
                <ReviewQueue />
                <BuildingVerification />
              </div>
            )}

            {/* TAB 3: ALL UNITS & VIDEO AUDIT */}
            {activeTab === 'units' && (
              <div className="space-y-5">
                <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                  {/* No upload button here: this tab audits units, and a unit
                      belongs to a block — it is added from inside the open
                      building in the landlord and caretaker portals. */}
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Film className="w-5 h-5 text-amber-400" />
                      <span>Master House Units &amp; Video Walkthrough Audit</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Auditing unit videos for strict compliance (&lt; 2 mins / 120s max).
                    </p>
                    {/* Units arrive through live per-building subscriptions, and
                        AppContext caps those at MAX_WATCHED_BUILDINGS (12). Past
                        that this tab shows a subset while still calling itself
                        the master list, so it states its own coverage rather
                        than letting an admin assume it is complete. */}
                    {backendLive && (
                      <p className="text-[11px] text-slate-500">
                        Showing {allUnitsList.length} unit{allUnitsList.length === 1 ? '' : 's'} from{' '}
                        {Object.keys(unitsMap).length} of {properties.length} building
                        {properties.length === 1 ? '' : 's'}
                        {Object.keys(unitsMap).length < properties.length
                          ? ' — live unit subscriptions are capped at 12 buildings, so the rest are not listed here.'
                          : ' — every building is covered.'}
                      </p>
                    )}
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
                    const parentProp = properties.find(p => p.id === unit.propertyId);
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
            {activeTab === 'users' && <UsersManager />}

            {activeTab === 'complaints' && <ComplaintsQueue />}

            {activeTab === 'buildings' && <BuildingsDirectory />}

            {/* TAB: CMS & PAGE EDITOR */}
            {activeTab === 'cms' && <SiteCmsEditor />}

            {activeTab === 'taxonomy' && (
              <div className="space-y-6">
                <LocationsManager />
                <HouseTypesManager />
              </div>
            )}

            {/* TAB 5: SYSTEM */}
            {activeTab === 'system' && (
              <div className="space-y-5">
                <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white">Backend</h3>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      ['Firestore', backendLive ? 'Connected' : 'Not configured'],
                      ['Complaint threshold', `${COMPLAINT_THRESHOLD} open complaints flag an account`],
                      ['Suspension', 'Enforced by security rules — a suspended user keeps read access and loses every write'],
                      ['Audit trail', 'Append-only; nobody can edit or delete an entry, admins included'],
                    ].map(([k, v]) => (
                      <div key={k} className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                        <dt className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{k}</dt>
                        <dd className="text-[11px] text-slate-300 mt-1 leading-relaxed">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {/* The block that used to be here printed three invented
                      log lines with hardcoded timestamps. Real logs live in
                      the Firebase console; a fake console is worse than none,
                      because it looks like it is telling you something. */}
                  <p className="text-[11px] text-slate-500 pt-1">
                    Request and error logs are in the{' '}
                    <a
                      href="https://console.firebase.google.com/project/keja-hunt-app/firestore/usage"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 font-bold hover:underline"
                    >
                      Firebase console
                    </a>
                    . This page does not collect them.
                  </p>
                </div>

                <SiteActivityFeed max={100} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin Unit Upload & Video Modal */}
      {/* The building comes from the unit being audited. This used to pass a
          hardcoded "prop-1", a mockData id that exists in no live database —
          harmless only because this tab never opens the modal for a new unit,
          which is exactly the kind of latent aim-at-nothing worth removing. */}
      <UnitUploadModal
        isOpen={isUnitModalOpen}
        onClose={() => setIsUnitModalOpen(false)}
        initialUnit={editingUnit}
        defaultPropertyId={editingUnit?.propertyId ?? properties[0]?.id}
        onSaveUnit={handleSaveUnit}
      />
    </div>
  );
};
