import { useId } from 'react';
import type { FC } from 'react';

interface BrandLogoProps {
  className?: string;
  title?: string;
}

export const BrandLogo: FC<BrandLogoProps> = ({ className = 'w-8 h-8', title }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `tx-bg-${uid}`;
  const glowId = `tx-glow-${uid}`;
  const slashId = `tx-slash-${uid}`;
  const maskId = `tx-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#172554" />
          <stop offset="52%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <radialGradient id={glowId} cx="48" cy="14" r="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={slashId} x1="55" y1="14" x2="30" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="64" height="64" fill="#ffffff" />
          <path d="M 47.2 14 H 57.8 L 37.8 50 H 27.2 Z" fill="#000000" />
        </mask>
      </defs>

      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect width="64" height="64" rx="16" fill={`url(#${glowId})`} />
      <rect
        x="0.5"
        y="0.5"
        width="63"
        height="63"
        rx="15.5"
        stroke="#ffffff"
        strokeOpacity="0.12"
      />

      {/* Geometric T */}
      <path d="M 8.5 20 H 26.5 V 25.5 H 20.3 V 44 H 14.7 V 25.5 H 8.5 Z" fill="#ffffff" />

      {/* Geometric X descending stroke with clean negative space around rising slash */}
      <path
        d="M 31.2 20 H 37.2 L 53.8 44 H 47.8 Z"
        fill="#ffffff"
        mask={`url(#${maskId})`}
      />

      {/* Rising institutional cobalt slash */}
      <path d="M 49.6 14 H 55.4 L 35.4 50 H 29.6 Z" fill={`url(#${slashId})`} />
    </svg>
  );
};
