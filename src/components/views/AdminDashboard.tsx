import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Property } from '../../types';
import { listPendingReview } from '../../services/firebase/properties';
import { BackBar } from '../common/BackBar';
import { SiteCmsEditor } from '../admin/SiteCmsEditor';
import { LocationsManager } from '../admin/LocationsManager';
import { HouseTypesManager } from '../admin/HouseTypesManager';
import { UsersManager } from '../admin/UsersManager';
import { ReviewQueue } from '../admin/ReviewQueue';
import { BuildingsDirectory } from '../admin/BuildingsDirectory';
import { ComplaintsQueue } from '../admin/ComplaintsQueue';
import { SiteActivityFeed } from '../admin/SiteActivityFeed';
import { HotRequestsPanel } from '../admin/HotRequestsPanel';
import { adminStats, type AdminStats } from '../../services/firebase/admin';
import { listComplaints, countByAccount } from '../../services/firebase/complaints';
import { COMPLAINT_THRESHOLD } from '../../types/backend';
import { friendlyError } from '../../services/firebase/errors';
import { usePublishPortalTabs, type PortalTab } from '../../context/PortalTabsContext';
import { PortalLauncher } from '../common/PortalLauncher';
import {
  ShieldCheck, Users, Building2, Banknote, AlertCircle, CheckCircle2, XCircle,
  TrendingUp, BarChart3, Settings, MapPin, Eye, LayoutDashboard,
  Sparkles, Server, Activity, Wrench, Menu, X, Layout,
  Flag, AlertTriangle, ShieldOff, Loader2, RefreshCw, UserCheck
} from 'lucide-react';

type AdminTab =
  | 'overview' | 'complaints' | 'buildings' | 'verifications'
  | 'users' | 'system' | 'cms' | 'taxonomy';

