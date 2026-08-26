import React from 'react';

export const PropertyCardSkeleton: React.FC = () => {
  return (
    <div className="rounded-3xl glass-card overflow-hidden border border-slate-200/80 dark:border-slate-800 animate-pulse">
      <div className="h-56 bg-slate-200 dark:bg-slate-800 animate-shimmer" />
      <div className="p-5 space-y-3">
        <div className="flex justify-between items-center">
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-shimmer" />
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded-full w-20 animate-shimmer" />
        </div>
        <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-3/4 animate-shimmer" />
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2 animate-shimmer" />
        <div className="flex gap-2 pt-2">
          <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded-lg w-16 animate-shimmer" />
          <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded-lg w-16 animate-shimmer" />
          <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded-lg w-16 animate-shimmer" />
        </div>
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-28 animate-shimmer" />
          <div className="h-9 bg-slate-200 dark:bg-slate-800 rounded-xl w-24 animate-shimmer" />
        </div>
      </div>
    </div>
  );
};

export const DashboardCardSkeleton: React.FC = () => {
  return (
    <div className="p-6 rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 animate-pulse space-y-3">
      <div className="flex justify-between items-center">
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-24 animate-shimmer" />
        <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 animate-shimmer" />
      </div>
      <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-32 animate-shimmer" />
      <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-40 animate-shimmer" />
    </div>
  );
};
