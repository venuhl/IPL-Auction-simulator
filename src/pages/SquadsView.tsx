import { Download } from 'lucide-react';
import { useState } from 'react';
import type { Participant, PlayerRole, RoomState } from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { exportSquadToCsv, formatCr } from '../lib/format';

interface SquadsViewProps {
  room: RoomState;
  me: Participant;
}

const ROLE_GROUPS: PlayerRole[] = [
  'Batter',
  'Wicketkeeper Batter',
  'All-Rounder',
  'Bowler',
];

export function SquadsView({ room, me }: SquadsViewProps) {
  const [selectedId, setSelectedId] = useState(me.participantId);
  const selected =
    room.participants.find((p) => p.participantId === selectedId) ?? me;

  const avgCost =
    selected.squad.length > 0 ? selected.spentCr / selected.squad.length : 0;

  return (
    <div className="space-y-5">
      {/* Franchise Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {room.participants.map((p) => {
          const active = p.participantId === selected.participantId;
          return (
            <button
              key={p.participantId}
              type="button"
              onClick={() => setSelectedId(p.participantId)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-950/60 border-amber-400 text-white'
                  : 'bg-[#0E1626] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <FranchiseBadge
                code={p.teamCode}
                primaryColor={p.primaryColor}
                secondaryColor={p.secondaryColor}
                size="sm"
              />
              <span>
                {p.teamCode}
                {p.participantId === me.participantId ? ' (You)' : ''}
              </span>
              <span className="font-mono-num text-slate-400">({p.squad.length})</span>
            </button>
          );
        })}
      </div>

      {/* Selected Franchise Summary Strip */}
      <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <FranchiseBadge
            code={selected.teamCode}
            primaryColor={selected.primaryColor}
            secondaryColor={selected.secondaryColor}
            size="lg"
          />
          <div>
            <h2 className="font-display text-3xl font-bold text-white">
              {selected.teamName}
            </h2>
            <p className="text-xs text-slate-400">
              Manager: {selected.displayName}
              {selected.isBot ? ' · Simulated Team' : ''}
              {selected.isFinalized ? ' · Squad Confirmed' : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 text-right">
          <div>
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {formatCr(selected.remainingPurseCr)}
            </div>
            <div className="text-xs text-slate-400">Remaining Purse</div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold text-white">
              {formatCr(selected.spentCr)}
            </div>
            <div className="text-xs text-slate-400">Total Spent</div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold text-white">
              {selected.squad.length} / {room.settings.maxSquadSize}
            </div>
            <div className="text-xs text-slate-400">Squad Size</div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold text-blue-400">
              {selected.overseasCount} / {room.settings.maxOverseas}
            </div>
            <div className="text-xs text-slate-400">Overseas</div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold text-amber-300">
              {selected.rtmCardsRemaining} / {selected.rtmCardsTotal}
            </div>
            <div className="text-xs text-slate-400">RTM Cards Left</div>
          </div>
        </div>
      </div>

      {/* Role Breakdown Grid */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <div>
          Average Acquisition Cost:{' '}
          <span className="font-mono-num text-slate-200 font-semibold">
            {formatCr(avgCost)}
          </span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>
            AI-Completed Picks:{' '}
            <strong className="font-mono-num text-slate-200">
              {selected.squad.filter((s) => s.isAiCompleted).length}
            </strong>
          </span>
        </div>
        {selected.squad.length > 0 && (
          <button
            type="button"
            onClick={() => exportSquadToCsv(selected.teamName, selected.squad)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Squad CSV
          </button>
        )}
      </div>

      {selected.squad.length === 0 ? (
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-10 text-center text-sm text-slate-400">
          No players acquired by {selected.teamName} yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROLE_GROUPS.map((role) => {
            const list = selected.squad.filter((s) => s.role === role);
            return (
              <div
                key={role}
                className="bg-[#0E1626] border border-slate-800 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0A101D]">
                  <h3 className="text-sm font-semibold text-white">{role}s</h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    {list.length} selected
                  </span>
                </div>
                {list.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500">None acquired yet</div>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {list.map((sp) => (
                      <div
                        key={sp.playerId}
                        className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            player={{
                              fullName: sp.fullName,
                              role: sp.role,
                              category: sp.category,
                              country: sp.country,
                              isOverseas: sp.isOverseas,
                              imageUrl: null,
                              imageAttribution: '',
                              imageLicense: '',
                            }}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 truncate">
                              {sp.fullName}
                              {sp.acquiredViaRtm && (
                                <span className="ml-2 text-[11px] font-semibold text-amber-400">
                                  [RTM]
                                </span>
                              )}
                              {sp.isAiCompleted && (
                                <span className="ml-2 text-[11px] font-medium text-blue-400">
                                  [AI Completed]
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {sp.country} ({sp.isOverseas ? 'Overseas' : 'Indian'}) · {sp.battingStyle}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                          {formatCr(sp.purchasePriceCr)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
