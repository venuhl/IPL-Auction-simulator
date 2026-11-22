import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Cpu,
  Loader2,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Participant, RoomState } from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';
import { formatCr, formatMmSs } from '../lib/format';
import { SquadsView } from './SquadsView';

interface FinalizationPageProps {
  room: RoomState;
  me: Participant;
  serverClockOffsetMs: number;
  onStartFinalization: () => void;
  onConfirmSquad: () => void;
  onRunAiCompletion: () => void;
  onTriggerAnalysis: () => Promise<void>;
}

export function FinalizationPage({
  room,
  me,
  serverClockOffsetMs,
  onStartFinalization,
  onConfirmSquad,
  onRunAiCompletion,
  onTriggerAnalysis,
}: FinalizationPageProps) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [suggLoading, setSuggLoading] = useState(false);
  const [suggError, setSuggError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<{
    headline: string;
    missingRoles: string[];
    tacticalSuggestions: string[];
    aiCompletionPriorities: string[];
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const remainingMs = room.finalizationEndsAt
    ? Math.max(0, room.finalizationEndsAt - (nowMs + serverClockOffsetMs))
    : 0;

  const spendingChartData = room.participants.map((p) => ({
    team: p.teamCode,
    Spent: Number(p.spentCr.toFixed(2)),
    Remaining: Number(p.remainingPurseCr.toFixed(2)),
  }));

  const incompleteTeams = room.participants.filter(
    (p) => p.squad.length < room.settings.minSquadSize
  );

  const handleRequestSuggestions = async () => {
    setSuggLoading(true);
    setSuggError(null);
    try {
      const res = await fetch('/api/ai/squad-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: room.roomCode,
          participantId: me.participantId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate AI suggestions.');
      setSuggestions(data.suggestions);
    } catch (err: unknown) {
      setSuggError(err instanceof Error ? err.message : 'Unable to generate suggestions.');
    } finally {
      setSuggLoading(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Phase Banner */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-amber-400">
            {room.phase === 'summary'
              ? 'Phase 4 · Auction Completion Summary'
              : room.phase === 'finalization'
                ? 'Phase 5 · 5-Minute Squad Finalization Window'
                : 'Phase 6 · AI Squad Completion & Ready for Gemini Rating'}
          </p>
          <h1 className="font-display text-4xl font-bold text-white">
            {room.phase === 'summary'
              ? 'Auction Floor Closed — League Summary'
              : room.phase === 'finalization'
                ? 'Review & Confirm Final Squads'
                : 'Squads Locked & Completed'}
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            {room.phase === 'summary'
              ? 'Inspect league-wide spending, highest bids, and remaining budgets before opening the 5-minute finalization window.'
              : room.phase === 'finalization'
                ? `Confirm your squad or request Gemini tactical advice. Squads below ${room.settings.minSquadSize} players will be completed automatically within remaining purse & overseas limits when the timer expires.`
                : 'All squads have been locked and incomplete rosters topped up via weighted cricket-logic AI completion. Trigger Gemini AI analysis to crown the AI-Predicted Auction Champion.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {room.phase === 'finalization' && room.finalizationEndsAt && (
            <div className="px-4 py-2.5 bg-[#070B14] border border-amber-500/50 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] text-amber-400 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                Auto-Lock Timer
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">
                {formatMmSs(remainingMs)}
              </div>
            </div>
          )}

          {room.phase === 'summary' && me.isAdmin && (
            <button
              type="button"
              onClick={onStartFinalization}
              className="inline-flex items-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg cursor-pointer whitespace-nowrap"
            >
              Start 5-Min Finalization
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {room.phase === 'finalization' && (
            <>
              <button
                type="button"
                onClick={onConfirmSquad}
                disabled={me.isFinalized}
                className="inline-flex items-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-950 disabled:text-emerald-300 text-white font-semibold text-sm rounded-lg cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                {me.isFinalized ? 'Squad Confirmed' : 'Confirm My Final Squad'}
              </button>

              {me.isAdmin && (
                <button
                  type="button"
                  onClick={onRunAiCompletion}
                  className="inline-flex items-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Cpu className="w-4 h-4" />
                  Lock & Run AI Squad Completion
                </button>
              )}
            </>
          )}

          {(room.phase === 'ai_completion' || room.phase === 'finalization' || room.phase === 'summary') &&
            me.isAdmin && (
              <button
                type="button"
                onClick={onTriggerAnalysis}
                disabled={room.aiAnalysisStatus === 'running'}
                className="inline-flex items-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-semibold text-sm rounded-lg cursor-pointer whitespace-nowrap"
              >
                {room.aiAnalysisStatus === 'running' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Running Gemini Analysis...
                  </>
                ) : (
                  <>
                    <Trophy className="w-4 h-4" />
                    Generate Gemini Analysis & Leaderboard
                  </>
                )}
              </button>
            )}
        </div>
      </div>

      {room.aiAnalysisError && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-sm text-rose-200">
          Gemini Analysis Error: {room.aiAnalysisError}
        </div>
      )}

      {/* Auction Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Players Sold / Unsold</div>
          <div className="font-mono-num text-2xl font-bold text-white mt-1">
            {room.summaryStats.totalSold} / {room.summaryStats.totalUnsold}
          </div>
        </div>
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Highest Bid</div>
          <div className="font-mono-num text-2xl font-bold text-amber-400 mt-1">
            {formatCr(room.summaryStats.highestBidCr)}
          </div>
        </div>
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Most Expensive Player</div>
          <div className="text-base font-bold text-white mt-1 truncate">
            {room.summaryStats.mostExpensivePlayerName}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {room.summaryStats.mostExpensiveBuyerTeam}
          </div>
        </div>
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Total League Spending</div>
          <div className="font-mono-num text-2xl font-bold text-blue-400 mt-1">
            {formatCr(room.summaryStats.totalSpentAcrossLeagueCr)}
          </div>
        </div>
      </div>

      {/* Spending Chart + Team Finalization Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-white">
            Team Spending vs Remaining Purse (₹ Cr)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spendingChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="team" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070B14',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Spent" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Remaining" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white">
              Squad Finalization Status
            </h2>
            <span className="text-xs text-slate-400 font-mono-num">
              Min {room.settings.minSquadSize} for AI Fill
            </span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {room.participants.map((p) => {
              const needsAi = p.squad.length < room.settings.minSquadSize;
              return (
                <div key={p.participantId} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FranchiseBadge
                      code={p.teamCode}
                      primaryColor={p.primaryColor}
                      secondaryColor={p.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{p.teamName}</div>
                      <div className="text-xs text-slate-400 font-mono-num">
                        {p.squad.length} players · {p.overseasCount}/{room.settings.maxOverseas} OS · {formatCr(p.remainingPurseCr)} left
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className={p.isFinalized ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                      {p.isFinalized ? 'Confirmed' : 'Reviewing'}
                    </div>
                    {needsAi && (
                      <div className="text-[11px] text-blue-400">
                        Needs +{room.settings.minSquadSize - p.squad.length} AI picks
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {incompleteTeams.length > 0 && room.phase === 'finalization' && (
            <p className="text-xs text-slate-400 pt-2 border-t border-slate-800">
              {incompleteTeams.length} team(s) currently hold fewer than {room.settings.minSquadSize} players and will receive weighted cricket-logic AI completions strictly within purse & overseas caps.
            </p>
          )}
        </div>
      </div>

      {/* Gemini Finalization Suggestions Panel */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                AI Squad Improvement Advisor ({me.teamName})
              </h2>
              <p className="text-xs text-slate-400">
                Request Gemini tactical review of your current squad balance, missing roles, and AI completion priorities.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestSuggestions}
            disabled={suggLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
          >
            {suggLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {suggLoading ? 'Evaluating Squad...' : 'Request AI Suggestions'}
          </button>
        </div>

        {suggError && (
          <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-lg text-xs text-rose-200">
            {suggError}
          </div>
        )}

        {suggestions && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
            <div className="md:col-span-3 text-sm font-semibold text-amber-300">
              {suggestions.headline}
            </div>
            <div className="bg-[#070B14] border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-rose-300">Missing Roles / Gaps</div>
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {suggestions.missingRoles.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="bg-[#070B14] border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-blue-300">Tactical Suggestions</div>
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {suggestions.tacticalSuggestions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="bg-[#070B14] border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-emerald-300">AI Completion Priorities</div>
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {suggestions.aiCompletionPriorities.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Full Squad Inspector */}
      <SquadsView room={room} me={me} />
    </div>
  );
}
