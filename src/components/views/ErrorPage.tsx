import React from 'react';
import { useApp } from '../../context/AppContext';
import { AlertCircle, ArrowLeft, Home } from 'lucide-react';

export const ErrorPage: React.FC = () => {
  const { setActivePage } = useApp();

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-24 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-20 h-20 rounded-3xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-10 h-10" />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white">404 - Page Not Found</h1>
        <p className="text-xs text-slate-500 max-w-xs mx-auto">
          The rental listing or page you requested could not be located on keja-hunt servers.
        </p>
        <div className="flex justify-center gap-3">
          <button
            onClick={() => setActivePage('home')}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-md flex items-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Go to Homepage</span>
          </button>
        </div>
      </div>
    </div>
  );
};
