import React from 'react';
import { User } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ProfilePhotoProps {
  /** Tailwind sizing classes, e.g. `w-9 h-9`. */
  className?: string;
  /** Icon sizing for the default silhouette, e.g. `w-5 h-5`. */
  iconClassName?: string;
}

/**
 * The signed-in account's photo, or the default silhouette while there is
 * none. Every place that shows the account's own face goes through here, so
 * an upload lands in the navbar and the profile at the same moment.
 */
export const ProfilePhoto: React.FC<ProfilePhotoProps> = ({
  className = 'w-9 h-9',
  iconClassName = 'w-1/2 h-1/2',
}) => {
  const { profileImage } = useApp();

  if (profileImage) {
    return (
      <img
        loading="lazy"
        decoding="async"
        src={profileImage}
        alt="Your profile photo"
        className={`${className} object-cover bg-slate-100 dark:bg-slate-800`}
      />
    );
  }

  return (
    <div
      className={`${className} flex items-center justify-center bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400`}
      role="img"
      aria-label="Default profile photo"
    >
      <User className={iconClassName} />
    </div>
  );
};
