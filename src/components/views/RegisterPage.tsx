import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SelectDropdown } from '../common/SelectDropdown';
import { UserRole } from '../../types';
import { ShieldCheck, User, Phone, Mail, ArrowRight } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { setUserRole, setActivePage, addToast, login } = useApp();
  const [role, setRole] = useState<UserRole>('tenant');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    login(role, { name: fullName, email, phone });
    addToast('Account Registered!', `Account created! Mode set to ${role.toUpperCase()}.`, 'success');

    if (role === 'tenant') setActivePage('tenant_dashboard');
    else if (role === 'landlord') setActivePage('landlord_dashboard');
    else if (role === 'caretaker') setActivePage('caretaker_dashboard');
    else setActivePage('admin_dashboard');
  };

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-8 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Create Verified Account</h2>
          <p className="text-xs text-slate-500">Join 50,000+ happy tenants and landlords in Kenya</p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Select Role</label>
            <SelectDropdown
              value={role}
              onChange={(v) => setRole(v as UserRole)}
              options={[
                { value: 'tenant', label: 'Tenant (Looking for House)' },
                { value: 'landlord', label: 'Landlord (Listing Properties)' },
                { value: 'caretaker', label: 'Caretaker (On-Site Manager)' },
              ]}
              variant="sidebar"
              ariaLabel="Account type"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name</label>
            <input
              type="text"
              required
              placeholder="Kevin Otieno"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Email Address</label>
            <input
              type="email"
              required
              placeholder="kevin.otieno@example.co.ke"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Phone Number</label>
            <input
              type="tel"
              required
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg transition-all"
          >
            Create Account
          </button>
        </form>

        <div className="text-center text-xs text-slate-400">
          Already registered?{' '}
          <button onClick={() => setActivePage('login')} className="text-emerald-600 font-bold underline">
            Sign In Here
          </button>
        </div>
      </div>
    </div>
  );
};
