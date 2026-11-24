import {
  AlertCircle,
  Bell,
  Brain,
  CheckCircle2,
  FastForward,
  Flag,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Participant, RoomState } from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useAuctionAudio, useAuctionRoomAudioCues } from '../hooks/useAuctionAudio';
import { formatCountdown, formatCr, formatTimeAgo } from '../lib/format';
import type { WsConnectionStatus } from '../lib/wsClient';
import { SquadsView } from './SquadsView';

const STAGE_BACKDROP = '/src/assets/images/stage_gavel_backdrop_1795370693363.jpg';

interface LiveAuctionPageProps {
  room: RoomState;
  me: Participant;
  wsStatus: WsConnectionStatus;
  serverClockOffsetMs: number;
  liveAlert: { type: 'error' | 'outbid' | 'info'; message: string } | null;
  onDismissAlert: () => void;
  onPlaceBid: (amountCr: number) => void;
  onAdminPause: () => void;
  onAdminResume: () => void;
  onAdminSkip: () => void;
  onAdminNextNow: () => void;
  onAdminReintroduce: (playerId: string) => void;
  onAdminCorrection: (note: string, targetParticipantId?: string, deltaCr?: number) => void;
  onAdminEndAuction: () => void;
  onDemoFastForward: () => void;
}

export function LiveAuctionPage({
  room,
  me,
  wsStatus,
  serverClockOffsetMs,
  liveAlert,
  onDismissAlert,
  onPlaceBid,
  onAdminPause,
  onAdminResume,
  onAdminSkip,
  onAdminNextNow,
  onAdminReintroduce,
  onAdminCorrection,
  onAdminEndAuction,
  onDemoFastForward,
}: LiveAuctionPageProps) {
  const [subView, setSubView] = useState<'stage' | 'squads' | 'unsold'>('stage');
  const [nowMs, setNowMs] = useState(Date.now());
  const [customBid, setCustomBid] = useState('');

  // Admin correction modal
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionTarget, setCorrectionTarget] = useState('');
  const [correctionDelta, setCorrectionDelta] = useState('0');

  // Gemini Live Player Scout Insight
  const [scoutLoading, setScoutLoading] = useState(false);
  const [scoutError, setScoutError] = useState<string | null>(null);
  const [scoutData, setScoutData] = useState<{
    playerId: string;
    verdict: string;
    idealRole: string;
    fairValueRangeCr: string;
    biddingTip: string;
  } | null>(null);

  // Audio cues (Howler.js) & sound control popover
  const { playCue, isMuted, toggleMute, volume, setVolume } = useAuctionAudio();
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const audioMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!audioMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (audioMenuRef.current && !audioMenuRef.current.contains(event.target as Node)) {
        setAudioMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [audioMenuOpen]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  const currentPlayer = useMemo(() => {
    if (!room.currentPlayerId) return null;
    return room.playerPool.find((p) => p.id === room.currentPlayerId) ?? null;
  }, [room.playerPool, room.currentPlayerId]);

  const unsoldPlayers = useMemo(
    () => room.playerPool.filter((p) => p.status === 'unsold'),
    [room.playerPool]
  );

  const upcomingCount = useMemo(
    () => room.playerPool.filter((p) => p.status === 'upcoming').length,
    [room.playerPool]
  );

  // Accurate remaining countdown synced to server clock
  const adjustedNow = nowMs + serverClockOffsetMs;
  const remainingMs = room.isPaused
    ? room.pausedRemainingMs ?? room.settings.timerSeconds * 1000
    : room.timerEndsAt
      ? Math.max(0, room.timerEndsAt - adjustedNow)
      : 0;

  // Declaratively play gavel, 3s bell, bid, outbid, and anti-snipe audio cues
  useAuctionRoomAudioCues({ room, remainingMs, liveAlert, playCue });

  const isWarning = !room.isPaused && room.timerEndsAt !== null && remainingMs <= 3000 && remainingMs > 0;
  const antiSnipeRecent =
    room.antiSnipeTriggeredAt !== null && adjustedNow - room.antiSnipeTriggeredAt < 2800;

  // Bid eligibility checks (client UX mirror of server-authoritative rules)
  const hasBidYet = room.currentHighestBidderId !== null;
  const minNextBid = currentPlayer
    ? hasBidYet
      ? Math.round((room.currentBidCr + room.settings.minIncrementCr) * 100) / 100
      : currentPlayer.basePriceCr
    : 0;

  const isLeading = room.currentHighestBidderId === me.participantId;
  const squadFull = me.squad.length >= room.settings.maxSquadSize;
  const overseasFull =
    Boolean(currentPlayer?.isOverseas) && me.overseasCount >= room.settings.maxOverseas;
  const insufficientPurse = minNextBid > me.remainingPurseCr + 0.001;
  const timerExpired = !room.isPaused && room.timerEndsAt !== null && remainingMs <= 0;

  const bidDisabledReason = !currentPlayer
    ? 'Waiting for next player'
    : room.resolutionBanner
      ? 'Lot resolving...'
      : room.isPaused
        ? 'Auction paused by administrator'
        : timerExpired
          ? 'Timer expired'
          : isLeading
            ? 'You hold the highest bid'
            : squadFull
              ? `Squad full (${me.squad.length}/${room.settings.maxSquadSize})`
              : overseasFull
                ? `Overseas limit reached (${me.overseasCount}/${room.settings.maxOverseas})`
                : insufficientPurse
                  ? `Insufficient purse (${formatCr(me.remainingPurseCr)} left)`
                  : null;

  const canBid = bidDisabledReason === null;

  const handleQuickIncrement = (delta: number) => {
    if (!currentPlayer) return;
    const base = hasBidYet ? room.currentBidCr : currentPlayer.basePriceCr - delta;
    const next = Math.max(minNextBid, Math.round((base + delta) * 100) / 100);
    onPlaceBid(next);
  };

  const handleCustomBidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customBid);
    if (!Number.isFinite(val) || val <= 0) return;
    onPlaceBid(val);
    setCustomBid('');
  };

  const handleRequestScout = async () => {
    if (!currentPlayer) return;
    setScoutLoading(true);
    setScoutError(null);
    try {
      const res = await fetch('/api/ai/player-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: room.roomCode,
          participantId: me.participantId,
          playerId: currentPlayer.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch scout report.');
      setScoutData({ playerId: currentPlayer.id, ...data.insight });
    } catch (err: unknown) {
      setScoutError(err instanceof Error ? err.message : 'Unable to fetch scout report.');
    } finally {
      setScoutLoading(false);
    }
  };

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionNote.trim()) return;
    onAdminCorrection(
      correctionNote.trim(),
      correctionTarget || undefined,
      Number(correctionDelta) || 0
    );
    setCorrectionNote('');
    setCorrectionTarget('');
    setCorrectionDelta('0');
    setCorrectionOpen(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 space-y-3.5">
      {/* Compact Broadcast Top Strip */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-mono-num font-bold text-amber-400 text-sm">{room.roomCode}</span>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className="font-semibold text-white">{room.settings.roomName}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-blue-400 font-semibold">Set: {room.currentRoundSet}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-400 font-mono-num">
            Sold {room.summaryStats.totalSold} · Unsold {room.summaryStats.totalUnsold} · Left {upcomingCount}
          </span>
          {room.isDemo && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">Simulated Demo Mode</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setSubView('stage')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                subView === 'stage' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Live Stage
            </button>
            <button
              type="button"
              onClick={() => setSubView('squads')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                subView === 'squads' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              My Squad & Teams ({me.squad.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('unsold')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                subView === 'unsold' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Unsold ({unsoldPlayers.length})
            </button>
          </div>

          {/* Auction Audio Controls */}
          <div ref={audioMenuRef} className="relative flex items-center">
            <div className="flex items-center bg-[#070B14] border border-slate-800 rounded-lg p-1 gap-0.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute auction audio cues' : 'Mute auction audio cues'}
                title={isMuted ? 'Unmute auction audio' : 'Mute auction audio'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isMuted || volume === 0
                    ? 'text-slate-400 hover:text-white'
                    : 'text-amber-400 hover:bg-slate-800/80'
                }`}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{isMuted || volume === 0 ? 'Muted' : 'Sound'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAudioMenuOpen((prev) => !prev)}
                aria-label="Audio cue volume and sound test"
                title="Volume & test cues"
                className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
                  audioMenuOpen
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>

            {audioMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-[#0E1626] border border-slate-700 rounded-xl p-4 shadow-2xl z-30 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Auction Audio Cues</span>
                  <button
                    type="button"
                    onClick={() => setAudioMenuOpen(false)}
                    aria-label="Close audio settings"
                    className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="auction-audio-volume" className="text-slate-300">
                      Master Volume
                    </label>
                    <span className="font-mono-num text-amber-400 font-semibold">
                      {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
                    </span>
                  </div>
                  <input
                    id="auction-audio-volume"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={isMuted ? 0 : Math.round(volume * 100)}
                    onChange={(e) => setVolume(Number(e.target.value) / 100)}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-medium text-slate-400">Preview Broadcast Cues</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={isMuted || volume === 0}
                      onClick={() => playCue('sold')}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#070B14] hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-amber-300 border border-slate-700 rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Gavel className="w-3 h-3 shrink-0" />
                      Gavel
                    </button>
                    <button
                      type="button"
                      disabled={isMuted || volume === 0}
                      onClick={() => playCue('timerBell')}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#070B14] hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-rose-300 border border-slate-700 rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Bell className="w-3 h-3 shrink-0" />
                      3s Bell
                    </button>
                    <button
                      type="button"
                      disabled={isMuted || volume === 0}
                      onClick={() => playCue('bid')}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#070B14] hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-blue-300 border border-slate-700 rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      Bid
                    </button>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-400">
                  Plays gavel on sale, brass bell at 3 seconds, final ticks, bid chimes, outbid alerts, and anti-snipe cues.
                </p>
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs">
            {wsStatus === 'connected' ? (
              <Wifi className="w-4 h-4 text-emerald-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400" />
            )}
          </span>
        </div>
      </div>

      {/* Outbid / Validation Alert Banner */}
      {liveAlert && (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            liveAlert.type === 'outbid'
              ? 'bg-amber-950/60 border-amber-600/70 text-amber-100'
              : liveAlert.type === 'error'
                ? 'bg-rose-950/60 border-rose-700 text-rose-100'
                : 'bg-blue-950/60 border-blue-700 text-blue-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{liveAlert.message}</span>
          </div>
          <button
            type="button"
            onClick={onDismissAlert}
            className="p-1 hover:bg-white/10 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {subView === 'squads' ? (
        <SquadsView room={room} me={me} />
      ) : subView === 'unsold' ? (
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Unsold Players Pool</h2>
              <p className="text-xs text-slate-400">
                Only the room administrator can reintroduce unsold players into the Accelerated Round.
              </p>
            </div>
          </div>
          {unsoldPlayers.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No players have gone unsold yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {unsoldPlayers.map((pl) => (
                <div
                  key={pl.id}
                  className="p-4 bg-[#070B14] border border-slate-800 rounded-lg flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{pl.fullName}</div>
                    <div className="text-xs text-slate-400">
                      {pl.role} · {pl.country} · Base {formatCr(pl.basePriceCr)}
                    </div>
                  </div>
                  {me.isAdmin && (
                    <button
                      type="button"
                      onClick={() => onAdminReintroduce(pl.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reintroduce
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ===================== MAIN LIVE BROADCAST STAGE ===================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Center Stage + Integrated Bidding Console (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Hero Broadcast Player Card with Integrated Bidding Controls */}
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0E1626]">
              {/* Subtle Stage Backdrop */}
              <div className="absolute inset-0 pointer-events-none">
                <img
                  src={STAGE_BACKDROP}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/75 to-[#0B1220]/50" />
              </div>

              {/* Dramatic SOLD / UNSOLD Overlay */}
              {room.resolutionBanner && (
                <div className="absolute inset-0 z-20 bg-[#070B14]/90 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center animate-gavel">
                  {room.resolutionBanner.type === 'SOLD' ? (
                    <>
                      <div className="font-display text-6xl sm:text-7xl font-bold tracking-wider text-amber-400">
                        SOLD!
                      </div>
                      <div className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
                        {room.resolutionBanner.playerName}
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        <FranchiseBadge
                          code={room.resolutionBanner.teamCode || 'IPL'}
                          primaryColor={room.resolutionBanner.teamColor || '#EAB308'}
                          size="lg"
                        />
                        <div className="text-left">
                          <div className="text-lg font-semibold text-white">
                            {room.resolutionBanner.teamName}
                          </div>
                          <div className="font-mono-num text-2xl font-bold text-amber-400">
                            {formatCr(room.resolutionBanner.priceCr)}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-display text-6xl font-bold tracking-wider text-slate-400">
                        UNSOLD
                      </div>
                      <div className="mt-2 font-display text-3xl font-bold text-white">
                        {room.resolutionBanner.playerName}
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        Passed without an opening bid. Admin may reintroduce in the Accelerated Round.
                      </p>
                    </>
                  )}

                  {me.isAdmin && (
                    <button
                      type="button"
                      onClick={onAdminNextNow}
                      className="mt-6 px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 rounded-lg cursor-pointer"
                    >
                      Advance to Next Player Immediately
                    </button>
                  )}
                </div>
              )}

              {/* Active Player Content */}
              {currentPlayer ? (
                <div className="relative z-10 p-5 sm:p-6 space-y-4">
                  {/* Top Row: Player Info + Live Countdown Timer */}
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <PlayerAvatar player={currentPlayer} size="stage" showAttribution />
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-semibold text-amber-400">
                          {currentPlayer.category} · {currentPlayer.role}
                        </div>
                        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-none">
                          {currentPlayer.fullName}
                        </h1>
                        <div className="text-sm text-slate-300">
                          {currentPlayer.country} ({currentPlayer.isOverseas ? 'Overseas' : 'Indian'})
                          <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                          <span>{currentPlayer.battingStyle}</span>
                          {currentPlayer.bowlingStyle !== 'None' && (
                            <>
                              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                              <span>{currentPlayer.bowlingStyle}</span>
                            </>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          Previous Team: <span className="text-slate-200">{currentPlayer.previousTeam}</span>
                          {currentPlayer.previousPriceCr !== null && (
                            <span> ({formatCr(currentPlayer.previousPriceCr)})</span>
                          )}
                          <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                          <span>Base Price: <strong className="font-mono-num text-white">{formatCr(currentPlayer.basePriceCr)}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Giant Tabular Countdown Clock */}
                    <div
                      className={`shrink-0 w-full md:w-40 rounded-xl border px-4 py-3 text-center transition-colors ${
                        room.isPaused
                          ? 'bg-slate-900/90 border-slate-700'
                          : isWarning
                            ? 'bg-rose-950/80 border-rose-500'
                            : 'bg-[#070B14]/90 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400">
                        <Timer className="w-3.5 h-3.5" />
                        <span>
                          {room.isPaused
                            ? 'PAUSED'
                            : isWarning
                              ? 'FINAL SECONDS'
                              : 'BID TIMER'}
                        </span>
                      </div>
                      <div
                        className={`font-mono-num text-4xl font-bold mt-1 ${
                          room.isPaused
                            ? 'text-slate-300'
                            : isWarning
                              ? 'text-rose-400'
                              : 'text-white'
                        }`}
                      >
                        {formatCountdown(remainingMs)}
                      </div>
                      {antiSnipeRecent && (
                        <div className="text-[11px] font-semibold text-amber-400 mt-0.5">
                          Anti-Snipe +{room.settings.antiSnipingExtendSec}s
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Current Bid, Highest Bidder & Player Stats Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800/90">
                    <div className="bg-[#070B14]/85 border border-slate-800 rounded-xl p-3.5">
                      <div className="text-xs text-slate-400">
                        {hasBidYet ? 'Current Highest Bid' : 'Opening Base Price'}
                      </div>
                      <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-400 mt-1">
                        {formatCr(hasBidYet ? room.currentBidCr : currentPlayer.basePriceCr)}
                      </div>
                    </div>

                    <div className="bg-[#070B14]/85 border border-slate-800 rounded-xl p-3.5">
                      <div className="text-xs text-slate-400">Highest Bidder</div>
                      {hasBidYet ? (
                        <div className="mt-1">
                          <div className="text-base font-bold text-white truncate">
                            {room.currentHighestTeamName}
                          </div>
                          <div className="text-xs text-blue-400 truncate">
                            {room.currentHighestBidderName} ({room.currentHighestTeamCode})
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-slate-400 mt-1.5">
                          No bids placed yet
                        </div>
                      )}
                    </div>

                    <div className="bg-[#070B14]/85 border border-slate-800 rounded-xl p-3.5">
                      <div className="text-xs text-slate-400">
                        Sample Benchmark Stats
                      </div>
                      <div className="mt-1 font-mono-num text-xs text-slate-200 space-y-0.5">
                        <div>
                          Bat: {currentPlayer.battingStats.runs} runs · SR {currentPlayer.battingStats.strikeRate.toFixed(1)} · Avg {currentPlayer.battingStats.average.toFixed(1)}
                        </div>
                        <div>
                          Bowl: {currentPlayer.bowlingStats.wickets} wkts · Econ {currentPlayer.bowlingStats.economy > 0 ? currentPlayer.bowlingStats.economy.toFixed(1) : '—'} · Index {currentPlayer.performanceRating}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Direct Bidding Actions — Immediately Below Current Bid & Player Stats */}
                  <div className="space-y-3 pt-1">
                    {/* Primary Quick Bid (aligned under Opening Base Price) + Quick Increments */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <button
                        type="button"
                        disabled={!canBid}
                        onClick={() => onPlaceBid(minNextBid)}
                        className="sm:col-span-4 py-3 px-4 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-between gap-2 whitespace-nowrap"
                      >
                        <span className="inline-flex items-center gap-2 text-sm font-bold">
                          <Gavel className="w-4 h-4 shrink-0" />
                          <span>{hasBidYet ? 'Quick Bid' : 'Place Bid'}</span>
                        </span>
                        <span className="font-mono-num text-lg font-extrabold">
                          {formatCr(minNextBid)}
                        </span>
                      </button>

                      <div className="sm:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[0.25, 0.5, 1.0, 2.0].map((inc) => {
                          const target = hasBidYet
                            ? Math.round((room.currentBidCr + inc) * 100) / 100
                            : Math.max(minNextBid, Math.round((minNextBid + inc) * 100) / 100);
                          const disabled =
                            !canBid ||
                            target < minNextBid - 0.001 ||
                            target > me.remainingPurseCr + 0.001;
                          return (
                            <button
                              key={inc}
                              type="button"
                              disabled={disabled}
                              onClick={() => handleQuickIncrement(inc)}
                              className="py-2 px-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-[#070B14]/90 disabled:text-slate-600 disabled:border-slate-800 text-white font-semibold text-xs rounded-xl border border-blue-500/40 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              <span className="block font-mono-num text-sm">+₹{inc.toFixed(2)} Cr</span>
                              <span className="block text-[11px] opacity-80 font-mono-num">
                                → {formatCr(target)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Inline Franchise Purse Status + Custom Bid Bar */}
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2.5 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <FranchiseBadge
                          code={me.teamCode}
                          primaryColor={me.primaryColor}
                          secondaryColor={me.secondaryColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-white">{me.teamName}</span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="font-mono-num text-slate-300">
                              Purse <strong className="text-amber-400">{formatCr(me.remainingPurseCr)}</strong>
                            </span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="font-mono-num text-slate-400">
                              Squad {me.squad.length}/{room.settings.maxSquadSize} · OS {me.overseasCount}/{room.settings.maxOverseas}
                            </span>
                          </div>
                          {bidDisabledReason && (
                            <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                              {isLeading ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              <span>{bidDisabledReason}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <form onSubmit={handleCustomBidSubmit} className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          step="0.05"
                          min={minNextBid}
                          max={me.remainingPurseCr}
                          value={customBid}
                          onChange={(e) => setCustomBid(e.target.value)}
                          disabled={!canBid}
                          placeholder={`Custom (min ₹${minNextBid.toFixed(2)})`}
                          className="w-44 sm:w-48 px-3 py-2 bg-[#070B14]/90 border border-slate-700 rounded-lg text-xs text-white font-mono-num placeholder:text-slate-500 disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={!canBid || !customBid}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#152036] hover:bg-slate-700 disabled:opacity-40 text-white border border-slate-700 text-xs font-semibold rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                        >
                          <Gavel className="w-3.5 h-3.5 text-amber-400" />
                          Custom Bid
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Optional Live Gemini Player Scout Bar (below bidding actions so opening never pushes bids down) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/60">
                    <span className="text-[11px] text-slate-500">
                      {currentPlayer.statsLabel} · {currentPlayer.imageLicense}
                    </span>
                    <button
                      type="button"
                      onClick={handleRequestScout}
                      disabled={scoutLoading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Brain className="w-3.5 h-3.5" />
                      {scoutLoading ? 'Analyzing Player...' : 'Get Gemini Scout Insight'}
                    </button>
                  </div>

                  {scoutError && (
                    <div className="p-3 bg-rose-950/50 border border-rose-800 rounded-lg text-xs text-rose-200">
                      {scoutError}
                    </div>
                  )}

                  {scoutData && scoutData.playerId === currentPlayer.id && (
                    <div className="p-4 bg-[#070B14]/90 border border-blue-900/70 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-blue-300">Gemini Scout Card — {currentPlayer.fullName}</span>
                        <span className="font-mono-num text-amber-400 font-semibold">
                          Fair Range: {scoutData.fairValueRangeCr}
                        </span>
                      </div>
                      <p className="text-slate-200">{scoutData.verdict}</p>
                      <div className="text-slate-400">
                        <strong className="text-slate-200">Ideal Role:</strong> {scoutData.idealRole} ·{' '}
                        <strong className="text-slate-200">Tip:</strong> {scoutData.biddingTip}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative z-10 p-12 text-center text-slate-400">
                  Preparing next player on the auction stage...
                </div>
              )}
            </div>

            {/* Administrator Control Deck (Admin Only) */}
            {me.isAdmin && (
              <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-semibold text-slate-300">
                  Administrator Controls
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {room.isPaused ? (
                    <button
                      type="button"
                      onClick={onAdminResume}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Resume
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onAdminPause}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#152036] hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onAdminSkip}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#152036] hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    {hasBidYet ? 'Sell Now' : 'Skip Player'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCorrectionOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#152036] hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Logged Correction
                  </button>

                  {room.isDemo && (
                    <button
                      type="button"
                      onClick={onDemoFastForward}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      Fast-Forward Demo Lots
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onAdminEndAuction}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-800 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    End Auction
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column (4 Cols): Franchise Purses + Real-Time Activity Feed */}
          <div className="lg:col-span-4 space-y-5">
            {/* Live Team Purses */}
            <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-400" />
                  Franchise Purses
                </h2>
                <span className="text-xs text-slate-400 font-mono-num">
                  {room.participants.length} Teams
                </span>
              </div>

              <div className="divide-y divide-slate-800/70">
                {room.participants.map((p) => {
                  const isCurrentLeader = room.currentHighestBidderId === p.participantId;
                  return (
                    <div
                      key={p.participantId}
                      className={`py-2.5 flex items-center justify-between gap-2 ${
                        isCurrentLeader ? 'text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FranchiseBadge
                          code={p.teamCode}
                          primaryColor={p.primaryColor}
                          secondaryColor={p.secondaryColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {p.teamName}
                            {isCurrentLeader ? ' (Leading)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {p.squad.length}/{room.settings.maxSquadSize} plyrs · {p.overseasCount}/{room.settings.maxOverseas} OS
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono-num text-xs font-bold shrink-0">
                        {formatCr(p.remainingPurseCr)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Real-Time Auction Activity Feed */}
            <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-xl font-bold text-white pb-2 border-b border-slate-800">
                Live Auction Feed
              </h2>
              <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-800/60 pr-1">
                {room.events.map((ev) => (
                  <div key={ev.eventId} className="py-2.5 text-xs space-y-0.5">
                    <div
                      className={
                        ev.eventType === 'sold'
                          ? 'text-emerald-300 font-semibold'
                          : ev.eventType === 'unsold'
                            ? 'text-slate-400'
                            : ev.eventType === 'admin_action'
                              ? 'text-amber-300 font-medium'
                              : ev.eventType === 'bid'
                                ? 'text-slate-100'
                                : 'text-blue-300'
                      }
                    >
                      {ev.message}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {formatTimeAgo(ev.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Logged Administrative Correction Modal */}
      {correctionOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0E1626] border border-slate-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                Logged Admin Correction
              </h3>
              <button
                type="button"
                onClick={() => setCorrectionOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              All administrative corrections are broadcast publicly in the room activity log for complete transparency.
            </p>
            <form onSubmit={handleSubmitCorrection} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Audit Reason (Required)
                </label>
                <input
                  required
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="e.g. Refunded accidental misclick bid agreed by room"
                  className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Optional Team Purse Adjustment
                </label>
                <select
                  value={correctionTarget}
                  onChange={(e) => setCorrectionTarget(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                >
                  <option value="">Log note only (no purse change)</option>
                  {room.participants.map((p) => (
                    <option key={p.participantId} value={p.participantId}>
                      {p.teamName} ({formatCr(p.remainingPurseCr)})
                    </option>
                  ))}
                </select>
              </div>
              {correctionTarget && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Purse Delta (₹ Cr, e.g. +1.5 or -1.5)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="-20"
                    max="20"
                    value={correctionDelta}
                    onChange={(e) => setCorrectionDelta(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectionOpen(false)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
                >
                  Record Logged Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
