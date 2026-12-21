import React from 'react';

export const PageSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true">
      <div className="h-10 w-64 rounded-xl bg-surface-elevated" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-surface-elevated border border-border"
          />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-surface-elevated border border-border" />
    </div>
  );
};

export const ChartSkeleton: React.FC<{heightClass?: string}> = ({
  heightClass = 'h-72',
}) => {
  return (
    <div
      className={`${heightClass} w-full rounded-xl bg-surface-elevated animate-pulse`}
      aria-busy="true"
    />
  );
};
