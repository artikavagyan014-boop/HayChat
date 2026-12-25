import React from 'react';

interface HayChatLogoProps {
  size?: number;
  showText?: boolean;
  textClassName?: string;
}

export const HayChatLogo: React.FC<HayChatLogoProps> = ({
  size = 32,
  showText = true,
  textClassName = 'text-xl font-extrabold tracking-tight text-[#111827]',
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <img
        src="/icon.svg"
        alt="HayChat լոգո"
        width={size}
        height={size}
        className="shrink-0 block rounded-[22%]"
      />
      {showText && (
        <span className={`whitespace-nowrap leading-none ${textClassName}`}>
          Hay<span className="text-[#1D4ED8]">Chat</span>
        </span>
      )}
    </span>
  );
};
