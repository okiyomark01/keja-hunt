import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bed, Bath, Maximize2, Layers, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Property } from '../../types';
import { useApp } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';

interface EditListingCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  /** Who is editing — shown so it is clear whose change this is. */
  userRoleTitle: string;
  /** Called after a delete, so the dashboard can leave the now-gone listing. */
  onDeleted?: () => void;
}

/** Suggestions only — a caretaker can type anything the block actually has. */
const COMMON_AMENITIES = [
  'Borehole Water',
  'Backup Generator',
  'High Speed Lift',
  'Swimming Pool',
  'Gym',
  'Fibre Internet Ready',
  'CCTV & 24/7 Security',
  'SQ Included',
  'Balcony',
  'Solar Water Heater',
];

/**
 * Edits exactly what a house hunter reads on the listing card: the title, the
 * four spec figures and the amenity chips. Deliberately narrow — building
 * specs and unit inventory have their own editors, and mixing them here is how
 * a caretaker ends up changing the block when they meant to fix one line.
 */
export const EditListingCardModal: React.FC<EditListingCardModalProps> = ({
  isOpen,
  onClose,
  property,
  userRoleTitle,
  onDeleted,
}) => {
  const { updateListingCard, deleteProperty } = useApp();

  const [title, setTitle] = useState(property.title);
  const [bedrooms, setBedrooms] = useState(property.bedrooms);
  const [bathrooms, setBathrooms] = useState(property.bathrooms);
  const [squareMeters, setSquareMeters] = useState(property.squareMeters);
  const [floorNumber, setFloorNumber] = useState(property.houseDetails.floorNumber ?? 0);
  const [amenities, setAmenities] = useState<string[]>(property.amenities);
  const [newAmenity, setNewAmenity] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isOpen);

  // Reopening on a different listing must not show the previous one's values.
  useEffect(() => {
    if (!isOpen) return;
    setTitle(property.title);
    setBedrooms(property.bedrooms);
    setBathrooms(property.bathrooms);
    setSquareMeters(property.squareMeters);
    setFloorNumber(property.houseDetails.floorNumber ?? 0);
    setAmenities(property.amenities);
    setNewAmenity('');
    setConfirmingDelete(false);
  }, [isOpen, property]);

  const addAmenity = (value: string) => {
    const clean = value.trim();
    if (!clean || amenities.includes(clean)) return;
    setAmenities(prev => [...prev, clean]);
    setNewAmenity('');
  };

  const handleSave = () => {
    if (!title.trim()) return;
    updateListingCard(property.id, {
      title: title.trim(),
      bedrooms,
      bathrooms,
      squareMeters,
      floorNumber,
      amenities,
    });
    onClose();
  };

  const handleDelete = () => {
    deleteProperty(property.id);
    onClose();
    onDeleted?.();
  };

  const numberField = (
    label: string,
    Icon: typeof Bed,
    value: number,
    setValue: (n: number) => void,
    hint?: string
  ) => (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>{label}</span>
      </label>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => setValue(Math.max(0, Number(e.target.value)))}
        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
      />
      {hint && <p className="text-[10px] text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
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
            aria-label="Edit listing card details"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 20 }}
            className="relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/30 shadow-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Edit Listing Card</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  What house hunters see on the landing page • {userRoleTitle}
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="shrink-0 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Listing Title</label>
              <textarea
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                rows={2}
                placeholder="e.g. Modern 2 Bedroom Master En-Suite Apartment with Balcony"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500 resize-none"
              />
              {!title.trim() && (
                <p className="text-[10px] font-bold text-rose-500">A title is required.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {numberField('Bedrooms', Bed, bedrooms, setBedrooms, '0 shows as "Studio"')}
              {numberField('Bathrooms', Bath, bathrooms, setBathrooms)}
              {numberField('Floor Area (m²)', Maximize2, squareMeters, setSquareMeters)}
              {numberField('Floor Number', Layers, floorNumber, setFloorNumber, '0 shows as "Ground"')}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Amenities ({amenities.length})
              </label>

              <div className="flex flex-wrap gap-2">
                {amenities.map(a => (
                  <span
                    key={a}
                    className="pl-3 pr-1.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                  >
                    <span>{a}</span>
                    <button
                      onClick={() => setAmenities(prev => prev.filter(x => x !== a))}
                      aria-label={`Remove ${a}`}
                      className="p-0.5 rounded-full hover:bg-rose-500 hover:text-white text-slate-400 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {amenities.length === 0 && (
                  <p className="text-[11px] text-slate-400">No amenities listed yet.</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  value={newAmenity}
                  onChange={(e) => setNewAmenity(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addAmenity(newAmenity);
                    }
                  }}
                  placeholder="Add an amenity..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
                />
                <button
                  onClick={() => addAmenity(newAmenity)}
                  className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {COMMON_AMENITIES.filter(a => !amenities.includes(a)).map(a => (
                  <button
                    key={a}
                    onClick={() => addAmenity(a)}
                    className="px-2.5 py-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-[10px] font-semibold text-slate-500 hover:border-emerald-500 hover:text-emerald-600 transition-colors"
                  >
                    + {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  disabled={!title.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-md transition-colors"
                >
                  Save Changes
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>

              {/* Delete asks twice: it removes the listing from the public site
                  and from every tenant's wishlist, and cannot be undone. */}
              {confirmingDelete ? (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 space-y-2.5">
                  <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
                    <span>
                      Delete “{property.title}” permanently? It disappears from search, from the
                      home page and from every tenant's wishlist.
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDelete}
                      className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition-colors"
                    >
                      Yes, delete it
                    </button>
                    <button
                      onClick={() => setConfirmingDelete(false)}
                      className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingDelete(true)}
                  className="w-full py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete this listing</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
