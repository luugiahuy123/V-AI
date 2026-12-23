import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Minimal geometric AI monogram mark for Vinh Gia AI Hub.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', className = '' }) => {
  const dimensions =
    size === 'sm'
      ? 'h-9 w-9 rounded-[10px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-[14px]'
        : 'h-10 w-10 rounded-[12px]';

  const svgSize =
    size === 'sm' ? 'h-[19px] w-[19px]' : size === 'lg' ? 'h-7 w-7' : 'h-[22px] w-[22px]';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-[#137494] via-[#0E5973] to-[#102A3A] shadow-[0_8px_20px_-10px_rgba(14,100,129,0.65),0_2px_4px_-1px_rgba(16,42,58,0.2),inset_0_1px_0_rgba(255,255,255,0.28)] ring-1 ring-inset ring-[#102A3A]/20 ${dimensions} ${className}`}
      aria-hidden="true"
    >
      {/* Calibrated upper specular reflection */}
      <span className="pointer-events-none absolute -top-2.5 -left-2 h-7 w-7 rounded-full bg-[#7EE7F5]/35 blur-[6px]" />
      <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />

      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`relative ${svgSize}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Minimal architectural 'A' apex + neural bridge */}
        <path
          d="M8.4 23.8L15.05 7.9C15.4 7.05 16.6 7.05 16.95 7.9L23.6 23.8"
          stroke="#FFFFFF"
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.6 17.6H20.4"
          stroke="#7EE7F5"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="16" cy="7.5" r="1.7" fill="#FFFFFF" />
        <circle cx="16" cy="7.5" r="2.8" stroke="#7EE7F5" strokeOpacity="0.5" strokeWidth="0.9" />
      </svg>
    </div>
  );
};
