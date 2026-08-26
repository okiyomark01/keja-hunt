import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from '../common/SelectDropdown';
import {
  Layout, Type, Image as ImageIcon, Sparkles, Phone, Mail, MapPin,
  Save, RotateCcw, Eye, Plus, Trash2, HelpCircle, MessageSquare, Shield,
  CheckCircle2, Globe, Building2, ChevronRight, Layers, CreditCard, BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SiteContent, SiteFeatureItem, SiteTestimonialItem, SiteFaqItem } from '../../types';

type CmsSection =
  | 'header'
  | 'hero'
  | 'features'
  | 'howItWorks'
  | 'testimonials'
  | 'faqs'
  | 'ctaBanner'
  | 'footer'
  | 'aboutPage'
  | 'contactPage';

export const SiteCmsEditor: React.FC = () => {
  const { siteContent, updateSiteContent, resetSiteContent, addToast, setActivePage } = useApp();
  const [activeSection, setActiveSection] = useState<CmsSection>('hero');
  const [formData, setFormData] = useState<SiteContent>(siteContent);

  // Sync state if context changes externally
  React.useEffect(() => {
    setFormData(siteContent);
  }, [siteContent]);

  const handleSave = () => {
    updateSiteContent(formData);
    addToast('CMS Updated Successfully!', 'All landing page, header, footer, and page modifications are now live.', 'success');
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all website content back to factory defaults?')) {
      resetSiteContent();
      addToast('Reset Complete', 'Website content restored to factory default settings.', 'info');
    }
  };

  const updateHeader = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      header: { ...prev.header, [field]: value }
    }));
  };

  const updateHero = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      hero: { ...prev.hero, [field]: value }
    }));
  };

  const updateHeroStat = (index: number, field: string, value: string) => {
    setFormData(prev => {
      const stats = [...prev.hero.stats];
      stats[index] = { ...stats[index], [field]: value };
      return { ...prev, hero: { ...prev.hero, stats } };
    });
  };

  const updateFeatures = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      features: { ...prev.features, [field]: value }
    }));
  };

  const updateFeatureItem = (index: number, field: string, value: string) => {
    setFormData(prev => {
      const items = [...prev.features.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, features: { ...prev.features, items } };
    });
  };

  const addFeatureItem = () => {
    const newItem: SiteFeatureItem = {
      id: `feat-${Date.now()}`,
      iconName: 'ShieldCheck',
      title: 'New Guarantee Feature',
      description: 'Description of the new feature or safety guarantee.',
      badge: 'Verified'
    };
    setFormData(prev => ({
      ...prev,
      features: { ...prev.features, items: [...prev.features.items, newItem] }
    }));
  };

  const removeFeatureItem = (id: string) => {
    setFormData(prev => ({
      ...prev,
      features: { ...prev.features, items: prev.features.items.filter(item => item.id !== id) }
    }));
  };

  const updateHowItWorks = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      howItWorks: { ...prev.howItWorks, [field]: value }
    }));
  };

  const updateTenantStep = (index: number, field: string, value: string) => {
    setFormData(prev => {
      const tenantSteps = [...prev.howItWorks.tenantSteps];
      tenantSteps[index] = { ...tenantSteps[index], [field]: value };
      return { ...prev, howItWorks: { ...prev.howItWorks, tenantSteps } };
    });
  };

  const updateLandlordStep = (index: number, field: string, value: string) => {
    setFormData(prev => {
      const landlordSteps = [...prev.howItWorks.landlordSteps];
      landlordSteps[index] = { ...landlordSteps[index], [field]: value };
      return { ...prev, howItWorks: { ...prev.howItWorks, landlordSteps } };
    });
  };

  const updateTestimonials = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      testimonials: { ...prev.testimonials, [field]: value }
    }));
  };

  const updateTestimonialItem = (index: number, field: string, value: any) => {
    setFormData(prev => {
      const items = [...prev.testimonials.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, testimonials: { ...prev.testimonials, items } };
    });
  };

  const addTestimonialItem = () => {
    const newItem: SiteTestimonialItem = {
      id: `test-${Date.now()}`,
      authorName: 'Ken Okoth',
      role: 'Verified Resident',
      location: 'Nairobi',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      comment: 'keja-hunt made moving so easy and saved me viewing fees!'
    };
    setFormData(prev => ({
      ...prev,
      testimonials: { ...prev.testimonials, items: [...prev.testimonials.items, newItem] }
    }));
  };

  const removeTestimonialItem = (id: string) => {
    setFormData(prev => ({
      ...prev,
      testimonials: { ...prev.testimonials, items: prev.testimonials.items.filter(item => item.id !== id) }
    }));
  };

  const updateFaqs = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      faqs: { ...prev.faqs, [field]: value }
    }));
  };

  const updateFaqItem = (index: number, field: string, value: any) => {
    setFormData(prev => {
      const items = [...prev.faqs.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, faqs: { ...prev.faqs, items } };
    });
  };

  const addFaqItem = () => {
    const newItem: SiteFaqItem = {
      id: `faq-${Date.now()}`,
      question: 'New Question Title?',
      answer: 'Detailed answer for tenants and landlords.',
      category: 'General'
    };
    setFormData(prev => ({
      ...prev,
      faqs: { ...prev.faqs, items: [...prev.faqs.items, newItem] }
    }));
  };

  const removeFaqItem = (id: string) => {
    setFormData(prev => ({
      ...prev,
      faqs: { ...prev.faqs, items: prev.faqs.items.filter(item => item.id !== id) }
    }));
  };

  const updateCtaBanner = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      ctaBanner: { ...prev.ctaBanner, [field]: value }
    }));
  };

  const updateFooter = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      footer: { ...prev.footer, [field]: value }
    }));
  };

  const updateFooterSocial = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      footer: {
        ...prev.footer,
        socialLinks: { ...prev.footer.socialLinks, [field]: value }
      }
    }));
  };

  const updateAboutPage = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      aboutPage: { ...prev.aboutPage, [field]: value }
    }));
  };

  const updateContactPage = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      contactPage: { ...prev.contactPage, [field]: value }
    }));
  };

  const sectionTabs: { id: CmsSection; label: string; icon: any }[] = [
    { id: 'hero', label: 'Landing Hero', icon: Sparkles },
    { id: 'header', label: 'Header & Navbar', icon: Layout },
    { id: 'features', label: 'Guarantees & Features', icon: Shield },
    { id: 'howItWorks', label: 'How It Works Steps', icon: Layers },
    { id: 'testimonials', label: 'Tenant Reviews', icon: MessageSquare },
    { id: 'faqs', label: 'FAQ Manager', icon: HelpCircle },
    { id: 'ctaBanner', label: 'Landlord CTA Banner', icon: Building2 },
    { id: 'footer', label: 'Footer & Legal', icon: Globe },
    { id: 'aboutPage', label: 'About Us Page', icon: BookOpen },
    { id: 'contactPage', label: 'Contact Us Page', icon: Phone }
  ];

  return (
    <div className="space-y-6">
      {/* CMS Header Bar */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 text-white shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider border border-emerald-500/30">
              Admin CMS Engine
            </span>
            <span className="text-xs text-slate-400">Website Content & Page Customizer</span>
          </div>
          <h2 className="text-xl font-extrabold text-white">Live Website & Page Content Editor</h2>
          <p className="text-xs text-slate-400">
            Edit text, titles, hero banners, statistics, FAQs, testimonials, header badges, and footer contacts across the platform.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActivePage('home')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-700"
          >
            <Eye className="w-4 h-4 text-amber-400" />
            <span>Preview Site</span>
          </button>

          <button
            onClick={handleReset}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-rose-300 text-xs font-bold transition-all flex items-center gap-1 border border-slate-700"
            title="Reset to Factory Defaults"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            onClick={handleSave}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save All Changes</span>
          </button>
        </div>
      </div>

      {/* Section Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all flex items-center gap-2 border ${
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-500/50'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-emerald-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main CMS Editor Panel */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
        
        {/* 1. HERO SECTION EDITOR */}
        {activeSection === 'hero' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-500" />
                Landing Page Hero Banner & Statistics
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Customize the primary hero title, background photo, and counter metrics.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Top Announcement Badge</label>
                <input
                  type="text"
                  value={formData.hero.badgeText}
                  onChange={(e) => updateHero('badgeText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Background Photo URL</label>
                <input
                  type="text"
                  value={formData.hero.bgImageUrl}
                  onChange={(e) => updateHero('bgImageUrl', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Title Prefix Text</label>
                <input
                  type="text"
                  value={formData.hero.titlePrefix}
                  onChange={(e) => updateHero('titlePrefix', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Title Highlighted Word (Gradient Accent)</label>
                <input
                  type="text"
                  value={formData.hero.titleHighlight}
                  onChange={(e) => updateHero('titleHighlight', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-500 mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Title Suffix Text</label>
                <input
                  type="text"
                  value={formData.hero.titleSuffix}
                  onChange={(e) => updateHero('titleSuffix', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Image Opacity ({formData.hero.bgOpacityPct}%)</label>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={formData.hero.bgOpacityPct}
                  onChange={(e) => updateHero('bgOpacityPct', Number(e.target.value))}
                  className="w-full mt-3 accent-emerald-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Subtitle / Description</label>
                <textarea
                  rows={2}
                  value={formData.hero.description}
                  onChange={(e) => updateHero('description', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>
            </div>

            {/* Stats Editor */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Hero Statistic Counters</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {formData.hero.stats.map((stat, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-500">Stat #{idx + 1}</span>
                    <input
                      type="text"
                      value={stat.number}
                      onChange={(e) => updateHeroStat(idx, 'number', e.target.value)}
                      placeholder="50,000+"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                    />
                    <input
                      type="text"
                      value={stat.label}
                      onChange={(e) => updateHeroStat(idx, 'label', e.target.value)}
                      placeholder="Verified Properties"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={stat.detail}
                      onChange={(e) => updateHeroStat(idx, 'detail', e.target.value)}
                      placeholder="In Nairobi & Towns"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. HEADER & NAVBAR EDITOR */}
        {activeSection === 'header' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Layout className="w-5 h-5 text-emerald-500" />
                Header Navigation & Brand Settings
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Control site branding, hotline numbers, and top announcement bar.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Brand Name</label>
                <input
                  type="text"
                  value={formData.header.brandName}
                  onChange={(e) => updateHeader('brandName', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Brand Tagline</label>
                <input
                  type="text"
                  value={formData.header.tagline}
                  onChange={(e) => updateHeader('tagline', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Phone / Hotline Number</label>
                <input
                  type="text"
                  value={formData.header.supportPhone}
                  onChange={(e) => updateHeader('supportPhone', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Email</label>
                <input
                  type="email"
                  value={formData.header.supportEmail}
                  onChange={(e) => updateHeader('supportEmail', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Top Announcement Badge Text</label>
                <input
                  type="text"
                  value={formData.header.badgeText}
                  onChange={(e) => updateHeader('badgeText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold mt-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. FEATURES & GUARANTEES EDITOR */}
        {activeSection === 'features' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-emerald-500" />
                  Platform Features & Trust Guarantees
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Edit trust feature cards displayed on the landing page.</p>
              </div>

              <button
                onClick={addFeatureItem}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Add Feature</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Badge Label</label>
                <input
                  type="text"
                  value={formData.features.sectionBadge}
                  onChange={(e) => updateFeatures('sectionBadge', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.features.sectionTitle}
                  onChange={(e) => updateFeatures('sectionTitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.features.sectionSubtitle}
                  onChange={(e) => updateFeatures('sectionSubtitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Feature Items ({formData.features.items.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.features.items.map((feat, idx) => (
                  <div key={feat.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 relative group">
                    <button
                      onClick={() => removeFeatureItem(feat.id)}
                      className="absolute top-3 right-3 p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all"
                      title="Remove Feature"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 text-xs font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={feat.badge || ''}
                        onChange={(e) => updateFeatureItem(idx, 'badge', e.target.value)}
                        placeholder="Badge e.g. Guaranteed"
                        className="px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase text-emerald-500"
                      />
                    </div>

                    <input
                      type="text"
                      value={feat.title}
                      onChange={(e) => updateFeatureItem(idx, 'title', e.target.value)}
                      placeholder="Feature Title"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />

                    <textarea
                      rows={2}
                      value={feat.description}
                      onChange={(e) => updateFeatureItem(idx, 'description', e.target.value)}
                      placeholder="Feature description text..."
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. HOW IT WORKS EDITOR */}
        {activeSection === 'howItWorks' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-500" />
                How It Works Steps (Tenants & Landlords)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Customize step-by-step guidance shown on the landing page.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Badge</label>
                <input
                  type="text"
                  value={formData.howItWorks.sectionBadge}
                  onChange={(e) => updateHowItWorks('sectionBadge', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.howItWorks.sectionTitle}
                  onChange={(e) => updateHowItWorks('sectionTitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold mt-1"
                />
              </div>
            </div>

            {/* Tenant Steps */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-emerald-500">Tenant Process Steps</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {formData.howItWorks.tenantSteps.map((step, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <span className="text-[10px] font-black uppercase text-slate-400">Step #{step.number}</span>
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => updateTenantStep(idx, 'title', e.target.value)}
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />
                    <textarea
                      rows={3}
                      value={step.description}
                      onChange={(e) => updateTenantStep(idx, 'description', e.target.value)}
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Landlord Steps */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-500">Landlord Process Steps</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {formData.howItWorks.landlordSteps.map((step, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <span className="text-[10px] font-black uppercase text-slate-400">Step #{step.number}</span>
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => updateLandlordStep(idx, 'title', e.target.value)}
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />
                    <textarea
                      rows={3}
                      value={step.description}
                      onChange={(e) => updateLandlordStep(idx, 'description', e.target.value)}
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. TESTIMONIALS EDITOR */}
        {activeSection === 'testimonials' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-emerald-500" />
                  Tenant Reviews & Social Proof
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Manage customer testimonials and star ratings.</p>
              </div>

              <button
                onClick={addTestimonialItem}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Add Review</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.testimonials.sectionTitle}
                  onChange={(e) => updateTestimonials('sectionTitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.testimonials.sectionSubtitle}
                  onChange={(e) => updateTestimonials('sectionSubtitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Reviews ({formData.testimonials.items.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {formData.testimonials.items.map((item, idx) => (
                  <div key={item.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 relative">
                    <button
                      onClick={() => removeTestimonialItem(item.id)}
                      className="absolute top-3 right-3 p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all"
                      title="Remove Review"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="text"
                      value={item.authorName}
                      onChange={(e) => updateTestimonialItem(idx, 'authorName', e.target.value)}
                      placeholder="Author Name"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={item.role}
                        onChange={(e) => updateTestimonialItem(idx, 'role', e.target.value)}
                        placeholder="Role e.g. Resident"
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <input
                        type="text"
                        value={item.location}
                        onChange={(e) => updateTestimonialItem(idx, 'location', e.target.value)}
                        placeholder="Location e.g. Kilimani"
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>

                    <input
                      type="text"
                      value={item.avatar}
                      onChange={(e) => updateTestimonialItem(idx, 'avatar', e.target.value)}
                      placeholder="Avatar Image URL"
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono"
                    />

                    <textarea
                      rows={3}
                      value={item.comment}
                      onChange={(e) => updateTestimonialItem(idx, 'comment', e.target.value)}
                      placeholder="Review text..."
                      className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. FAQ MANAGER */}
        {activeSection === 'faqs' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-emerald-500" />
                  Frequently Asked Questions (FAQ) Manager
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Add, edit, or delete questions and answers for website visitors.</p>
              </div>

              <button
                onClick={addFaqItem}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Add FAQ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.faqs.sectionTitle}
                  onChange={(e) => updateFaqs('sectionTitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.faqs.sectionSubtitle}
                  onChange={(e) => updateFaqs('sectionSubtitle', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Questions List ({formData.faqs.items.length})</h4>
              <div className="space-y-3">
                {formData.faqs.items.map((faq, idx) => (
                  <div key={faq.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 relative">
                    <button
                      onClick={() => removeFaqItem(faq.id)}
                      className="absolute top-3 right-3 p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all"
                      title="Delete FAQ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-3">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Question #{idx + 1}</label>
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) => updateFaqItem(idx, 'question', e.target.value)}
                          className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Category</label>
                        <SelectDropdown
                          value={faq.category}
                          onChange={(v) => updateFaqItem(idx, 'category', v)}
                          options={[
                            { value: 'Tenants', label: 'Tenants' },
                            { value: 'Landlords', label: 'Landlords' },
                            { value: 'General', label: 'General' },
                          ]}
                          variant="sidebar"
                          ariaLabel="FAQ category"
                          className="mt-1"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Detailed Answer</label>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => updateFaqItem(idx, 'answer', e.target.value)}
                        className="w-full p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. CTA BANNER EDITOR */}
        {activeSection === 'ctaBanner' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-500" />
                Landlord & Caretaker Call-To-Action Banner
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Edit banner promoting building registration to property owners.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Banner Badge Text</label>
                <input
                  type="text"
                  value={formData.ctaBanner.badgeText}
                  onChange={(e) => updateCtaBanner('badgeText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Background Image URL</label>
                <input
                  type="text"
                  value={formData.ctaBanner.bgImageUrl}
                  onChange={(e) => updateCtaBanner('bgImageUrl', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Banner Title</label>
                <input
                  type="text"
                  value={formData.ctaBanner.title}
                  onChange={(e) => updateCtaBanner('title', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Banner Description</label>
                <textarea
                  rows={2}
                  value={formData.ctaBanner.description}
                  onChange={(e) => updateCtaBanner('description', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Primary Button Label</label>
                <input
                  type="text"
                  value={formData.ctaBanner.primaryBtnText}
                  onChange={(e) => updateCtaBanner('primaryBtnText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Secondary Button Label</label>
                <input
                  type="text"
                  value={formData.ctaBanner.secondaryBtnText}
                  onChange={(e) => updateCtaBanner('secondaryBtnText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* 8. FOOTER & LEGAL EDITOR */}
        {activeSection === 'footer' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-emerald-500" />
                Footer, Legal & Payment Information
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Control company details, office location, M-Pesa till, and copyright statement.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Company Name</label>
                <input
                  type="text"
                  value={formData.footer.companyName}
                  onChange={(e) => updateFooter('companyName', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Tagline</label>
                <input
                  type="text"
                  value={formData.footer.tagline}
                  onChange={(e) => updateFooter('tagline', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Footer Detailed Description</label>
                <textarea
                  rows={2}
                  value={formData.footer.description}
                  onChange={(e) => updateFooter('description', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Office Location / Address</label>
                <input
                  type="text"
                  value={formData.footer.officeLocation}
                  onChange={(e) => updateFooter('officeLocation', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">M-Pesa Verified Till / Paybill Info</label>
                <input
                  type="text"
                  value={formData.footer.mpesaTillNumber}
                  onChange={(e) => updateFooter('mpesaTillNumber', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Hotline Phone</label>
                <input
                  type="text"
                  value={formData.footer.supportPhone}
                  onChange={(e) => updateFooter('supportPhone', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Email</label>
                <input
                  type="email"
                  value={formData.footer.supportEmail}
                  onChange={(e) => updateFooter('supportEmail', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Copyright Text</label>
                <input
                  type="text"
                  value={formData.footer.copyrightText}
                  onChange={(e) => updateFooter('copyrightText', e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono mt-1"
                />
              </div>
            </div>

            {/* Social Links */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Social Media & WhatsApp Links</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">WhatsApp Link / Number</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.whatsapp}
                    onChange={(e) => updateFooterSocial('whatsapp', e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-0.5 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Facebook URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.facebook}
                    onChange={(e) => updateFooterSocial('facebook', e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-0.5 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Twitter / X URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.twitter}
                    onChange={(e) => updateFooterSocial('twitter', e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-0.5 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Instagram URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.instagram}
                    onChange={(e) => updateFooterSocial('instagram', e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-0.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 9. ABOUT PAGE EDITOR */}
        {activeSection === 'aboutPage' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-500" />
                  About Us Page Customizer
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Edit copy, hero headlines, company story, mission statement, and vision.</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('about')}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900 text-xs font-extrabold transition-all border border-emerald-500/20 flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview About Page Live</span>
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Main Headline</label>
                  <input
                    type="text"
                    value={formData.aboutPage.heroTitle}
                    onChange={(e) => updateAboutPage('heroTitle', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hero Subtitle</label>
                  <input
                    type="text"
                    value={formData.aboutPage.heroSubtitle}
                    onChange={(e) => updateAboutPage('heroSubtitle', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Story Section Title</label>
                  <input
                    type="text"
                    value={formData.aboutPage.storyTitle || 'Our Journey & Impact'}
                    onChange={(e) => updateAboutPage('storyTitle', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Mission Section Title</label>
                  <input
                    type="text"
                    value={formData.aboutPage.missionTitle || 'Our Core Mission'}
                    onChange={(e) => updateAboutPage('missionTitle', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Company Story & Impact Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.storyBody}
                    onChange={(e) => updateAboutPage('storyBody', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Mission Statement Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.missionBody}
                    onChange={(e) => updateAboutPage('missionBody', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Vision Statement Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.visionBody}
                    onChange={(e) => updateAboutPage('visionBody', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 10. CONTACT PAGE EDITOR */}
        {activeSection === 'contactPage' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Phone className="w-5 h-5 text-amber-500" />
                  Contact Us Page Customizer
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Edit title, support phone numbers, email addresses, HQ office location & working hours.</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('contact')}
                className="px-3.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900 text-xs font-extrabold transition-all border border-amber-500/20 flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Contact Page Live</span>
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Page Title</label>
                  <input
                    type="text"
                    value={formData.contactPage.title}
                    onChange={(e) => updateContactPage('title', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Page Subtitle</label>
                  <input
                    type="text"
                    value={formData.contactPage.subtitle}
                    onChange={(e) => updateContactPage('subtitle', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Phone / Hotline Number</label>
                  <input
                    type="text"
                    value={formData.contactPage.phone}
                    onChange={(e) => updateContactPage('phone', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Support Email Address</label>
                  <input
                    type="email"
                    value={formData.contactPage.email}
                    onChange={(e) => updateContactPage('email', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-amber-500 mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">HQ Physical Address</label>
                  <input
                    type="text"
                    value={formData.contactPage.officeAddress}
                    onChange={(e) => updateContactPage('officeAddress', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Working / Operating Hours</label>
                  <input
                    type="text"
                    value={formData.contactPage.workingHours}
                    onChange={(e) => updateContactPage('workingHours', e.target.value)}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium mt-1"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Action Bar */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            onClick={handleReset}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Factory Defaults</span>
          </button>

          <button
            onClick={handleSave}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save All Section Changes</span>
          </button>
        </div>

      </div>
    </div>
  );
};
