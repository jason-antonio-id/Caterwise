import React from 'react';
import {LogoMark} from './LogoMark';

export const Footer: React.FC = () => {
  return (
    <footer className="no-print border-t border-border bg-surface mt-16 pb-20 lg:pb-0 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-ink-muted">
        <div className="flex items-center gap-2.5">
          <LogoMark size={22} />
          <span className="font-semibold text-ink">
            CaterWise - Prototype Innovation Catalyst
          </span>
        </div>
        <span>
          Zero Waste, More Money · Alat bantu keputusan produksi katering berbasis data historis
        </span>
      </div>
    </footer>
  );
};
