import React from 'react';

interface EmptyStateIllustrationProps {
  variant: 'insights' | 'chat' | 'plan' | 'story';
}

/**
 * Minimal editorial inline SVG illustrations harmonized with the slate/indigo
 * light and dark theme.
 */
export const EmptyStateIllustration: React.FC<EmptyStateIllustrationProps> = ({ variant }) => {
  if (variant === 'insights') {
    return (
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="w-44 h-28 mx-auto"
        aria-hidden="true"
      >
        <rect
          x="16"
          y="18"
          width="148"
          height="84"
          rx="10"
          className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
          strokeWidth="1.5"
        />
        <line x1="34" y1="84" x2="146" y2="84" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="40" y="62" width="16" height="22" rx="3" className="fill-slate-200 dark:fill-slate-700" />
        <rect x="68" y="48" width="16" height="36" rx="3" className="fill-indigo-200 dark:fill-indigo-900" />
        <rect x="96" y="34" width="16" height="50" rx="3" className="fill-indigo-600 dark:fill-indigo-500" />
        <rect x="124" y="52" width="16" height="32" rx="3" className="fill-slate-200 dark:fill-slate-700" />
        <circle cx="104" cy="34" r="4" className="fill-white dark:fill-slate-900 stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="2" />
      </svg>
    );
  }

  if (variant === 'chat') {
    return (
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="w-44 h-28 mx-auto"
        aria-hidden="true"
      >
        <rect
          x="18"
          y="20"
          width="104"
          height="42"
          rx="10"
          className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
          strokeWidth="1.5"
        />
        <line x1="32" y1="36" x2="104" y2="36" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="3" strokeLinecap="round" />
        <line x1="32" y1="48" x2="82" y2="48" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="3" strokeLinecap="round" />
        <rect
          x="64"
          y="58"
          width="98"
          height="42"
          rx="10"
          className="fill-indigo-50 dark:fill-indigo-950/70 stroke-indigo-200 dark:stroke-indigo-800"
          strokeWidth="1.5"
        />
        <line x1="80" y1="74" x2="144" y2="74" className="stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="3" strokeLinecap="round" />
        <line x1="80" y1="86" x2="122" y2="86" className="stroke-indigo-300 dark:stroke-indigo-700" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 'plan') {
    return (
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="w-44 h-28 mx-auto"
        aria-hidden="true"
      >
        <rect
          x="22"
          y="18"
          width="136"
          height="84"
          rx="10"
          className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
          strokeWidth="1.5"
        />
        <rect x="38" y="34" width="12" height="12" rx="3" className="fill-indigo-600 dark:fill-indigo-500" />
        <path d="M41 40l2.2 2.2L47.5 37.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="60" y1="40" x2="138" y2="40" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="3" strokeLinecap="round" />

        <rect x="38" y="56" width="12" height="12" rx="3" className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.5" />
        <line x1="60" y1="62" x2="124" y2="62" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="3" strokeLinecap="round" />

        <rect x="38" y="78" width="12" height="12" rx="3" className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.5" />
        <line x1="60" y1="84" x2="112" y2="84" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      className="w-44 h-28 mx-auto"
      aria-hidden="true"
    >
      <rect
        x="34"
        y="16"
        width="112"
        height="88"
        rx="10"
        className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
        strokeWidth="1.5"
      />
      <rect x="34" y="16" width="112" height="30" rx="10" className="fill-slate-900 dark:fill-indigo-950" />
      <rect x="34" y="34" width="112" height="12" className="fill-slate-900 dark:fill-indigo-950" />
      <line x1="48" y1="30" x2="100" y2="30" className="stroke-white/90" strokeWidth="3" strokeLinecap="round" />
      <line x1="48" y1="62" x2="132" y2="62" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="48" y1="74" x2="118" y2="74" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="132" cy="88" r="10" className="fill-emerald-100 dark:fill-emerald-950 stroke-emerald-600 dark:stroke-emerald-500" strokeWidth="1.5" />
      <path d="M128 88l2.5 2.5L136 85" className="stroke-emerald-700 dark:stroke-emerald-400" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
