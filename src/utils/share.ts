/**
 * Share helpers.
 *
 * The app has no router — the view lives in `activePage` state — so a bare
 * `window.location.href` is the same URL for every property and would land a
 * friend on the home page. Shared links therefore carry `?property=<id>`,
 * which AppContext reads once on mount to open that unit directly.
 */
export const propertyShareUrl = (propertyId: string): string => {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}?property=${encodeURIComponent(propertyId)}`;
};

export const PROPERTY_PARAM = 'property';

/**
 * navigator.clipboard is only defined in a secure context, which rules it out
 * over plain http on a LAN IP — exactly how this app is opened on a phone
 * during development. Fall back to the old execCommand trick there.
 */
export const copyToClipboard = async (value: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the textarea fallback below.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    // Keep it off-screen and unfocusable-looking so the page does not jump.
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

export interface ShareTarget {
  /** Stable key, also used as the React list key. */
  id: 'whatsapp' | 'facebook' | 'x' | 'instagram';
  label: string;
  /** Shown under the label so the behaviour is never a surprise. */
  hint: string;
  /** Tailwind classes for the brand-tinted icon tile. */
  tone: string;
  /**
   * Where to send the user. Instagram has no web endpoint for sharing an
   * arbitrary link, so it opens the app/site and relies on the copied link.
   */
  href: (url: string, text: string) => string;
  /** True when the link must be on the clipboard for the target to be useful. */
  needsClipboard?: boolean;
}

export const SHARE_TARGETS: ShareTarget[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    hint: 'Pick a chat from your own WhatsApp',
    tone: 'bg-[#25D366]/10 text-[#128C7E] dark:text-[#25D366]',
    // No phone number in the wa.me path: WhatsApp then opens the user's own
    // account and lets them choose who to send it to.
    href: (url, text) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  },
  {
    id: 'facebook',
    label: 'Facebook',
    hint: 'Post to your timeline or a group',
    tone: 'bg-[#1877F2]/10 text-[#1877F2]',
    // Facebook builds its own preview from the page and ignores any text we
    // pass, so only the URL is sent.
    href: url => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    id: 'x',
    label: 'X',
    hint: 'Draft a post with the link attached',
    tone: 'bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white',
    href: (url, text) =>
      `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  },
  {
    id: 'instagram',
    label: 'Instagram',
    hint: 'Link copied — paste it in a story or DM',
    tone: 'bg-gradient-to-tr from-[#F58529]/15 via-[#DD2A7B]/15 to-[#8134AF]/15 text-[#DD2A7B]',
    // Instagram exposes no link-share intent on the web. The best we can do is
    // put the link on the clipboard and open Instagram for the user to paste.
    href: () => 'https://www.instagram.com/',
    needsClipboard: true,
  },
];
