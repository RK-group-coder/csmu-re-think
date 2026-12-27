import React from 'react';

interface BrandLoaderProps {
  label?: string;
  overlay?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLoader: React.FC<BrandLoaderProps> = ({
  label = '載入商品中...',
  overlay = false,
  size = 'md',
}) => {
  const dim =
    size === 'sm'
      ? { box: 'w-14 h-14', logo: 'w-10 h-10' }
      : size === 'lg'
      ? { box: 'w-24 h-24', logo: 'w-16 h-16' }
      : { box: 'w-20 h-20', logo: 'w-14 h-14' };

  const content = (
    <div className="flex flex-col items-center justify-center gap-3.5 select-none">
      <div className={`relative ${dim.box} flex items-center justify-center`}>
        {/* Soft expanding ripple ring */}
        <span className="absolute inset-0 rounded-full border border-csmu/30 brand-ring-ripple" />

        {/* Subtle static track ring */}
        <span className="absolute inset-0.5 rounded-full border-2 border-paper-border" />

        {/* Rotating charcoal-black orbital arc */}
        <span className="absolute inset-0.5 rounded-full border-2 border-transparent border-t-csmu border-r-csmu/40 brand-ring-spin" />

        {/* Official circular brand logo with gentle breathing motion */}
        <div
          className={`${dim.logo} rounded-full overflow-hidden bg-white shadow-sm border border-paper-border/80 flex items-center justify-center brand-logo-breathe`}
        >
          <img
            src="/logo.png"
            alt="拾物所 Logo"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {label && (
        <p className="text-xs font-semibold tracking-widest text-csmu-dark/80">
          {label}
        </p>
      )}
    </div>
  );

  if (overlay) {
    return (
      <div className="absolute inset-0 z-30 bg-paper-card/95 backdrop-blur-[2px] flex items-center justify-center transition-opacity duration-200">
        {content}
      </div>
    );
  }

  return (
    <div className="w-full py-16 flex items-center justify-center">
      {content}
    </div>
  );
};

