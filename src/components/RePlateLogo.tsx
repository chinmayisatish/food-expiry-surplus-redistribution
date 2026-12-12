interface RePlateLogoProps {
  variant?: 'full' | 'compact' | 'icon';
  theme?: 'light' | 'dark';
  className?: string;
}

export function RePlateLogo({
  variant = 'compact',
  theme = 'light',
  className = '',
}: RePlateLogoProps) {
  const isDarkBg = theme === 'dark';
  const titleColor = isDarkBg ? 'text-white' : 'text-[#123D2B]';
  const taglineColor = isDarkBg ? 'text-[#DDF3E5]' : 'text-[#168653]';

  const emblem = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={
        variant === 'full'
          ? 'w-12 h-12 shrink-0'
          : variant === 'icon'
          ? 'w-8 h-8 shrink-0'
          : 'w-9 h-9 shrink-0'
      }
    >
      <rect
        width="64"
        height="64"
        rx="14"
        fill={isDarkBg ? '#0B291D' : '#123D2B'}
      />
      {/* Circular redistribution arrows */}
      <path
        d="M17 32C17 22.6 24.6 15 34 15C38.2 15 42 16.5 45 19"
        stroke="#4ADE80"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M47 32C47 41.4 39.4 49 30 49C25.8 49 22 47.5 19 45"
        stroke="#168653"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M43 13.5L46.8 19.5L40 20.5"
        stroke="#4ADE80"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 50.5L17.2 44.5L24 43.5"
        stroke="#168653"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sustainability leaf */}
      <path
        d="M47 13C51.5 13 54 16 53.5 20.5C49 21 46.5 18 47 13Z"
        fill="#4ADE80"
      />
      {/* Serving cloche lid */}
      <path
        d="M22 27.5C22 22.8 26.5 19.5 32 19.5C37.5 19.5 42 22.8 42 27.5H22Z"
        fill="#DDF3E5"
      />
      <circle cx="32" cy="17.5" r="2" fill="#DDF3E5" />
      {/* Food donation crate with heart */}
      <rect
        x="23"
        y="30.5"
        width="18"
        height="12.5"
        rx="2.5"
        fill="#168653"
        stroke="#DDF3E5"
        strokeWidth="1.5"
      />
      <path
        d="M32 39.8C32 39.8 28.4 37.4 28.4 35.1C28.4 34 29.3 33.2 30.3 33.2C31.1 33.2 31.7 33.6 32 34.2C32.3 33.6 32.9 33.2 33.7 33.2C34.7 33.2 35.6 34 35.6 35.1C35.6 37.4 32 39.8 32 39.8Z"
        fill="#DDF3E5"
      />
    </svg>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex items-center ${className}`}>{emblem}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      {emblem}
      <span className="flex flex-col text-left leading-tight">
        <span
          className={`font-display font-bold tracking-tight ${
            variant === 'full' ? 'text-2xl' : 'text-lg'
          } ${titleColor}`}
        >
          RePlate
        </span>
        {variant === 'full' && (
          <span className={`text-xs font-medium mt-0.5 ${taglineColor}`}>
            Rescue Food. Redistribute Hope.
          </span>
        )}
      </span>
    </span>
  );
}