export const AdminDashboard: React.FC = () => {
  const {
    addToast, properties, backendLive, sitePreviewSection,
  } = useApp();

  // Coming back from a CMS preview lands on the console's default tab, which
  // is not where the admin left off — an unsaved section edit is still open,
  // so return them to it.
  const [activeTab, setActiveTab] = useState<AdminTab>(
    () => (sitePreviewSection ? 'cms' : 'overview')
  );

  /**
   * Which building the "Waiting on you" panel last asked the review queue to
   * open, and a counter that changes on every click.
   *
   * The counter is what makes a repeat click work: the admin can come back to
   * the overview and press the same chip again, and an effect keyed on the id
   * alone would see no change and do nothing.
   */
  const [reviewFocus, setReviewFocus] = useState<{ id: string | null; nonce: number }>({
    id: null,
    nonce: 0,
  });

  /**
   * Change section and start the new one at its top.
   *
   * Without the scroll, tapping the CMS card from halfway down the overview —
   * past the stats — swapped the content underneath and left the viewport
   * where it was, so the editor appeared to open somewhere in its middle.
   * Every selection goes through here: the card, the sidebar, the menu sheet.
   */
  const selectTab = useCallback((id: AdminTab) => {
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openReview = (id: string | null) => {
    selectTab('verifications');
    setReviewFocus(prev => ({ id, nonce: prev.nonce + 1 }));
  };

  /**
   * The buildings behind `stats.pendingReview`, not just how many there are.
   *
   * A count can only ever say "go and look"; the admin then arrives at a queue
   * and has to find the row again. Holding the actual rows here lets the panel
   * name each building and send the click straight to it.
   */
  const [pendingBuildings, setPendingBuildings] = useState<Property[]>([]);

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
    const [statsRes, complaintsRes, pendingRes] = await Promise.allSettled([
      adminStats(), listComplaints('open'), listPendingReview(),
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

    // No error state of its own: `stats.pendingReview` is the authority on
    // whether anything is waiting, and this read only decides whether the
    // panel can name the buildings or has to fall back to the bare count.
    if (pendingRes.status === 'fulfilled') {
      setPendingBuildings(pendingRes.value);
    } else {
      console.error('[keja-hunt] could not list buildings pending review:', pendingRes.reason);
      setPendingBuildings([]);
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

  /**
   * The console's tabs, declared once.
   *
   * They are rendered twice — as the sticky column from `lg` up, and inside the
   * navbar's menu sheet on a phone — and two copies of a ten-entry list with
   * live badges on it would drift the first time one gained an entry.
   */
  const adminTabs: PortalTab[] = [
    {
      id: 'overview',
      label: 'Overview & Live Activity',
      Icon: LayoutDashboard,
      badge: 'Live',
    },
    {
      id: 'complaints',
      label: 'Complaints & Enforcement',
      Icon: Flag,
      // Flagged accounts are what an admin must act on; the raw open count is
      // only how much reading that involves.
      badge: complaintsError
        ? '!'
        : flaggedAccounts > 0
          ? `${flaggedAccounts} flagged`
          : (openComplaints ?? 0) > 0 ? `${openComplaints} open` : undefined,
      urgent: flaggedAccounts > 0 || Boolean(complaintsError),
    },
    {
      id: 'buildings',
      label: 'Buildings & Owners',
      Icon: Building2,
      badge: stats ? `${stats.totalBuildings}` : undefined,
    },
    {
      id: 'cms',
      label: 'Website CMS & Pages',
      Icon: Sparkles,
      badge: 'CMS',
      hint: 'Hero, features, FAQs, footer, About, Contact',
    },
    {
      id: 'taxonomy',
      label: 'Locations & House Types',
      Icon: MapPin,
      badge: 'Edit',
    },
    {
      id: 'verifications',
      label: 'Pending Verifications',
      Icon: ShieldCheck,
      badge: stats ? `${stats.pendingReview} new` : undefined,
    },
    {
      id: 'users',
      label: 'User Directory',
      Icon: Users,
      badge: stats
        ? (stats.awaitingApproval > 0 ? `${stats.awaitingApproval} waiting` : `${stats.totalUsers}`)
        : undefined,
      urgent: (stats?.awaitingApproval ?? 0) > 0,
    },
    {
      id: 'system',
      label: 'System Config & Logs',
      Icon: Server,
    },
  ];

  /**
   * The console's tabs minus the CMS, for both navigation lists.
   *
   * The CMS has its own card on the overview, and a section reachable two ways
   * is a section an admin has to be told about twice — the menu row was the
   * clipped "Website CM…" that sent us looking for somewhere better to put it
   * in the first place. The entry itself stays in `adminTabs` because that is
   * still what renders the editor and what the card is built from.
   */
  const navTabs = adminTabs.filter(t => t.id !== 'cms');

  /* On a phone the tabs live in the navbar's menu sheet instead of in the page.
     The console had its own toggle and its own copy of the list below `lg`,
     which meant two menus one tap apart: the site's, and this one's. */
  usePublishPortalTabs({
    title: 'Admin console',
    tabs: navTabs,
    activeId: activeTab,
    // Overview is where the portal opens, so Dashboard already means it.
    rootTabId: 'overview',
    onSelect: (id) => selectTab(id as AdminTab),
  });

  /**
   * Everything the "Waiting on you" strip is offering, as data rather than a
   * run of conditional JSX.
   *
   * Built as a list because the strip's behaviour depends on how long it is:
   * with one item the whole panel becomes the button, so there is no small
   * target to aim at, and with several it has to stay a container of separate
   * buttons — a card cannot route to four places at once.
   */
  const waitingActions: {
    key: string;
    label: string;
    /** Secondary detail — the area a building sits in. Dropped below `sm`. */
    sub?: string;
    title?: string;
    Icon: typeof Building2;
    tone: string;
    onClick: () => void;
  }[] = [
    ...(complaintsError
      ? [{
          key: 'complaints-error',
          label: 'Complaints could not be read',
          title: 'An account may be flagged without showing here',
          Icon: Flag,
          tone: 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100',
          onClick: () => selectTab('complaints'),
        }]
      : []),
    ...(flaggedAccounts > 0
      ? [{
          key: 'flagged',
          label: `${flaggedAccounts} account${flaggedAccounts === 1 ? '' : 's'} with ${COMPLAINT_THRESHOLD}+ complaints`,
          Icon: Flag,
          tone: 'bg-red-600 text-white',
          onClick: () => selectTab('complaints'),
        }]
      : []),
    ...((stats?.awaitingApproval ?? 0) > 0
      ? [{
          key: 'approvals',
          label: `${stats!.awaitingApproval} account${stats!.awaitingApproval === 1 ? '' : 's'} awaiting approval`,
          Icon: UserCheck,
          tone: 'bg-amber-500 text-slate-950',
          onClick: () => selectTab('users'),
        }]
      : []),
    // One entry per building, named. A count could only say "go and look" —
    // and it used to open the user directory, which is not even where the
    // buildings are. Each opens the review queue scrolled to that building,
    // with its confirm/take-down buttons under the cursor. Capped at four so a
    // backlog cannot push the stats below it off the screen.
    ...pendingBuildings.slice(0, 4).map((b) => ({
      key: b.id,
      label: b.buildingName || b.title,
      sub: b.location?.area,
      title: `Review ${b.buildingName || b.title}${b.location?.area ? ` · ${b.location.area}` : ''}`,
      Icon: Building2,
      tone: 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100',
      onClick: () => openReview(b.id),
    })),
    // The overflow, and the fallback for when the list read failed but
    // `adminStats` still says something is waiting — silence would hide work.
    ...(pendingBuildings.length > 4 || (pendingBuildings.length === 0 && (stats?.pendingReview ?? 0) > 0)
      ? [{
          key: 'review-rest',
          label: pendingBuildings.length > 4
            ? `+${pendingBuildings.length - 4} more awaiting review`
            : `${stats!.pendingReview} building${stats!.pendingReview === 1 ? '' : 's'} awaiting review`,
          Icon: Building2,
          tone: 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100',
          onClick: () => openReview(null),
        }]
      : []),
  ];

  /** Heading and chips share one row, so the strip is a band rather than a card. */
  const WAITING_PANEL =
    'w-full rounded-2xl bg-amber-500/10 border border-amber-500/30 px-3 py-2.5 ' +
    'flex flex-wrap items-center gap-x-3 gap-y-2 text-left transition-colors';
  const WAITING_CHIP =
    'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 min-w-0 max-w-full';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Back means one step, not all the way out.
            Inside a section this returns to the console's own overview; only
            the overview itself — the top of the portal — goes to the landing
            page. Leaving a half-finished CMS edit for the public home page was
            never what "back" meant from in there. */}
        {activeTab === 'overview' ? (
          <BackBar to="home" />
        ) : (
          <BackBar to="admin_dashboard" label="Back to Dashboard" onBack={() => selectTab('overview')} />
        )}

        {/* No title bar and no tab toggle here any more. The bar spent a row of
            a phone's height restating the page's own name, and the toggle it
            carried opened a second menu one tap away from the site's own — the
            tabs are published to that one instead, via `usePublishPortalTabs`
            above. Refresh went with it: `loadStats` runs on mount, and the
            stats error state carries its own "Try again" for the case that
            actually needed a retry. */}

        {/* Sidebar + Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ADMIN SIDEBAR */}
          <div className="hidden lg:block lg:col-span-4 xl:col-span-3 space-y-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xl lg:sticky lg:top-[4.5rem]">
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Admin Console Tabs
              </div>

              {navTabs.map((tab) => {
                const Icon = tab.Icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => selectTab(tab.id as AdminTab)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between transition-all ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-lg'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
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
                            ? 'bg-red-500/25 text-red-700 dark:text-red-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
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
                  <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white mb-1">Platform stats need a backend</p>
                      <p>Set the VITE_FIREBASE_* values in .env.local to see real numbers here.</p>
                    </div>
                  </div>
                ) : statsError ? (
                  <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 text-xs space-y-2">
                    <p className="font-bold text-red-700 dark:text-red-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      Platform stats could not be read
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 leading-relaxed">{statsError}</p>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                      These figures are admin-only. Nothing is shown rather than a zero,
                      because a refused query and an empty database look identical once
                      they are both rendered as "0".
                    </p>
                    <button
                      onClick={() => void loadStats()}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Try again</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* What needs a decision, before what is merely true.

                        With a single thing waiting the whole band is the
                        button — the chip was a small target floating in a large
                        amber box that did nothing when clicked. The chip then
                        has to be a span: a button inside a button is invalid
                        and the inner one swallows the outer's clicks. */}
                    {waitingActions.length === 1 ? (
                      <button
                        onClick={waitingActions[0].onClick}
                        title={waitingActions[0].title}
                        className={`${WAITING_PANEL} group hover:bg-amber-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500`}
                      >
                        <h3 className="text-sm font-bold text-amber-700 dark:text-amber-200 flex items-center gap-2 shrink-0">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Waiting on you</span>
                        </h3>
                        <span
                          className={`${WAITING_CHIP} ${waitingActions[0].tone} transition-colors group-hover:bg-amber-200 dark:group-hover:bg-amber-950/60 group-hover:text-amber-900 dark:group-hover:text-amber-100`}
                        >
                          {React.createElement(waitingActions[0].Icon, { className: 'w-3.5 h-3.5 shrink-0' })}
                          <span className="truncate">{waitingActions[0].label}</span>
                          {waitingActions[0].sub && (
                            <span className="hidden sm:inline font-semibold opacity-70 shrink-0">
                              · {waitingActions[0].sub}
                            </span>
                          )}
                        </span>
                      </button>
                    ) : waitingActions.length > 1 ? (
                      <div className={WAITING_PANEL}>
                        <h3 className="text-sm font-bold text-amber-700 dark:text-amber-200 flex items-center gap-2 shrink-0">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Waiting on you</span>
                        </h3>
                        {waitingActions.map(({ key, label, sub, title, Icon, tone, onClick }) => (
                          <button
                            key={key}
                            onClick={onClick}
                            title={title}
                            className={`${WAITING_CHIP} ${tone} transition-colors hover:brightness-95 dark:hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{label}</span>
                            {sub && (
                              <span className="hidden sm:inline font-semibold opacity-70 shrink-0">
                                · {sub}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {/* Stats.
                        Two per row from the narrowest width rather than one:
                        a single full-width card per figure turned four numbers
                        into four screens of scrolling, and the numbers are
                        short enough that half a phone is more room than they
                        need. */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 auto-rows-fr gap-2.5 sm:gap-4">
                      {[
                        {
                          label: 'Accounts',
                          icon: Users,
                          value: stats?.totalUsers,
                          sub: stats
                            ? `${stats.byRole.landlord} landlords • ${stats.byRole.caretaker} caretakers • ${stats.byRole.tenant} tenants`
                            : '',
                          tone: 'text-slate-900 dark:text-white',
                        },
                        {
                          label: 'Buildings listed',
                          icon: Building2,
                          value: stats?.totalBuildings,
                          sub: stats
                            ? `${stats.publicBuildings} public • ${stats.hiddenBuildings} hidden • ${stats.verifiedBuildings} verified`
                            : '',
                          tone: 'text-slate-900 dark:text-white',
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
                            ? 'text-slate-500 dark:text-slate-400'
                            : flaggedAccounts > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white',
                        },
                        {
                          label: 'Suspended accounts',
                          icon: ShieldOff,
                          value: stats?.suspended,
                          sub: stats ? `${stats.awaitingApproval} awaiting approval` : '',
                          tone: (stats?.suspended ?? 0) > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white',
                        },
                      ].map(card => {
                        const Icon = card.icon;
                        return (
                          <div key={card.label} className="p-2.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-0.5 sm:gap-1.5">
                            {/* `items-start` and `shrink-0`, not `items-center`:
                                at half a phone's width a two-word label wraps,
                                and centring would then drag the icon down to
                                the middle of it. */}
                            <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 flex justify-between items-start gap-1.5 leading-tight">
                              <span className="line-clamp-2">{card.label}</span>
                              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div className={`text-lg sm:text-2xl font-extrabold leading-tight ${card.tone}`}>
                              {card.value === undefined
                                ? (statsLoading
                                    ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin text-slate-400 dark:text-slate-600" />
                                    : <span className="text-slate-400 dark:text-slate-600">—</span>)
                                : card.value.toLocaleString()}
                            </div>
                            {/* Every card reserves exactly two lines here, and
                                no card is allowed a third. Left to itself this
                                line is what made the four cards different
                                heights — "3 landlords • 5 caretakers • 3
                                tenants" wraps at half a phone's width while "0
                                awaiting approval" does not, so the top row grew
                                and the bottom row did not. */}
                            <div className="text-[10px] sm:text-[11px] leading-tight text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[2.5em]">
                              {card.sub}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                  </>
                )}

                {/* Promotions waiting on a decision, directly under the
                    figures. It was a tab holding two buttons and a name; a
                    section that small costs more in taps to reach than it
                    holds, and an unapproved promotion is money nobody
                    collected. Above the CMS card because it is work waiting,
                    and the CMS is not. */}
                <HotRequestsPanel />

                {/* The CMS, and only the CMS.
                    Editing the public site is the one console job that is not
                    a queue waiting on the admin, so it has no badge to surface
                    it and nothing on this page to remind anyone it exists — it
                    sat in the menu sheet as "Website CM…", clipped mid-word.
                    The rest of the console stays in that sheet: they announce
                    themselves through their own counts.

                    Outside the stats branch above on purpose. A denied
                    `adminStats()` must not be able to take the card with it. */}
                <PortalLauncher
                  title="Site content"
                  tabs={adminTabs.filter(t => t.id === 'cms')}
                  onSelect={(id) => selectTab(id as AdminTab)}
                />

                {/* The feed that replaced the invented growth chart. There
                    is no trend to plot: nothing records daily snapshots, so
                    a chart here could only be made up. */}
                {backendLive && !statsError && <SiteActivityFeed />}
              </div>
            )}

            {/* TAB 2: VERIFICATIONS — real queues.
                What used to be here mapped over PROPERTIES.slice(0, 3) from
                mockData and "approved" a listing by raising a toast: three
                fictional buildings and a button that wrote nothing. The badge
                on this tab was already reading a real count, so the tab was
                advertising a true number over invented contents. */}
            {activeTab === 'verifications' && (
              /* The standalone verification list that used to sit under the
                 queue is gone. Confirming a caretaker's claim now awards the
                 badge in the same write, so every block it listed had either
                 already been decided here or was waiting to be — it asked the
                 same admin to approve the same building twice. */
              <ReviewQueue focusPropertyId={reviewFocus.id} focusNonce={reviewFocus.nonce} />
            )}

            {/* TAB 4: USERS DIRECTORY */}
            {activeTab === 'users' && <UsersManager />}

            {activeTab === 'complaints' && <ComplaintsQueue />}

            {activeTab === 'buildings' && <BuildingsDirectory />}

            {/* TAB: CMS & PAGE EDITOR
                The only section with no row in either navigation list — the
                way back is the BackBar at the top of the page, which now
                returns to the overview from any section rather than out to
                the landing page. */}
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
                <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                  <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white">Backend</h3>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      ['Firestore', backendLive ? 'Connected' : 'Not configured'],
                      ['Complaint threshold', `${COMPLAINT_THRESHOLD} open complaints flag an account`],
                      ['Suspension', 'Enforced by security rules — a suspended user keeps read access and loses every write'],
                      ['Audit trail', 'Append-only; nobody can edit or delete an entry, admins included'],
                    ].map(([k, v]) => (
                      <div key={k} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <dt className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{k}</dt>
                        <dd className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {/* The block that used to be here printed three invented
                      log lines with hardcoded timestamps. Real logs live in
                      the Firebase console; a fake console is worse than none,
                      because it looks like it is telling you something. */}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    Request and error logs are in the{' '}
                    <a
                      href="https://console.firebase.google.com/project/keja-hunt-app/firestore/usage"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                    >
                      Firebase console
                    </a>
                    . This page does not collect them.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
