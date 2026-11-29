import { ArrowRight, Gavel, Play, ShieldCheck, Trophy, Users } from 'lucide-react';
import { IPL_FRANCHISES } from '../../shared/franchises';
import { MASTER_PLAYER_DATABASE } from '../../shared/players';
import { FranchiseBadge } from '../components/FranchiseBadge';

const HERO_IMAGE = '/src/assets/images/hero_stadium_auction_1795370784772.jpg';

interface LandingPageProps {
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartDemo: () => void;
  demoLoading: boolean;
}

export function LandingPage({
  onCreateRoom,
  onJoinRoom,
  onStartDemo,
  demoLoading,
}: LandingPageProps) {
  const scoringBreakdown = [
    { label: 'Batting Strength', points: 25, desc: 'Top-order power, middle stability, finishers & left-right depth' },
    { label: 'Bowling Strength', points: 25, desc: 'Powerplay swing, middle-over control, death yorkers & spin' },
    { label: 'All-Rounders', points: 15, desc: 'Tactical flexibility, sixth-bowler cover & batting insurance' },
    { label: 'Squad Balance', points: 15, desc: 'Indian/overseas mix, wicketkeeper depth & role distribution' },
    { label: 'Bench Strength', points: 10, desc: 'Like-for-like backups across pace, spin & top order' },
    { label: 'Auction Value', points: 10, desc: 'Purse efficiency, smart steals & disciplined bidding' },
  ];

  const flowSteps = [
    {
      num: '01',
      title: 'Private Room & Franchise Draft',
      body: `Create an invite-only room with a custom purse, standardized bid increments, 2 RTM cards per team, and a ${MASTER_PLAYER_DATABASE.length}-player auction pool.`,
    },
    {
      num: '02',
      title: 'Server-Authoritative Live Bidding',
      body: 'Every bid validates purse limits, squad caps, Right to Match (RTM) options, and the 8-overseas restriction atomically with synchronized countdowns.',
    },
    {
      num: '03',
      title: '5-Minute Finalization & AI Completion',
      body: 'Review squad gaps, get Gemini tactical suggestions, and auto-complete rosters under 18 players within remaining budget.',
    },
    {
      num: '04',
      title: 'Gemini Squad Rating & Leaderboard',
      body: 'Receive structured 100-point scouting reports, Recommended Playing XI, Impact Player picks, and the AI-Predicted Champion.',
    },
  ];

  return (
    <div className="bg-[#070B14] text-slate-100">
      {/* Full-Bleed Stadium Auction Hero */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div className="absolute inset-0">
          <img
            src={HERO_IMAGE}
            alt="Floodlit cricket stadium and grand IPL auction stage at twilight"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070B14] via-[#070B14]/88 to-[#070B14]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-transparent to-[#070B14]/40" />
        </div>

        <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <p className="text-sm font-medium text-amber-400 tracking-wide">
              Real-Time Multiplayer Fantasy Cricket Auction · ₹120 Cr Purse · Gemini AI Squad Rating
            </p>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[1.02]">
              Command the IPL Auction Table With Friends
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Host private rooms, outbid rival franchises on live server-synced timers, enforce authentic squad and overseas caps, and let Gemini evaluate every Playing XI to crown the AI-Predicted Auction Champion.
            </p>

            {/* Single Dominant Primary CTA + Clear Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onCreateRoom}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Gavel className="w-4 h-4" />
                Create Auction Room
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onJoinRoom}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-[#0E1626]/90 hover:bg-[#152036] border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Users className="w-4 h-4 text-blue-400" />
                Join Room
              </button>

              <button
                type="button"
                onClick={onStartDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-blue-300 hover:text-white bg-blue-950/50 hover:bg-blue-900/60 border border-blue-800/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Play className="w-4 h-4" />
                {demoLoading ? 'Launching Demo...' : 'Start Demo Auction'}
              </button>
            </div>
          </div>

          {/* Key Quantitative Proof Strip (Full-Width Row Below Hero) */}
          <div className="mt-14 pt-8 border-t border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white">₹120 Cr</div>
              <div className="text-xs text-slate-400 mt-1">Default Franchise Purse</div>
            </div>
            <div>
              <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white">
                {MASTER_PLAYER_DATABASE.length} Players
              </div>
              <div className="text-xs text-slate-400 mt-1">Complete IPL Auction Pool</div>
            </div>
            <div>
              <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white">25 Max / 8 OS / 2 RTM</div>
              <div className="text-xs text-slate-400 mt-1">Server-Enforced Squad & RTM Rules</div>
            </div>
            <div>
              <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-400">100 Pts</div>
              <div className="text-xs text-slate-400 mt-1">Gemini AI Evaluation Rubric</div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Asymmetric Two-Column Workflow & Gemini Rubric */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left 7 Cols: Editorial 4-Step Auction Sequence */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                End-to-End Broadcast Auction Architecture
              </h2>
              <p className="text-sm text-slate-400 max-w-xl">
                Built around atomic server-side bidding, real-time WebSocket synchronization, and Cloud Firestore persistence for multi-friend sessions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {flowSteps.map((step) => (
                <div
                  key={step.num}
                  className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-2.5"
                >
                  <div className="font-mono-num text-xs font-semibold text-amber-400">
                    {step.num}.
                  </div>
                  <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{step.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Gemini 100-Point Squad Rubric */}
          <div className="lg:col-span-5 bg-[#0E1626] border border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold">
                <Trophy className="w-4 h-4" />
                <span>Consistent Evaluation Framework</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                100-Point Gemini Squad Scoring
              </h2>
              <p className="text-sm text-slate-400">
                Purse math and squad counts are calculated deterministically; Gemini scores tactical balance, Playing XI construction, and value efficiency.
              </p>
            </div>

            <div className="divide-y divide-slate-800/80 my-6">
              {scoringBreakdown.map((item) => (
                <div key={item.label} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{item.label}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                    {item.points} pts
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400 pt-3 border-t border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Final winner is labeled AI-Predicted Auction Champion based on simulated squad strength.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Franchise Selection Strip */}
      <section className="border-t border-slate-800/80 bg-[#0A101D]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold text-white">
                10 IPL Franchises or Custom Fantasy Teams
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Unique franchise enforcement per room prevents duplicates unless enabled by the host.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartDemo}
              disabled={demoLoading}
              className="text-sm font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              Try Simulated Demo Auction
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {IPL_FRANCHISES.map((f) => (
              <div
                key={f.code}
                className="flex items-center gap-3 p-3.5 bg-[#0E1626] border border-slate-800 rounded-xl"
              >
                <FranchiseBadge
                  code={f.code}
                  primaryColor={f.primaryColor}
                  secondaryColor={f.secondaryColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{f.shortName}</div>
                  <div className="text-xs text-slate-400 truncate">{f.code} · {f.city}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
