import React from 'react';
import { useApp } from '../../context/AppContext';
import { ProfilePhotoPicker } from '../common/ProfilePhotoPicker';
import { PasswordCard } from '../common/PasswordCard';
import { UserRole } from '../../types';
import { ShieldCheck, User, Mail, Phone, MapPin, CheckCircle2, Star, Edit3, Building2, Key, Shield, UserCheck } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { userRole, setUserRole, addToast, currentUser } = useApp();

  const roleOptions: { role: UserRole; title: string; desc: string; icon: React.ElementType }[] = [
    { role: 'tenant', title: 'Tenant Mode', desc: 'Browse rentals, save wishlists & schedule viewings', icon: User },
    { role: 'landlord', title: 'Landlord Mode', desc: 'List & manage properties, collect rent & view inquiries', icon: Building2 },
    { role: 'caretaker', title: 'Caretaker Mode', desc: 'Manage tenant requests & on-site property maintenance', icon: Key },
    { role: 'admin', title: 'Admin Overview', desc: 'System analytics, user verification & compliance', icon: Shield },
  ];

  const handleModeSelect = (newRole: UserRole) => {
    setUserRole(newRole);
    addToast('Account Mode Updated', `Your default operating mode has been updated to ${newRole.toUpperCase()}.`, 'success');
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Profile Card */}
        <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xl bg-white dark:bg-slate-900">
          <div className="h-36 bg-gradient-to-r from-emerald-800 via-emerald-600 to-amber-500 relative" />

          <div className="p-6 relative pt-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 -mt-16 mb-6">
              <div className="flex items-end gap-4">
                <ProfilePhotoPicker />
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{currentUser.name}</span>
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  </h2>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold capitalize">
                    {userRole} Account • Nairobi
                  </p>
                </div>
              </div>

              <button
                onClick={() => addToast('Profile Edit', 'Update your phone or email address.', 'info')}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">Email Address</div>
                <div className="font-bold text-slate-900 dark:text-white">{currentUser.email}</div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">M-Pesa Phone</div>
                <div className="font-bold text-slate-900 dark:text-white">{currentUser.phone}</div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">Account Status</div>
                <div className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified User
                </div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">M-Pesa Account</div>
                <div className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Active & Linked
                </div>
              </div>
            </div>
          </div>
        </div>

        <PasswordCard />

        {/* Account Persona & Operating Mode Selector */}
        <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 p-6 shadow-xl bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-600" />
                <span>Default Account Mode & Persona</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Chosen during registration. You can switch or update your active operating persona anytime.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-xs font-bold capitalize border border-emerald-200 dark:border-emerald-800/80">
              Active: {userRole}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {roleOptions.map((item) => {
              const Icon = item.icon;
              const isSelected = userRole === item.role;
              return (
                <div
                  key={item.role}
                  onClick={() => handleModeSelect(item.role)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                    isSelected
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 shadow-md ring-1 ring-emerald-500'
                      : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className={`p-2.5 rounded-xl ${isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white">{item.title}</h4>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
