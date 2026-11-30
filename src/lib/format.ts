import { getPlayerPhotoUrl } from '../../shared/playerPhotos';
import { deriveRoundSet } from '../../shared/players';
import type { Player, PlayerCategory, PlayerRole, SquadPlayer } from '../../shared/types';

export function formatCr(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0.00 Cr';
  return `₹${num.toFixed(2)} Cr`;
}

export function formatCountdown(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  return `${(clamped / 1000).toFixed(1)}s`;
}

export function formatMmSs(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatTimeAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const VALID_ROLES: PlayerRole[] = ['Batter', 'Wicketkeeper Batter', 'All-Rounder', 'Bowler'];
const VALID_CATEGORIES: PlayerCategory[] = [
  'Marquee Player',
  'Capped Indian',
  'Uncapped Indian',
  'Capped Overseas',
  'Uncapped Overseas',
];

export function parseImportedPlayers(rawText: string, fileName: string): Player[] {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error('Imported file is empty.');

  const isJson = fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{');
  const rawRecords: Array<Record<string, unknown>> = [];

  if (isJson) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.players) ? parsed.players : [parsed];
    for (const item of list) {
      if (item && typeof item === 'object') {
        rawRecords.push(item as Record<string, unknown>);
      }
    }
  } else {
    // Simple RFC-friendly CSV parser
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('CSV must contain a header row and at least one player row.');
    }
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const rec: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        rec[h] = cols[idx] ?? '';
      });
      rawRecords.push(rec);
    }
  }

  if (rawRecords.length === 0) {
    throw new Error('No valid player records found in import.');
  }

  return rawRecords.slice(0, 100).map((r, idx): Player => {
    const fullName = String(r.fullName || r.name || r.Name || `Imported Player ${idx + 1}`).trim().slice(0, 80);
    const country = String(r.country || r.nationality || r.Country || 'India').trim().slice(0, 40);
    const isOverseas =
      typeof r.isOverseas === 'boolean'
        ? r.isOverseas
        : country.toLowerCase() !== 'india';
    const rawRole = String(r.role || r.Role || 'Batter').trim();
    const role: PlayerRole = VALID_ROLES.includes(rawRole as PlayerRole)
      ? (rawRole as PlayerRole)
      : rawRole.toLowerCase().includes('keep')
        ? 'Wicketkeeper Batter'
        : rawRole.toLowerCase().includes('all')
          ? 'All-Rounder'
          : rawRole.toLowerCase().includes('bowl')
            ? 'Bowler'
            : 'Batter';

    const rawCat = String(r.category || r.Category || '').trim();
    const category: PlayerCategory = VALID_CATEGORIES.includes(rawCat as PlayerCategory)
      ? (rawCat as PlayerCategory)
      : isOverseas
        ? 'Capped Overseas'
        : 'Capped Indian';

    const basePriceCr = Math.max(0.2, Math.min(5, Number(r.basePriceCr || r.basePrice || 0.5) || 0.5));
    const rating = Math.max(65, Math.min(97, Math.round(Number(r.performanceRating || r.rating || 80) || 80)));

    const roundSet = deriveRoundSet(category, role);

    return {
      id: `imp_${Date.now()}_${idx}`,
      fullName,
      country,
      nationality: country,
      isOverseas,
      category,
      role,
      battingStyle: String(r.battingStyle || 'Right-hand bat').slice(0, 40),
      bowlingStyle: String(r.bowlingStyle || 'Right-arm medium').slice(0, 40),
      basePriceCr,
      previousTeam: String(r.previousTeam || '—').slice(0, 30),
      previousPriceCr: r.previousPriceCr ? Number(r.previousPriceCr) : null,
      iplExperienceSeasons: Number(r.iplExperienceSeasons || 2) || 2,
      performanceRating: rating,
      availabilityStatus: 'Available',
      battingStats: {
        matches: Number(r.matches || 20) || 20,
        runs: Number(r.runs || 350) || 350,
        average: Number(r.battingAverage || 26.5) || 26.5,
        strikeRate: Number(r.strikeRate || 134.0) || 134.0,
        fifties: Number(r.fifties || 2) || 2,
        hundreds: Number(r.hundreds || 0) || 0,
      },
      bowlingStats: {
        matches: Number(r.matches || 20) || 20,
        wickets: Number(r.wickets || (role === 'Bowler' ? 24 : 5)) || 0,
        economy: Number(r.economy || 8.4) || 8.4,
        average: Number(r.bowlingAverage || 29.0) || 29.0,
        bestFigures: String(r.bestFigures || '—'),
      },
      statsLabel: 'Custom User Entry',
      imageUrl:
        typeof r.imageUrl === 'string' && /^(\/assets\/|https:\/\/)/i.test(r.imageUrl)
          ? r.imageUrl
          : getPlayerPhotoUrl(fullName),
      imageSourceType:
        (typeof r.imageUrl === 'string' && /^(\/assets\/|https:\/\/)/i.test(r.imageUrl)) ||
        Boolean(getPlayerPhotoUrl(fullName))
          ? 'official_permitted'
          : 'generated_initials_card',
      imageLicense: String(r.imageLicense || 'User-supplied / Copyright-safe monogram card'),
      imageAttribution: String(r.imageAttribution || 'Custom Pool Entry'),
      roundSet,
      status: 'upcoming',
    };
  });
}

export function exportSquadToCsv(teamName: string, squad: SquadPlayer[]): void {
  const headers = [
    'Player Name',
    'Role',
    'Category',
    'Country',
    'Overseas',
    'Batting Style',
    'Bowling Style',
    'Price (Cr)',
    'AI Completed',
  ];
  const rows = squad.map((s) => [
    `"${s.fullName.replace(/"/g, '""')}"`,
    `"${s.role}"`,
    `"${s.category}"`,
    `"${s.country}"`,
    s.isOverseas ? 'Yes' : 'No',
    `"${s.battingStyle}"`,
    `"${s.bowlingStyle}"`,
    s.purchasePriceCr.toFixed(2),
    s.isAiCompleted ? 'Yes' : 'No',
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${teamName.toLowerCase().replace(/\s+/g, '_')}_squad.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
