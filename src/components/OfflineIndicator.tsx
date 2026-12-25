import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#111827] text-white px-3.5 py-2 text-xs font-medium shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Անցանց ռեժիմ · Ցուցադրվում են պահպանված տվյալները</span>
    </div>
  );
};
