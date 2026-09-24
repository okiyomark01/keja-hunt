import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from '../common/SelectDropdown';
import { LocationArea, LocationZoneId, ZONE_ORDER, ZONE_LABELS } from '../../types';
import {
  MapPin, Plus, Search, Star, Edit, Trash2, Save, X, Eye, EyeOff
} from 'lucide-react';

interface FormState {
  name: string;
  county: string;
  zone: LocationZoneId;
  lat: string;
  lng: string;
  image: string;
  popular: boolean;
  active: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  county: 'Nairobi',
  zone: 'westlands',
  lat: '',
  lng: '',
  image: '',
  popular: false,
  active: true
};

const toForm = (loc: LocationArea): FormState => ({
  name: loc.name,
  county: loc.county,
  zone: loc.zone,
  lat: String(loc.coordinates.lat),
  lng: String(loc.coordinates.lng),
  image: loc.image || '',
  popular: Boolean(loc.popular),
  active: loc.active !== false
});

/** Returns field -> message. Messages starting with "Warning:" do not block a save. */
function validate(
  form: FormState,
  all: LocationArea[],
  selfId: string | null
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = form.name.trim();

  if (!name) {
    errors.name = 'Name is required';
  } else if (
    all.some(l => l.id !== selfId && l.name.trim().toLowerCase() === name.toLowerCase())
  ) {
    errors.name = 'Another area already uses this name';
  }

  if (!form.county.trim()) errors.county = 'County is required';

  const lat = Number(form.lat);
  const lng = Number(form.lng);

  if (form.lat.trim() === '' || Number.isNaN(lat)) errors.lat = 'Latitude must be a number';
  else if (lat < -5 || lat > 5) errors.lat = 'Warning: outside Kenya (-5 to 5)';

  if (form.lng.trim() === '' || Number.isNaN(lng)) errors.lng = 'Longitude must be a number';
  else if (lng < 33 || lng > 42) errors.lng = 'Warning: outside Kenya (33 to 42)';

  return errors;
}

const isBlocking = (errors: Record<string, string>) =>
  Object.values(errors).some(m => !m.startsWith('Warning:'));

const inputCls =
  'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-emerald-500 transition-colors';
const labelCls = 'block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1';

interface LocationFormProps {
  initial: FormState;
  heading: string;
  onSave: (form: FormState) => Record<string, string>;
  onCancel: () => void;
}

const LocationForm: React.FC<LocationFormProps> = ({ initial, heading, onSave, onCancel }) => {
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const submit = () => setErrors(onSave(form));

  const fieldError = (key: string) =>
    errors[key] ? (
      <p className={`text-[10px] font-bold mt-1 ${
        errors[key].startsWith('Warning:') ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
      }`}>
        {errors[key]}
      </p>
    ) : null;

  return (
    <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-emerald-500/40 space-y-3">
      <h4 className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">{heading}</h4>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Area name</label>
          <input
            className={inputCls}
            value={form.name}
            onChange={e => set('name', e.target.value)}
            placeholder="e.g. Kilimani Extension"
          />
          {fieldError('name')}
        </div>

        <div>
          <label className={labelCls}>County</label>
          <input
            className={inputCls}
            value={form.county}
            onChange={e => set('county', e.target.value)}
            placeholder="Nairobi"
          />
          {fieldError('county')}
        </div>

        <div className="sm:col-span-2">
          <label className={labelCls}>Zone</label>
          <SelectDropdown
            value={form.zone}
            onChange={v => set('zone', v as LocationZoneId)}
            options={ZONE_ORDER.map(z => ({ value: z, label: ZONE_LABELS[z] }))}
            variant="sidebar"
            ariaLabel="Zone"
          />
        </div>

        <div>
          <label className={labelCls}>Latitude</label>
          <input
            className={inputCls}
            value={form.lat}
            onChange={e => set('lat', e.target.value)}
            placeholder="-1.2901"
          />
          {fieldError('lat')}
        </div>

        <div>
          <label className={labelCls}>Longitude</label>
          <input
            className={inputCls}
            value={form.lng}
            onChange={e => set('lng', e.target.value)}
            placeholder="36.7865"
          />
          {fieldError('lng')}
        </div>

        <div className="sm:col-span-2">
          <label className={labelCls}>Image URL (optional)</label>
          <input
            className={inputCls}
            value={form.image}
            onChange={e => set('image', e.target.value)}
            placeholder="Leave blank to show a lettered tile"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.popular}
            onChange={e => set('popular', e.target.checked)}
            className="accent-amber-500 w-4 h-4"
          />
          <span>Popular (leads its zone)</span>
        </label>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.active}
            onChange={e => set('active', e.target.checked)}
            className="accent-emerald-500 w-4 h-4"
          />
          <span>Visible on the site</span>
        </label>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={submit}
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

