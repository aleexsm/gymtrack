import { cn } from '../lib/cn';

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center bg-accent', className)} style={{ width: size, height: size, borderRadius: size * 0.3 }} aria-hidden="true">
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 64 64" fill="#0D1400">
        <rect x="6" y="24" width="7" height="16" rx="2.5" />
        <rect x="14" y="18" width="8" height="28" rx="3" />
        <rect x="22" y="29.5" width="20" height="5" rx="2.5" />
        <rect x="42" y="18" width="8" height="28" rx="3" />
        <rect x="51" y="24" width="7" height="16" rx="2.5" />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark size={28} />
      <span className="text-[15px] font-extrabold tracking-[0.2em]">GYMTRACK</span>
    </span>
  );
}
