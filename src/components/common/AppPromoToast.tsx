import React, { useState, useEffect } from 'react';
import { Smartphone, Share, SquarePlus, ArrowDownToLine, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const DISMISSED_KEY = 'keja-hunt:app-promo-dismissed';

/** How far down the page the reader has to be before the pitch is welcome. */
const SCROLL_TRIGGER = 0.4;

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
 * iOS has no install API at all: Add to Home Screen is a menu item the page
 * cannot reach, so the only thing to offer there is the instruction. Every
 * browser on iOS is WebKit underneath and behaves the same way, which is why
 * this tests the platform and not the browser.
 */
const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * The install pitch, as a toast rather than a block on the page.
 *
 * It waits until someone has read 40% of the page, slides up, and stays gone
 * once dismissed.
 *
 * What it offers depends on what the browser allows. Chrome hands the page a
 * beforeinstallprompt event and the button opens the real install dialog; iOS
 * hands it nothing, so the toast shows where the menu item lives instead. A
 * browser that offers neither — a desktop Firefox, or Chrome on an insecure
 * origin, which is what a phone testing against a LAN IP over http is — gets
 * no toast, because there would be nothing for it to do.
 */
export const AppPromoToast: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIOSHint, setShowIOSHint] = useState(false);

  useEffect(() => {
    if (wasDismissed() || isInstalled()) return;

    if (isIOS()) setShowIOSHint(true);

    /*
     * Chrome fires this the moment the site qualifies, which is usually before
     * anyone has scrolled. Holding onto the event is what lets the button open
     * the dialog later — calling preventDefault is what stops Chrome showing
     * its own mini-infobar in the meantime, and it is also what obliges us to
     * provide a button, since suppressing it without one leaves no way in.
     */
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // Installing from our button or from the browser's own menu both land
    // here; either way the pitch is spent.
    const onInstalled = () => setVisible(false);
    window.addEventListener('appinstalled', onInstalled);

    const handleScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      // A page too short to scroll would divide by zero and never qualify, so
      // it shows the toast outright.
      const progress = scrollable > 0 ? window.scrollY / scrollable : 1;
      if (progress >= SCROLL_TRIGGER) {
        setScrolled(true);
        window.removeEventListener('scroll', handleScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  /*
   * Shown once the reader is far enough down AND there is something to offer.
   *
   * No auto-hide, unlike the download pitch this replaces. That one was a
   * message to read, and retracting it cost nothing; this one is a button to
   * press, and a button that leaves while you are reaching for it is worse
   * than one that waits to be dismissed.
   */
  useEffect(() => {
    if (scrolled && (installEvent || showIOSHint)) setVisible(true);
  }, [scrolled, installEvent, showIOSHint]);

  const dismiss = () => {
    setVisible(false);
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
    else setVisible(false);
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
          /* Same gutters and tab-bar clearance as ToastContainer, but anchored
             left on desktop so a real toast never lands on top of it, and a
             rung below them at z-40 on phones where both share the corner. */
          className="fixed z-40 left-4 right-4 sm:right-auto sm:left-6 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:bottom-6 sm:w-full sm:max-w-sm"
        >
          <div className="rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white p-3 sm:p-4 shadow-2xl border border-emerald-500/20 flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold leading-tight">
                House Hunting in Your Pocket
              </h4>
              <p className="text-[10px] sm:text-xs text-emerald-100/80 mt-1 leading-snug">
                {installEvent
                  ? 'Add keja-hunt to your home screen — full screen, no address bar, and it opens like any other app.'
                  : 'Add keja-hunt to your home screen and it opens full screen, with no address bar.'}
              </p>

              {installEvent ? (
                <div className="pt-2">
                  <button
                    onClick={install}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold transition-colors flex items-center gap-1.5 shadow-lg"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    <span>Install app</span>
                  </button>
                </div>
              ) : (
                /* iOS: the instruction is the whole feature. The two icons are
                   the ones on the buttons being described, so the sentence can
                   be followed without reading it twice. */
                <p className="pt-2 text-[10px] sm:text-xs text-emerald-100/90 leading-snug flex items-center gap-1 flex-wrap">
                  <span>Tap</span>
                  <Share className="w-3.5 h-3.5 inline text-emerald-300" aria-label="Share" />
                  <span className="font-bold">Share</span>
                  <span>then</span>
                  <SquarePlus className="w-3.5 h-3.5 inline text-emerald-300" aria-hidden="true" />
                  <span className="font-bold">Add to Home Screen</span>
                </p>
              )}
            </div>
            <button
              onClick={dismiss}
              aria-label="Dismiss install notice"
              className="p-1 text-emerald-200/70 hover:text-white transition-colors rounded-lg shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
