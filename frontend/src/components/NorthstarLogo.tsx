import { Link } from 'react-router-dom';

interface NorthstarLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  to?: string;
}

export function NorthstarLogo({
  size = 'md',
  showSubtitle = false,
  to = '/',
}: NorthstarLogoProps) {
  const iconBox =
    size === 'sm' ? 'h-7 w-7 rounded-lg' : size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-8 w-8 rounded-lg';
  const titleSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]';

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${iconBox} inline-flex items-center justify-center bg-brand-700 text-white shadow-soft shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={size === 'lg' ? 'h-6 w-6' : 'h-[18px] w-[18px]'} fill="none">
          <path
            d="M12 2.5L14.5 9.5L21.5 12L14.5 14.5L12 21.5L9.5 14.5L2.5 12L9.5 9.5L12 2.5Z"
            fill="currentColor"
          />
          <circle cx="12" cy="12" r="1.6" fill="#1D4ED8" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${titleSize} font-bold tracking-[0.04em] text-ink-900`}>
          NORTHSTAR
        </span>
        {showSubtitle && (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-500">
            Secure Account Portal
          </span>
        )}
      </span>
    </span>
  );

  if (!to) return content;
  return (
    <Link to={to} className="inline-flex items-center rounded-md focus-visible:outline-offset-4">
      {content}
    </Link>
  );
}
