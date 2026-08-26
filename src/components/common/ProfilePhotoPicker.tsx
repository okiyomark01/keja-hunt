import React, { useRef, useState } from 'react';
import { Camera, X, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ProfilePhoto } from './ProfilePhoto';

/** Anything larger is a camera original, and never needed for a 96px avatar. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Stored edge length. Big enough for the profile header on a retina screen. */
const OUTPUT_SIZE = 256;

const ACCEPTED = 'JPG, PNG or WebP, up to 5MB';

/**
 * Reads a file, crops it square from the centre and scales it to OUTPUT_SIZE.
 *
 * The raw file cannot be stored: localStorage holds a few megabytes for the
 * whole origin, and a phone photo is bigger than that on its own. A 256px JPEG
 * is roughly 25KB, which leaves the rest of the app's storage alone.
 */
const toSquareDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('That file is not an image we can read.'));
      image.onload = () => {
        const edge = Math.min(image.width, image.height);
        const canvas = document.createElement('canvas');
        canvas.width = OUTPUT_SIZE;
        canvas.height = OUTPUT_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('That photo could not be prepared.'));
          return;
        }
        ctx.drawImage(
          image,
          (image.width - edge) / 2,
          (image.height - edge) / 2,
          edge,
          edge,
          0,
          0,
          OUTPUT_SIZE,
          OUTPUT_SIZE
        );
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      image.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });

/**
 * The account photo and the controls to change it: the photo is the upload
 * target, marked by a camera badge, and a second badge clears it back to the
 * default. Anything that goes wrong is reported through the app's toasts, so
 * the control stays exactly the size of the photo and the profile header keeps
 * its layout.
 */
export const ProfilePhotoPicker: React.FC = () => {
  const { profileImage, setProfileImage, addToast } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isWorking, setIsWorking] = useState(false);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input straight away, so choosing the same file twice in a row
    // still fires a change event.
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast('Not an Image', `Choose an image file — ${ACCEPTED}.`, 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      addToast('Image Too Large', 'That image is over 5MB. Choose a smaller one.', 'error');
      return;
    }

    setIsWorking(true);
    try {
      setProfileImage(await toSquareDataUrl(file));
      addToast('Photo Updated', 'Your new profile photo is showing across keja-hunt.', 'success');
    } catch (e) {
      addToast(
        'Photo Not Saved',
        e instanceof Error && e.message.startsWith('That')
          ? e.message
          : 'That photo could not be saved. Try a smaller image.',
        'error'
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleRemove = () => {
    try {
      setProfileImage(null);
      addToast('Photo Removed', 'You are back to the default profile photo.', 'info');
    } catch {
      addToast('Photo Not Removed', 'That change could not be saved.', 'error');
    }
  };

  return (
    <div className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isWorking}
        title={`${profileImage ? 'Change' : 'Upload'} your profile photo — ${ACCEPTED}`}
        aria-label={`${profileImage ? 'Change' : 'Upload'} your profile photo. ${ACCEPTED}.`}
        className="group block rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
      >
        <ProfilePhoto
          className="w-24 h-24 rounded-3xl border-4 border-white dark:border-slate-900 shadow-xl"
          iconClassName="w-10 h-10"
        />
        <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-xl bg-emerald-600 group-hover:bg-emerald-700 text-white flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-md transition-colors">
          {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        </span>
      </button>

      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="sr-only" />

      {profileImage && !isWorking && (
        <button
          type="button"
          onClick={handleRemove}
          title="Remove your profile photo"
          aria-label="Remove your profile photo"
          className="absolute -top-1 -right-1 w-7 h-7 rounded-xl bg-white dark:bg-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center border border-slate-200 dark:border-slate-700 shadow-md transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
