/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, type User } from 'firebase/auth';
import { Heart } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MASTER_PLAYER_DATABASE } from '../shared/players';
import type {
  AiAnalysisResult,
  Player,
  PlayerPoolPreset,
  RoomState,
  WsServerMessage,
} from '../shared/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlayerDatabaseView } from './components/PlayerDatabaseView';
import { type AppView, TopBar } from './components/TopBar';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { persistRoomToFirestore, upsertUserProfile } from './lib/firestoreSync';
import { AuctionSocketClient, type WsConnectionStatus } from './lib/wsClient';
import { type CreateRoomFormValues, CreateRoomPage } from './pages/CreateRoomPage';
import { FinalizationPage } from './pages/FinalizationPage';
import { HistoryPage } from './pages/HistoryPage';
import { type JoinRoomFormValues, JoinRoomPage } from './pages/JoinRoomPage';
import { LandingPage } from './pages/LandingPage';
import { LiveAuctionPage } from './pages/LiveAuctionPage';
import { LobbyPage } from './pages/LobbyPage';
import { ResultsPage } from './pages/ResultsPage';

interface ActiveSession {
  roomCode: string;
  participantId: string;
}

const SESSION_STORAGE_KEY = 'ipl_auction_active_session_v1';

function readStoredSession(): ActiveSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.roomCode && parsed?.participantId) return parsed;
  } catch {
    // ignore
  }
  return null;
}

