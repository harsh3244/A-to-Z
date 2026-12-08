interface BrandLogoProps {
  size?: 'sm' | 'md';
  variant?: 'light' | 'dark';
}

export function BrandLogo({ size = 'md', variant = 'light' }: BrandLogoProps) {
  const iconClass = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textClass = size === 'sm' ? 'text-base' : 'text-lg';
  const isDark = variant === 'dark';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconClass} shrink-0`}
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={isDark ? '#1E293B' : '#0F172A'}
        />
        <path
          d="M8.5 24L13.4 11.2L18 24"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.4 19.8H16.2"
          stroke="#FBBF24"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M20.2 11.8H27.5L20.5 23.4H27.8"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Warm A-to-Z smile arrow accent */}
        <path
          d="M10.5 27.6C15.2 30.2 21.8 30.2 26.8 27.2"
          stroke="#F59E0B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M24.5 25.8L27.5 27L25.9 29.8"
          stroke="#F59E0B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-display ${textClass} font-extrabold tracking-tight ${
          isDark ? 'text-white' : 'text-slate-900'
        }`}
      >
        A<span className="text-amber-400 font-bold">-to-</span>Z
      </span>
    </span>
  );
}
