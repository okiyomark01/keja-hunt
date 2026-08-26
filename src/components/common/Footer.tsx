import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { House, Phone, Mail, MapPin, ShieldCheck, Send, CheckCircle2, Heart } from 'lucide-react';

/**
 * `onPhone` marks the handful that survive on a phone, where the tab bar and
 * the header sheet already carry navigation and the footer's job is contact,
 * trust and legal. The full directory returns from `sm` up.
 */
const EXPLORE_LINKS = [
  { page: 'property_list', label: 'Show All Rentals', short: 'Show All', onPhone: true },
  { page: 'tenant_dashboard', label: 'Tenant Portal', short: 'Tenants', onPhone: true },
  { page: 'landlord_dashboard', label: 'Landlord Portal', short: 'Landlords', onPhone: true },
  { page: 'caretaker_dashboard', label: 'Caretaker Hub', short: 'Caretakers' },
  { page: 'locations', label: 'Browse by Location', short: 'Locations', onPhone: true },
  { page: 'house_types', label: 'Search by Type', short: 'House Types', onPhone: true },
  { page: 'reviews', label: 'Reviews', short: 'Reviews' },
  { page: 'about', label: 'Company Story', short: 'About Us' },
  { page: 'contact', label: 'Contact Support', short: 'Contact', onPhone: true },
] as const;

export const Footer: React.FC = () => {
  const { setActivePage, setFilterState, addToast, siteContent } = useApp();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
    addToast('Subscribed!', 'You will receive top new rental listings directly in your inbox.', 'success');
  };

  const handleLocationClick = (loc: string) => {
    setFilterState(prev => ({ ...prev, location: loc }));
    setActivePage('property_list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    /* The tab bar floats over the foot of the footer on phones. It hides on
       scroll down, so the legal row is clear by the time you reach it and the
       pad only has to cover the home indicator. */
    <footer className="bg-slate-950 text-slate-300 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pt-6 sm:pb-4 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-x-3 gap-y-2 sm:gap-x-8 sm:gap-y-6 pb-2 sm:pb-5 border-b border-slate-800">
          {/* Col 1: Brand Info */}
          <div className="col-span-2 space-y-1 sm:space-y-2">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-gradient-to-tr from-emerald-700 via-emerald-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-600/20">
                <House className="w-4 h-4 sm:w-5 sm:h-5 text-white" strokeWidth={2.25} />
              </div>
              <span className="text-base sm:text-xl font-extrabold tracking-tight text-white">
                {siteContent.header.brandName}
              </span>
              <span className="sm:hidden flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800 text-emerald-400 text-[10px] font-semibold whitespace-nowrap">
                <ShieldCheck className="w-3 h-3 text-amber-400" />
                <span>M-Pesa Verified</span>
              </span>
            </div>
            <p className="hidden sm:block text-[10px] sm:text-xs text-slate-400 leading-snug max-w-sm line-clamp-2">
              {siteContent.footer.description || siteContent.footer.aboutText || 'Kenya’s award-winning rental marketplace. We eliminate fraudulent agent viewing fees and connect tenants directly with verified landlords and caretakers across Nairobi and major towns.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4 text-[10px] sm:text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{siteContent.footer.supportPhone || siteContent.footer.phone || '+254 700 123 456'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{siteContent.footer.supportEmail || siteContent.footer.email || 'support@kejahunt.co.ke'}</span>
              </span>
              <span className="hidden sm:flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{siteContent.footer.officeLocation || '5th Floor, Greenhouse Building, Ngong Road, Nairobi'}</span>
              </span>
              <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800 text-emerald-400 font-semibold whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>M-Pesa &amp; Title Verified</span>
              </span>
            </div>
          </div>

          {/* Col 2: Popular Locations */}
          <div className="hidden sm:block">
            <h4 className="text-[10px] sm:text-xs font-bold text-white uppercase tracking-wider mb-1 sm:mb-2">
              Top Locations
            </h4>
            <ul className="grid grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-2 gap-y-0.5 sm:gap-x-3 sm:gap-y-1 text-[10px] sm:text-[11px] text-slate-400">
              {['Westlands', 'Kilimani', 'Karen', 'Ruaka', 'Ruiru', 'South B', 'Ngong Road'].map((loc) => (
                <li key={loc}>
                  <button
                    onClick={() => handleLocationClick(loc)}
                    className="hover:text-emerald-400 transition-colors whitespace-nowrap"
                  >
                    {loc}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Quick Navigation */}
          <div className="hidden sm:block">
            <h4 className="text-[10px] sm:text-xs font-bold text-white uppercase tracking-wider mb-1 sm:mb-2">
              Explore
            </h4>
            {/* Two-up on a phone, which only works because each link has a
                shorter label at that width. */}
            <ul className="grid grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-2 gap-y-0.5 sm:gap-x-4 sm:gap-y-1 text-[10px] sm:text-[11px] text-slate-400">
              {EXPLORE_LINKS.map(({ page, label, short }) => (
                <li key={page}>
                  <button
                    onClick={() => setActivePage(page)}
                    className="hover:text-emerald-400 whitespace-nowrap"
                  >
                    <span className="sm:hidden">{short}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Phones: one wrapped row instead of two stacked directories. */}
          <ul className="sm:hidden col-span-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
            {EXPLORE_LINKS.filter(l => l.onPhone).map(({ page, short }) => (
              <li key={page}>
                <button onClick={() => setActivePage(page)} className="hover:text-emerald-400">
                  {short}
                </button>
              </li>
            ))}
          </ul>

          {/* Col 4: Newsletter */}
          <div className="col-span-2 lg:col-span-1">
            <h4 className="hidden sm:block text-[10px] sm:text-xs font-bold text-white uppercase tracking-wider mb-1 sm:mb-2">
              Stay Updated
            </h4>
            <p className="hidden sm:block text-[10px] sm:text-[11px] text-slate-400 leading-snug mb-1.5 sm:mb-2">
              Get notified first when new verified houses matching your budget are listed.
            </p>
            {subscribed ? (
              <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Thank you for subscribing!</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex gap-1.5 sm:block sm:space-y-1.5">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 min-w-0 w-full px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-900 border border-slate-800 text-[16px] sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="shrink-0 px-3 py-1.5 sm:px-0 sm:w-full sm:py-2 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="sm:hidden">Subscribe</span>
                  <span className="hidden sm:inline">Subscribe Alerts</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-1.5 sm:pt-3 flex flex-wrap md:flex-row items-center justify-center md:justify-between gap-x-3 gap-y-0.5 sm:gap-4 text-[9px] sm:text-[11px] text-slate-500">
          <div>
            {siteContent.footer.copyrightText}
          </div>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 sm:gap-x-5 sm:gap-y-2">
            <button onClick={() => setActivePage('settings')} className="hover:text-slate-300">Privacy Policy</button>
            <button onClick={() => setActivePage('settings')} className="hover:text-slate-300">Terms of Service</button>
            <button onClick={() => setActivePage('contact')} className="hover:text-slate-300">Nairobi HQ Map</button>
          </div>
        </div>
      </div>
    </footer>
  );
};
