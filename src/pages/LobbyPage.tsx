import { Check, CheckCircle2, Copy, Database, Play, Users, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { IPL_FRANCHISES } from '../../shared/franchises';
import { POOL_PRESET_META } from '../../shared/players';
import type { Participant, Player, PlayerPoolPreset, RoomState } from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';
import { PlayerDatabaseView } from '../components/PlayerDatabaseView';
import type { WsConnectionStatus } from '../lib/wsClient';

interface LobbyPageProps {
  room: RoomState;
  me: Participant;
  wsStatus: WsConnectionStatus;
  onToggleReady: () => void;
  onStartAuction: () => void;
  onUpdateTeam: (code: string, name: string, primary: string, secondary: string) => void;
  onPoolMutation: (
    action: 'add' | 'edit' | 'remove' | 'import' | 'preset',
    payload: { player?: Player; playerId?: string; players?: Player[]; preset?: PlayerPoolPreset }
  ) => Promise<void>;
}

export function LobbyPage({
  room,
  me,
  wsStatus,
  onToggleReady,
  onStartAuction,
  onUpdateTeam,
  onPoolMutation,
}: LobbyPageProps) {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [activeTab, setActiveTab] = useState<'lobby' | 'pool'>('lobby');
  const [switchingTeam, setSwitchingTeam] = useState(false);

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`;
  const takenCodes = new Set(
    room.participants.filter((p) => p.participantId !== me.participantId).map((p) => p.teamCode.toUpperCase())
  );

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Room Header Bar */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="font-mono-num font-bold text-amber-400 text-sm">{room.roomCode}</span>
            <span aria-hidden="true">·</span>
            <span>{room.settings.format}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              {wsStatus === 'connected' ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-medium">Live Sync Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-400 font-medium">{wsStatus}</span>
                </>
              )}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            {room.settings.roomName}
          </h1>
          <p className="text-xs text-slate-400">
            Host: {room.adminName} · Purse ₹{room.settings.startingPurseCr} Cr · Timer {room.settings.timerSeconds}s
            {room.settings.antiSnipingEnabled ? ' (+3s Anti-Snipe)' : ''} · Max Squad {room.settings.maxSquadSize} · Max Overseas {room.settings.maxOverseas} · {room.settings.rtmCardsPerTeam} RTM Cards/Team
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy(room.roomCode, 'code')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#070B14] hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono-num font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            {copiedType === 'code' ? 'Code Copied' : `Copy ${room.roomCode}`}
          </button>

          <button
            type="button"
            onClick={() => handleCopy(inviteUrl, 'link')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#070B14] hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            {copiedType === 'link' ? 'Invite Link Copied' : 'Copy Invite Link'}
          </button>

          {me.isAdmin ? (
            <button
              type="button"
              onClick={onStartAuction}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              Start Live Auction
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleReady}
              className={`inline-flex items-center gap-2 px-5 py-2.5 font-semibold text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                me.isReady
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {me.isReady ? 'Ready (Click to Cancel)' : 'Mark Ready'}
            </button>
          )}
        </div>
      </div>

      {/* Lobby vs Player Pool Manager Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('lobby')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'lobby'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          Participants & Rules ({room.participants.length}/{room.settings.maxParticipants})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pool')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'pool'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-white'
          }`}
        >
          <Database className="w-4 h-4" />
          Auction Player Pool ({room.playerPool.length})
        </button>
      </div>

      {activeTab === 'lobby' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Participants Table */}
          <div className="lg:col-span-8 bg-[#0E1626] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Joined Franchises</h2>
              <button
                type="button"
                onClick={() => setSwitchingTeam((v) => !v)}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                {switchingTeam ? 'Close Team Switcher' : 'Switch My Team'}
              </button>
            </div>

            {switchingTeam && (
              <div className="p-4 bg-[#070B14] border-b border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {IPL_FRANCHISES.map((fr) => {
                  const taken = !room.settings.allowDuplicateTeams && takenCodes.has(fr.code);
                  return (
                    <button
                      key={fr.code}
                      type="button"
                      disabled={taken}
                      onClick={() => {
                        onUpdateTeam(fr.code, fr.name, fr.primaryColor, fr.secondaryColor);
                        setSwitchingTeam(false);
                      }}
                      className={`p-2 rounded-lg border text-xs flex items-center gap-2 ${
                        taken
                          ? 'border-slate-800 opacity-40 cursor-not-allowed'
                          : 'border-slate-700 hover:border-amber-400 cursor-pointer bg-[#0E1626]'
                      }`}
                    >
                      <FranchiseBadge
                        code={fr.code}
                        primaryColor={fr.primaryColor}
                        secondaryColor={fr.secondaryColor}
                        size="sm"
                      />
                      <span className="truncate font-semibold text-slate-200">{fr.code}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="divide-y divide-slate-800/80">
              {room.participants.map((p) => (
                <div
                  key={p.participantId}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <FranchiseBadge
                      code={p.teamCode}
                      primaryColor={p.primaryColor}
                      secondaryColor={p.secondaryColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {p.teamName}
                        {p.participantId === me.participantId && (
                          <span className="ml-2 text-xs text-amber-400 font-normal">(You)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.displayName}
                        {p.isAdmin ? ' · Administrator' : ' · Participant'}
                        {p.isBot ? ' · Simulated' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 text-xs">
                    <div className="text-right">
                      <div className="font-mono-num font-semibold text-white">
                        ₹{p.startingPurseCr.toFixed(2)} Cr
                      </div>
                      <div className="text-slate-400">
                        Purse · <span className="text-blue-300 font-mono-num">{p.rtmCardsRemaining} RTM</span>
                      </div>
                    </div>
                    <div className="text-right min-w-[90px]">
                      <div className={p.isConnected ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                        {p.isConnected ? 'Connected' : 'Disconnected'}
                      </div>
                      <div className={p.isReady ? 'text-amber-400 font-medium' : 'text-slate-400'}>
                        {p.isReady ? 'Ready' : 'Waiting'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Room Rules Overview */}
          <div className="lg:col-span-4 bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white pb-2 border-b border-slate-800">
              Configured Auction Rules
            </h2>
            <dl className="divide-y divide-slate-800/70 text-sm">
              {[
                ['Starting Purse', `₹${room.settings.startingPurseCr.toFixed(2)} Cr`],
                ['Standard Bid Increment', `₹${room.settings.minIncrementCr.toFixed(2)} Cr (fixed step)`],
                ['RTM Cards', `${room.settings.rtmCardsPerTeam} per team`],
                ['Bidding Timer', `${room.settings.timerSeconds} seconds`],
                [
                  'Anti-Sniping',
                  room.settings.antiSnipingEnabled
                    ? `Enabled (+${room.settings.antiSnipingExtendSec}s in final ${room.settings.antiSnipingThresholdSec}s)`
                    : 'Disabled',
                ],
                ['Squad Size Limit', `${room.settings.minSquadSize} min / ${room.settings.maxSquadSize} max`],
                ['Overseas Limit', `${room.settings.maxOverseas} players max`],
                ['Auction Set Order', 'Marquee Batters (Capped) → Uncapped Bowlers'],
                [
                  'Finalization Timer',
                  `${Math.round(room.settings.finalizationSeconds / 60)} min (auto-starts after all players)`,
                ],
                ['Duplicate Franchises', room.settings.allowDuplicateTeams ? 'Allowed' : 'Prevented'],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-400 text-xs">{k}</dt>
                  <dd className="font-mono-num text-xs font-semibold text-slate-100 text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {me.isAdmin && (
            <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-white">Predefined Pool Presets:</span> Switch the pool before starting, or import CSV/JSON & add custom players below.
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(POOL_PRESET_META) as PlayerPoolPreset[]).map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => onPoolMutation('preset', { preset: presetKey })}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      room.settings.poolPreset === presetKey
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#070B14] border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {POOL_PRESET_META[presetKey].count} Players
                  </button>
                ))}
              </div>
            </div>
          )}

          <PlayerDatabaseView
            players={room.playerPool}
            editable={me.isAdmin}
            onAddPlayer={(player) => onPoolMutation('add', { player })}
            onEditPlayer={(player) => onPoolMutation('edit', { player })}
            onRemovePlayer={(playerId) => onPoolMutation('remove', { playerId })}
            onImportPlayers={(players) => onPoolMutation('import', { players })}
          />
        </div>
      )}
    </div>
  );
}
