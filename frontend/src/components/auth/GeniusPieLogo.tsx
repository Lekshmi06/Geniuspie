import React from 'react';
import geniusPieLogoImg from '../../assets/geniuspie-logo.png';

interface GeniusPieLogoProps {
  showDomain?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const GeniusPieLogo: React.FC<GeniusPieLogoProps> = ({
  showDomain = true,
  size = 'md'
}) => {
  const heightClass =
    size === 'sm' ? 'h-9' : size === 'lg' ? 'h-14' : 'h-11';

  return (
    <div className="inline-flex items-center select-none">
      <img
        src={geniusPieLogoImg}
        alt={showDomain ? 'GeniusPie.com' : 'GeniusPie'}
        className={`${heightClass} w-auto object-contain`}
      />
    </div>
  );
};
