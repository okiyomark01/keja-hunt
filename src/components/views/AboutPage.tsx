import React from 'react';
import { useApp } from '../../context/AppContext';
import { Building2, ShieldCheck, Heart, Award, Users, CheckCircle2, Compass, Target, BookOpen, Phone, Mail, MapPin, Clock } from 'lucide-react';

export const AboutPage: React.FC = () => {
  const { siteContent } = useApp();
  const about = siteContent.aboutPage;

  const stats = [
    { number: '50,000+', label: 'Verified Listings', desc: 'Across Nairobi & Major Kenyan Towns' },
    { number: '0 KSh', label: 'Broker Viewing Fees', desc: 'Guaranteed 100% Free Viewings' },
    { number: '200k+', label: 'Happy House Hunters', desc: 'Found homes without scams' },
    { number: '100%', label: 'Verified Caretakers', desc: 'On-site physically audited units' }
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-10 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {/* Hero Section */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-wider border border-emerald-500/20 shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Our Story & Core Values</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white leading-tight">
            {about.heroTitle || 'Revolutionizing House Hunting in Kenya'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {about.heroSubtitle || 'keja-hunt was created to end fake house photos, expensive broker viewing fees, and fraudulent real estate scams in Nairobi and surrounding counties.'}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((s, idx) => (
            <div key={idx} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm text-center space-y-1">
              <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">{s.number}</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{s.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.desc}</div>
            </div>
          ))}
        </div>

        {/* Story, Mission, Vision Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Our Story */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3 relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {about.storyTitle || 'Our Journey & Impact'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {about.storyBody || 'Founded in Nairobi, keja-hunt connects over 200,000 tenants directly with verified on-site caretakers and property owners. By digitizing unit video tours and enforcing 100% zero viewing fee policies, we have saved Kenyan renters over 450 Million KSh in illegal agent charges.'}
            </p>
          </div>

          {/* Our Mission */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3 relative overflow-hidden group hover:border-amber-500/40 transition-all">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {about.missionTitle || 'Our Core Mission'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {about.missionBody || 'To provide every Kenyan with transparent, video-verified, and fee-free access to safe, quality housing.'}
            </p>
          </div>

          {/* Our Vision */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3 relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {about.visionTitle || 'Our Vision'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {about.visionBody || 'To become East Africa’s most trusted digital rental ecosystem for tenants, landlords, and property managers.'}
            </p>
          </div>
        </div>

        {/* Core Pillars */}
        <div className="p-8 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 space-y-6">
          <div className="text-center space-y-1">
            <span className="px-3 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider border border-emerald-500/30">
              Why House Hunters Choose keja-hunt
            </span>
            <h3 className="text-xl font-extrabold text-white">The 4 Pillars of House Hunter Security</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-extrabold text-white">Verified Caretakers Only</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">We verify National IDs and landlord phone numbers before publishing contacts.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-extrabold text-white">Zero Fake Broker Viewing Fees</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">You never pay 1,000–2,000 KSh "registration" or "viewing" fees just to look at a room.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-extrabold text-white">Video Walkthrough Audits</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Watch real, raw video walkthroughs showing water pressure, sockets, and natural lighting.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-extrabold text-white">Instant M-Pesa Holding Escrow</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Hold viewing slots safely with instant digital M-Pesa receipts.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact & Support Info */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Nairobi Headquarters & Support Line
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Have questions or need assistance verifying a caretaker or landlord? Reach out directly.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-500/20">
              Active Support
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <Phone className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Phone Support</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {siteContent.contactPage?.phone || siteContent.footer.supportPhone || '+254 700 123 456'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <Mail className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {siteContent.contactPage?.email || siteContent.footer.supportEmail || 'support@kejahunt.co.ke'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <MapPin className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Headquarters</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate max-w-[180px]">
                  {siteContent.contactPage?.officeAddress || siteContent.footer.officeLocation || 'Greenhouse Bldg, Ngong Rd, Nairobi'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <Clock className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Operating Hours</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {siteContent.contactPage?.workingHours || 'Mon - Sun: 7:00 AM - 8:00 PM'}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

