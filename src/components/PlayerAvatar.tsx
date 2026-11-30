import { Flame, Shield, Target, Zap } from 'lucide-react';
import { useState } from 'react';
import { getPlayerPhotoUrl } from '../../shared/playerPhotos';
import type { Player, PlayerRole } from '../../shared/types';
import { getInitials } from '../lib/format';

interface PlayerAvatarProps {
  player: Pick<
    Player,
    'fullName' | 'role' | 'category' | 'country' | 'isOverseas' | 'imageUrl' | 'imageAttribution' | 'imageLicense'
  >;
  size?: 'sm' | 'md' | 'lg' | 'stage';
  showAttribution?: boolean;
}

export function RoleIcon({ role, className = 'w-4 h-4' }: { role: PlayerRole; className?: string }) {
  switch (role) {
    case 'Batter':
      return <Flame className={className} />;
    case 'Wicketkeeper Batter':
      return <Shield className={className} />;
    case 'All-Rounder':
      return <Zap className={className} />;
    case 'Bowler':
      return <Target className={className} />;
  }
}

export function PlayerAvatar({
  player,
  size = 'md',
  showAttribution = false,
}: PlayerAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [cardCropUrl, setCardCropUrl] = useState<string | null>(null);

  const resolvedUrl = player.imageUrl || getPlayerPhotoUrl(player.fullName);
  const imgFailed = Boolean(resolvedUrl && failedUrl === resolvedUrl);
  const hasValidImage = Boolean(resolvedUrl && !imgFailed);
  const isCardAsset = Boolean(resolvedUrl && cardCropUrl === resolvedUrl);

  const dims =
    size === 'sm'
      ? 'w-10 h-10 text-sm'
      : size === 'lg'
        ? 'w-24 h-24 text-3xl'
        : size === 'stage'
          ? 'w-28 h-28 sm:w-36 sm:h-36 text-4xl'
          : 'w-12 h-12 text-base';

  const roleGradient: Record<PlayerRole, string> = {
    Batter: 'from-amber-600/35 via-slate-900 to-slate-950 border-amber-500/40',
    'Wicketkeeper Batter': 'from-blue-600/35 via-slate-900 to-slate-950 border-blue-500/40',
    'All-Rounder': 'from-emerald-600/35 via-slate-900 to-slate-950 border-emerald-500/40',
    Bowler: 'from-rose-600/35 via-slate-900 to-slate-950 border-rose-500/40',
  };

  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div
        className={`${dims} relative rounded-xl overflow-hidden border bg-gradient-to-br ${
          hasValidImage ? 'border-slate-700/90 bg-[#050826]' : roleGradient[player.role]
        } flex flex-col items-center justify-center select-none shadow-lg`}
      >
        {hasValidImage ? (
          <img
            src={resolvedUrl!}
            alt={`${player.fullName} — ${player.role}`}
            loading={size === 'stage' ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              const img = e.currentTarget;
              const isSquareCard =
                img.naturalWidth >= 250 &&
                img.naturalWidth <= 350 &&
                Math.abs(img.naturalHeight - img.naturalWidth) <= 15;
              if (isSquareCard) {
                setCardCropUrl(resolvedUrl);
              }
            }}
            onError={() => setFailedUrl(resolvedUrl ?? null)}
            className={`w-full h-full object-cover object-top ${
              isCardAsset ? 'scale-[1.13] origin-top' : ''
            }`}
          />
        ) : (
          <>
            <span className="font-display font-bold tracking-wider text-white">
              {getInitials(player.fullName)}
            </span>
            {(size === 'lg' || size === 'stage') && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <RoleIcon role={player.role} className="w-3.5 h-3.5 text-amber-400" />
                <span>{player.country}</span>
              </div>
            )}
          </>
        )}
      </div>
      {showAttribution && hasValidImage && player.imageAttribution && !resolvedUrl?.startsWith('/assets/') && (
        <span
          className="text-[11px] text-slate-400 max-w-[180px] truncate"
          title={`${player.imageAttribution} — ${player.imageLicense}`}
        >
          {player.imageAttribution}
        </span>
      )}
    </div>
  );
}
