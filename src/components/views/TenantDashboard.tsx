import React from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyCard } from '../common/PropertyCard';
import { BackBar } from '../common/BackBar';
import { Heart, MessageSquare } from 'lucide-react';

export const TenantDashboard: React.FC = () => {
  const { savedPropertyIds, setActivePage, properties, currentUser } = useApp();

  const savedHouses = properties.filter(p => savedPropertyIds.includes(p.id));

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-5 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <BackBar to="home" label="Back to Home" />

        {/* Header Banner — sticky under the site header (h-14) and one row
            deep, so Browse and Chat stay reachable down a long wishlist. */}
        <div className="sticky top-[3.75rem] z-30 rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white px-3 py-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 shadow-lg">
          <div className="min-w-0 flex items-baseline gap-2.5">
            <h1 className="text-sm sm:text-base font-extrabold text-white truncate">
              <span className="hidden sm:inline">Karibu, {currentUser.name}</span>
              <span className="sm:hidden">Karibu, {currentUser.name.split(' ')[0]}</span>
            </h1>
            <span className="hidden md:inline text-[11px] text-emerald-100/70 truncate">
              Tenant Portal • <span className="font-bold text-amber-300">{savedHouses.length} saved</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActivePage('property_list')}
              className="px-3 py-2 rounded-xl bg-white text-slate-950 text-[11px] font-bold hover:bg-emerald-400 transition-colors shadow-sm"
            >
              Browse
            </button>
            <button
              onClick={() => setActivePage('chat')}
              className="px-3 py-2 rounded-xl bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-600 transition-colors shadow-sm flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Caretaker Chat</span>
              <span className="sm:hidden">Chat</span>
            </button>
          </div>
        </div>

        {/* Dashboard Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex justify-between items-center text-xs text-slate-500">
              <span>Saved Houses</span>
              <Heart className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white">{savedHouses.length}</div>
            <div className="text-[11px] text-slate-400">Wishlist properties</div>
          </div>

        </div>

        {/* Saved houses. Viewings are gone — tenants reach the caretaker
            directly, so the portal has nothing to schedule. */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
            Saved Houses ({savedHouses.length})
          </h2>

          {savedHouses.length === 0 ? (
            <div className="text-center py-12 glass-card rounded-3xl text-xs text-slate-500">
              You have not saved any houses yet. Browse listings and tap the heart to keep one here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {savedHouses.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
