import React from 'react';
import { BadgeCheck } from 'lucide-react';

interface FounderBadgeProps {
  showLabel?: boolean;
  className?: string;
}

export const FounderBadge: React.FC<FounderBadgeProps> = ({ showLabel = false, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[#1D4ED8] shrink-0 ${className}`}
      title="HayChat-ի հիմնադիր"
      aria-label="HayChat-ի հիմնադիր"
    >
      <BadgeCheck className="w-4 h-4 shrink-0" />
      {showLabel && <span className="text-xs font-medium">Հիմնադիր</span>}
    </span>
  );
};
