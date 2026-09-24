import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BackBar } from '../common/BackBar';
import { Star, CheckCircle2, Lock, ShieldCheck, ShieldAlert, ShieldQuestion } from 'lucide-react';
import { ListingAccuracy, LISTING_ACCURACY_OPTIONS } from '../../types';

const ACCURACY_STYLES: Record<ListingAccuracy, { chip: string; icon: React.ElementType }> = {
  'As listed': {
    chip: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    icon: ShieldCheck,
  },
  'Mostly accurate': {
    chip: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: ShieldQuestion,
  },
  'Not as listed': {
    chip: 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/30',
    icon: ShieldAlert,
  },
};

export const ReviewsPage: React.FC = () => {
  const { siteReviews, hasReviewedSite, addSiteReview, isLoggedIn, setActivePage, addToast } = useApp();

  const [newRating, setNewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [newAccuracy, setNewAccuracy] = useState<ListingAccuracy>('As listed');
  const [newComment, setNewComment] = useState('');

  const reviewCount = siteReviews.length;
  const averageRating = reviewCount
    ? Number((siteReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
    : 0;
  const genuineCount = siteReviews.filter(r => r.listingAccuracy !== 'Not as listed').length;
  const genuinePct = reviewCount ? Math.round((genuineCount / reviewCount) * 100) : 0;

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) {
      addToast('Comment Required', 'Please write a few words about your experience.', 'info');
      return;
    }
    if (addSiteReview(newRating, newAccuracy, newComment.trim())) {
      setNewComment('');
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <BackBar to="home" />

        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            What people say about keja-hunt
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
            One review per person, covering the site itself and whether the houses posted here turn
            out to be real.
          </p>
        </div>

        {/* Summary */}
        <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
          <div>
            <div className="flex items-center justify-center gap-1.5 text-3xl font-extrabold text-slate-900 dark:text-white">
              <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
              <span>{averageRating || '—'}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
              Average of {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {genuinePct}%
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
              Found the houses as listed
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">KSh 0</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
              Viewing fees charged
            </div>
          </div>
        </div>

        {/* Write a review */}
        <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-4 bg-white dark:bg-slate-900 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Review keja-hunt</h2>
            <span className="text-[10px] uppercase font-extrabold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
              1 review per person
            </span>
          </div>

          {!isLoggedIn ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium">
                <Lock className="w-4 h-4 shrink-0 text-amber-500" />
                <span>Log in to leave a review.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivePage('login');
                  addToast('Sign In Required', 'Please log in or register to review keja-hunt.', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs shrink-0 hover:bg-emerald-700 transition-colors"
              >
                Sign In / Register
              </button>
            </div>
          ) : hasReviewedSite ? (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Your review is posted</div>
                <div className="text-[11px] opacity-80">
                  Thank you. Everyone gets one review, so yours stays at the top of the feed.
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAddReview} className="space-y-5 pt-1">
              {/* Overall rating */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Your overall experience
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || newRating);
                    return (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setNewRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        aria-label={`${star} out of 5`}
                        className="p-1 transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            active ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-extrabold text-amber-500">
                    {hoverRating || newRating} / 5
                  </span>
                </div>
              </div>

              {/* Listing accuracy */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Were the houses you viewed as posted?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {LISTING_ACCURACY_OPTIONS.map((option) => {
                    const selected = newAccuracy === option;
                    return (
                      <button
                        type="button"
                        key={option}
                        onClick={() => setNewAccuracy(option)}
                        aria-pressed={selected}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                          selected
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Comment */}
              <div className="space-y-1.5">
                <label
                  htmlFor="site-review-comment"
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 block"
                >
                  Your review
                </label>
                <textarea
                  id="site-review-comment"
                  rows={3}
                  required
                  placeholder="Was the search useful? Did the listings match what you found on the ground? Were you ever asked for a viewing fee?"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-md"
              >
                Post review
              </button>
            </form>
          )}
        </div>

        {/* Feed */}
        <div className="space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            All reviews ({reviewCount})
          </h2>

          {reviewCount === 0 ? (
            <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
              No reviews yet. Be the first to say how keja-hunt worked for you.
            </div>
          ) : (
            siteReviews.map((rev) => {
              const accuracy = ACCURACY_STYLES[rev.listingAccuracy];
              const AccuracyIcon = accuracy.icon;
              return (
                <div
                  key={rev.id}
                  className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        loading="lazy"
                        decoding="async"
                        src={rev.authorAvatar}
                        alt={rev.authorName}
                        className="w-10 h-10 rounded-full object-cover border border-emerald-500/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                          <span>{rev.authorName}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                            {rev.authorRole}
                          </span>
                        </h3>
                        <span className="text-[10px] text-slate-400 font-medium">{rev.date}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-xl shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${accuracy.chip}`}
                  >
                    <AccuracyIcon className="w-3.5 h-3.5" />
                    <span>Houses were {rev.listingAccuracy.toLowerCase()}</span>
                  </span>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
