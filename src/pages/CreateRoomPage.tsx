import { ArrowRight, Lock, Shield, Sliders } from 'lucide-react';
import { useState } from 'react';
import { CUSTOM_TEAM_PALETTES, IPL_FRANCHISES } from '../../shared/franchises';
import { POOL_PRESET_META } from '../../shared/players';
import type {
  AuctionFormat,
  PlayerOrderMode,
  PlayerPoolPreset,
} from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';

const TIMER_PRESETS = [5, 8, 10, 12, 15, 20, 30];

export interface CreateRoomFormValues {
  roomName: string;
  adminDisplayName: string;
  format: AuctionFormat;
  poolPreset: PlayerPoolPreset;
  startingPurseCr: number;
  minIncrementCr: number;
  timerSeconds: number;
  antiSnipingEnabled: boolean;
  maxSquadSize: number;
  minSquadSize: number;
  maxOverseas: number;
  maxParticipants: number;
  finalizationSeconds: number;
  allowDuplicateTeams: boolean;
  playerOrderMode: PlayerOrderMode;
  password: string;
  teamCode: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
}

interface CreateRoomPageProps {
  defaultDisplayName: string;
  loading: boolean;
  error: string | null;
  onSubmit: (values: CreateRoomFormValues) => Promise<void>;
}

