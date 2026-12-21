import React from 'react';

interface LogoMarkProps {
  className?: string;
  size?: number;
}

export const LogoMark: React.FC<LogoMarkProps> = ({
  className = '',
  size = 32,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#002F63" />
      <path
        d="M42 20.5A15 15 0 1 0 42 43.5"
        stroke="#86D311"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M36 28L44 20L52 28M44 20V38"
        stroke="#86D311"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
