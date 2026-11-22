import { ArrowRight, Lock, RefreshCw, Search, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CUSTOM_TEAM_PALETTES, IPL_FRANCHISES } from '../../shared/franchises';
import type { RoomState } from '../../shared/types';
import { FranchiseBadge } from '../components/FranchiseBadge';

export interface JoinRoomFormValues {
  roomCode: string;
  displayName: string;
  password: string;
  teamCode: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
}

interface ActiveRoomSummary {
  roomCode: string;
  roomName: string;
  phase: string;
  participantCount: number;
  maxParticipants: number;
  isDemo: boolean;
  hasPassword: boolean;
}

interface JoinRoomPageProps {
  initialRoomCode: string;
  defaultDisplayName: string;
  loading: boolean;
  error: string | null;
  onJoin: (values: JoinRoomFormValues) => Promise<void>;
}

export function JoinRoomPage({
  initialRoomCode,
  defaultDisplayName,
  loading,
  error,
  onJoin,
}: JoinRoomPageProps) {
  const [roomCode, setRoomCode] = useState(initialRoomCode || '');
  const [displayName, setDisplayName] = useState(defaultDisplayName || '');
  const [password, setPassword] = useState('');
  const [previewRoom, setPreviewRoom] = useState<RoomState | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [activeRooms, setActiveRooms] = useState<ActiveRoomSummary[]>([]);

  const [useCustomTeam, setUseCustomTeam] = useState(false);
  const [selectedFranchiseCode, setSelectedFranchiseCode] = useState(IPL_FRANCHISES[0].code);
  const [customTeamName, setCustomTeamName] = useState('Super Strikers XI');
  const [customTeamCode, setCustomTeamCode] = useState('SSX');
  const [customPaletteIdx, setCustomPaletteIdx] = useState(2);

  const loadActiveRooms = async () => {
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        setActiveRooms(data.rooms ?? []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadActiveRooms();
  }, []);

  const lookupRoom = async (codeToCheck: string) => {
    const clean = codeToCheck.trim().toUpperCase();
    if (clean.length < 4) return;
    setLookupError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setPreviewRoom(null);
        setLookupError(data.error || 'Room not found.');
        return;
      }
      setPreviewRoom(data.roomState);
      // Auto-select first available franchise if duplicate teams disabled
      const takenCodes = new Set(
        (data.roomState.participants ?? []).map((p: { teamCode: string }) => p.teamCode.toUpperCase())
      );
      if (!data.roomState.settings.allowDuplicateTeams && takenCodes.has(selectedFranchiseCode)) {
        const free = IPL_FRANCHISES.find((f) => !takenCodes.has(f.code));
        if (free) setSelectedFranchiseCode(free.code);
      }
    } catch {
      setLookupError('Unable to inspect room right now.');
    }
  };

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
      void lookupRoom(initialRoomCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode]);

  const takenCodes = new Set(
    (previewRoom?.participants ?? []).map((p) => p.teamCode.toUpperCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const franchise =
      IPL_FRANCHISES.find((f) => f.code === selectedFranchiseCode) ?? IPL_FRANCHISES[0];
    const palette = CUSTOM_TEAM_PALETTES[customPaletteIdx] ?? CUSTOM_TEAM_PALETTES[0];

    await onJoin({
      roomCode: roomCode.trim().toUpperCase(),
      displayName: displayName.trim() || 'Participant',
      password,
      teamCode: useCustomTeam ? customTeamCode.toUpperCase().slice(0, 6) || 'FX' : franchise.code,
      teamName: useCustomTeam ? customTeamName.trim() || 'Fantasy XI' : franchise.name,
      primaryColor: useCustomTeam ? palette.primary : franchise.primaryColor,
      secondaryColor: useCustomTeam ? palette.secondary : franchise.secondaryColor,
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-blue-400">Participant Entry</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
          Join an IPL Auction Room
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Enter the room code shared by your administrator (for example IPL-7X92), choose an available franchise, and step up to the live bidding table.
        </p>
      </div>

      {(error || lookupError) && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-sm text-rose-200">
          {error || lookupError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-[#0E1626] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Room Code</label>
              <div className="flex gap-2">
                <input
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="IPL-7X92"
                  className="flex-1 px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num uppercase focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => lookupRoom(roomCode)}
                  className="px-3 py-2.5 bg-[#152036] hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  Check
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
              <input
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your display name"
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {(previewRoom?.settings.hasPassword || password) && (
              <div className="sm:col-span-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  Room Password Required
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter room password"
                  className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
            )}
          </div>

          {previewRoom && (
            <div className="p-4 bg-[#070B14] border border-slate-800 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-sm font-semibold text-white">{previewRoom.settings.roomName}</div>
                <div className="text-slate-400 mt-0.5">
                  Host: {previewRoom.adminName} · Purse ₹{previewRoom.settings.startingPurseCr} Cr · Timer {previewRoom.settings.timerSeconds}s · Phase: {previewRoom.phase}
                </div>
              </div>
              <div className="font-mono-num text-amber-400 font-semibold">
                {previewRoom.participants.length} / {previewRoom.settings.maxParticipants} Teams
              </div>
            </div>
          )}

          {/* Franchise Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Select Available Franchise</span>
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
                  Custom Team
                </button>
              </div>
            </div>

            {!useCustomTeam ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {IPL_FRANCHISES.map((fr) => {
                  const isTaken =
                    Boolean(previewRoom && !previewRoom.settings.allowDuplicateTeams) &&
                    takenCodes.has(fr.code);
                  const selected = selectedFranchiseCode === fr.code && !isTaken;
                  return (
                    <button
                      key={fr.code}
                      type="button"
                      disabled={isTaken}
                      onClick={() => setSelectedFranchiseCode(fr.code)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                        isTaken
                          ? 'bg-[#070B14]/40 border-slate-800/60 opacity-45 cursor-not-allowed'
                          : selected
                            ? 'bg-blue-950/50 border-amber-400 text-white cursor-pointer'
                            : 'bg-[#070B14] border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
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
                        <div className="text-[11px] text-slate-400">
                          {isTaken ? 'Taken' : fr.code}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Custom Team Name
                  </label>
                  <input
                    required
                    value={customTeamName}
                    onChange={(e) => setCustomTeamName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Short Code</label>
                  <input
                    required
                    maxLength={5}
                    value={customTeamCode}
                    onChange={(e) => setCustomTeamCode(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-700 rounded-lg text-sm text-white font-mono-num uppercase"
                  />
                </div>
                <div className="sm:col-span-2 grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {CUSTOM_TEAM_PALETTES.map((pal, i) => (
                    <button
                      key={pal.label}
                      type="button"
                      onClick={() => setCustomPaletteIdx(i)}
                      className={`p-2 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                        customPaletteIdx === i
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-slate-800 bg-[#070B14] text-slate-400'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: pal.primary }} />
                      <span className="truncate">{pal.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !roomCode.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {loading ? 'Joining Room...' : 'Enter Auction Lobby'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Right 4 Columns: Live Server Rooms Directory */}
        <div className="lg:col-span-4 bg-[#0E1626] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="w-4 h-4 text-amber-400" />
              <span>Active Server Rooms</span>
            </div>
            <button
              type="button"
              onClick={loadActiveRooms}
              className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
              aria-label="Refresh active rooms"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {activeRooms.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No active rooms right now. Create a private room or start Demo Mode from the home page.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeRooms.map((rm) => (
                <button
                  key={rm.roomCode}
                  type="button"
                  onClick={() => {
                    setRoomCode(rm.roomCode);
                    void lookupRoom(rm.roomCode);
                  }}
                  className="w-full text-left p-3.5 bg-[#070B14] hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-sm font-bold text-amber-400">
                      {rm.roomCode}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono-num">
                      {rm.participantCount}/{rm.maxParticipants} · {rm.phase}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-200 truncate">
                    {rm.roomName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {rm.isDemo ? 'Simulated Demo' : 'Multiplayer'}
                    {rm.hasPassword ? ' · Password Protected' : ''}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
