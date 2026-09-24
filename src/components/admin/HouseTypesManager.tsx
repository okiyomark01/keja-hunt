import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { HouseTypeDef } from '../../types';
import {
  Home, Plus, Edit, Trash2, Save, X, Eye, EyeOff, ChevronUp, ChevronDown
} from 'lucide-react';

interface TypeFormState {
  name: string;
  icon: string;
  image: string;
  active: boolean;
}

const EMPTY_TYPE_FORM: TypeFormState = { name: '', icon: '🏠', image: '', active: true };

const toForm = (t: HouseTypeDef): TypeFormState => ({
  name: t.name,
  icon: t.icon,
  image: t.image || '',
  active: t.active !== false
});

function validateType(
  form: TypeFormState,
  all: HouseTypeDef[],
  selfId: string | null
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = form.name.trim();

  if (!name) {
    errors.name = 'Name is required';
  } else if (
    all.some(t => t.id !== selfId && t.name.trim().toLowerCase() === name.toLowerCase())
  ) {
    errors.name = 'Another house type already uses this name';
  }

  if (!form.icon.trim()) errors.icon = 'Pick an emoji icon';

  return errors;
}

const inputCls =
  'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-emerald-500 transition-colors';
const labelCls = 'block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1';

interface TypeFormProps {
  initial: TypeFormState;
  heading: string;
  onSave: (form: TypeFormState) => Record<string, string>;
  onCancel: () => void;
}

const TypeForm: React.FC<TypeFormProps> = ({ initial, heading, onSave, onCancel }) => {
  const [form, setForm] = useState<TypeFormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof TypeFormState>(key: K, value: TypeFormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const fieldError = (key: string) =>
    errors[key] ? <p className="text-[10px] font-bold mt-1 text-red-600 dark:text-red-400">{errors[key]}</p> : null;

  return (
    <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-emerald-500/40 space-y-3">
      <h4 className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">{heading}</h4>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-3">
          <label className={labelCls}>Type name</label>
          <input
            className={inputCls}
            value={form.name}
            onChange={e => set('name', e.target.value)}
            placeholder="e.g. Four Bedroom"
          />
          {fieldError('name')}
        </div>

        <div>
          <label className={labelCls}>Icon</label>
          <input
            className={`${inputCls} text-center text-base`}
            value={form.icon}
            onChange={e => set('icon', e.target.value)}
            placeholder="🏠"
            maxLength={4}
          />
          {fieldError('icon')}
        </div>

        <div className="sm:col-span-4">
          <label className={labelCls}>Image URL (optional)</label>
          <input
            className={inputCls}
            value={form.image}
            onChange={e => set('image', e.target.value)}
            placeholder="Leave blank to show the icon on a gradient tile"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={form.active}
          onChange={e => set('active', e.target.checked)}
          className="accent-emerald-500 w-4 h-4"
        />
        <span>Selectable across the site</span>
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => setErrors(onSave(form))}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel</span>
        </button>
      </div>
    </div>
  );
};

export const HouseTypesManager: React.FC = () => {
  const {
    houseTypes, houseTypeCounts, addHouseType, updateHouseType,
    reorderHouseTypes, deleteHouseType, addToast
  } = useApp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const sorted = useMemo(
    () => [...houseTypes].sort((a, b) => a.order - b.order),
    [houseTypes]
  );

  /** Swaps two rows and rewrites every order in one atomic context update. */
  const move = (id: string, direction: -1 | 1) => {
    const idx = sorted.findIndex(t => t.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const reordered = [...sorted];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    reorderHouseTypes(reordered.map(t => t.id));
  };

  const handleSave = (form: TypeFormState, id: string | null): Record<string, string> => {
    const errors = validateType(form, houseTypes, id);
    if (Object.keys(errors).length > 0) return errors;

    const payload = {
      name: form.name.trim(),
      icon: form.icon.trim(),
      image: form.image.trim() || undefined,
      active: form.active
    };

    if (id) {
      updateHouseType(id, payload);
      addToast('House type updated', `${payload.name} saved.`, 'success');
      setEditingId(null);
    } else {
      const base =
        form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'type';
      let newId = base;
      let n = 2;
      while (houseTypes.some(t => t.id === newId)) { newId = `${base}_${n}`; n++; }

      const nextOrder = houseTypes.reduce((max, t) => Math.max(max, t.order), -1) + 1;
      addHouseType({ id: newId, order: nextOrder, ...payload });
      addToast('House type added', `${payload.name} is now selectable site-wide.`, 'success');
      setIsAdding(false);
    }
    return {};
  };

  const handleDelete = (t: HouseTypeDef) => {
    const used = houseTypeCounts[t.name.toLowerCase()] || 0;
    const message =
      used > 0
        ? `Delete "${t.name}"? ${used} listing(s) use this type and will keep the label but lose its icon and image.`
        : `Delete "${t.name}"? This cannot be undone.`;
    if (!window.confirm(message)) return;
    deleteHouseType(t.id);
    if (editingId === t.id) setEditingId(null);
    addToast('House type deleted', `${t.name} removed.`, 'info');
  };

  return (
    <div className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-[13px] sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>House Types</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {houseTypes.length} types • drives every type selector on the site
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => { setIsAdding(true); setEditingId(null); }}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add house type</span>
          </button>
        </div>
      </div>

      {isAdding && (
        <TypeForm
          initial={EMPTY_TYPE_FORM}
          heading="New house type"
          onSave={form => handleSave(form, null)}
          onCancel={() => setIsAdding(false)}
        />
      )}

      <div className="space-y-2">
        {sorted.map((t, idx) =>
          editingId === t.id ? (
            <TypeForm
              key={t.id}
              initial={toForm(t)}
              heading={`Editing ${t.name}`}
              onSave={form => handleSave(form, t.id)}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-lg shrink-0">{t.icon}</span>
                <div className="min-w-0">
                  <p className={`text-xs font-bold truncate ${t.active === false ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                    {t.name}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {houseTypeCounts[t.name.toLowerCase()] || 0} listing(s)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => move(t.id, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  aria-label={`Move ${t.name} up`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                >
                  <ChevronUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                </button>

                <button
                  onClick={() => move(t.id, 1)}
                  disabled={idx === sorted.length - 1}
                  title="Move down"
                  aria-label={`Move ${t.name} down`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                >
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                </button>

                <button
                  onClick={() => updateHouseType(t.id, { active: t.active === false })}
                  title={t.active === false ? 'Show on site' : 'Hide from site'}
                  aria-label={t.active === false ? `Show ${t.name}` : `Hide ${t.name}`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {t.active === false
                    ? <EyeOff className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
                    : <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                </button>

                <button
                  onClick={() => { setEditingId(t.id); setIsAdding(false); }}
                  title="Edit"
                  aria-label={`Edit ${t.name}`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Edit className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                </button>

                <button
                  onClick={() => handleDelete(t)}
                  title="Delete"
                  aria-label={`Delete ${t.name}`}
                  className="p-1.5 rounded-lg hover:bg-red-500/20 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
