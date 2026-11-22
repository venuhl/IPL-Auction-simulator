import confetti from 'canvas-confetti';
import { Award, BarChart3, CheckCircle2, Info, Shield, Star, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AiAnalysisResult, AiTeamEvaluation, RoomState } from '../../shared/types';
import { formatCr } from '../lib/format';

const TROPHY_IMAGE = '/src/assets/images/trophy_champion_crest_1795370709652.jpg';

interface ResultsPageProps {
  analysis: AiAnalysisResult;
  roomName: string;
  roomCode: string;
  isDemo?: boolean;
  room?: RoomState | null;
  onStartNewAuction: () => void;
}

export function ResultsPage({
  analysis,
  roomName,
  roomCode,
  isDemo = false,
  onStartNewAuction,
}: ResultsPageProps) {
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'analysis'>('leaderboard');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    analysis.teams[0]?.participantId ?? ''
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.3 },
        colors: ['#FACC15', '#3B82F6', '#F8FAFC'],
      });
    }
  }, [analysis.analysisId]);

  const champion: AiTeamEvaluation | undefined = analysis.teams[0];
  const selectedTeam: AiTeamEvaluation | undefined =
    analysis.teams.find((t) => t.participantId === selectedTeamId) ?? champion;

  const radarData = selectedTeam
    ? [
        { metric: 'Batting', pct: Math.round((selectedTeam.battingScore / 25) * 100), raw: `${selectedTeam.battingScore}/25` },
        { metric: 'Bowling', pct: Math.round((selectedTeam.bowlingScore / 25) * 100), raw: `${selectedTeam.bowlingScore}/25` },
        { metric: 'All-Round', pct: Math.round((selectedTeam.allRounderScore / 15) * 100), raw: `${selectedTeam.allRounderScore}/15` },
        { metric: 'Balance', pct: Math.round((selectedTeam.squadBalanceScore / 15) * 100), raw: `${selectedTeam.squadBalanceScore}/15` },
        { metric: 'Bench', pct: Math.round((selectedTeam.benchStrengthScore / 10) * 100), raw: `${selectedTeam.benchStrengthScore}/10` },
        { metric: 'Value', pct: Math.round((selectedTeam.auctionValueScore / 10) * 100), raw: `${selectedTeam.auctionValueScore}/10` },
      ]
    : [];

  const comparisonData = analysis.teams.map((t) => ({
    team: t.teamCode,
    Score: t.overallScore,
    Batting: t.battingScore,
    Bowling: t.bowlingScore,
  }));

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Champion Broadcast Banner */}
      <div className="bg-[#0E1626] border border-amber-500/40 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-amber-400 font-semibold">
                <Trophy className="w-4 h-4" />
                <span>AI-Predicted Auction Champion</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono-num text-slate-300">{roomCode}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400">{roomName}</span>
                {isDemo && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-blue-400">Simulated Demo</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-4xl sm:text-6xl font-bold text-white leading-none">
                {analysis.championTeamName}
              </h1>

              {champion && (
                <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                  Managed by <strong className="text-white">{champion.ownerName}</strong> — Overall AI Rating{' '}
                  <strong className="font-mono-num text-amber-400">{champion.overallScore}/100</strong>. {champion.summary}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
              <div className="flex items-start gap-2 text-xs text-slate-400 max-w-xl">
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>{analysis.disclaimer}</span>
              </div>

              <button
                type="button"
                onClick={onStartNewAuction}
                className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Create New Auction
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 relative min-h-[220px] bg-[#070B14] border-t lg:border-t-0 lg:border-l border-slate-800">
            <img
              src={TROPHY_IMAGE}
              alt="Sculpted gold and navy IPL championship trophy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-transparent to-transparent" />
            {champion && (
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs">
                <span className="font-semibold text-white">1st Place Overall</span>
                <span className="font-mono-num text-lg font-bold text-amber-400">
                  {champion.overallScore} / 100
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Special Awards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Best Batting Squad', value: analysis.awards.bestBattingSquad },
          { label: 'Best Bowling Squad', value: analysis.awards.bestBowlingSquad },
          { label: 'Best Bargain Team', value: analysis.awards.bestBargainTeam },
          { label: 'Most Expensive Player', value: analysis.awards.mostExpensivePlayer },
          { label: 'Best Auction Strategy', value: analysis.awards.bestAuctionStrategy },
        ].map((aw) => (
          <div
            key={aw.label}
            className="bg-[#0E1626] border border-slate-800 rounded-xl p-4 space-y-1"
          >
            <div className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>{aw.label}</span>
            </div>
            <div className="text-sm font-semibold text-white truncate" title={aw.value}>
              {aw.value}
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Tabs: Final Leaderboard vs Detailed AI Analysis */}
      <div className="flex items-center gap-2 border-b border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'leaderboard'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-white'
          }`}
        >
          <Trophy className="w-4 h-4" />
          Final Leaderboard
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('analysis')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'analysis'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          AI Squad Analysis & Playing XI
        </button>
      </div>

      {activeTab === 'leaderboard' ? (
        <div className="space-y-6">
          {/* Full Standings Table */}
          <div className="bg-[#0E1626] border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0A101D] text-xs font-semibold text-slate-400">
                    <th className="py-3.5 px-4">Rank</th>
                    <th className="py-3.5 px-4">Franchise & Owner</th>
                    <th className="py-3.5 px-4 text-right">Overall AI</th>
                    <th className="py-3.5 px-4 text-right">Bat /25</th>
                    <th className="py-3.5 px-4 text-right">Bowl /25</th>
                    <th className="py-3.5 px-4 text-right">Bal /15</th>
                    <th className="py-3.5 px-4 text-right">Spent</th>
                    <th className="py-3.5 px-4 text-right">Remaining</th>
                    <th className="py-3.5 px-4 text-right">Squad / OS</th>
                    <th className="py-3.5 px-4 text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {analysis.teams.map((team) => (
                    <tr
                      key={team.participantId}
                      className={`hover:bg-slate-800/35 transition-colors ${
                        team.finalRanking === 1 ? 'bg-amber-950/15' : ''
                      }`}
                    >
                      <td className="py-4 px-4 font-mono-num font-bold text-base">
                        <span className={team.finalRanking === 1 ? 'text-amber-400' : 'text-slate-300'}>
                          #{team.finalRanking}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-white">{team.teamName}</div>
                        <div className="text-xs text-slate-400">
                          {team.ownerName} · {team.summary.slice(0, 72)}...
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num font-bold text-lg text-amber-400">
                        {team.overallScore}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-slate-200">
                        {team.battingScore}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-slate-200">
                        {team.bowlingScore}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-slate-200">
                        {team.squadBalanceScore}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-slate-200">
                        {formatCr(team.totalSpentCr)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-slate-400">
                        {formatCr(team.remainingPurseCr)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-xs text-slate-300">
                        {team.squadSize} plyrs · {team.overseasCount} OS
                      </td>
                      <td className="py-4 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTeamId(team.participantId);
                            setActiveTab('analysis');
                          }}
                          className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
                        >
                          Inspect XI →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Score Comparison Chart */}
          <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              League-Wide AI Score Comparison
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="team" stroke="#94A3B8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070B14',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Score" name="Overall Score (/100)" fill="#FACC15" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        /* ===================== DETAILED TEAM AI ANALYSIS TAB ===================== */
        <div className="space-y-6">
          {/* Team Switcher */}
          <div className="flex flex-wrap gap-2">
            {analysis.teams.map((t) => (
              <button
                key={t.participantId}
                type="button"
                onClick={() => setSelectedTeamId(t.participantId)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedTeam?.participantId === t.participantId
                    ? 'bg-blue-950/60 border-amber-400 text-white'
                    : 'bg-[#0E1626] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                #{t.finalRanking} {t.teamName} ({t.overallScore}/100)
              </button>
            ))}
          </div>

          {selectedTeam && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 5 Cols: Score Radar + 6-Category Rubric Breakdown */}
              <div className="lg:col-span-5 bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-amber-400 font-semibold">
                      Rank #{selectedTeam.finalRanking} · {selectedTeam.ownerName}
                    </div>
                    <h2 className="font-display text-3xl font-bold text-white">
                      {selectedTeam.teamName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-4xl font-bold text-amber-400">
                      {selectedTeam.overallScore}
                    </div>
                    <div className="text-[11px] text-slate-400">out of 100</div>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#334155" />
                      <PolarAngleAxis dataKey="metric" tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar
                        name={selectedTeam.teamName}
                        dataKey="pct"
                        stroke="#FACC15"
                        fill="#FACC15"
                        fillOpacity={0.28}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-slate-800/80 text-xs">
                  {[
                    ['Batting Strength', selectedTeam.battingScore, 25],
                    ['Bowling Strength', selectedTeam.bowlingScore, 25],
                    ['All-Rounders', selectedTeam.allRounderScore, 15],
                    ['Squad Balance', selectedTeam.squadBalanceScore, 15],
                    ['Bench Strength', selectedTeam.benchStrengthScore, 10],
                    ['Auction Value', selectedTeam.auctionValueScore, 10],
                  ].map(([label, score, max]) => (
                    <div key={String(label)} className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-num font-bold text-white">
                        {score} / {max}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 7 Cols: Scouting Notes, Best Picks & Recommended Playing XI */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
                  <h3 className="font-display text-2xl font-bold text-white">
                    Executive Scouting Summary
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{selectedTeam.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 bg-[#070B14] border border-slate-800 rounded-lg">
                      <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
                        <Star className="w-3 h-3" /> Most Valuable Player
                      </div>
                      <div className="text-sm font-semibold text-white mt-1">
                        {selectedTeam.mostValuablePlayer}
                      </div>
                    </div>
                    <div className="p-3.5 bg-[#070B14] border border-slate-800 rounded-lg">
                      <div className="text-[11px] text-emerald-400 font-semibold">Best Purchase</div>
                      <div className="text-sm font-semibold text-white mt-1">
                        {selectedTeam.bestPurchase}
                      </div>
                    </div>
                    <div className="p-3.5 bg-[#070B14] border border-slate-800 rounded-lg">
                      <div className="text-[11px] text-blue-400 font-semibold">Best Bargain</div>
                      <div className="text-sm font-semibold text-white mt-1">
                        {selectedTeam.bestBargain}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5 space-y-2.5">
                    <h4 className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Strengths
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                      {selectedTeam.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-5 space-y-2.5">
                    <h4 className="text-sm font-semibold text-rose-400 flex items-center gap-1.5">
                      <Shield className="w-4 h-4" />
                      Weaknesses & Potential Concerns
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                      {[...selectedTeam.weaknesses, ...selectedTeam.potentialConcerns].map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Recommended Playing XI + Impact Player */}
                <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-amber-400" />
                      Recommended Playing XI
                    </h3>
                    <div className="text-xs text-blue-300 font-semibold">
                      Impact Player: {selectedTeam.impactPlayerSuggestion}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTeam.recommendedPlayingXI.map((playerName, idx) => (
                      <div
                        key={idx}
                        className="px-3.5 py-2.5 bg-[#070B14] border border-slate-800 rounded-lg flex items-center gap-3 text-sm"
                      >
                        <span className="font-mono-num text-xs font-bold text-amber-400 w-5">
                          {(idx + 1).toString().padStart(2, '0')}
                        </span>
                        <span className="text-slate-100 font-medium truncate">{playerName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
