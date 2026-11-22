import type { User } from 'firebase/auth';
import { Award, Clock, LogIn, RefreshCw, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AiAnalysisResult } from '../../shared/types';
import { formatCr } from '../lib/format';
import { loadUserAuctionHistory, type SavedAuctionHistoryItem } from '../lib/firestoreSync';

interface HistoryPageProps {
  user: User | null;
  onSignIn: () => void;
  onInspectSavedAnalysis: (analysis: AiAnalysisResult, roomName: string, roomCode: string) => void;
  onRejoinRoom: (roomCode: string) => void;
}

export function HistoryPage({
  user,
  onSignIn,
  onInspectSavedAnalysis,
  onRejoinRoom,
}: HistoryPageProps) {
  const [items, setItems] = useState<SavedAuctionHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await loadUserAuctionHistory(user);
      setItems(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load auction history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-amber-400">Cloud Firestore Archive</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
            Auction History
          </h1>
          <p className="text-sm text-slate-400">
            Revisit your completed IPL auction rooms, winning franchises, and Gemini squad evaluations saved to Cloud Firestore.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={fetchHistory}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-200 bg-[#0E1626] hover:bg-[#152036] border border-slate-700 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Archive
          </button>
        )}
      </div>

      {!user ? (
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-10 text-center space-y-4">
          <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="font-display text-2xl font-bold text-white">
            Sign in with Google to Sync Your Auction History
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Signed-in rooms automatically save squads, auction summaries, and Gemini AI leaderboards to your private Cloud Firestore archive.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign In with Google
          </button>
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-sm text-rose-200">
          {error}
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 bg-[#0E1626] border border-slate-800 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#0E1626] border border-slate-800 rounded-xl p-10 text-center space-y-3">
          <Clock className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="text-base font-semibold text-white">No saved auctions yet</div>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Create a room or run a Demo Auction while signed in — your completed auction rooms and AI ratings will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.roomId}
              className="bg-[#0E1626] border border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                  <span className="font-mono-num font-bold text-amber-400">{item.roomCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>Phase: {item.phase}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.isDemo ? 'Simulated Demo' : 'Multiplayer'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(item.updatedAtMs).toLocaleDateString()}</span>
                </div>
                <h3 className="text-lg font-semibold text-white">{item.roomName}</h3>
                <div className="text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Sold: <strong className="font-mono-num text-slate-200">{item.totalSold}</strong></span>
                  <span>Unsold: <strong className="font-mono-num text-slate-200">{item.totalUnsold}</strong></span>
                  <span>Top Sale: <strong className="font-mono-num text-slate-200">{item.mostExpensivePlayer} ({formatCr(item.highestBidCr)})</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {item.championTeamName && (
                  <div className="text-right pr-2">
                    <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1 justify-end">
                      <Award className="w-3.5 h-3.5" />
                      AI-Predicted Champion
                    </div>
                    <div className="text-sm font-semibold text-white">{item.championTeamName}</div>
                  </div>
                )}

                {item.aiAnalysis ? (
                  <button
                    type="button"
                    onClick={() =>
                      onInspectSavedAnalysis(item.aiAnalysis!, item.roomName, item.roomCode)
                    }
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    View AI Report & Leaderboard
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRejoinRoom(item.roomCode)}
                    className="px-4 py-2 bg-[#152036] hover:bg-slate-700 text-white border border-slate-700 font-semibold text-xs rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Reopen Room
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