function saveStoredSession(session: ActiveSession | null): void {
  try {
    if (session) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [inviteRoomCode, setInviteRoomCode] = useState('');

  // Active Room & Participant state
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('disconnected');
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);

  // Action loading & feedback
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [liveAlert, setLiveAlert] = useState<{
    type: 'error' | 'outbid' | 'info';
    message: string;
  } | null>(null);

  // Saved historical analysis inspector
  const [savedReport, setSavedReport] = useState<{
    analysis: AiAnalysisResult;
    roomName: string;
    roomCode: string;
  } | null>(null);

  const socketRef = useRef<AuctionSocketClient | null>(null);
  const lastPersistedKeyRef = useRef<string>('');

  // Stable guest identity when user is not signed in with Google
  const guestIdRef = useRef<string>(`guest_${Math.random().toString(36).slice(2, 10)}`);
  const effectiveUserId = user?.uid ?? guestIdRef.current;

  // Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (firebaseUser) {
        void upsertUserProfile(firebaseUser).catch((e) =>
          console.warn('Profile sync skipped:', e)
        );
      }
    });
    return () => unsub();
  }, []);

  // Check URL ?room= invite link or restore prior tab session on boot
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramRoom = params.get('room');
    if (paramRoom) {
      setInviteRoomCode(paramRoom.toUpperCase());
      setView('join');
      return;
    }

    const stored = readStoredSession();
    if (stored) {
      fetch(`/api/rooms/${encodeURIComponent(stored.roomCode)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.roomState) {
            const exists = data.roomState.participants.some(
              (p: { participantId: string }) => p.participantId === stored.participantId
            );
            if (exists) {
              setSession(stored);
              setRoomState(data.roomState);
              setView('room');
            } else {
              saveStoredSession(null);
            }
          }
        })
        .catch(() => saveStoredSession(null));
    }
  }, []);

  // WebSocket client setup
  const handleWsMessage = useCallback((msg: WsServerMessage) => {
    if (typeof msg.serverTime === 'number') {
      setServerClockOffsetMs(msg.serverTime - Date.now());
    }

    if (msg.type === 'room_state' && msg.state) {
      setRoomState(msg.state);
    } else if (msg.type === 'bid_rejected' && msg.message) {
      setLiveAlert({ type: 'error', message: msg.message });
    } else if (msg.type === 'outbid_alert' && msg.message) {
      setLiveAlert({ type: 'outbid', message: msg.message });
    } else if (msg.type === 'error' && msg.message) {
      setLiveAlert({ type: 'error', message: msg.message });
    }
  }, []);

  useEffect(() => {
    const client = new AuctionSocketClient(handleWsMessage, setWsStatus);
    socketRef.current = client;
    return () => {
      client.disconnect();
      socketRef.current = null;
    };
  }, [handleWsMessage]);

  // Connect WebSocket whenever active session changes
  useEffect(() => {
    if (session && socketRef.current) {
      socketRef.current.connect(session.roomCode, session.participantId);
    } else if (!session && socketRef.current) {
      socketRef.current.disconnect();
    }
  }, [session]);

  // Auto-persist room milestones to Cloud Firestore for authenticated Google users
  useEffect(() => {
    if (!user || !user.emailVerified || !roomState || !session) return;
    const isMeAdmin = roomState.adminId === session.participantId;
    if (!isMeAdmin) return;

    const persistKey = `${roomState.roomCode}_${roomState.phase}_${roomState.summaryStats.totalSold}_${roomState.aiAnalysis?.analysisId ?? 'none'}`;
    if (persistKey === lastPersistedKeyRef.current) return;
    lastPersistedKeyRef.current = persistKey;

    void persistRoomToFirestore(roomState, user).catch((err) => {
      console.warn('Firestore background sync warning:', err);
    });
  }, [user, roomState, session]);

  const me = useMemo(() => {
    if (!roomState || !session) return null;
    return (
      roomState.participants.find((p) => p.participantId === session.participantId) ?? null
    );
  }, [roomState, session]);

  // Handlers
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in error:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const handleCreateRoom = async (values: CreateRoomFormValues) => {
    setCreateLoading(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          adminId: effectiveUserId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to create room.');

      const nextSession = {
        roomCode: data.roomState.roomCode,
        participantId: data.participant.participantId,
      };
      setRoomState(data.roomState);
      setSession(nextSession);
      saveStoredSession(nextSession);
      setSavedReport(null);
      setView('room');
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleJoinRoom = async (values: JoinRoomFormValues) => {
    setJoinLoading(true);
    setJoinError(null);
    try {
      const stored = readStoredSession();
      const res = await fetch(`/api/rooms/${encodeURIComponent(values.roomCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          userId: effectiveUserId,
          existingParticipantId:
            stored?.roomCode === values.roomCode ? stored.participantId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to join room.');

      const nextSession = {
        roomCode: data.roomState.roomCode,
        participantId: data.participant.participantId,
      };
      setRoomState(data.roomState);
      setSession(nextSession);
      saveStoredSession(nextSession);
      setSavedReport(null);
      setView('room');
    } catch (err: unknown) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setJoinLoading(false);
    }
  };

  const handleStartDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await fetch('/api/rooms/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          displayName: user?.displayName || 'You (Host)',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to launch demo auction.');

      const nextSession = {
        roomCode: data.roomState.roomCode,
        participantId: data.participant.participantId,
      };
      setRoomState(data.roomState);
      setSession(nextSession);
      saveStoredSession(nextSession);
      setSavedReport(null);
      setView('room');
    } catch (err: unknown) {
      setLiveAlert({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to start demo auction.',
      });
    } finally {
      setDemoLoading(false);
    }
  };

  const sendWs = (payload: Record<string, unknown>) => {
    if (!session || !socketRef.current) return;
    socketRef.current.send({
      roomCode: session.roomCode,
      participantId: session.participantId,
      ...payload,
    } as never);
  };

  const handlePoolMutation = async (
    action: 'add' | 'edit' | 'remove' | 'import' | 'preset',
    payload: { player?: Player; playerId?: string; players?: Player[]; preset?: PlayerPoolPreset }
  ) => {
    if (!session) return;
    const res = await fetch(`/api/rooms/${encodeURIComponent(session.roomCode)}/pool`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: session.participantId,
        action,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLiveAlert({ type: 'error', message: data.error || 'Pool update failed.' });
      return;
    }
    if (data.roomState) setRoomState(data.roomState);
  };

  const handleTriggerAnalysis = async () => {
    if (!session) return;
    const res = await fetch('/api/ai/analyze-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: session.roomCode,
        participantId: session.participantId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLiveAlert({ type: 'error', message: data.error || 'AI analysis failed.' });
      return;
    }
    if (data.roomState) {
      setRoomState(data.roomState);
    }
  };

  const renderActiveRoom = () => {
    if (!roomState || !me) {
      return (
        <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
          <h2 className="font-display text-3xl font-bold text-white">No Active Room Selected</h2>
          <p className="text-sm text-slate-400">
            Create a private auction room, join an existing code, or launch Simulated Demo Mode.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setView('create')}
              className="px-4 py-2.5 bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg cursor-pointer"
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => setView('join')}
              className="px-4 py-2.5 bg-[#0E1626] border border-slate-700 text-white font-semibold text-sm rounded-lg cursor-pointer"
            >
              Join Room
            </button>
          </div>
        </div>
      );
    }

    if (roomState.phase === 'lobby') {
      return (
        <LobbyPage
          room={roomState}
          me={me}
          wsStatus={wsStatus}
          onToggleReady={() => sendWs({ type: 'toggle_ready' })}
          onStartAuction={() => sendWs({ type: 'admin_start' })}
          onUpdateTeam={(teamCode, teamName, primaryColor, secondaryColor) =>
            sendWs({ type: 'update_team', teamCode, teamName, primaryColor, secondaryColor })
          }
          onPoolMutation={handlePoolMutation}
        />
      );
    }

    if (roomState.phase === 'live') {
      return (
        <LiveAuctionPage
          room={roomState}
          me={me}
          wsStatus={wsStatus}
          serverClockOffsetMs={serverClockOffsetMs}
          liveAlert={liveAlert}
          onDismissAlert={() => setLiveAlert(null)}
          onPlaceBid={(amountCr) => {
            setLiveAlert(null);
            sendWs({ type: 'place_bid', amountCr });
          }}
          onUseRtm={(rtmDecision) => {
            setLiveAlert(null);
            sendWs({ type: 'use_rtm', rtmDecision });
          }}
          onAdminPause={() => sendWs({ type: 'admin_pause' })}
          onAdminResume={() => sendWs({ type: 'admin_resume' })}
          onAdminSkip={() => sendWs({ type: 'admin_skip' })}
          onAdminNextNow={() => sendWs({ type: 'admin_next_now' })}
          onAdminReintroduce={(playerId) =>
            sendWs({ type: 'admin_reintroduce_unsold', playerId })
          }
          onAdminCorrection={(correctionNote, targetParticipantId, refundPurseDeltaCr) =>
            sendWs({
              type: 'admin_correction',
              correctionNote,
              targetParticipantId,
              refundPurseDeltaCr,
            })
          }
          onAdminEndAuction={() => sendWs({ type: 'admin_end_auction' })}
          onDemoFastForward={() => sendWs({ type: 'demo_fast_forward' })}
        />
      );
    }

    if (
      roomState.phase === 'summary' ||
      roomState.phase === 'finalization' ||
      roomState.phase === 'ai_completion'
    ) {
      return (
        <FinalizationPage
          room={roomState}
          me={me}
          serverClockOffsetMs={serverClockOffsetMs}
          onStartFinalization={() => sendWs({ type: 'admin_start_finalization' })}
          onConfirmSquad={() => sendWs({ type: 'confirm_final_squad' })}
          onRunAiCompletion={() => sendWs({ type: 'admin_run_ai_completion' })}
          onTriggerAnalysis={handleTriggerAnalysis}
        />
      );
    }

    if (roomState.phase === 'results' && roomState.aiAnalysis) {
      return (
        <ResultsPage
          analysis={roomState.aiAnalysis}
          roomName={roomState.settings.roomName}
          roomCode={roomState.roomCode}
          isDemo={roomState.isDemo}
          room={roomState}
          onStartNewAuction={() => {
            setSession(null);
            setRoomState(null);
            saveStoredSession(null);
            setView('create');
          }}
        />
      );
    }

    return null;
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#070B14] text-slate-100">
        <TopBar
          currentView={view}
          activeRoomCode={session?.roomCode ?? null}
          user={user}
          authLoading={authLoading}
          onNavigate={(next) => {
            setSavedReport(null);
            setView(next);
          }}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        <main className="flex-1">
          {savedReport ? (
            <ResultsPage
              analysis={savedReport.analysis}
              roomName={savedReport.roomName}
              roomCode={savedReport.roomCode}
              onStartNewAuction={() => {
                setSavedReport(null);
                setView('create');
              }}
            />
          ) : view === 'landing' ? (
            <LandingPage
              onCreateRoom={() => setView('create')}
              onJoinRoom={() => setView('join')}
              onStartDemo={handleStartDemo}
              demoLoading={demoLoading}
            />
          ) : view === 'create' ? (
            <CreateRoomPage
              defaultDisplayName={user?.displayName || ''}
              loading={createLoading}
              error={createError}
              onSubmit={handleCreateRoom}
            />
          ) : view === 'join' ? (
            <JoinRoomPage
              initialRoomCode={inviteRoomCode}
              defaultDisplayName={user?.displayName || ''}
              loading={joinLoading}
              error={joinError}
              onJoin={handleJoinRoom}
            />
          ) : view === 'players' ? (
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-400">Master Player Pool</p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
                  IPL Auction Player Database
                </h1>
                <p className="text-sm text-slate-400 max-w-2xl">
                  Browse all {MASTER_PLAYER_DATABASE.length} structured players across Marquee, Capped Indian, Uncapped Indian, Capped Overseas, and Uncapped Overseas categories. Room administrators can import CSV/JSON rosters or edit players inside their Room Lobby.
                </p>
              </div>
              <PlayerDatabaseView players={MASTER_PLAYER_DATABASE} editable={false} />
            </div>
          ) : view === 'history' ? (
            <HistoryPage
              user={user}
              onSignIn={handleSignIn}
              onInspectSavedAnalysis={(analysis, roomName, roomCode) =>
                setSavedReport({ analysis, roomName, roomCode })
              }
              onRejoinRoom={(code) => {
                setInviteRoomCode(code);
                setView('join');
              }}
            />
          ) : (
            renderActiveRoom()
          )}
        </main>

        <footer className="border-t border-slate-800/80 bg-[#070B14] mt-10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-center gap-4 text-center sm:text-left">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500 shrink-0" aria-hidden="true" />
                <span>Made by Venuhl</span>
              </div>
              <p className="text-xs text-slate-400">
                Developed in Karnataka · Promoting Wildlife &amp; Nature Conservation
              </p>
            </div>
            <img
              src="/assets/aistudio/Screenshot_2026-07-09_214739_597ccec7.png"
              alt="Karnataka wildlife and nature conservation emblem featuring elephant, tiger, forest tree, bird, butterfly, and flowing river"
              referrerPolicy="no-referrer"
              className="h-16 sm:h-20 w-auto object-contain shrink-0 select-none"
            />
          </div>
          <div className="border-t border-slate-800/70">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div>IPL Auction Simulator · Real-Time Fantasy Cricket Auction Platform</div>
              <div>
                Simulated auction ratings & sample benchmarks are for entertainment and strategy analysis.
              </div>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
