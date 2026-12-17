import React from 'react';

interface GeniusPieLogoProps {
  showDomain?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const GeniusPieLogo: React.FC<GeniusPieLogoProps> = ({
  showDomain = false,
  size = 'md'
}) => {
  const iconDims =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 72"
        className={iconDims}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="gpLogoGrad" x1="8" y1="6" x2="56" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="55%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        {/* Graduation cap */}
        <path d="M32 4L54 14L32 23L10 14L32 4Z" fill="url(#gpLogoGrad)" />
        <path d="M51 15V29" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="51" cy="31" r="2.8" fill="#7C3AED" />
        {/* Lightbulb G */}
        <path
          d="M44.5 27.5C41.2 24.4 36.8 22.5 32 22.5C21.8 22.5 13.5 30.8 13.5 41C13.5 51.2 21.8 59.5 32 59.5C41.6 59.5 49.5 52.2 50.4 42.8C50.5 41.5 49.5 40.3 48.2 40.3H33.5"
          stroke="url(#gpLogoGrad)"
          strokeWidth="6.2"
          strokeLinecap="round"
        />
        {/* Bulb base */}
        <rect x="23.5" y="61.5" width="17" height="3.8" rx="1.9" fill="url(#gpLogoGrad)" />
        <rect x="26.5" y="67" width="11" height="3.5" rx="1.75" fill="#7C3AED" />
      </svg>
      <span className={`${textSize} font-extrabold tracking-tight leading-none`}>
        <span className="text-slate-900">Genius</span>
        <span className="text-violet-600">{showDomain ? 'Pie.com' : ' Pie'}</span>
      </span>
    </div>
  );
};
