import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false, className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-blue-200 transition-colors font-medium whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        } ${className}`}
      >
        <Download className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
        <span>{compact ? 'Հավելված' : 'Տեղադրել հավելվածը'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-blue-200 transition-colors font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'
          } ${className}`}
        >
          <Download className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
          <span>{compact ? 'Հավելված' : 'Տեղադրել iPhone-ում'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E5E7EB] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-[#111827]">Տեղադրել HayChat-ը</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Փակել"
                  className="p-1 rounded-lg text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[#374151] leading-relaxed">
                1. Սեղմեք{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8]">
                  <Share className="w-3.5 h-3.5" /> Կիսվել
                </span>{' '}
                կոճակը Safari-ի ներքևի վահանակում։
                <br />
                2. Ընտրեք <strong>«Ավելացնել գլխավոր էկրանին»</strong> (Add to Home Screen)։
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-lg bg-[#1D4ED8] py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Հասկացա
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
