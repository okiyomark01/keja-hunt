import React from 'react';
import { Flame } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  HOT_DURATION_DAYS, isHotActive, hotExpiryLabel
} from '../../utils/hotListing';
import { SAMPLE_HOT_BUILDINGS, SAMPLE_HOT_REQUESTS } from '../../data/sampleAdminData';

/**
 * Paid promotions waiting on a decision, and the ones currently running.
 *
 * Lives on the console's overview rather than behind a tab of its own. It is
 * the only console section that is purely a decision queue — two buttons and a
 * name — so a tab costs more taps than the work it holds, and a promotion left
 * unapproved is money nobody collected. The overview is where an admin already
 * looks to find out what is waiting on them.
 */
export const HotRequestsPanel: React.FC = () => {
  const { hotRequests, properties, approveHotRequest, rejectHotRequest } = useApp();

  const fetchedPending = hotRequests.filter(r => r.status === 'pending');
  const fetchedHot = properties.filter(p => isHotActive(p));

  /**
   * Fixtures stand in for each half of the panel independently.
   *
   * Independently because they empty independently: approving the last request
   * clears the queue above while the run it started fills the list below, and
   * a single flag covering both would blank the half that had real content.
   */
  /**
   * What to call the thing being promoted.
   *
   * The request stores `propertyTitle`, which is the listing's marketing line
   * — "Spacious Studio Apartment in Ruaka Town". An admin deciding whether to
   * promote something needs the block it is in, which is what every other
   * screen in the console calls it and what they would search for. Resolved
   * live rather than read off the request, because a block renamed after the
   * request was filed would otherwise keep its old name here for ever.
   */
  const blockName = (propertyId: string, storedTitle: string): string => {
    const b = properties.find(p => p.id === propertyId);
    return b?.buildingName || b?.title || storedTitle;
  };

  const requestsSampleMode = fetchedPending.length === 0;
  const hotSampleMode = fetchedHot.length === 0;
  const pending = requestsSampleMode ? SAMPLE_HOT_REQUESTS : fetchedPending;
  const activeHot = hotSampleMode ? SAMPLE_HOT_BUILDINGS : fetchedHot;

  return (
    <section className="space-y-2.5">
      <h2 className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        Paid hot requests
      </h2>

      <div className="p-2.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-start justify-between gap-3 px-1 sm:px-0">
          <div className="min-w-0">
            <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 shrink-0 text-amber-500" />
              <span>Awaiting review</span>
            </h3>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-black">
            {pending.length}
          </span>
        </div>

        {/* NOTE — the banner that used to sit here is gone by request, but the
            thing it warned about has not changed: this queue is React state
            seeded from MOCK_HOT_REQUESTS and is never written to Firestore. An
            approval promotes the listing on screen, is lost on reload, and is
            invisible to the caretaker who asked; no fee is collected. Wiring
            it to Firestore is what makes removing the warning correct rather
            than only quieter. */}
        {pending.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-slate-500 dark:text-slate-400">
            No hot requests awaiting review.
          </p>
        ) : (
          <div className="space-y-2">
            {pending.map((req) => (
              <div
                key={req.id}
                className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase">
                      Pending
                    </span>
                    {req.isRenewal && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase">
                        Renewal
                      </span>
                    )}
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{req.propertyArea}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {blockName(req.propertyId, req.propertyTitle)}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Requested by {req.requestedByName} • KSh {req.feeKsh.toLocaleString()}{' '}
                    {req.isRenewal
                      ? `adds ${HOT_DURATION_DAYS} days to the run still going`
                      : `for ${HOT_DURATION_DAYS} days`}
                  </div>
                </div>

                {/* Full width on a phone rather than two buttons crowded into
                    the right of a narrow row: these are the only two irreversible
                    controls on the overview, so they get targets to match. */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      if (requestsSampleMode) return;
                      approveHotRequest(req.id);
                    }}
                    className="flex-1 lg:flex-none px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => {
                      if (requestsSampleMode) return;
                      rejectHotRequest(req.id, 'Did not meet current promotion criteria.');
                    }}
                    className="flex-1 lg:flex-none px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Live slots, so an admin can see what is running and until when. */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <h4 className="text-[11px] font-bold text-slate-900 dark:text-white">
            Currently hot ({activeHot.length})
          </h4>
          {activeHot.length === 0 ? (
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
              Nothing is hot right now.
            </p>
          ) : (
            activeHot.map(p => (
              <div key={p.id} className="flex items-center justify-between gap-3 text-[10px] sm:text-[11px]">
                <span className="text-slate-600 dark:text-slate-300 truncate">
                  {p.buildingName || p.title}
                </span>
                <span className="shrink-0 text-emerald-600 dark:text-emerald-400 font-bold">
                  {hotExpiryLabel(p.hotUntil)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