export function CreateRoomPage({
  defaultDisplayName,
  loading,
  error,
  onSubmit,
}: CreateRoomPageProps) {
  const [roomName, setRoomName] = useState('Friday Night IPL Mega Auction');
  const [adminDisplayName, setAdminDisplayName] = useState(defaultDisplayName || '');
  const [format, setFormat] = useState<AuctionFormat>('Mega Auction');
  const [poolPreset, setPoolPreset] = useState<PlayerPoolPreset>('full_319');
  const [startingPurseCr, setStartingPurseCr] = useState(120);
  const [minIncrementCr, setMinIncrementCr] = useState(0.25);
  const [timerSeconds, setTimerSeconds] = useState(12);
  const [customTimer, setCustomTimer] = useState('');
  const [antiSnipingEnabled, setAntiSnipingEnabled] = useState(true);
  const [maxSquadSize, setMaxSquadSize] = useState(25);
  const [minSquadSize, setMinSquadSize] = useState(18);
  const [maxOverseas, setMaxOverseas] = useState(8);
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [finalizationMinutes, setFinalizationMinutes] = useState(5);
  const [allowDuplicateTeams, setAllowDuplicateTeams] = useState(false);
  const [playerOrderMode, setPlayerOrderMode] = useState<PlayerOrderMode>('sets_ordered');
  const [password, setPassword] = useState('');

  // Franchise vs custom
  const [useCustomTeam, setUseCustomTeam] = useState(false);
  const [selectedFranchiseCode, setSelectedFranchiseCode] = useState(IPL_FRANCHISES[1].code);
  const [customTeamName, setCustomTeamName] = useState('Deccan Chargers XI');
  const [customTeamCode, setCustomTeamCode] = useState('DCX');
  const [customPaletteIdx, setCustomPaletteIdx] = useState(0);

  const activeTimer = customTimer.trim()
    ? Math.max(5, Math.min(120, Math.round(Number(customTimer) || 12)))
    : timerSeconds;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const franchise =
      IPL_FRANCHISES.find((f) => f.code === selectedFranchiseCode) ?? IPL_FRANCHISES[0];
    const palette = CUSTOM_TEAM_PALETTES[customPaletteIdx] ?? CUSTOM_TEAM_PALETTES[0];

    await onSubmit({
      roomName,
      adminDisplayName: adminDisplayName.trim() || 'Auction Host',
      format,
      poolPreset,
      startingPurseCr,
      minIncrementCr,
      timerSeconds: activeTimer,
      antiSnipingEnabled,
      maxSquadSize,
      minSquadSize: Math.min(minSquadSize, maxSquadSize),
      maxOverseas,
      maxParticipants,
      finalizationSeconds: finalizationMinutes * 60,
      allowDuplicateTeams,
      playerOrderMode,
      password,
      teamCode: useCustomTeam ? customTeamCode.toUpperCase().slice(0, 6) || 'FX' : franchise.code,
      teamName: useCustomTeam ? customTeamName.trim() || 'Custom Franchise' : franchise.name,
      primaryColor: useCustomTeam ? palette.primary : franchise.primaryColor,
      secondaryColor: useCustomTeam ? palette.secondary : franchise.secondaryColor,
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-amber-400">Room Administrator Setup</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
          Create Private Auction Room
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Configure purse rules, countdown timers, anti-sniping protection, and squad constraints. You will receive a shareable room code and invitation link immediately.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-sm text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Columns: Room & Auction Rules */}
        <div className="lg:col-span-7 space-y-6 bg-[#0E1626] border border-slate-800 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-white font-semibold pb-3 border-b border-slate-800">
            <Sliders className="w-4 h-4 text-amber-400" />
            <span>Room Identity & Rules</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Room Name</label>
              <input
                required
                minLength={2}
                maxLength={80}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Weekend IPL Mega Auction"
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Administrator Display Name
              </label>
              <input
                required
                maxLength={60}
                value={adminDisplayName}
                onChange={(e) => setAdminDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Auction Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as AuctionFormat)}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              >
                <option value="Mega Auction">Mega Auction</option>
                <option value="Mini Auction">Mini Auction</option>
                <option value="Express Clash">Express Clash</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Player Pool</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(Object.keys(POOL_PRESET_META) as PlayerPoolPreset[]).map((key) => {
                  const meta = POOL_PRESET_META[key];
                  const active = poolPreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPoolPreset(key)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-950/50 border-blue-500 text-white'
                          : 'bg-[#070B14] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-mono-num text-sm font-bold text-amber-400">
                        {meta.count} Players
                      </div>
                      <div className="text-xs font-semibold mt-0.5 truncate">{meta.label.split(' (')[0]}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Starting Purse (₹ Crore)
              </label>
              <input
                type="number"
                min={20}
                max={500}
                step={5}
                value={startingPurseCr}
                onChange={(e) => setStartingPurseCr(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Standard Bid Increment (₹ Crore)
              </label>
              <select
                value={minIncrementCr}
                onChange={(e) => setMinIncrementCr(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              >
                <option value={0.1}>₹0.10 Cr per bid</option>
                <option value={0.2}>₹0.20 Cr per bid</option>
                <option value={0.25}>₹0.25 Cr per bid (Default)</option>
                <option value={0.5}>₹0.50 Cr per bid</option>
                <option value={1.0}>₹1.00 Cr per bid</option>
              </select>
            </div>
          </div>

          {/* Bidding Timer Presets + Custom */}
          <div className="space-y-2.5 pt-2">
            <label className="block text-xs font-medium text-slate-300">
              Bidding Timer (Seconds) — Active: <span className="font-mono-num text-amber-400 font-semibold">{activeTimer}s</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {TIMER_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setTimerSeconds(sec);
                    setCustomTimer('');
                  }}
                  className={`px-3 py-1.5 text-xs font-mono-num font-semibold rounded-lg border transition-colors cursor-pointer ${
                    !customTimer && timerSeconds === sec
                      ? 'bg-amber-400 text-slate-950 border-amber-400'
                      : 'bg-[#070B14] text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <input
                type="number"
                min={5}
                max={120}
                placeholder="Custom (s)"
                value={customTimer}
                onChange={(e) => setCustomTimer(e.target.value)}
                className="w-28 px-2.5 py-1.5 bg-[#070B14] border border-slate-700 rounded-lg text-xs text-white font-mono-num placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Squad Limits */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Squad</label>
              <input
                type="number"
                min={11}
                max={30}
                value={maxSquadSize}
                onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Min (AI Fill)</label>
              <input
                type="number"
                min={11}
                max={25}
                value={minSquadSize}
                onChange={(e) => setMinSquadSize(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Overseas</label>
              <input
                type="number"
                min={0}
                max={12}
                value={maxOverseas}
                onChange={(e) => setMaxOverseas(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Teams</label>
              <input
                type="number"
                min={2}
                max={12}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Player Presentation Order
              </label>
              <select
                value={playerOrderMode}
                onChange={(e) => setPlayerOrderMode(e.target.value as PlayerOrderMode)}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
              >
                <option value="sets_ordered">Ordered by Set (Marquee → Bowlers)</option>
                <option value="sets_randomized">Sets Ordered, Randomized Within Set</option>
                <option value="fully_randomized">Fully Randomized Pool</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Finalization Window (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={15}
                value={finalizationMinutes}
                onChange={(e) => setFinalizationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
              />
            </div>
          </div>

          {/* Toggles + Optional Password */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-200">Anti-Sniping Rule (+3s)</div>
                <div className="text-xs text-slate-400">
                  Extend timer by 3 seconds when a valid bid arrives during the final 3 seconds.
                </div>
              </div>
              <input
                type="checkbox"
                checked={antiSnipingEnabled}
                onChange={(e) => setAntiSnipingEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-200">Allow Duplicate Franchises</div>
                <div className="text-xs text-slate-400">
                  Disabled by default so each participant controls a distinct franchise.
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowDuplicateTeams}
                onChange={(e) => setAllowDuplicateTeams(e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>

            <div className="pt-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                Optional Room Password (Hashed on Server)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank for open invite code entry"
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Franchise Picker & Launch CTA */}
        <div className="lg:col-span-5 space-y-6 bg-[#0E1626] border border-slate-800 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-white font-semibold">
              <Shield className="w-4 h-4 text-blue-400" />
              <span>Your Franchise</span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setUseCustomTeam(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  !useCustomTeam ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                IPL Teams
              </button>
              <button
                type="button"
                onClick={() => setUseCustomTeam(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  useCustomTeam ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {!useCustomTeam ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {IPL_FRANCHISES.map((fr) => {
                const selected = selectedFranchiseCode === fr.code;
                return (
                  <button
                    key={fr.code}
                    type="button"
                    onClick={() => setSelectedFranchiseCode(fr.code)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-950/50 border-amber-400 text-white'
                        : 'bg-[#070B14] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <FranchiseBadge
                      code={fr.code}
                      primaryColor={fr.primaryColor}
                      secondaryColor={fr.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{fr.shortName}</div>
                      <div className="text-[11px] text-slate-400 font-mono-num">{fr.code}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Custom Fantasy Team Name
                </label>
                <input
                  required
                  value={customTeamName}
                  onChange={(e) => setCustomTeamName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Short Code (2–5 chars)
                </label>
                <input
                  required
                  maxLength={5}
                  value={customTeamCode}
                  onChange={(e) => setCustomTeamCode(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Team Colors</label>
                <div className="grid grid-cols-3 gap-2">
                  {CUSTOM_TEAM_PALETTES.map((pal, i) => (
                    <button
                      key={pal.label}
                      type="button"
                      onClick={() => setCustomPaletteIdx(i)}
                      className={`p-2 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                        customPaletteIdx === i
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-slate-800 bg-[#070B14] text-slate-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span className="truncate">{pal.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Purse / Timer / Overseas / RTM</span>
              <span className="font-mono-num text-slate-200">
                ₹{startingPurseCr} Cr · {activeTimer}s · {maxOverseas} OS · 2 RTM
              </span>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {loading ? 'Creating Room...' : 'Create Auction Room'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
