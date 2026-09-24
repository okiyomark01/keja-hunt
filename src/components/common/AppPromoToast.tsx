import React, { useState, useEffect, useRef } from 'react';
import { Smartphone, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

/*
 * Versioned, so the dismissals of the old download pitch do not silence this
 * one. Anyone who pressed X on the App Store / Play Store card this replaces
 * would otherwise never see the install offer at all.
 */
const DISMISSED_KEY = 'keja-hunt:app-promo-dismissed-v2';

/** How far down the page the reader has to be before the pitch is welcome. */
const SCROLL_TRIGGER = 0.4;

/**
 * Shown by then regardless, for the reader who never scrolls that far.
 *
 * Short, because the alternative was worse: at eight seconds the first showing
 * arrived after most people had already formed an opinion of the page, and
 * with only six seconds on screen it was easy to open the site, look for it,
 * and conclude it was broken. Two seconds is past the first paint and the
 * layout settling, and still inside the stretch where somebody is looking at
 * the screen rather than at a listing.
 */
const SHOW_AFTER_MS = 2_000;

/**
 * Forces the toast for testing: append ?showinstall to the URL.
 *
 * It skips the phone check and the delay, so the thing can be seen on a
 * desktop too. It does not skip a dismissal, and it cannot conjure an install
 * event — a badge that installs still needs a secure origin and Chrome.
 */
const isForced = () =>
  typeof location !== 'undefined' && location.search.includes('showinstall');

/**
 * Long enough to read the line, recognise the badges and reach one; short
 * enough to read as a flash rather than as furniture. Retracting is not the
 * same as being dismissed — see below.
 */
const AUTO_HIDE_MS = 6_000;

/**
 * The gap between one showing and the next.
 *
 * Measured from when the toast retracts, not from when it appeared, so the
 * quiet stretch is the same length however long somebody spent looking at it.
 */
const REPEAT_EVERY_MS = 3 * 60_000;

/**
 * The event Chrome fires when a site meets the install criteria. It is not in
 * lib.dom, because no other engine implements it.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const wasDismissed = () => {
  // Private browsing and blocked storage both throw on read; a reader we
  // cannot remember simply sees the toast again.
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Already installed, so there is nothing to pitch.
 *
 * display-mode covers Android and desktop; navigator.standalone is the iOS
 * equivalent, and is the only signal Safari gives — it predates the manifest
 * and has never been replaced.
 */
const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * A phone, which is the only place this pitch makes sense.
 *
 * Chrome offers desktop install too, and the event fires there — but a home
 * screen icon is a phone idea, and the point being made is about a phone.
 *
 * A narrow viewport is half the test and touch is the other half; neither
 * alone does, since a touchscreen laptop has the second and a half-width
 * desktop window has the first. Touch is asked two ways because the media
 * query is the correct one and maxTouchPoints is the one that answers
 * everywhere — a device that fails both is not a phone, and a desktop passes
 * neither.
 */
const isPhone = () =>
  window.matchMedia('(max-width: 820px)').matches &&
  (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

/**
 * The install pitch: a line and the two store badges, low in the corner.
 *
 * It first appears once someone is 40% down the page or has been on it eight
 * seconds, whichever comes first, retracts six seconds later, and comes back
 * every three minutes after that. The X ends it for good, on this visit and
 * every later one; so does installing.
 *
 * It shows on any phone that has not already installed the app. Whether it can
 * do anything is a separate question from whether it appears: Chrome hands the
 * page an install event on a secure origin and the Play badge then opens the
 * real dialog, while iOS gives a page nothing — Add to Home Screen lives in a
 * Safari menu no script can reach. Gating the toast on that event is what kept
 * it off the screen entirely, since it fires on neither an iPhone nor an
 * http:// LAN address.
 */
export const AppPromoToast: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  // A finger on the card, or a keyboard focus inside it, means someone is
  // reading it or reaching for the button; the countdown holds until they
  // leave.
  const [held, setHeld] = useState(false);
  /*
   * Ends the cycle: the X, or an install that went through. Kept in state
   * rather than read back from storage each time so that an install — which
   * writes nothing — stops the repeats just as firmly as a dismissal does.
   */
  const [stopped, setStopped] = useState(false);
  /** Whether the first showing has happened; the repeat waits for it. */
  const shownOnce = useRef(false);

  useEffect(() => {
    const forced = isForced();
    if (!forced && (wasDismissed() || isInstalled() || !isPhone())) return;
    if (forced) setVisible(true);

    /*
     * Chrome fires this the moment the site qualifies, which is usually before
     * anyone has scrolled. Holding onto the event is what lets the badge open
     * the dialog later — calling preventDefault is what stops Chrome showing
     * its own mini-infobar in the meantime, and it is also what obliges us to
     * provide a way in, since suppressing it without one leaves none.
     *
     * Its absence is not a reason to stay hidden. It does not fire on an
     * insecure origin, which is exactly what a phone pointed at a LAN IP over
     * http is, and it never fires on iOS at all — so waiting for it meant the
     * toast appeared on almost nothing.
     */
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // Installing from the badge or from the browser's own menu both land here;
    // either way the pitch is spent and the cycle ends.
    const onInstalled = () => { setVisible(false); setStopped(true); };
    window.addEventListener('appinstalled', onInstalled);

    /*
     * Both triggers below open the cycle, and only the cycle continues it —
     * hence shownOnce on each. Without it the scroll handler would haul the
     * toast back up every time somebody scrolled during the quiet three
     * minutes, and the fallback would show it a second time eight seconds
     * after a scroll had already done so.
     */
    const handleScroll = () => {
      if (shownOnce.current) return;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      // A page too short to scroll would divide by zero and never qualify, so
      // it shows the toast outright.
      const progress = scrollable > 0 ? window.scrollY / scrollable : 1;
      if (progress >= SCROLL_TRIGGER) setVisible(true);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    /*
     * The fallback, for the reader who never scrolls that far — a short page, a
     * phone held still, a listing opened straight from a link.
     */
    const fallback = window.setTimeout(() => {
      if (!shownOnce.current) setVisible(true);
    }, SHOW_AFTER_MS);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('scroll', handleScroll);
      window.clearTimeout(fallback);
    };
  }, []);

  /*
   * The cycle: a few seconds on screen, a few minutes off, repeat.
   *
   * One effect runs both halves, because they are the same alternation seen
   * from either side — whichever state it is in, it schedules the other. The
   * first appearance is not scheduled here; it belongs to the scroll and
   * fallback triggers above, and shownOnce is what keeps this from
   * short-circuiting them by firing a repeat before there has been anything to
   * repeat.
   *
   * Retracting is not dismissal. Nothing is written to storage, which is what
   * lets it come back; only the X stops the cycle for good. The countdown
   * holds while someone is touching the card or has focus inside it, because a
   * badge that leaves while you are reaching for it is worse than one that
   * overstays.
   */
  useEffect(() => {
    if (stopped) return;

    if (visible) {
      if (held) return;
      const timer = window.setTimeout(() => setVisible(false), AUTO_HIDE_MS);
      return () => window.clearTimeout(timer);
    }

    if (!shownOnce.current) return;
    const timer = window.setTimeout(() => setVisible(true), REPEAT_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [visible, held, stopped]);

  useEffect(() => {
    if (visible) shownOnce.current = true;
  }, [visible]);

  const dismiss = () => {
    setVisible(false);
    setStopped(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Nothing to do — it reappears next visit.
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    /*
     * The event is single-use: Chrome will not let the same one open a second
     * dialog, so it is dropped either way. Declining is remembered like a
     * dismissal — asking again on the next visit is how a prompt becomes a
     * nag. Accepting is handled by the appinstalled listener above.
     */
    setInstallEvent(null);
    if (outcome === 'dismissed') dismiss();
    else { setVisible(false); setStopped(true); }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          role="complementary"
          aria-label="Install the keja-hunt app"
          onPointerDown={() => setHeld(true)}
          onPointerUp={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
          /* Same left gutter and tab-bar clearance as ToastContainer, and a
             rung below it at z-40 where both share the corner. Phones only, so
             there is no desktop placement to arrange.

             Half the viewport, not the full width it used to span. Stretching
             a strip across the whole screen made an optional suggestion read
             as a system message — it covered the listing behind it edge to
             edge and looked like something that had to be dealt with before
             anything else could happen. Half leaves the page visibly running
             underneath, which is the honest weight for this. */
          className="fixed z-40 left-3 w-1/2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
        >
          {/*
            * A line and two badges. Small on purpose — this interrupts someone
            * mid-page to mention something optional, so it earns a strip above
            * the tab bar and not a card in the middle of the screen.
            *
            * Two rows rather than one because the badges have a fixed shape
            * and will not shorten: side by side they are most of a phone's
            * width on their own, so the sentence gets a line of its own.
            */}
          <div className="rounded-xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white pl-2.5 pr-1.5 py-2 shadow-xl border border-emerald-500/20">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
              {/* "Install on your phone" was the line while this was full
                  width; at half it truncates to "Install on yo…", which says
                  less than the shorter sentence does. */}
              <p className="flex-1 min-w-0 text-[11px] font-bold leading-tight truncate">
                Install app
              </p>
              <button
                onClick={dismiss}
                aria-label="Dismiss install notice"
                className="p-1 -m-1 text-emerald-200/70 active:text-white transition-colors rounded-lg shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/*
              * The store badges, as the official artwork.
              *
              * On Android the Play badge is the button: Chrome hands the page
              * the install event and pressing it opens the real dialog. The
              * App Store badge cannot be — iOS gives a page no install API,
              * and Add to Home Screen sits in a Safari menu no script can
              * reach — so it is shown as a mark, not offered as a control.
              *
              * Neither points at a store listing, because there is none. The
              * app being installed is this one, from the browser.
              */}
            {/* No left indent and a shorter badge than the full-width strip
                carried. The badges are fixed-ratio artwork roughly 3:1, so at
                h-7 plus a 24px indent the pair needed ~216px — more than the
                ~179px this box now has inside its padding on a 390px phone.

                `max-w-[calc(50%-0.25rem)]` is the guarantee rather than the
                height: it caps each badge at half the row whatever the
                viewport, so the pair always fits even on a 320px screen, and
                `h-auto` lets the height follow so the artwork never distorts. */}
            <div className="flex items-center gap-2 mt-1.5">
              <img
                loading="lazy"
                decoding="async"
                src="/badge-app-store.svg"
                alt="Download on the App Store"
                className="h-6 w-auto max-w-[calc(50%-0.25rem)] object-contain rounded-md"
              />
              {installEvent ? (
                <button
                  onClick={install}
                  className="rounded-md active:opacity-80 transition-opacity max-w-[calc(50%-0.25rem)]"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src="/badge-google-play.png"
                    alt="Get it on Google Play — install this app"
                    className="h-6 w-auto max-w-full object-contain"
                  />
                </button>
              ) : (
                <img
                  loading="lazy"
                  decoding="async"
                  src="/badge-google-play.png"
                  alt="Get it on Google Play"
                  className="h-6 w-auto max-w-[calc(50%-0.25rem)] object-contain"
                />
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
