import React from 'react';
import { Building2, UserPlus, Plus } from 'lucide-react';

/**
 * What a landlord or caretaker sees before they have any buildings.
 *
 * This state did not exist before the backend: every dashboard was seeded with
 * the whole mock catalogue, so nobody was ever looking at an empty portfolio.
 * Now that the dashboards show only what you actually own or manage, a new
 * account starts here — and the two roles arrive with different problems, so
 * they get different instructions.
 */
export const NoBuildingsYet: React.FC<{
  role: 'landlord' | 'caretaker';
  onAddBuilding?: () => void;
}> = ({ role, onAddBuilding }) => (
  <div className="p-8 sm:p-12 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4">
    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
      <Building2 className="w-7 h-7 text-slate-400" />
    </div>

    <div className="space-y-1.5 max-w-md mx-auto">
      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
        {role === 'landlord' ? 'No buildings yet' : 'You have not been assigned a building yet'}
      </h3>
      <p className="text-xs text-slate-500 leading-relaxed">
        {role === 'landlord'
          ? 'Add your first block to start listing units. You can assign a caretaker to manage it once it exists.'
          : 'A landlord can add you to a building they own, or you can add one yourself — you will need the landlord’s name and phone number, and an admin will review it.'}
      </p>
    </div>

    {onAddBuilding && (
      <button
        onClick={onAddBuilding}
        className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
      >
        {role === 'landlord' ? <Plus className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
        <span>{role === 'landlord' ? 'Add your first building' : 'Add a building'}</span>
      </button>
    )}
  </div>
);
