import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from '../common/SelectDropdown';
import {
  Layout, Type, Image as ImageIcon, Sparkles, Phone, Mail, MapPin,
  Save, Pencil, X, Eye, Plus, Trash2, HelpCircle, MessageSquare, Shield,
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
  const {
    savedSiteContent,
    updateSiteContent,
    addToast,
    setActivePage,
    sitePreviewDraft,
    sitePreviewSection,
    startSitePreview,
    endSitePreview
  } = useApp();

  // A live preview unmounts this editor, so the pending edit is parked in
  // context while it is away. Both the open section and the draft are picked
  // back up here, which makes the round trip invisible to the admin.
  const [activeSection, setActiveSection] = useState<CmsSection>(
    () => (sitePreviewSection as CmsSection) || 'hero'
  );
  const [formData, setFormData] = useState<SiteContent>(() => sitePreviewDraft ?? savedSiteContent);
  const [editingSection, setEditingSection] = useState<CmsSection | null>(
    () => (sitePreviewSection as CmsSection) || null
  );

  const tabStripRef = React.useRef<HTMLDivElement>(null);
  const tabRefs = React.useRef<Partial<Record<CmsSection, HTMLButtonElement | null>>>({});
  const hasCentredOnce = React.useRef(false);

  /*
   * Pull the open tab to the middle of the strip.
   *
   * The ten tabs are twice the width of a phone, so tapping the last visible
   * one left it hard against the edge with the rest of the list still off
   * screen in both directions — nothing to suggest which way to swipe.
   * Measured off bounding boxes rather than offsetLeft, which would depend on
   * whichever ancestor happens to be the offset parent.
   */
  React.useEffect(() => {
    const strip = tabStripRef.current;
    const tab = tabRefs.current[activeSection];
    if (!strip || !tab) return;

    const stripBox = strip.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    const delta = (tabBox.left + tabBox.width / 2) - (stripBox.left + stripBox.width / 2);
    if (Math.abs(delta) < 1) return;

    // The first pass is the initial position, not a move the admin made — and
    // it can land mid-strip when returning from a preview. Jump, do not glide.
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({
      left: strip.scrollLeft + delta,
      behavior: hasCentredOnce.current && !reduceMotion ? 'smooth' : 'auto'
    });
    hasCentredOnce.current = true;
  }, [activeSection]);

  /**
   * Ids ticked for bulk delete, across every list section.
   *
   * One set rather than one per section: the ids are unique anyway, only one
   * section is on screen at a time, and switching tabs mid-selection then
   * cannot leave a stale tick behind on a card nobody is looking at.
   */
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelectedId = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isDirty = JSON.stringify(formData) !== JSON.stringify(savedSiteContent);
  const dirtyRef = React.useRef(isDirty);
  dirtyRef.current = isDirty;

  // The draft now lives in local state, so hand it back: the site returns to
  // rendering saved content the moment the admin is looking at the editor.
  React.useEffect(() => {
    if (sitePreviewDraft) endSitePreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pick up content changed elsewhere — but never on top of unsaved edits,
  // which this would silently throw away.
  React.useEffect(() => {
    if (dirtyRef.current) return;
    setFormData(savedSiteContent);
  }, [savedSiteContent]);

  /** Which live page a section's preview should open on. */
  const sectionPreviewPage: Record<CmsSection, 'home' | 'about' | 'contact'> = {
    header: 'home',
    hero: 'home',
    features: 'home',
    howItWorks: 'home',
    testimonials: 'home',
    faqs: 'home',
    ctaBanner: 'home',
    footer: 'home',
    aboutPage: 'about',
    contactPage: 'contact'
  };

  const isSectionDirty = (section: CmsSection) =>
    JSON.stringify(formData[section]) !== JSON.stringify(savedSiteContent[section]);

  const handleSectionSave = (section: CmsSection) => {
    updateSiteContent({ [section]: formData[section] } as Partial<SiteContent>);
    setEditingSection(null);
    addToast('Section Saved', 'The change is now live on the website.', 'success');
  };

  const handleSectionCancel = (section: CmsSection) => {
    setFormData(prev => ({ ...prev, [section]: savedSiteContent[section] }));
    setEditingSection(null);
  };

  // Preview hands the draft to the rest of the app instead of saving it, so
  // the page renders the pending change without anything being written.
  const handleSectionPreview = (section: CmsSection) => {
    startSitePreview({ ...savedSiteContent, [section]: formData[section] }, section);
    setActivePage(sectionPreviewPage[section]);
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

  /**
   * Title, blurb and icon for whichever section is open.
   *
   * These used to be written out inside each of the ten section blocks, which
   * put them inside the disabled fieldset and left the action buttons to be
   * absolutely positioned on top — on a phone that squeezed a two-line title
   * into a third of the row and dropped the Edit button over it. Held as data
   * out here, the header is one flex row that lays itself out at any width.
   */
  const sectionMeta: Record<CmsSection, { icon: any; iconClass: string; title: string; description: string }> = {
    hero: {
      icon: Sparkles,
      iconClass: 'text-emerald-500',
      title: 'Landing Page Hero Banner & Statistics',
      description: 'Customize the primary hero title, background photo, and counter metrics.'
    },
    header: {
      icon: Layout,
      iconClass: 'text-emerald-500',
      title: 'Header Navigation & Brand Settings',
      description: 'Control site branding, hotline numbers, and top announcement bar.'
    },
    features: {
      icon: Shield,
      iconClass: 'text-emerald-500',
      title: 'Platform Features & Trust Guarantees',
      description: 'Edit trust feature cards displayed on the landing page.'
    },
    howItWorks: {
      icon: Layers,
      iconClass: 'text-emerald-500',
      title: 'How It Works Steps (Tenants & Landlords)',
      description: 'Customize step-by-step guidance shown on the landing page.'
    },
    testimonials: {
      icon: MessageSquare,
      iconClass: 'text-emerald-500',
      title: 'Tenant Reviews & Social Proof',
      description: 'Manage customer testimonials and star ratings.'
    },
    faqs: {
      icon: HelpCircle,
      iconClass: 'text-emerald-500',
      title: 'Frequently Asked Questions (FAQ) Manager',
      description: 'Add, edit, or delete questions and answers for website visitors.'
    },
    ctaBanner: {
      icon: Building2,
      iconClass: 'text-emerald-500',
      title: 'Landlord & Caretaker Call-To-Action Banner',
      description: 'Edit banner promoting building registration to property owners.'
    },
    footer: {
      icon: Globe,
      iconClass: 'text-emerald-500',
      title: 'Footer, Legal & Payment Information',
      description: 'Control company details, office location, M-Pesa till, and copyright statement.'
    },
    aboutPage: {
      icon: BookOpen,
      iconClass: 'text-emerald-500',
      title: 'About Us Page Customizer',
      description: 'Edit copy, hero headlines, company story, mission statement, and vision.'
    },
    contactPage: {
      icon: Phone,
      iconClass: 'text-amber-500',
      title: 'Contact Us Page Customizer',
      description: 'Edit title, support phone numbers, email addresses, HQ office location & working hours.'
    }
  };

  /**
   * The one section-specific control some sections carry — adding a list item.
   *
   * It lives outside the fieldset alongside the other header buttons, so it
   * has to opt into the lock by hand rather than inheriting it.
   */
  const renderSectionAddButton = (section: CmsSection) => {
    const adders: Partial<Record<CmsSection, { label: string; onClick: () => void }>> = {
      features: { label: 'Add Feature', onClick: addFeatureItem },
      testimonials: { label: 'Add Review', onClick: addTestimonialItem },
      faqs: { label: 'Add FAQ', onClick: addFaqItem }
    };

    const adder = adders[section];
    if (!adder) return null;

    return (
      <button
        type="button"
        onClick={adder.onClick}
        disabled={editingSection !== section}
        className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5 shrink-0" />
        <span>{adder.label}</span>
      </button>
    );
  };

  /** The three sections that hold a deletable list, and how to reach it. */
  const listSection = (section: CmsSection): { ids: string[]; remove: (ids: string[]) => void } | null => {
    if (section === 'features') {
      return {
        ids: formData.features.items.map(i => i.id),
        remove: ids => setFormData(prev => ({
          ...prev,
          features: { ...prev.features, items: prev.features.items.filter(i => !ids.includes(i.id)) }
        }))
      };
    }
    if (section === 'testimonials') {
      return {
        ids: formData.testimonials.items.map(i => i.id),
        remove: ids => setFormData(prev => ({
          ...prev,
          testimonials: { ...prev.testimonials, items: prev.testimonials.items.filter(i => !ids.includes(i.id)) }
        }))
      };
    }
    if (section === 'faqs') {
      return {
        ids: formData.faqs.items.map(i => i.id),
        remove: ids => setFormData(prev => ({
          ...prev,
          faqs: { ...prev.faqs, items: prev.faqs.items.filter(i => !ids.includes(i.id)) }
        }))
      };
    }
    return null;
  };

  /**
   * Select-all and delete-selected for a list section.
   *
   * Lives in the header beside Add, outside the disabled fieldset, so like the
   * Add button it has to opt into the section lock by hand. Nothing is written
   * until Save — deleting here marks the section dirty like any other edit,
   * and Cancel puts the items back.
   */
  const renderBulkControls = (section: CmsSection) => {
    const list = listSection(section);
    if (!list || list.ids.length === 0) return null;

    const locked = editingSection !== section;
    const chosen = list.ids.filter(id => selectedIds.has(id));
    const allChosen = chosen.length === list.ids.length;

    return (
      <div className="flex items-center gap-2 flex-wrap">
        <label className={`flex items-center gap-1.5 text-[11px] font-bold ${
          locked ? 'text-slate-400 dark:text-slate-600' : 'text-slate-600 dark:text-slate-300 cursor-pointer'
        }`}>
          <input
            type="checkbox"
            checked={allChosen}
            disabled={locked}
            onChange={() => setSelectedIds(prev => {
              const next = new Set(prev);
              if (allChosen) list.ids.forEach(id => next.delete(id));
              else list.ids.forEach(id => next.add(id));
              return next;
            })}
            className="w-3.5 h-3.5 accent-rose-600"
          />
          <span>{allChosen ? 'Clear selection' : `Select all ${list.ids.length}`}</span>
        </label>

        {chosen.length > 0 && (
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              list.remove(chosen);
              setSelectedIds(prev => {
                const next = new Set(prev);
                chosen.forEach(id => next.delete(id));
                return next;
              });
            }}
            className="px-3 py-2 sm:py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Delete {chosen.length}</span>
          </button>
        )}
      </div>
    );
  };

  const renderSectionHeader = (section: CmsSection) => {
    const meta = sectionMeta[section];
    const Icon = meta.icon;
    const addButton = renderSectionAddButton(section);

    return (
      <div className="border-b border-slate-200 dark:border-slate-800 pb-3 sm:pb-4 space-y-2.5 sm:space-y-3">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-[13px] sm:text-base font-black text-slate-900 dark:text-white flex items-start gap-2 leading-snug">
              <Icon className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-px ${meta.iconClass}`} />
              <span>{meta.title}</span>
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-500 mt-1 leading-snug">{meta.description}</p>
          </div>

          <div className="shrink-0">{renderSectionActions(section)}</div>
        </div>

        {(addButton || renderBulkControls(section)) && (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">{renderBulkControls(section)}</div>
            {addButton && <div className="w-full sm:w-auto">{addButton}</div>}
          </div>
        )}
      </div>
    );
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

  /**
   * Per-section action cluster, pinned to the top right of the editor panel.
   *
   * A section is read-only until Edit is pressed — the fields carry live site
   * copy and a stray keystroke should not be able to reach the public page.
   * Once something has actually changed, Edit turns into Save and a Preview
   * appears next to it, so the change can be seen on the real page before it
   * is committed.
   */
  const renderSectionActions = (section: CmsSection) => {
    const dirty = isSectionDirty(section);
    const editing = editingSection === section;

    return (
      <div className="flex items-center gap-1.5">
        {dirty && (
          <button
            onClick={() => handleSectionPreview(section)}
            title="Preview this change on the live page"
            className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700"
          >
            <Eye className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span className="hidden sm:inline">Preview</span>
          </button>
        )}

        {dirty ? (
          <button
            onClick={() => handleSectionSave(section)}
            title="Save this section"
            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-black shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>Save</span>
          </button>
        ) : editing ? (
          <button
            onClick={() => handleSectionCancel(section)}
            title="Leave edit mode"
            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Cancel</span>
          </button>
        ) : (
          <button
            onClick={() => setEditingSection(section)}
            title="Edit this section"
            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-800 dark:border-slate-700"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Edit</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* `no-scrollbar`, not `scrollbar-none`: the Tailwind utility only sets
          `scrollbar-width`, which Firefox honours and WebKit ignores, so the
          strip still drew a bar under the tabs in Chrome and Safari. */}
      <div ref={tabStripRef} className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1.5 sm:pb-2 no-scrollbar scroll-smooth">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[tab.id] = el; }}
              onClick={() => setActiveSection(tab.id)}
              className={`px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all flex items-center gap-2 border ${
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

      {/* Main CMS Editor Panel.

          Only one section is on screen at a time, so the panel *is* the
          section: one header, and its actions sit in that header's own row
          rather than floating over it. */}
      <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4 sm:space-y-6">
        {renderSectionHeader(activeSection)}

        {/* A disabled fieldset locks every input, button and select nested
            under it in one move, which is what keeps a read-only section
            genuinely read-only rather than only looking that way. */}
        <fieldset
          disabled={editingSection !== activeSection}
          className="m-0 p-0 border-0 min-w-0 space-y-4 sm:space-y-6"
        >
        
        {/* 1. HERO SECTION EDITOR */}
        {activeSection === 'hero' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Top Announcement Badge</label>
                <input
                  type="text"
                  value={formData.hero.badgeText}
                  onChange={(e) => updateHero('badgeText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Background Photo URL</label>
                <input
                  type="text"
                  value={formData.hero.bgImageUrl}
                  onChange={(e) => updateHero('bgImageUrl', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-mono mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Title Prefix Text</label>
                <input
                  type="text"
                  value={formData.hero.titlePrefix}
                  onChange={(e) => updateHero('titlePrefix', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Title Highlighted Word (Gradient Accent)</label>
                <input
                  type="text"
                  value={formData.hero.titleHighlight}
                  onChange={(e) => updateHero('titleHighlight', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-emerald-500 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Title Suffix Text</label>
                <input
                  type="text"
                  value={formData.hero.titleSuffix}
                  onChange={(e) => updateHero('titleSuffix', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Image Opacity ({formData.hero.bgOpacityPct}%)</label>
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
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Subtitle / Description</label>
                <textarea
                  rows={2}
                  value={formData.hero.description}
                  onChange={(e) => updateHero('description', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                    <input
                      type="text"
                      value={stat.label}
                      onChange={(e) => updateHeroStat(idx, 'label', e.target.value)}
                      placeholder="Verified Properties"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                    <input
                      type="text"
                      value={stat.detail}
                      onChange={(e) => updateHeroStat(idx, 'detail', e.target.value)}
                      placeholder="In Nairobi & Towns"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. HEADER & NAVBAR EDITOR */}
        {activeSection === 'header' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Brand Name</label>
                <input
                  type="text"
                  value={formData.header.brandName}
                  onChange={(e) => updateHeader('brandName', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Brand Tagline</label>
                <input
                  type="text"
                  value={formData.header.tagline}
                  onChange={(e) => updateHeader('tagline', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Phone / Hotline Number</label>
                <input
                  type="text"
                  value={formData.header.supportPhone}
                  onChange={(e) => updateHeader('supportPhone', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Email</label>
                <input
                  type="email"
                  value={formData.header.supportEmail}
                  onChange={(e) => updateHeader('supportEmail', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Top Announcement Badge Text</label>
                <input
                  type="text"
                  value={formData.header.badgeText}
                  onChange={(e) => updateHeader('badgeText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. FEATURES & GUARANTEES EDITOR */}
        {activeSection === 'features' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Badge Label</label>
                <input
                  type="text"
                  value={formData.features.sectionBadge}
                  onChange={(e) => updateFeatures('sectionBadge', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.features.sectionTitle}
                  onChange={(e) => updateFeatures('sectionTitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.features.sectionSubtitle}
                  onChange={(e) => updateFeatures('sectionSubtitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Feature Items ({formData.features.items.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {formData.features.items.map((feat, idx) => (
                  <div key={feat.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                    {/* Card header. Delete belongs on this row rather than
                        floating over the card: absolutely positioned, it sat
                        on top of the first field's text. */}
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(feat.id)}
                        onChange={() => toggleSelectedId(feat.id)}
                        className="w-3.5 h-3.5 shrink-0 accent-rose-600"
                        aria-label={`Select feature ${idx + 1}`}
                      />
                      <span className="w-6 h-6 shrink-0 rounded-full bg-emerald-500/20 text-emerald-500 text-xs font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={feat.badge || ''}
                        onChange={(e) => updateFeatureItem(idx, 'badge', e.target.value)}
                        placeholder="Badge e.g. Guaranteed"
                        className="min-w-0 flex-1 px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase text-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => removeFeatureItem(feat.id)}
                        className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 dark:hover:bg-rose-500/20 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors"
                        title="Remove feature"
                        aria-label={`Remove feature ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={feat.title}
                      onChange={(e) => updateFeatureItem(idx, 'title', e.target.value)}
                      placeholder="Feature Title"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />

                    <textarea
                      rows={2}
                      value={feat.description}
                      onChange={(e) => updateFeatureItem(idx, 'description', e.target.value)}
                      placeholder="Feature description text..."
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. HOW IT WORKS EDITOR */}
        {activeSection === 'howItWorks' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Badge</label>
                <input
                  type="text"
                  value={formData.howItWorks.sectionBadge}
                  onChange={(e) => updateHowItWorks('sectionBadge', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.howItWorks.sectionTitle}
                  onChange={(e) => updateHowItWorks('sectionTitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                    <textarea
                      rows={3}
                      value={step.description}
                      onChange={(e) => updateTenantStep(idx, 'description', e.target.value)}
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                    <textarea
                      rows={3}
                      value={step.description}
                      onChange={(e) => updateLandlordStep(idx, 'description', e.target.value)}
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. TESTIMONIALS EDITOR */}
        {activeSection === 'testimonials' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.testimonials.sectionTitle}
                  onChange={(e) => updateTestimonials('sectionTitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.testimonials.sectionSubtitle}
                  onChange={(e) => updateTestimonials('sectionSubtitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Reviews ({formData.testimonials.items.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {formData.testimonials.items.map((item, idx) => (
                  <div key={item.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelectedId(item.id)}
                          className="w-3.5 h-3.5 shrink-0 accent-rose-600"
                          aria-label={`Select review ${idx + 1}`}
                        />
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          Review #{idx + 1}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeTestimonialItem(item.id)}
                        className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 dark:hover:bg-rose-500/20 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors"
                        title="Remove review"
                        aria-label={`Remove review ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={item.authorName}
                      onChange={(e) => updateTestimonialItem(idx, 'authorName', e.target.value)}
                      placeholder="Author Name"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />

                    <input
                      type="text"
                      value={item.location}
                      onChange={(e) => updateTestimonialItem(idx, 'location', e.target.value)}
                      placeholder="Building / Area e.g. Kilimani, Nairobi"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />

                    <input
                      type="text"
                      value={item.avatar}
                      onChange={(e) => updateTestimonialItem(idx, 'avatar', e.target.value)}
                      placeholder="Avatar Image URL"
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-mono text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />

                    <textarea
                      rows={3}
                      value={item.comment}
                      onChange={(e) => updateTestimonialItem(idx, 'comment', e.target.value)}
                      placeholder="Review text..."
                      data-font-size="keep"
                      className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. FAQ MANAGER */}
        {activeSection === 'faqs' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Title</label>
                <input
                  type="text"
                  value={formData.faqs.sectionTitle}
                  onChange={(e) => updateFaqs('sectionTitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Section Subtitle</label>
                <input
                  type="text"
                  value={formData.faqs.sectionSubtitle}
                  onChange={(e) => updateFaqs('sectionSubtitle', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Questions List ({formData.faqs.items.length})</h4>
              <div className="space-y-3">
                {formData.faqs.items.map((faq, idx) => (
                  <div key={faq.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(faq.id)}
                          onChange={() => toggleSelectedId(faq.id)}
                          className="w-3.5 h-3.5 shrink-0 accent-rose-600"
                          aria-label={`Select FAQ ${idx + 1}`}
                        />
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          FAQ #{idx + 1}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeFaqItem(faq.id)}
                        className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 dark:hover:bg-rose-500/20 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors"
                        title="Delete FAQ"
                        aria-label={`Delete FAQ ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-3">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Question</label>
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) => updateFaqItem(idx, 'question', e.target.value)}
                          data-font-size="keep"
                          className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
                        data-font-size="keep"
                        className="w-full p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Banner Badge Text</label>
                <input
                  type="text"
                  value={formData.ctaBanner.badgeText}
                  onChange={(e) => updateCtaBanner('badgeText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Background Image URL</label>
                <input
                  type="text"
                  value={formData.ctaBanner.bgImageUrl}
                  onChange={(e) => updateCtaBanner('bgImageUrl', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-mono mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Banner Title</label>
                <input
                  type="text"
                  value={formData.ctaBanner.title}
                  onChange={(e) => updateCtaBanner('title', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Banner Description</label>
                <textarea
                  rows={2}
                  value={formData.ctaBanner.description}
                  onChange={(e) => updateCtaBanner('description', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Primary Button Label</label>
                <input
                  type="text"
                  value={formData.ctaBanner.primaryBtnText}
                  onChange={(e) => updateCtaBanner('primaryBtnText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Secondary Button Label</label>
                <input
                  type="text"
                  value={formData.ctaBanner.secondaryBtnText}
                  onChange={(e) => updateCtaBanner('secondaryBtnText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>
            </div>
          </div>
        )}

        {/* 8. FOOTER & LEGAL EDITOR */}
        {activeSection === 'footer' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Company Name</label>
                <input
                  type="text"
                  value={formData.footer.companyName}
                  onChange={(e) => updateFooter('companyName', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Tagline</label>
                <input
                  type="text"
                  value={formData.footer.tagline}
                  onChange={(e) => updateFooter('tagline', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Footer Detailed Description</label>
                <textarea
                  rows={2}
                  value={formData.footer.description}
                  onChange={(e) => updateFooter('description', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Office Location / Address</label>
                <input
                  type="text"
                  value={formData.footer.officeLocation}
                  onChange={(e) => updateFooter('officeLocation', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">M-Pesa Verified Till / Paybill Info</label>
                <input
                  type="text"
                  value={formData.footer.mpesaTillNumber}
                  onChange={(e) => updateFooter('mpesaTillNumber', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Hotline Phone</label>
                <input
                  type="text"
                  value={formData.footer.supportPhone}
                  onChange={(e) => updateFooter('supportPhone', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div>
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Email</label>
                <input
                  type="email"
                  value={formData.footer.supportEmail}
                  onChange={(e) => updateFooter('supportEmail', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Copyright Text</label>
                <input
                  type="text"
                  value={formData.footer.copyrightText}
                  onChange={(e) => updateFooter('copyrightText', e.target.value)}
                  data-font-size="keep"
                  className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-mono mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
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
                    data-font-size="keep"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-0.5 font-mono text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Facebook URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.facebook}
                    onChange={(e) => updateFooterSocial('facebook', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-0.5 font-mono text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Twitter / X URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.twitter}
                    onChange={(e) => updateFooterSocial('twitter', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-0.5 font-mono text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Instagram URL</label>
                  <input
                    type="text"
                    value={formData.footer.socialLinks.instagram}
                    onChange={(e) => updateFooterSocial('instagram', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-0.5 font-mono text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 9. ABOUT PAGE EDITOR */}
        {activeSection === 'aboutPage' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Main Headline</label>
                  <input
                    type="text"
                    value={formData.aboutPage.heroTitle}
                    onChange={(e) => updateAboutPage('heroTitle', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Hero Subtitle</label>
                  <input
                    type="text"
                    value={formData.aboutPage.heroSubtitle}
                    onChange={(e) => updateAboutPage('heroSubtitle', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Story Section Title</label>
                  <input
                    type="text"
                    value={formData.aboutPage.storyTitle || 'Our Journey & Impact'}
                    onChange={(e) => updateAboutPage('storyTitle', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Mission Section Title</label>
                  <input
                    type="text"
                    value={formData.aboutPage.missionTitle || 'Our Core Mission'}
                    onChange={(e) => updateAboutPage('missionTitle', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Company Story & Impact Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.storyBody}
                    onChange={(e) => updateAboutPage('storyBody', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Mission Statement Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.missionBody}
                    onChange={(e) => updateAboutPage('missionBody', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Vision Statement Body</label>
                  <textarea
                    rows={3}
                    value={formData.aboutPage.visionBody}
                    onChange={(e) => updateAboutPage('visionBody', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 10. CONTACT PAGE EDITOR */}
        {activeSection === 'contactPage' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Page Title</label>
                  <input
                    type="text"
                    value={formData.contactPage.title}
                    onChange={(e) => updateContactPage('title', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Page Subtitle</label>
                  <input
                    type="text"
                    value={formData.contactPage.subtitle}
                    onChange={(e) => updateContactPage('subtitle', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Phone / Hotline Number</label>
                  <input
                    type="text"
                    value={formData.contactPage.phone}
                    onChange={(e) => updateContactPage('phone', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Support Email Address</label>
                  <input
                    type="email"
                    value={formData.contactPage.email}
                    onChange={(e) => updateContactPage('email', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium text-amber-500 mt-1 disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">HQ Physical Address</label>
                  <input
                    type="text"
                    value={formData.contactPage.officeAddress}
                    onChange={(e) => updateContactPage('officeAddress', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>

                <div>
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">Working / Operating Hours</label>
                  <input
                    type="text"
                    value={formData.contactPage.workingHours}
                    onChange={(e) => updateContactPage('workingHours', e.target.value)}
                    data-font-size="keep"
                    className="w-full p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[13px] sm:text-[11px] font-medium mt-1 text-slate-900 dark:text-white disabled:opacity-100 [-webkit-text-fill-color:currentColor]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        </fieldset>
      </div>
    </div>
  );
};
