import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from '../common/SelectDropdown';
import { BackBar } from '../common/BackBar';
import { useTheme } from '../../context/ThemeContext';
import { Sun, Moon, Bell, Lock, Globe, Banknote, ShieldAlert, Trash2 } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useApp();

  const [language, setLanguage] = useState<'English' | 'Swahili'>('English');
  const [currency, setCurrency] = useState<'KSh' | 'USD'>('KSh');
  const [smsAlerts, setSmsAlerts] = useState(true);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <BackBar to="home" />

        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Account Settings</h1>

        <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-6 bg-white dark:bg-slate-900">
          {/* Appearance */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Theme & Appearance</h3>
              <p className="text-[11px] text-slate-400">Switch between light and dark mode</p>
            </div>
            <button
              onClick={toggleTheme}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-2"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="capitalize">{theme} Theme</span>
            </button>
          </div>

          {/* Language */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Display Language</h3>
              <p className="text-[11px] text-slate-400">English / Swahili (Kiswahili)</p>
            </div>
            <SelectDropdown
              value={language}
              onChange={(v) => {
                setLanguage(v as any);
                addToast('Language Updated', `Language set to ${v}`, 'info');
              }}
              options={[
                { value: 'English', label: 'English' },
                { value: 'Swahili', label: 'Kiswahili' },
              ]}
              variant="sidebar"
              ariaLabel="Language"
              className="w-44"
            />
          </div>

          {/* Currency */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Default Currency</h3>
              <p className="text-[11px] text-slate-400">Kenyan Shillings (KSh)</p>
            </div>
            <SelectDropdown
              value={currency}
              onChange={(v) => {
                setCurrency(v as any);
                addToast('Currency Updated', `Currency set to ${v}`, 'info');
              }}
              options={[{ value: 'KSh', label: 'Kenyan Shillings (KSh)' }]}
              variant="sidebar"
              ariaLabel="Currency"
              className="w-44"
            />
          </div>

          {/* SMS Alerts */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">M-Pesa SMS Viewing Alerts</h3>
              <p className="text-[11px] text-slate-400">Get instant SMS reminders before viewing dates</p>
            </div>
            <input
              type="checkbox"
              checked={smsAlerts}
              onChange={(e) => setSmsAlerts(e.target.checked)}
              className="w-5 h-5 accent-emerald-600 rounded"
            />
          </div>

          {/* Delete Account */}
          <div className="pt-2 flex justify-between items-center text-xs">
            <span className="text-rose-500 font-bold">Delete Account Data</span>
            <button
              onClick={() => addToast('Delete Request', 'Account deletion link sent to email.', 'error')}
              className="px-4 py-2 rounded-xl bg-rose-500/10 text-rose-500 font-bold hover:bg-rose-500 hover:text-white transition-colors"
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
