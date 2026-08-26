import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Link2, Check, Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SHARE_TARGETS, copyToClipboard, type ShareTarget } from '../../utils/share';

/**
 * Brand marks. lucide ships outline glyphs for some of these and none for
 * WhatsApp, so the real marks are inlined here to keep the row consistent.
 */
const BrandIcon: React.FC<{ id: ShareTarget['id']; className?: string }> = ({ id, className }) => {
  const common = { viewBox: '0 0 24 24', fill: 'currentColor', className, 'aria-hidden': true } as const;

  switch (id) {
    case 'whatsapp':
      return (
        <svg {...common}>
          <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.28.17-1.41-.07-.13-.27-.2-.57-.35Z" />
          <path d="M12.04 2C6.6 2 2.17 6.43 2.17 11.87c0 1.74.46 3.44 1.32 4.94L2 22l5.34-1.4a9.83 9.83 0 0 0 4.7 1.2h.01c5.43 0 9.86-4.43 9.86-9.87 0-2.64-1.02-5.12-2.89-6.98A9.8 9.8 0 0 0 12.04 2Zm0 18.05h-.01a8.2 8.2 0 0 1-4.17-1.14l-.3-.18-3.1.81.83-3.02-.2-.31a8.16 8.16 0 0 1-1.25-4.34c0-4.52 3.68-8.2 8.2-8.2 2.19 0 4.25.86 5.8 2.41a8.14 8.14 0 0 1 2.4 5.8c0 4.52-3.68 8.19-8.2 8.19Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg {...common}>
          <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.45 2.91h-2.33V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common}>
          <path d="M17.53 3h3.06l-6.69 7.64L21.75 21h-6.16l-4.83-6.3L5.24 21H2.18l7.15-8.17L2.25 3h6.32l4.36 5.77L17.53 3Zm-1.07 16.17h1.7L7.6 4.74H5.78l10.68 14.43Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg {...common}>
          <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.8 3.8 0 0 1-1.38-.9 3.8 3.8 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 1.8c-3.15 0-3.5.01-4.74.07-1.14.05-1.76.24-2.17.4-.55.22-.94.47-1.35.88-.41.41-.66.8-.88 1.35-.16.41-.35 1.03-.4 2.17-.06 1.24-.07 1.59-.07 4.74s.01 3.5.07 4.74c.05 1.14.24 1.76.4 2.17.22.55.47.94.88 1.35.41.41.8.66 1.35.88.41.16 1.03.35 2.17.4 1.24.06 1.59.07 4.74.07s3.5-.01 4.74-.07c1.14-.05 1.76-.24 2.17-.4.55-.22.94-.47 1.35-.88.41-.41.66-.8.88-1.35.16-.41.35-1.03.4-2.17.06-1.24.07-1.59.07-4.74s-.01-3.5-.07-4.74c-.05-1.14-.24-1.76-.4-2.17a3.64 3.64 0 0 0-.88-1.35 3.64 3.64 0 0 0-1.35-.88c-.41-.16-1.03-.35-2.17-.4-1.24-.06-1.59-.07-4.74-.07Zm0 3.06a4.98 4.98 0 1 1 0 9.96 4.98 4.98 0 0 1 0-9.96Zm0 8.21a3.23 3.23 0 1 0 0-6.46 3.23 3.23 0 0 0 0 6.46Zm6.34-8.41a1.16 1.16 0 1 1-2.33 0 1.16 1.16 0 0 1 2.33 0Z" />
        </svg>
      );
  }
};

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  /** Absolute link that opens the shared item directly. */
  url: string;
  /** Headline shown at the top of the sheet. */
  title: string;
  /** Message body sent alongside the link where the network allows it. */
  text: string;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({ open, onClose, url, title, text }) => {
  const { addToast } = useApp();
  const [copied, setCopied] = useState(false);

  // Escape closes, and the copied confirmation resets whenever it reopens.
  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(url);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2200);
  };

  const handleTarget = async (target: ShareTarget) => {
    // Instagram cannot receive a link through a URL, so the clipboard is the
    // handoff — copy before leaving the page, while the gesture is still live.
    // The icons carry no visible text, so a toast is the only thing telling
    // the user why they just landed on Instagram with nothing filled in.
    if (target.needsClipboard) {
      const ok = await copyToClipboard(url);
      if (ok) {
        addToast(
          'Link copied',
          `${target.label} can't take a link directly — paste it into your story, bio or DM.`,
          'success'
        );
      } else {
        addToast(
          'Copy the link first',
          `${target.label} can't take a link directly. Use the Copy link button, then paste it into your story, bio or DM.`,
          'error'
        );
        return;
      }
    }
    window.open(target.href(url, text), '_blank', 'noopener,noreferrer');
    onClose();
  };

  // navigator.share is absent outside a secure context (plain http on a LAN
  // IP, for instance), so this row only appears when it will actually work.
  const canUseNativeShare = typeof navigator !== 'undefined' && !!navigator.share;

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, text, url });
      onClose();
    } catch {
      // A cancelled share sheet is not an error — leave ours open.
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Share this property"
            onClick={e => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/30 shadow-2xl space-y-5 text-slate-900 dark:text-white"
          >
            <button
              onClick={onClose}
              aria-label="Close share options"
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1.5 pt-1 pr-8">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-lg font-extrabold tracking-tight">Share this unit</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                {title}
              </p>
            </div>

            {/* Icons only. The label and hint still travel as the accessible
                name and the hover tooltip, so nothing is lost to a screen
                reader or to someone unsure what a mark will do. */}
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              {SHARE_TARGETS.map(target => (
                <button
                  key={target.id}
                  onClick={() => handleTarget(target)}
                  aria-label={`${target.label} — ${target.hint}`}
                  title={`${target.label} — ${target.hint}`}
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${target.tone}`}
                >
                  <BrandIcon id={target.id} className="w-7 h-7" />
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-2 p-2 pl-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/70">
                <span className="flex-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {url}
                </span>
                <button
                  onClick={handleCopy}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy link'}</span>
                </button>
              </div>

              {canUseNativeShare && (
                <button
                  onClick={handleNativeShare}
                  className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
                >
                  <Share2 className="w-4 h-4" />
                  <span>More apps on this device</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
