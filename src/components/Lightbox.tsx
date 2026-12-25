import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { SafeImage } from './SafeImage';

interface LightboxProps {
  url: string;
  caption?: string;
  onClose: () => void;
}

export const Lightbox: React.FC<LightboxProps> = ({ url, caption, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Փակել նկարը"
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
      <div className="max-w-4xl w-full flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <SafeImage
          src={url}
          alt={caption || 'Լուսանկար'}
          className="max-h-[82vh] max-w-full rounded-xl object-contain"
        />
        {caption && <p className="text-sm text-white/90 text-center max-w-xl">{caption}</p>}
      </div>
    </div>
  );
};
