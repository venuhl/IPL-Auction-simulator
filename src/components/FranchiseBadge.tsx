interface FranchiseBadgeProps {
  code: string;
  primaryColor: string;
  secondaryColor?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function FranchiseBadge({
  code,
  primaryColor,
  secondaryColor = '#0F172A',
  size = 'md',
}: FranchiseBadgeProps) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-lg'
        : 'w-10 h-10 text-sm';

  return (
    <div
      className={`${dims} rounded-lg font-display font-bold tracking-wider flex items-center justify-center shrink-0 select-none border border-white/15`}
      style={{
        background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
        color: '#FFFFFF',
        textShadow: '0 1px 2px rgba(0,0,0,0.65)',
      }}
      aria-hidden="true"
    >
      {code.slice(0, 4).toUpperCase()}
    </div>
  );
}
