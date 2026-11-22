import { Download, Edit3, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { Player, PlayerCategory, PlayerRole } from '../../shared/types';
import { formatCr, parseImportedPlayers } from '../lib/format';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerDatabaseViewProps {
  players: Player[];
  editable?: boolean;
  onAddPlayer?: (player: Player) => Promise<void> | void;
  onEditPlayer?: (player: Player) => Promise<void> | void;
  onRemovePlayer?: (playerId: string) => Promise<void> | void;
  onImportPlayers?: (players: Player[]) => Promise<void> | void;
}

const ROLES: Array<'All' | PlayerRole> = [
  'All',
  'Batter',
  'Wicketkeeper Batter',
  'All-Rounder',
  'Bowler',
];

const CATEGORIES: Array<'All' | PlayerCategory> = [
  'All',
  'Marquee Player',
  'Capped Indian',
  'Uncapped Indian',
  'Capped Overseas',
  'Uncapped Overseas',
];

export function PlayerDatabaseView({
  players,
  editable = false,
  onAddPlayer,
  onEditPlayer,
  onRemovePlayer,
  onImportPlayers,
}: PlayerDatabaseViewProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | PlayerRole>('All');
  const [catFilter, setCatFilter] = useState<'All' | PlayerCategory>('All');
  const [originFilter, setOriginFilter] = useState<'All' | 'Indian' | 'Overseas'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form fields for add/edit modal
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('India');
  const [role, setRole] = useState<PlayerRole>('Batter');
  const [category, setCategory] = useState<PlayerCategory>('Capped Indian');
  const [battingStyle, setBattingStyle] = useState('Right-hand bat');
  const [bowlingStyle, setBowlingStyle] = useState('Right-arm medium');
  const [basePriceCr, setBasePriceCr] = useState('1.0');
  const [previousTeam, setPreviousTeam] = useState('—');
  const [performanceRating, setPerformanceRating] = useState('84');
  const [imageUrl, setImageUrl] = useState('');
  const [imageLicense, setImageLicense] = useState('Wikimedia Commons CC BY-SA 4.0');
  const [imageAttribution, setImageAttribution] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (roleFilter !== 'All' && p.role !== roleFilter) return false;
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (originFilter === 'Indian' && p.isOverseas) return false;
      if (originFilter === 'Overseas' && !p.isOverseas) return false;
      if (
        q &&
        !p.fullName.toLowerCase().includes(q) &&
        !p.country.toLowerCase().includes(q) &&
        !p.previousTeam.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [players, search, roleFilter, catFilter, originFilter]);

  const openAddModal = () => {
    setEditingPlayer(null);
    setFullName('');
    setCountry('India');
    setRole('Batter');
    setCategory('Capped Indian');
    setBattingStyle('Right-hand bat');
    setBowlingStyle('Right-arm medium');
    setBasePriceCr('1.0');
    setPreviousTeam('—');
    setPerformanceRating('84');
    setImageUrl('');
    setImageLicense('Copyright-safe monogram card');
    setImageAttribution('');
    setModalOpen(true);
  };

  const openEditModal = (p: Player) => {
    setEditingPlayer(p);
    setFullName(p.fullName);
    setCountry(p.country);
    setRole(p.role);
    setCategory(p.category);
    setBattingStyle(p.battingStyle);
    setBowlingStyle(p.bowlingStyle);
    setBasePriceCr(String(p.basePriceCr));
    setPreviousTeam(p.previousTeam);
    setPerformanceRating(String(p.performanceRating));
    setImageUrl(p.imageUrl ?? '');
    setImageLicense(p.imageLicense);
    setImageAttribution(p.imageAttribution);
    setModalOpen(true);
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const isOverseas = country.trim().toLowerCase() !== 'india';
    const parsedBase = Math.max(0.2, Math.min(5, Number(basePriceCr) || 0.5));
    const parsedRating = Math.max(65, Math.min(97, Math.round(Number(performanceRating) || 82)));
    const safeUrl = /^https:\/\//i.test(imageUrl.trim()) ? imageUrl.trim() : null;

    const roundSet =
      category === 'Marquee Player'
        ? 'Marquee'
        : role === 'Batter'
          ? 'Batters'
          : role === 'Wicketkeeper Batter'
            ? 'Wicketkeepers'
            : role === 'All-Rounder'
              ? 'All-Rounders'
              : 'Bowlers';

    const payload: Player = editingPlayer
      ? {
          ...editingPlayer,
          fullName: fullName.trim(),
          country: country.trim() || 'India',
          nationality: country.trim() || 'India',
          isOverseas,
          role,
          category,
          battingStyle: battingStyle.trim() || 'Right-hand bat',
          bowlingStyle: bowlingStyle.trim() || 'None',
          basePriceCr: parsedBase,
          previousTeam: previousTeam.trim() || '—',
          performanceRating: parsedRating,
          imageUrl: safeUrl,
          imageSourceType: safeUrl ? 'wikimedia_cc' : 'generated_initials_card',
          imageLicense: imageLicense.trim() || 'Copyright-safe monogram card',
          imageAttribution: imageAttribution.trim() || 'IPL Auction Simulator',
          roundSet,
        }
      : {
          id: `custom_${Date.now()}`,
          fullName: fullName.trim(),
          country: country.trim() || 'India',
          nationality: country.trim() || 'India',
          isOverseas,
          role,
          category,
          battingStyle: battingStyle.trim() || 'Right-hand bat',
          bowlingStyle: bowlingStyle.trim() || 'None',
          basePriceCr: parsedBase,
          previousTeam: previousTeam.trim() || '—',
          previousPriceCr: null,
          iplExperienceSeasons: 2,
          performanceRating: parsedRating,
          availabilityStatus: 'Available',
          battingStats: { matches: 20, runs: 380, average: 27.5, strikeRate: 136.0, fifties: 2, hundreds: 0 },
          bowlingStats: { matches: 20, wickets: role === 'Bowler' ? 24 : 4, economy: 8.3, average: 28.5, bestFigures: '—' },
          statsLabel: 'Custom User Entry',
          imageUrl: safeUrl,
          imageSourceType: safeUrl ? 'wikimedia_cc' : 'generated_initials_card',
          imageLicense: imageLicense.trim() || 'Copyright-safe monogram card',
          imageAttribution: imageAttribution.trim() || 'Custom Pool Entry',
          roundSet,
          status: 'upcoming',
        };

    if (editingPlayer && onEditPlayer) {
      await onEditPlayer(payload);
    } else if (onAddPlayer) {
      await onAddPlayer(payload);
    }
    setModalOpen(false);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedPlayers(text, file.name);
      if (onImportPlayers) {
        await onImportPlayers(imported);
      }
      setImportSuccess(`Imported ${imported.length} players from ${file.name}.`);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadSampleTemplate = () => {
    const csv = [
      'fullName,country,role,category,battingStyle,bowlingStyle,basePriceCr,previousTeam,performanceRating',
      'Surya Test Batter,India,Batter,Uncapped Indian,Left-hand bat,None,0.5,MI,82',
      'Liam Sample Pacer,England,Bowler,Capped Overseas,Right-hand bat,Right-arm fast,1.5,RCB,86',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ipl_players_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0E1626] border border-slate-800 rounded-xl p-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player, country, or previous team..."
              className="w-full pl-9 pr-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'All' | PlayerRole)}
            className="px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-blue-500"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                Role: {r}
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | PlayerCategory)}
            className="px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-blue-500"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-lg">
            {(['All', 'Indian', 'Overseas'] as const).map((origin) => (
              <button
                key={origin}
                type="button"
                onClick={() => setOriginFilter(origin)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  originFilter === origin
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {origin}
              </button>
            ))}
          </div>
        </div>

        {editable && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={downloadSampleTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#070B14] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV Template
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#152036] hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV / JSON
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Player
            </button>
          </div>
        )}
      </div>

      {importError && (
        <div className="px-4 py-3 bg-rose-950/50 border border-rose-800 rounded-lg text-sm text-rose-200">
          Import error: {importError}
        </div>
      )}
      {importSuccess && (
        <div className="px-4 py-3 bg-emerald-950/50 border border-emerald-800 rounded-lg text-sm text-emerald-200">
          {importSuccess}
        </div>
      )}

      {/* Results Summary Line (Zero-Pill Unboxed Metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div>
          Showing <span className="font-mono-num text-slate-200 font-semibold">{filtered.length}</span> of{' '}
          <span className="font-mono-num text-slate-200 font-semibold">{players.length}</span> players
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Stats labeled as Simulated / Sample Benchmark unless custom-entered</span>
        </div>
        <div>Copyright-safe monogram portraits with verified attribution support</div>
      </div>

      {/* Responsive Data Grid */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 bg-[#0A101D]">
                <th className="py-3 px-4">Player</th>
                <th className="py-3 px-4">Role & Styles</th>
                <th className="py-3 px-4">Category & Origin</th>
                <th className="py-3 px-4 text-right">Base Price</th>
                <th className="py-3 px-4 text-right">Sample Runs / SR</th>
                <th className="py-3 px-4 text-right">Sample Wkts / Econ</th>
                <th className="py-3 px-4 text-right">Index</th>
                {editable && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={editable ? 8 : 7} className="py-10 text-center text-slate-400">
                    No players match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar player={p} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{p.fullName}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {p.previousTeam !== '—' ? `Prev: ${p.previousTeam}` : 'Pool Entry'}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{p.iplExperienceSeasons} seasons</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-100 font-medium">{p.role}</div>
                      <div className="text-xs text-slate-400">
                        {p.battingStyle}
                        {p.bowlingStyle !== 'None' ? ` / ${p.bowlingStyle}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200">{p.category}</div>
                      <div className="text-xs text-slate-400">
                        {p.country} · {p.isOverseas ? 'Overseas' : 'Indian'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-amber-400">
                      {formatCr(p.basePriceCr)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-300 text-xs">
                      {p.battingStats.runs} · SR {p.battingStats.strikeRate.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-300 text-xs">
                      {p.bowlingStats.wickets > 0
                        ? `${p.bowlingStats.wickets} · Ec ${p.bowlingStats.economy.toFixed(1)}`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-blue-400">
                      {p.performanceRating}
                    </td>
                    {editable && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={`Edit ${p.fullName}`}
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/70 rounded-md cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemovePlayer?.(p.id)}
                            aria-label={`Remove ${p.fullName}`}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/60 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Player Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0E1626] border border-slate-700 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                {editingPlayer ? 'Edit Player Details' : 'Add Custom Player'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlayer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Country</label>
                  <input
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as PlayerRole)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  >
                    {ROLES.filter((r) => r !== 'All').map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PlayerCategory)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Batting Style</label>
                  <input
                    value={battingStyle}
                    onChange={(e) => setBattingStyle(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Bowling Style</label>
                  <input
                    value={bowlingStyle}
                    onChange={(e) => setBowlingStyle(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Base Price (Cr)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.2"
                    max="5"
                    value={basePriceCr}
                    onChange={(e) => setBasePriceCr(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Benchmark Rating (65–97)
                  </label>
                  <input
                    type="number"
                    min="65"
                    max="97"
                    value={performanceRating}
                    onChange={(e) => setPerformanceRating(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Previous Team</label>
                  <input
                    value={previousTeam}
                    onChange={(e) => setPreviousTeam(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Permitted Image URL (HTTPS, Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://upload.wikimedia.org/..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Image License</label>
                  <input
                    value={imageLicense}
                    onChange={(e) => setImageLicense(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Image Attribution</label>
                  <input
                    value={imageAttribution}
                    onChange={(e) => setImageAttribution(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                >
                  {editingPlayer ? 'Save Changes' : 'Add to Pool'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