export const LocationsManager: React.FC = () => {
  const {
    locations, locationCounts, addLocation, updateLocation,
    deleteLocation, addToast
  } = useApp();

  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<LocationZoneId | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    return locations
      .filter(l => zoneFilter === 'all' || l.zone === zoneFilter)
      .filter(
        l =>
          !term ||
          l.name.toLowerCase().includes(term) ||
          l.county.toLowerCase().includes(term)
      )
      .sort(
        (a, b) =>
          ZONE_ORDER.indexOf(a.zone) - ZONE_ORDER.indexOf(b.zone) ||
          a.name.localeCompare(b.name)
      );
  }, [locations, query, zoneFilter]);

  const slugify = (name: string) =>
    name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  const uniqueId = (name: string) => {
    const base = slugify(name) || 'area';
    if (!locations.some(l => l.id === base)) return base;
    let n = 2;
    while (locations.some(l => l.id === `${base}_${n}`)) n++;
    return `${base}_${n}`;
  };

  const handleSave = (form: FormState, id: string | null): Record<string, string> => {
    const errors = validate(form, locations, id);
    if (isBlocking(errors)) return errors;

    const payload = {
      name: form.name.trim(),
      county: form.county.trim(),
      zone: form.zone,
      image: form.image.trim() || undefined,
      popular: form.popular,
      active: form.active,
      coordinates: { lat: Number(form.lat), lng: Number(form.lng) }
    };

    if (id) {
      updateLocation(id, payload);
      addToast('Location updated', `${payload.name} saved.`, 'success');
      setEditingId(null);
    } else {
      addLocation({ id: uniqueId(form.name), ...payload });
      addToast('Location added', `${payload.name} is now live on the site.`, 'success');
      setIsAdding(false);
    }
    return {};
  };

  const handleDelete = (loc: LocationArea) => {
    const used = locationCounts[loc.id] || 0;
    const message =
      used > 0
        ? `Delete "${loc.name}"? ${used} listing(s) reference this area and will no longer match a location filter.`
        : `Delete "${loc.name}"? This cannot be undone.`;
    if (!window.confirm(message)) return;
    deleteLocation(loc.id);
    if (editingId === loc.id) setEditingId(null);
    addToast('Location deleted', `${loc.name} removed from the site.`, 'info');
  };

  return (
    <div className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
      {/* `items-start`, and no `flex-col` below `sm`: the button sits in the
          card's top-right corner at every width rather than dropping onto a row
          of its own under the subtitle, which cost a whole row of a phone for
          one control. Aligned to the top, not the centre, so the subtitle
          wrapping to two lines does not drag it down the card. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[13px] sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Locations</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Showing {shown.length} of {locations.length} areas • listing counts are live, not typed
          </p>
        </div>

        <button
          onClick={() => { setIsAdding(true); setEditingId(null); }}
          className="shrink-0 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>Add location</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          {/* Not `inputCls`: that is the add/edit form's field style — 12px
              semibold in a `rounded-xl` 40px box — and a search row does not
              need the weight of a field somebody types a county into. Matches
              the search on every other admin panel instead. */}
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search area or county"
            aria-label="Search locations"
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>
        <SelectDropdown
          value={zoneFilter}
          onChange={v => setZoneFilter(v as LocationZoneId | 'all')}
          options={[
            { value: 'all', label: 'All zones' },
            ...ZONE_ORDER.map(z => ({ value: z, label: ZONE_LABELS[z] })),
          ]}
          variant="sidebar"
          ariaLabel="Filter by zone"
          className="sm:w-64"
        />
      </div>

      {isAdding && (
        <LocationForm
          initial={EMPTY_FORM}
          heading="New location"
          onSave={form => handleSave(form, null)}
          onCancel={() => setIsAdding(false)}
        />
      )}

      <div className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
        {shown.length === 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No areas match that search.</p>
        )}

        {shown.map(loc =>
          editingId === loc.id ? (
            <LocationForm
              key={loc.id}
              initial={toForm(loc)}
              heading={`Editing ${loc.name}`}
              onSave={form => handleSave(form, loc.id)}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <div
              key={loc.id}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-bold truncate ${loc.active === false ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                    {loc.name}
                  </span>
                  {loc.popular && <Star className="w-3 h-3 text-amber-600 dark:text-amber-400 fill-amber-400 shrink-0" />}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {loc.county} · {ZONE_LABELS[loc.zone]}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-extrabold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  {locationCounts[loc.id] || 0}
                </span>

                <button
                  onClick={() => updateLocation(loc.id, { popular: !loc.popular })}
                  title={loc.popular ? 'Unmark popular' : 'Mark popular'}
                  aria-label={loc.popular ? `Unmark ${loc.name} popular` : `Mark ${loc.name} popular`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Star className={`w-3.5 h-3.5 ${loc.popular ? 'text-amber-600 dark:text-amber-400 fill-amber-400' : 'text-slate-400 dark:text-slate-600'}`} />
                </button>

                <button
                  onClick={() => updateLocation(loc.id, { active: loc.active === false })}
                  title={loc.active === false ? 'Show on site' : 'Hide from site'}
                  aria-label={loc.active === false ? `Show ${loc.name}` : `Hide ${loc.name}`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {loc.active === false
                    ? <EyeOff className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
                    : <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                </button>

                <button
                  onClick={() => { setEditingId(loc.id); setIsAdding(false); }}
                  title="Edit"
                  aria-label={`Edit ${loc.name}`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Edit className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                </button>

                <button
                  onClick={() => handleDelete(loc)}
                  title="Delete"
                  aria-label={`Delete ${loc.name}`}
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
