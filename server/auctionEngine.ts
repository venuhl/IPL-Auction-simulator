import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { IPL_FRANCHISES } from '../shared/franchises.ts';
import {
  deriveRoundSet,
  getPlayerPoolByPreset,
  ROUND_SET_ORDER,
} from '../shared/players.ts';
import type {
  AuctionEvent,
  AuctionFormat,
  Participant,
  Player,
  PlayerOrderMode,
  PlayerPoolPreset,
  RoomSettings,
  RoomState,
  SquadPlayer,
  WsServerMessage,
} from '../shared/types.ts';
import { analyzeAuctionSquads } from './geminiService.ts';

interface InternalRoom {
  state: RoomState;
  passwordSalt: string | null;
  passwordHash: string | null;
  clients: Map<WebSocket, { participantId: string | null }>;
  bidTimestamps: Map<string, number[]>; // Rate limiting per participant
  resolutionTimer: ReturnType<typeof setTimeout> | null;
  botBidTimer: ReturnType<typeof setTimeout> | null;
  rtmBotTimer: ReturnType<typeof setTimeout> | null;
  lastBotEvaluatedBidKey: string;
}

function roundCr(val: number): number {
  return Math.round(val * 100) / 100;
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `IPL-${suffix}`;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function orderPlayerPool(pool: Player[], mode: PlayerOrderMode): Player[] {
  // Always enforce the strict canonical auction set order:
  // Marquee Batters (Capped) → Marquee Wicketkeepers → Marquee All-Rounders → Marquee Bowlers
  // → Capped Batters → Capped Wicketkeepers → Capped All-Rounders → Capped Bowlers
  // → Uncapped Batters → Uncapped Wicketkeepers → Uncapped All-Rounders → Uncapped Bowlers → Accelerated
  const normalized = pool.map((p) => ({
    ...p,
    roundSet: p.roundSet === 'Accelerated' ? 'Accelerated' : deriveRoundSet(p.category, p.role),
  }));
  const grouped: Player[] = [];
  for (const set of ROUND_SET_ORDER) {
    const inSet = normalized
      .filter((p) => p.roundSet === set)
      .sort((a, b) => {
        if (b.performanceRating !== a.performanceRating) {
          return b.performanceRating - a.performanceRating;
        }
        return b.basePriceCr - a.basePriceCr;
      });
    grouped.push(...(mode === 'sets_randomized' ? shuffleArray(inSet) : inSet));
  }
  return grouped;
}

export interface CreateRoomInput {
  roomName: string;
  adminId: string;
  adminDisplayName: string;
  teamCode: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
  format?: AuctionFormat;
  poolPreset?: PlayerPoolPreset;
  startingPurseCr?: number;
  minIncrementCr?: number;
  timerSeconds?: number;
  antiSnipingEnabled?: boolean;
  maxSquadSize?: number;
  minSquadSize?: number;
  maxOverseas?: number;
  maxParticipants?: number;
  finalizationSeconds?: number;
  allowDuplicateTeams?: boolean;
  playerOrderMode?: PlayerOrderMode;
  password?: string;
  isDemo?: boolean;
}

export interface JoinRoomInput {
  roomCode: string;
  userId: string;
  displayName: string;
  teamCode: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
  password?: string;
  existingParticipantId?: string;
}

class AuctionEngine {
  private rooms = new Map<string, InternalRoom>();
  private tickInterval: ReturnType<typeof setInterval>;

  constructor() {
    this.tickInterval = setInterval(() => this.onGlobalTick(), 250);
  }

  public getRoomState(roomCode: string): RoomState | null {
    const internal = this.rooms.get(roomCode.toUpperCase());
    return internal ? internal.state : null;
  }

  public listActiveRoomSummaries(): Array<{
    roomCode: string;
    roomName: string;
    phase: RoomState['phase'];
    participantCount: number;
    maxParticipants: number;
    isDemo: boolean;
    hasPassword: boolean;
    createdAt: number;
  }> {
    return Array.from(this.rooms.values())
      .map((r) => ({
        roomCode: r.state.roomCode,
        roomName: r.state.settings.roomName,
        phase: r.state.phase,
        participantCount: r.state.participants.length,
        maxParticipants: r.state.settings.maxParticipants,
        isDemo: r.state.isDemo,
        hasPassword: r.state.settings.hasPassword,
        createdAt: r.state.createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
  }

  public createRoom(input: CreateRoomInput): { roomState: RoomState; participant: Participant } {
    let roomCode = generateRoomCode();
    while (this.rooms.has(roomCode)) {
      roomCode = generateRoomCode();
    }

    const startingPurseCr = Math.max(20, Math.min(500, Number(input.startingPurseCr ?? 120)));
    const minIncrementCr = Math.max(0.05, Math.min(5, Number(input.minIncrementCr ?? 0.25)));
    const timerSeconds = Math.max(5, Math.min(120, Math.round(Number(input.timerSeconds ?? 12))));
    const maxSquadSize = Math.max(11, Math.min(30, Math.round(Number(input.maxSquadSize ?? 25))));
    const minSquadSize = Math.max(11, Math.min(maxSquadSize, Math.round(Number(input.minSquadSize ?? 18))));
    const maxOverseas = Math.max(0, Math.min(12, Math.round(Number(input.maxOverseas ?? 8))));
    const maxParticipants = Math.max(2, Math.min(12, Math.round(Number(input.maxParticipants ?? 10))));
    const finalizationSeconds = Math.max(30, Math.min(900, Math.round(Number(input.finalizationSeconds ?? 300))));
    const poolPreset: PlayerPoolPreset = input.poolPreset ?? 'full_319';
    const playerOrderMode: PlayerOrderMode =
      input.playerOrderMode === 'sets_randomized' ? 'sets_randomized' : 'sets_ordered';

    const cleanPassword = (input.password ?? '').trim();
    const hashed = cleanPassword ? hashPassword(cleanPassword) : null;

    const settings: RoomSettings = {
      roomName: input.roomName.trim().slice(0, 80) || 'IPL Mega Auction Room',
      format: input.format ?? 'Mega Auction',
      poolPreset,
      startingPurseCr: roundCr(startingPurseCr),
      minIncrementCr: roundCr(minIncrementCr),
      timerSeconds,
      antiSnipingEnabled: input.antiSnipingEnabled ?? true,
      antiSnipingThresholdSec: 3,
      antiSnipingExtendSec: 3,
      maxSquadSize,
      minSquadSize,
      maxOverseas,
      maxParticipants,
      finalizationSeconds,
      allowDuplicateTeams: input.allowDuplicateTeams ?? false,
      playerOrderMode,
      hasPassword: Boolean(hashed),
      rtmCardsPerTeam: 2,
    };

    const adminParticipant: Participant = {
      participantId: generateId('part'),
      userId: input.adminId,
      displayName: input.adminDisplayName.trim().slice(0, 60) || 'Auction Admin',
      teamCode: input.teamCode.trim().toUpperCase().slice(0, 10) || 'MI',
      teamName: input.teamName.trim().slice(0, 60) || 'Mumbai Indians',
      primaryColor: input.primaryColor || '#2563EB',
      secondaryColor: input.secondaryColor || '#EAB308',
      isAdmin: true,
      isBot: false,
      isConnected: true,
      isReady: true,
      isFinalized: false,
      startingPurseCr: settings.startingPurseCr,
      remainingPurseCr: settings.startingPurseCr,
      spentCr: 0,
      overseasCount: 0,
      rtmCardsTotal: settings.rtmCardsPerTeam,
      rtmCardsRemaining: settings.rtmCardsPerTeam,
      squad: [],
      joinedAt: Date.now(),
    };

    const rawPool = getPlayerPoolByPreset(poolPreset);
    const orderedPool = orderPlayerPool(rawPool, playerOrderMode);

    const now = Date.now();
    const state: RoomState = {
      roomCode,
      adminId: adminParticipant.participantId,
      adminName: adminParticipant.displayName,
      isDemo: Boolean(input.isDemo),
      phase: 'lobby',
      settings,
      participants: [adminParticipant],
      playerPool: orderedPool,
      currentPlayerIndex: -1,
      currentPlayerId: null,
      currentRoundSet: orderedPool[0]?.roundSet ?? 'Marquee Batters',
      currentBidCr: 0,
      currentHighestBidderId: null,
      currentHighestBidderName: null,
      currentHighestTeamName: null,
      currentHighestTeamCode: null,
      isPaused: false,
      timerEndsAt: null,
      pausedRemainingMs: null,
      antiSnipeTriggeredAt: null,
      finalizationEndsAt: null,
      rtmPrompt: null,
      resolutionBanner: null,
      bidHistory: [],
      events: [
        {
          eventId: generateId('ev'),
          eventType: 'phase_change',
          message: `Room ${roomCode} created by ${adminParticipant.displayName} (${adminParticipant.teamName}).`,
          timestamp: now,
          actorName: adminParticipant.displayName,
          teamName: adminParticipant.teamName,
        },
      ],
      summaryStats: {
        totalPlayersProcessed: 0,
        totalSold: 0,
        totalUnsold: 0,
        highestBidCr: 0,
        mostExpensivePlayerName: '—',
        mostExpensiveBuyerTeam: '—',
        totalSpentAcrossLeagueCr: 0,
      },
      aiAnalysis: null,
      aiAnalysisStatus: 'idle',
      aiAnalysisError: null,
      createdAt: now,
      updatedAt: now,
    };

    const internal: InternalRoom = {
      state,
      passwordSalt: hashed?.salt ?? null,
      passwordHash: hashed?.hash ?? null,
      clients: new Map(),
      bidTimestamps: new Map(),
      resolutionTimer: null,
      botBidTimer: null,
      rtmBotTimer: null,
      lastBotEvaluatedBidKey: '',
    };

    this.rooms.set(roomCode, internal);
    return { roomState: state, participant: adminParticipant };
  }

  public createDemoRoom(userId: string, displayName: string): { roomState: RoomState; participant: Participant } {
    const userFranchise = IPL_FRANCHISES[1]; // Mumbai Indians
    const { roomState, participant } = this.createRoom({
      roomName: 'IPL 2026 Simulated Demo Auction',
      adminId: userId,
      adminDisplayName: displayName || 'You (Host)',
      teamCode: userFranchise.code,
      teamName: userFranchise.name,
      primaryColor: userFranchise.primaryColor,
      secondaryColor: userFranchise.secondaryColor,
      format: 'Express Clash',
      poolPreset: 'marquee_32',
      startingPurseCr: 120,
      minIncrementCr: 0.25,
      timerSeconds: 10,
      antiSnipingEnabled: true,
      maxSquadSize: 25,
      minSquadSize: 18,
      maxOverseas: 8,
      maxParticipants: 6,
      finalizationSeconds: 300,
      allowDuplicateTeams: false,
      playerOrderMode: 'sets_ordered',
      isDemo: true,
    });

    const internal = this.rooms.get(roomState.roomCode)!;
    // Add 3 simulated rival franchises clearly labeled as [Simulated]
    const botFranchises = [IPL_FRANCHISES[0], IPL_FRANCHISES[2], IPL_FRANCHISES[3]]; // CSK, RCB, KKR
    const botNames = ['Aarav [Simulated]', 'Meera [Simulated]', 'Rohan [Simulated]'];

    botFranchises.forEach((fr, idx) => {
      internal.state.participants.push({
        participantId: generateId('bot'),
        userId: `sim_bot_${idx + 1}`,
        displayName: botNames[idx],
        teamCode: fr.code,
        teamName: fr.name,
        primaryColor: fr.primaryColor,
        secondaryColor: fr.secondaryColor,
        isAdmin: false,
        isBot: true,
        isConnected: true,
        isReady: true,
        isFinalized: false,
        startingPurseCr: internal.state.settings.startingPurseCr,
        remainingPurseCr: internal.state.settings.startingPurseCr,
        spentCr: 0,
        overseasCount: 0,
        rtmCardsTotal: internal.state.settings.rtmCardsPerTeam,
        rtmCardsRemaining: internal.state.settings.rtmCardsPerTeam,
        squad: [],
        joinedAt: Date.now() + idx + 1,
      });
    });

    this.pushEvent(internal, {
      eventType: 'join',
      message: 'Demo Mode initialized with 3 simulated rival franchises (CSK, RCB, KKR). All demo bids & bots are clearly labeled as simulated.',
    });

    // Start the demo auction immediately so the user lands right into live bidding!
    this.startAuction(internal.state.roomCode, participant.participantId);
    return { roomState: internal.state, participant };
  }

  public joinRoom(input: JoinRoomInput): { roomState: RoomState; participant: Participant } {
    const code = input.roomCode.trim().toUpperCase();
    const internal = this.rooms.get(code);
    if (!internal) {
      throw new Error(`Room "${code}" was not found. Double-check the room code and try again.`);
    }

    const { state } = internal;

    // Reconnection check by existing participantId or same authenticated userId
    const existing = state.participants.find(
      (p) =>
        (input.existingParticipantId && p.participantId === input.existingParticipantId) ||
        (!p.isBot && p.userId === input.userId && !input.userId.startsWith('guest_'))
    );
    if (existing) {
      existing.isConnected = true;
      state.updatedAt = Date.now();
      this.broadcastState(internal);
      return { roomState: state, participant: existing };
    }

    // Password check for new entrants
    if (internal.passwordHash && internal.passwordSalt) {
      const provided = (input.password ?? '').trim();
      if (!provided || !verifyPassword(provided, internal.passwordSalt, internal.passwordHash)) {
        throw new Error('Incorrect room password. Please ask the room administrator for the passcode.');
      }
    }

    if (state.phase !== 'lobby') {
      throw new Error('This auction has already started. Only existing participants can reconnect.');
    }

    if (state.participants.length >= state.settings.maxParticipants) {
      throw new Error(`Room is full (${state.settings.maxParticipants}/${state.settings.maxParticipants} teams).`);
    }

    const desiredCode = input.teamCode.trim().toUpperCase().slice(0, 10);
    const desiredName = input.teamName.trim().slice(0, 60);

    if (!state.settings.allowDuplicateTeams) {
      const taken = state.participants.some(
        (p) =>
          p.teamCode.toUpperCase() === desiredCode ||
          p.teamName.toLowerCase() === desiredName.toLowerCase()
      );
      if (taken) {
        throw new Error(`Franchise "${desiredName}" is already taken in this room. Choose another team or create a custom franchise.`);
      }
    }

    const participant: Participant = {
      participantId: generateId('part'),
      userId: input.userId,
      displayName: input.displayName.trim().slice(0, 60) || 'Participant',
      teamCode: desiredCode || 'FX',
      teamName: desiredName || 'Fantasy XI',
      primaryColor: input.primaryColor || '#2563EB',
      secondaryColor: input.secondaryColor || '#F59E0B',
      isAdmin: false,
      isBot: false,
      isConnected: true,
      isReady: false,
      isFinalized: false,
      startingPurseCr: state.settings.startingPurseCr,
      remainingPurseCr: state.settings.startingPurseCr,
      spentCr: 0,
      overseasCount: 0,
      rtmCardsTotal: state.settings.rtmCardsPerTeam,
      rtmCardsRemaining: state.settings.rtmCardsPerTeam,
      squad: [],
      joinedAt: Date.now(),
    };

    state.participants.push(participant);
    this.pushEvent(internal, {
      eventType: 'join',
      message: `${participant.displayName} joined as ${participant.teamName} (${participant.teamCode}).`,
      actorName: participant.displayName,
      teamName: participant.teamName,
    });
    this.broadcastState(internal);
    return { roomState: state, participant };
  }

  public attachSocket(ws: WebSocket, roomCode: string, participantId?: string): void {
    const internal = this.rooms.get(roomCode.toUpperCase());
    if (!internal) {
      this.sendToSocket(ws, { type: 'error', message: `Room ${roomCode} no longer exists.` });
      return;
    }

    internal.clients.set(ws, { participantId: participantId ?? null });
    if (participantId) {
      const part = internal.state.participants.find((p) => p.participantId === participantId);
      if (part) {
        part.isConnected = true;
      }
    }
    this.sendToSocket(ws, {
      type: 'room_state',
      state: internal.state,
      serverTime: Date.now(),
    });
    this.broadcastState(internal);
  }

  public detachSocket(ws: WebSocket): void {
    for (const internal of this.rooms.values()) {
      const meta = internal.clients.get(ws);
      if (meta) {
        internal.clients.delete(ws);
        if (meta.participantId) {
          // Check if any other socket for the same participant is still open
          const stillOpen = Array.from(internal.clients.values()).some(
            (c) => c.participantId === meta.participantId
          );
          if (!stillOpen) {
            const part = internal.state.participants.find(
              (p) => p.participantId === meta.participantId
            );
            if (part && !part.isBot) {
              part.isConnected = false;
              this.broadcastState(internal);
            }
          }
        }
      }
    }
  }

  public updatePool(
    roomCode: string,
    participantId: string,
    action: 'add' | 'edit' | 'remove' | 'import' | 'preset',
    payload: {
      player?: Player;
      playerId?: string;
      players?: Player[];
      preset?: PlayerPoolPreset;
    }
  ): RoomState {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'lobby') {
      throw new Error('Player pool can only be modified in the Lobby before the auction starts.');
    }

    if (action === 'preset' && payload.preset) {
      internal.state.settings.poolPreset = payload.preset;
      internal.state.playerPool = orderPlayerPool(
        getPlayerPoolByPreset(payload.preset),
        internal.state.settings.playerOrderMode
      );
    } else if (action === 'add' && payload.player) {
      const newPlayer: Player = {
        ...payload.player,
        id: payload.player.id || generateId('cust'),
        status: 'upcoming',
        soldToParticipantId: null,
        soldToTeamName: null,
        soldPriceCr: null,
      };
      internal.state.playerPool.push(newPlayer);
    } else if (action === 'edit' && payload.player) {
      const idx = internal.state.playerPool.findIndex((p) => p.id === payload.player!.id);
      if (idx === -1) throw new Error('Player not found in pool.');
      internal.state.playerPool[idx] = {
        ...internal.state.playerPool[idx],
        ...payload.player,
      };
    } else if (action === 'remove' && payload.playerId) {
      internal.state.playerPool = internal.state.playerPool.filter(
        (p) => p.id !== payload.playerId
      );
    } else if (action === 'import' && Array.isArray(payload.players)) {
      const sanitized = payload.players.slice(0, 120).map((p) => ({
        ...p,
        id: p.id || generateId('imp'),
        status: 'upcoming' as const,
        soldToParticipantId: null,
        soldToTeamName: null,
        soldPriceCr: null,
      }));
      internal.state.playerPool.push(...sanitized);
    }

    internal.state.updatedAt = Date.now();
    this.broadcastState(internal);
    return internal.state;
  }

  public toggleReady(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    const part = internal.state.participants.find((p) => p.participantId === participantId);
    if (!part) throw new Error('Participant not found.');
    part.isReady = !part.isReady;
    internal.state.updatedAt = Date.now();
    this.broadcastState(internal);
  }

  public updateTeam(
    roomCode: string,
    participantId: string,
    teamCode: string,
    teamName: string,
    primaryColor: string,
    secondaryColor: string
  ): void {
    const internal = this.requireRoom(roomCode);
    if (internal.state.phase !== 'lobby') {
      throw new Error('Teams cannot be changed once the auction is live.');
    }
    const part = internal.state.participants.find((p) => p.participantId === participantId);
    if (!part) throw new Error('Participant not found.');

    const cleanCode = teamCode.trim().toUpperCase().slice(0, 10);
    const cleanName = teamName.trim().slice(0, 60);

    if (!internal.state.settings.allowDuplicateTeams) {
      const taken = internal.state.participants.some(
        (p) =>
          p.participantId !== participantId &&
          (p.teamCode.toUpperCase() === cleanCode ||
            p.teamName.toLowerCase() === cleanName.toLowerCase())
      );
      if (taken) {
        throw new Error(`Franchise "${cleanName}" is already selected by another participant.`);
      }
    }

    part.teamCode = cleanCode;
    part.teamName = cleanName;
    part.primaryColor = primaryColor;
    part.secondaryColor = secondaryColor;
    internal.state.updatedAt = Date.now();
    this.broadcastState(internal);
  }

  public startAuction(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'lobby') return;
    if (internal.state.playerPool.length === 0) {
      throw new Error('Cannot start auction with an empty player pool.');
    }

    internal.state.playerPool = orderPlayerPool(
      internal.state.playerPool,
      internal.state.settings.playerOrderMode
    );
    internal.state.phase = 'live';
    internal.state.isPaused = false;
    internal.state.currentPlayerIndex = -1;
    this.pushEvent(internal, {
      eventType: 'phase_change',
      message: `Live Auction started by ${internal.state.adminName} with ${internal.state.playerPool.length} players in the pool.`,
      actorName: internal.state.adminName,
    });
    this.advanceToNextPlayer(internal);
  }

  public placeBid(
    roomCode: string,
    participantId: string,
    requestedAmountCr: number,
    ws?: WebSocket
  ): void {
    const internal = this.requireRoom(roomCode);
    const { state } = internal;

    const reject = (reason: string) => {
      if (ws) {
        this.sendToSocket(ws, { type: 'bid_rejected', message: reason });
      }
    };

    if (state.phase !== 'live') {
      return reject('Bidding is only open during the Live Auction phase.');
    }
    if (state.isPaused) {
      return reject('Auction is currently paused by the administrator.');
    }
    if (state.rtmPrompt) {
      return reject('Right to Match (RTM) decision in progress. Please wait.');
    }
    if (state.resolutionBanner) {
      return reject('Current lot is resolving. Please wait for the next player.');
    }
    if (!state.timerEndsAt || Date.now() >= state.timerEndsAt) {
      return reject('Bidding timer has expired for this player.');
    }

    const participant = state.participants.find((p) => p.participantId === participantId);
    if (!participant) {
      return reject('Participant session not recognized.');
    }

    // Rate limiting (non-bot human participants: max 5 bids in 2s, min 200ms between bids)
    if (!participant.isBot) {
      const now = Date.now();
      const recent = (internal.bidTimestamps.get(participantId) ?? []).filter(
        (t) => now - t < 2000
      );
      if (recent.length >= 5 || (recent.length > 0 && now - recent[recent.length - 1] < 200)) {
        return reject('Bidding too rapidly. Please wait a brief moment.');
      }
      recent.push(now);
      internal.bidTimestamps.set(participantId, recent);
    }

    const currentPlayer = state.playerPool[state.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.status !== 'live') {
      return reject('No active player on the auction stage.');
    }

    if (state.currentHighestBidderId === participant.participantId) {
      return reject('You already hold the highest bid for this player.');
    }

    // Squad size & overseas rules enforced authoritatively on server
    if (participant.squad.length >= state.settings.maxSquadSize) {
      return reject(
        `Squad limit reached (${participant.squad.length}/${state.settings.maxSquadSize} players).`
      );
    }

    if (currentPlayer.isOverseas && participant.overseasCount >= state.settings.maxOverseas) {
      return reject(
        `Overseas limit reached (${participant.overseasCount}/${state.settings.maxOverseas} overseas players).`
      );
    }

    const amountCr = roundCr(Number(requestedAmountCr));
    if (!Number.isFinite(amountCr) || amountCr <= 0) {
      return reject('Invalid bid amount.');
    }

    const standardBidCr =
      state.currentHighestBidderId === null
        ? currentPlayer.basePriceCr
        : roundCr(state.currentBidCr + state.settings.minIncrementCr);

    if (Math.abs(amountCr - standardBidCr) > 0.001) {
      return reject(
        `Bid must match the standardized bid amount of ₹${standardBidCr.toFixed(2)} Cr.`
      );
    }

    if (amountCr > participant.remainingPurseCr + 0.001) {
      return reject(
        `Insufficient purse! Your remaining budget is ₹${participant.remainingPurseCr.toFixed(2)} Cr.`
      );
    }

    const previousLeaderId = state.currentHighestBidderId;

    // Atomic state update
    state.currentBidCr = amountCr;
    state.currentHighestBidderId = participant.participantId;
    state.currentHighestBidderName = participant.displayName;
    state.currentHighestTeamName = participant.teamName;
    state.currentHighestTeamCode = participant.teamCode;

    // Anti-sniping rule: if bid arrives in final threshold seconds, extend timer
    const now = Date.now();
    const remainingMs = (state.timerEndsAt ?? now) - now;
    if (
      state.settings.antiSnipingEnabled &&
      remainingMs <= state.settings.antiSnipingThresholdSec * 1000
    ) {
      state.timerEndsAt = now + Math.max(remainingMs + state.settings.antiSnipingExtendSec * 1000, state.settings.antiSnipingExtendSec * 1000);
      state.antiSnipeTriggeredAt = now;
    } else if (state.settings.timerSeconds >= 8 && remainingMs < 5000) {
      // Smooth minimum reset window if anti-sniping is enabled
      if (state.settings.antiSnipingEnabled) {
        state.timerEndsAt = now + Math.min(state.settings.timerSeconds * 1000, 6000);
      }
    }

    state.bidHistory.unshift({
      bidId: generateId('bid'),
      playerId: currentPlayer.id,
      playerName: currentPlayer.fullName,
      participantId: participant.participantId,
      displayName: participant.displayName,
      teamCode: participant.teamCode,
      teamName: participant.teamName,
      amountCr,
      timestamp: now,
    });
    if (state.bidHistory.length > 250) {
      state.bidHistory.length = 250;
    }

    this.pushEvent(internal, {
      eventType: 'bid',
      message: `${participant.displayName} (${participant.teamCode}) bid ₹${amountCr.toFixed(2)} Cr for ${currentPlayer.fullName}.`,
      amountCr,
      playerName: currentPlayer.fullName,
      teamName: participant.teamName,
      actorName: participant.displayName,
    });

    // Notify outbid previous leader directly
    if (previousLeaderId && previousLeaderId !== participant.participantId) {
      for (const [sock, meta] of internal.clients.entries()) {
        if (meta.participantId === previousLeaderId) {
          this.sendToSocket(sock, {
            type: 'outbid_alert',
            outbidByTeam: participant.teamName,
            newBidCr: amountCr,
            playerName: currentPlayer.fullName,
            message: `Outbid! ${participant.teamName} bid ₹${amountCr.toFixed(2)} Cr for ${currentPlayer.fullName}.`,
          });
        }
      }
    }

    this.broadcastState(internal);
    this.scheduleDemoBotEvaluation(internal);
  }

  public handleRtmDecision(
    roomCode: string,
    participantId: string,
    decision: 'match' | 'decline',
    ws?: WebSocket
  ): void {
    const internal = this.requireRoom(roomCode);
    const { state } = internal;

    const reject = (reason: string) => {
      if (ws) {
        this.sendToSocket(ws, { type: 'error', message: reason });
      }
    };

    if (state.phase !== 'live' || !state.rtmPrompt) {
      return reject('No active Right to Match (RTM) window.');
    }
    if (state.isPaused) {
      return reject('Auction is currently paused by the administrator.');
    }
    if (state.rtmPrompt.rtmParticipantId !== participantId) {
      return reject(`Only ${state.rtmPrompt.rtmTeamName} can respond to this RTM card prompt.`);
    }

    this.resolveRtmDecision(internal, decision, false);
  }

  public pauseAuction(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'live' || internal.state.isPaused) return;
    internal.state.isPaused = true;
    if (internal.state.rtmPrompt) {
      internal.state.pausedRemainingMs = Math.max(
        1000,
        internal.state.rtmPrompt.expiresAt - Date.now()
      );
      this.clearRtmBotTimer(internal);
    } else {
      internal.state.pausedRemainingMs = internal.state.timerEndsAt
        ? Math.max(1000, internal.state.timerEndsAt - Date.now())
        : internal.state.settings.timerSeconds * 1000;
      internal.state.timerEndsAt = null;
    }
    this.clearBotTimer(internal);
    this.pushEvent(internal, {
      eventType: 'admin_action',
      message: `Auction paused by administrator (${internal.state.adminName}).`,
      actorName: internal.state.adminName,
    });
    this.broadcastState(internal);
  }

  public resumeAuction(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'live' || !internal.state.isPaused) return;
    internal.state.isPaused = false;
    const ms = internal.state.pausedRemainingMs ?? internal.state.settings.timerSeconds * 1000;
    internal.state.pausedRemainingMs = null;

    if (internal.state.rtmPrompt) {
      internal.state.rtmPrompt.expiresAt = Date.now() + ms;
      this.pushEvent(internal, {
        eventType: 'admin_action',
        message: `Auction resumed by administrator (${internal.state.adminName}).`,
        actorName: internal.state.adminName,
      });
      this.broadcastState(internal);
      this.scheduleBotRtmDecision(internal);
      return;
    }

    internal.state.timerEndsAt = Date.now() + ms;
    this.pushEvent(internal, {
      eventType: 'admin_action',
      message: `Auction resumed by administrator (${internal.state.adminName}).`,
      actorName: internal.state.adminName,
    });
    this.broadcastState(internal);
    this.scheduleDemoBotEvaluation(internal);
  }

  public skipCurrentPlayer(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'live') return;
    if (internal.state.rtmPrompt) {
      this.resolveRtmDecision(internal, 'decline', false);
      return;
    }
    const current = internal.state.playerPool[internal.state.currentPlayerIndex];
    if (!current) return;
    if (internal.state.currentHighestBidderId) {
      // Finalize sale immediately if bids exist, otherwise mark unsold
      this.resolveCurrentPlayer(internal);
      return;
    }
    current.status = 'unsold';
    this.pushEvent(internal, {
      eventType: 'skip',
      message: `Admin skipped ${current.fullName} (marked Unsold).`,
      playerName: current.fullName,
      actorName: internal.state.adminName,
    });
    this.recomputeSummaryStats(internal.state);
    this.advanceToNextPlayer(internal);
  }

  public nextNow(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.resolutionTimer) {
      clearTimeout(internal.resolutionTimer);
      internal.resolutionTimer = null;
      internal.state.resolutionBanner = null;
      this.advanceToNextPlayer(internal);
    }
  }

  public reintroduceUnsoldPlayer(roomCode: string, participantId: string, playerId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (internal.state.phase !== 'live') {
      throw new Error('Players can only be reintroduced during the Live Auction phase.');
    }
    const idx = internal.state.playerPool.findIndex((p) => p.id === playerId);
    const target = idx >= 0 ? internal.state.playerPool[idx] : undefined;
    if (!target || target.status !== 'unsold') {
      throw new Error('Only unsold players can be reintroduced.');
    }
    target.status = 'upcoming';
    target.roundSet = 'Accelerated';
    // Move reintroduced player to the end of the pool so all remaining main sets finish first
    internal.state.playerPool.splice(idx, 1);
    internal.state.playerPool.push(target);
    if (internal.state.currentPlayerId) {
      internal.state.currentPlayerIndex = internal.state.playerPool.findIndex(
        (p) => p.id === internal.state.currentPlayerId
      );
    }
    this.pushEvent(internal, {
      eventType: 'admin_action',
      message: `Admin reintroduced unsold player ${target.fullName} into the Accelerated Round.`,
      playerName: target.fullName,
      actorName: internal.state.adminName,
    });
    this.recomputeSummaryStats(internal.state);
    this.broadcastState(internal);
  }

  public logAdminCorrection(
    roomCode: string,
    participantId: string,
    note: string,
    targetParticipantId?: string,
    refundPurseDeltaCr?: number
  ): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    const cleanNote = note.trim().slice(0, 180);
    if (!cleanNote) {
      throw new Error('A clear audit reason is required for any administrative correction.');
    }

    let detail = `Logged Admin Correction: ${cleanNote}`;
    if (targetParticipantId && typeof refundPurseDeltaCr === 'number' && Number.isFinite(refundPurseDeltaCr)) {
      const boundedDelta = roundCr(Math.max(-20, Math.min(20, refundPurseDeltaCr)));
      const target = internal.state.participants.find((p) => p.participantId === targetParticipantId);
      if (target && boundedDelta !== 0) {
        const nextPurse = roundCr(
          Math.max(0, Math.min(target.startingPurseCr, target.remainingPurseCr + boundedDelta))
        );
        target.remainingPurseCr = nextPurse;
        target.spentCr = roundCr(target.startingPurseCr - nextPurse);
        detail = `Logged Admin Correction (${target.teamCode} purse adjusted by ${boundedDelta > 0 ? '+' : ''}₹${boundedDelta.toFixed(2)} Cr): ${cleanNote}`;
      }
    }

    this.pushEvent(internal, {
      eventType: 'admin_action',
      message: detail,
      actorName: internal.state.adminName,
    });
    this.recomputeSummaryStats(internal.state);
    this.broadcastState(internal);
  }

  public endAuctionEarly(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    const unauctionedCount = internal.state.playerPool.filter(
      (p) => p.status === 'upcoming' || p.status === 'live'
    ).length;
    if (unauctionedCount > 0) {
      throw new Error(
        `Cannot end the auction early (${unauctionedCount} player${unauctionedCount === 1 ? '' : 's'} still unauctioned). The 5-minute team finalization begins automatically only after all players have been auctioned.`
      );
    }
    if (internal.state.phase === 'live') {
      this.enterFinalizationPhase(internal);
    }
  }

  public demoFastForward(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    if (!internal.state.isDemo || internal.state.phase !== 'live') return;

    this.clearTimers(internal);
    internal.state.rtmPrompt = null;
    const { state } = internal;

    // Quickly simulate remaining players across all teams respecting purse, squad cap & overseas cap
    for (const player of state.playerPool) {
      if (player.status === 'sold' || player.status === 'ai_assigned') continue;

      const eligible = state.participants.filter((p) => {
        if (p.squad.length >= state.settings.maxSquadSize) return false;
        if (player.isOverseas && p.overseasCount >= state.settings.maxOverseas) return false;
        // Reserve minimum budget for remaining slots
        const needed = Math.max(0, state.settings.minSquadSize - p.squad.length - 1);
        const maxSpend = p.remainingPurseCr - needed * 0.4;
        return maxSpend >= player.basePriceCr;
      });

      if (eligible.length === 0 || (player.performanceRating < 81 && crypto.randomInt(0, 100) < 25)) {
        player.status = 'unsold';
        continue;
      }

      // Weighted winner pick favoring teams with higher remaining purse & role need
      const scored = eligible.map((p) => {
        const roleCount = p.squad.filter((s) => s.role === player.role).length;
        const needWeight = Math.max(1, 6 - roleCount);
        const purseWeight = p.remainingPurseCr / state.settings.startingPurseCr;
        const score = needWeight * 10 + purseWeight * 25 + crypto.randomInt(0, 18);
        return { p, score };
      });
      scored.sort((a, b) => b.score - a.score);
      const winner = scored[0].p;

      const fairCeiling = this.estimatePlayerMarketValue(player, state.settings.startingPurseCr);
      const reserve = Math.max(0, state.settings.minSquadSize - winner.squad.length - 1) * 0.4;
      const cap = Math.max(player.basePriceCr, Math.min(fairCeiling, winner.remainingPurseCr - reserve));
      const steps = Math.max(0, Math.floor((cap - player.basePriceCr) / state.settings.minIncrementCr));
      const winningSteps = steps > 0 ? crypto.randomInt(Math.floor(steps * 0.45), steps + 1) : 0;
      const priceCr = roundCr(player.basePriceCr + winningSteps * state.settings.minIncrementCr);

      this.assignPlayerToParticipant(winner, player, priceCr, false);
    }

    this.pushEvent(internal, {
      eventType: 'admin_action',
      message: 'Demo Mode fast-forwarded all remaining auction lots in set order with simulated team bidding.',
      actorName: state.adminName,
    });
    this.enterFinalizationPhase(internal);
  }

  public startFinalizationPhase(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    this.requireAdmin(internal, participantId);
    const unauctionedCount = internal.state.playerPool.filter(
      (p) => p.status === 'upcoming' || p.status === 'live'
    ).length;
    if (internal.state.phase === 'live' || unauctionedCount > 0) {
      throw new Error(
        'Team finalization cannot be started early. The 5-minute finalization timer begins automatically only after all players have been auctioned.'
      );
    }
    if (internal.state.phase !== 'summary') return;
    this.enterFinalizationPhase(internal);
  }

  public confirmFinalSquad(roomCode: string, participantId: string): void {
    const internal = this.requireRoom(roomCode);
    if (internal.state.phase !== 'finalization' && internal.state.phase !== 'summary') return;
    const part = internal.state.participants.find((p) => p.participantId === participantId);
    if (!part) throw new Error('Participant not found.');
    part.isFinalized = true;
    this.pushEvent(internal, {
      eventType: 'phase_change',
      message: `${part.displayName} confirmed final squad for ${part.teamName} (${part.squad.length} players, ₹${part.remainingPurseCr.toFixed(2)} Cr left).`,
      actorName: part.displayName,
      teamName: part.teamName,
    });
    this.broadcastState(internal);
  }

  public runAiSquadCompletion(roomCode: string, participantId?: string): RoomState {
    const internal = this.requireRoom(roomCode);
    if (participantId) {
      this.requireAdmin(internal, participantId);
    }
    const { state } = internal;
    const unauctionedCount = state.playerPool.filter(
      (p) => p.status === 'upcoming' || p.status === 'live'
    ).length;
    if (state.phase === 'live' || unauctionedCount > 0) {
      throw new Error(
        'AI squad completion can only run after all players in the auction pool have been auctioned.'
      );
    }
    state.finalizationEndsAt = null;
    state.phase = 'ai_completion';

    // Lock all squads
    for (const p of state.participants) {
      p.isFinalized = true;
    }

    // Gather eligible remaining pool: unsold or upcoming players not already owned
    const ownedIds = new Set<string>();
    for (const p of state.participants) {
      for (const s of p.squad) {
        ownedIds.add(s.playerId);
      }
    }

    const availablePool: Player[] = state.playerPool.filter(
      (pl) => !ownedIds.has(pl.id) && (pl.status === 'unsold' || pl.status === 'upcoming')
    );

    // Weighted cricket-logic squad completion loop for teams with < minSquadSize
    const incompleteTeams = state.participants.filter(
      (p) => p.squad.length < state.settings.minSquadSize
    );

    let totalAiPicks = 0;

    // Round-robin fill so all incomplete teams receive fair role balance from remaining pool
    let progress = true;
    while (progress) {
      progress = false;
      for (const team of incompleteTeams) {
        if (team.squad.length >= state.settings.minSquadSize) continue;
        if (team.squad.length >= state.settings.maxSquadSize) continue;

        const remainingSlots = state.settings.minSquadSize - team.squad.length;
        const wkCount = team.squad.filter((s) => s.role === 'Wicketkeeper Batter').length;
        const bowlerCount = team.squad.filter((s) => s.role === 'Bowler').length;
        const allRounderCount = team.squad.filter((s) => s.role === 'All-Rounder').length;
        const batterCount = team.squad.filter((s) => s.role === 'Batter').length;

        const overseasSlotsLeft = state.settings.maxOverseas - team.overseasCount;

        // Filter strictly eligible players: not taken, respects overseas cap, respects purse
        const candidates = availablePool.filter((pl) => {
          if (ownedIds.has(pl.id)) return false;
          if (pl.isOverseas && overseasSlotsLeft <= 0) return false;
          const aiPrice = Math.min(pl.basePriceCr, 1.0);
          return aiPrice <= team.remainingPurseCr + 0.001;
        });

        if (candidates.length === 0) continue;

        // Reserve enough budget for remaining slots (at least ₹0.30 Cr per remaining slot)
        const minReserveForRest = Math.max(0, (remainingSlots - 1) * 0.3);
        const budgetSafeCandidates = candidates.filter(
          (pl) => Math.min(pl.basePriceCr, 1.0) <= team.remainingPurseCr - minReserveForRest + 0.001
        );
        const poolToScore = budgetSafeCandidates.length > 0 ? budgetSafeCandidates : candidates;

        // Score candidates with cricket balance logic + controlled randomness
        const scored = poolToScore.map((pl) => {
          let weight = pl.performanceRating * 0.4;
          if (wkCount < 2 && pl.role === 'Wicketkeeper Batter') weight += 35;
          if (bowlerCount < 6 && pl.role === 'Bowler') weight += 24;
          if (allRounderCount < 4 && pl.role === 'All-Rounder') weight += 20;
          if (batterCount < 6 && pl.role === 'Batter') weight += 18;
          if (!pl.isOverseas) weight += 6; // preserve overseas flexibility
          // Prefer budget-efficient picks when purse is tight
          const price = Math.min(pl.basePriceCr, 1.0);
          if (team.remainingPurseCr < remainingSlots * 1.2) {
            weight += Math.max(0, (1.5 - price) * 18);
          }
          weight += crypto.randomInt(0, 12);
          return { pl, weight, price };
        });

        scored.sort((a, b) => b.weight - a.weight);
        const chosen = scored[0];
        if (!chosen) continue;

        // Compute fair AI-completion price (capped at basePriceCr and never exceeding remaining purse)
        const priceCr = roundCr(Math.min(chosen.pl.basePriceCr, team.remainingPurseCr));
        if (priceCr > team.remainingPurseCr + 0.001) continue;

        ownedIds.add(chosen.pl.id);
        this.assignPlayerToParticipant(team, chosen.pl, priceCr, true);
        totalAiPicks += 1;
        progress = true;

        this.pushEvent(internal, {
          eventType: 'ai_complete',
          message: `AI Squad Completion added ${chosen.pl.fullName} (${chosen.pl.role}) to ${team.teamName} for ₹${priceCr.toFixed(2)} Cr.`,
          amountCr: priceCr,
          playerName: chosen.pl.fullName,
          teamName: team.teamName,
        });
      }
    }

    if (totalAiPicks === 0) {
      this.pushEvent(internal, {
        eventType: 'ai_complete',
        message: 'AI Squad Completion checked all rosters — all eligible squads are locked.',
      });
    } else {
      this.pushEvent(internal, {
        eventType: 'ai_complete',
        message: `AI Squad Completion assigned ${totalAiPicks} players across incomplete squads within budget & overseas limits.`,
      });
    }

    this.recomputeSummaryStats(state);
    state.updatedAt = Date.now();
    this.broadcastState(internal);
    return state;
  }

  public async triggerAiAnalysis(roomCode: string, participantId?: string): Promise<RoomState> {
    const internal = this.requireRoom(roomCode);
    if (participantId) {
      this.requireAdmin(internal, participantId);
    }
    const { state } = internal;
    const unauctionedCount = state.playerPool.filter(
      (p) => p.status === 'upcoming' || p.status === 'live'
    ).length;
    if (state.phase === 'live' || unauctionedCount > 0) {
      throw new Error(
        'Gemini AI squad analysis can only run after all players have been auctioned.'
      );
    }

    // Ensure AI squad completion ran if still in summary/finalization
    if (state.phase === 'summary' || state.phase === 'finalization') {
      this.runAiSquadCompletion(roomCode);
    }

    if (state.aiAnalysisStatus === 'running') {
      return state;
    }

    state.aiAnalysisStatus = 'running';
    state.aiAnalysisError = null;
    this.broadcastState(internal);

    try {
      const analysis = await analyzeAuctionSquads(state);
      state.aiAnalysis = analysis;
      state.aiAnalysisStatus = 'ready';
      state.aiAnalysisError = null;
      state.phase = 'results';
      this.pushEvent(internal, {
        eventType: 'phase_change',
        message: `Gemini AI Squad Analysis complete! AI-Predicted Auction Champion: ${analysis.championTeamName}.`,
        teamName: analysis.championTeamName,
      });
      state.updatedAt = Date.now();
      this.broadcastState(internal);
      return state;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to run Gemini AI squad analysis.';
      state.aiAnalysisStatus = 'error';
      state.aiAnalysisError = msg;
      state.updatedAt = Date.now();
      this.broadcastState(internal);
      throw new Error(msg);
    }
  }

  // ===================== INTERNAL TICK & STATE MACHINE =====================

  private onGlobalTick(): void {
    const now = Date.now();
    for (const internal of this.rooms.values()) {
      const { state } = internal;

      if (
        state.phase === 'live' &&
        !state.isPaused &&
        state.rtmPrompt &&
        now >= state.rtmPrompt.expiresAt
      ) {
        this.resolveRtmDecision(internal, 'decline', true);
      } else if (
        state.phase === 'live' &&
        !state.isPaused &&
        !state.rtmPrompt &&
        !state.resolutionBanner &&
        state.timerEndsAt &&
        now >= state.timerEndsAt
      ) {
        this.resolveCurrentPlayer(internal);
      }

      if (
        state.phase === 'finalization' &&
        state.finalizationEndsAt &&
        now >= state.finalizationEndsAt
      ) {
        this.runAiSquadCompletion(state.roomCode);
      }
    }
  }

  private resolveCurrentPlayer(internal: InternalRoom): void {
    this.clearBotTimer(internal);
    this.clearRtmBotTimer(internal);
    const { state } = internal;
    const current = state.playerPool[state.currentPlayerIndex];
    if (!current || current.status !== 'live') return;

    state.timerEndsAt = null;
    const now = Date.now();

    if (state.currentHighestBidderId && state.currentBidCr > 0) {
      const winner = state.participants.find(
        (p) => p.participantId === state.currentHighestBidderId
      );
      if (winner) {
        // Check if another franchise in the room holds Right to Match (RTM) eligibility
        const rtmHolder = state.participants.find(
          (p) =>
            p.participantId !== winner.participantId &&
            current.previousTeam &&
            p.teamCode.toUpperCase() === current.previousTeam.toUpperCase() &&
            p.rtmCardsRemaining > 0 &&
            p.remainingPurseCr >= state.currentBidCr - 0.001 &&
            p.squad.length < state.settings.maxSquadSize &&
            (!current.isOverseas || p.overseasCount < state.settings.maxOverseas)
        );

        if (rtmHolder) {
          state.rtmPrompt = {
            playerId: current.id,
            playerName: current.fullName,
            playerRole: current.role,
            winningBidderId: winner.participantId,
            winningTeamName: winner.teamName,
            winningTeamCode: winner.teamCode,
            winningTeamColor: winner.primaryColor,
            matchedPriceCr: state.currentBidCr,
            rtmParticipantId: rtmHolder.participantId,
            rtmTeamName: rtmHolder.teamName,
            rtmTeamCode: rtmHolder.teamCode,
            rtmTeamColor: rtmHolder.primaryColor,
            rtmCardsRemaining: rtmHolder.rtmCardsRemaining,
            expiresAt: now + 10000,
          };
          this.pushEvent(internal, {
            eventType: 'rtm',
            message: `RTM OPTION: ${rtmHolder.teamName} (${rtmHolder.rtmCardsRemaining}/${rtmHolder.rtmCardsTotal} RTM left) has 10s to match ${winner.teamName}'s ₹${state.currentBidCr.toFixed(2)} Cr bid for ${current.fullName}.`,
            amountCr: state.currentBidCr,
            playerName: current.fullName,
            teamName: rtmHolder.teamName,
          });
          state.updatedAt = now;
          this.broadcastState(internal);
          this.scheduleBotRtmDecision(internal);
          return;
        }

        this.finalizeSale(internal, winner, current, state.currentBidCr, false);
        return;
      }
    }

    current.status = 'unsold';
    state.resolutionBanner = {
      type: 'UNSOLD',
      playerId: current.id,
      playerName: current.fullName,
      role: current.role,
      resolvedAt: now,
    };
    this.pushEvent(internal, {
      eventType: 'unsold',
      message: `${current.fullName} went UNSOLD at base price ₹${current.basePriceCr.toFixed(2)} Cr.`,
      playerName: current.fullName,
    });

    this.recomputeSummaryStats(state);
    state.updatedAt = now;
    this.broadcastState(internal);

    internal.resolutionTimer = setTimeout(() => {
      internal.resolutionTimer = null;
      internal.state.resolutionBanner = null;
      this.advanceToNextPlayer(internal);
    }, 3000);
  }

  private scheduleBotRtmDecision(internal: InternalRoom): void {
    this.clearRtmBotTimer(internal);
    const { state } = internal;
    const prompt = state.rtmPrompt;
    if (!prompt || state.phase !== 'live' || state.isPaused) return;

    const rtmHolder = state.participants.find(
      (p) => p.participantId === prompt.rtmParticipantId
    );
    if (!rtmHolder || !rtmHolder.isBot) return;

    const current = state.playerPool[state.currentPlayerIndex];
    if (!current || current.id !== prompt.playerId) return;

    const delayMs = crypto.randomInt(2000, 3200);
    internal.rtmBotTimer = setTimeout(() => {
      internal.rtmBotTimer = null;
      if (state.phase !== 'live' || state.isPaused || !state.rtmPrompt) return;
      if (state.rtmPrompt.playerId !== current.id) return;

      const marketVal = this.estimatePlayerMarketValue(current, state.settings.startingPurseCr);
      const slotsReserve = Math.max(0, state.settings.minSquadSize - rtmHolder.squad.length - 1) * 0.5;
      const affordable = prompt.matchedPriceCr <= rtmHolder.remainingPurseCr - slotsReserve;
      const shouldMatch = affordable && prompt.matchedPriceCr <= marketVal * 1.12;

      this.resolveRtmDecision(internal, shouldMatch ? 'match' : 'decline', false);
    }, delayMs);
  }

  private resolveRtmDecision(
    internal: InternalRoom,
    decision: 'match' | 'decline',
    timedOut = false
  ): void {
    this.clearRtmBotTimer(internal);
    const { state } = internal;
    const prompt = state.rtmPrompt;
    if (!prompt) return;

    state.rtmPrompt = null;

    const current = state.playerPool.find((p) => p.id === prompt.playerId);
    const originalWinner = state.participants.find(
      (p) => p.participantId === prompt.winningBidderId
    );
    const rtmHolder = state.participants.find(
      (p) => p.participantId === prompt.rtmParticipantId
    );

    if (!current || !originalWinner) {
      this.advanceToNextPlayer(internal);
      return;
    }

    const canExerciseRtm =
      decision === 'match' &&
      rtmHolder &&
      rtmHolder.rtmCardsRemaining > 0 &&
      rtmHolder.remainingPurseCr >= prompt.matchedPriceCr - 0.001 &&
      rtmHolder.squad.length < state.settings.maxSquadSize &&
      (!current.isOverseas || rtmHolder.overseasCount < state.settings.maxOverseas);

    if (canExerciseRtm && rtmHolder) {
      rtmHolder.rtmCardsRemaining = Math.max(0, rtmHolder.rtmCardsRemaining - 1);
      this.finalizeSale(internal, rtmHolder, current, prompt.matchedPriceCr, true);
      return;
    }

    if (rtmHolder) {
      this.pushEvent(internal, {
        eventType: 'rtm',
        message: timedOut
          ? `${rtmHolder.teamName} RTM window expired — ${current.fullName} goes to ${originalWinner.teamName} for ₹${prompt.matchedPriceCr.toFixed(2)} Cr.`
          : `${rtmHolder.teamName} declined RTM for ${current.fullName}.`,
        playerName: current.fullName,
        teamName: rtmHolder.teamName,
      });
    }

    this.finalizeSale(internal, originalWinner, current, prompt.matchedPriceCr, false);
  }

  private finalizeSale(
    internal: InternalRoom,
    buyer: Participant,
    player: Player,
    priceCr: number,
    viaRtm: boolean
  ): void {
    const { state } = internal;
    const now = Date.now();
    this.assignPlayerToParticipant(buyer, player, priceCr, false, viaRtm);

    state.resolutionBanner = {
      type: 'SOLD',
      playerId: player.id,
      playerName: player.fullName,
      role: player.role,
      teamName: buyer.teamName,
      teamCode: buyer.teamCode,
      teamColor: buyer.primaryColor,
      priceCr,
      viaRtm,
      resolvedAt: now,
    };

    if (viaRtm) {
      this.pushEvent(internal, {
        eventType: 'rtm',
        message: `RTM MATCHED! ${buyer.teamName} used an RTM card to retain ${player.fullName} for ₹${priceCr.toFixed(2)} Cr (${buyer.rtmCardsRemaining}/${buyer.rtmCardsTotal} RTM left · ₹${buyer.remainingPurseCr.toFixed(2)} Cr remaining).`,
        amountCr: priceCr,
        playerName: player.fullName,
        teamName: buyer.teamName,
      });
    } else {
      this.pushEvent(internal, {
        eventType: 'sold',
        message: `SOLD! ${player.fullName} sold to ${buyer.teamName} for ₹${priceCr.toFixed(2)} Cr. (${buyer.teamCode} has ₹${buyer.remainingPurseCr.toFixed(2)} Cr remaining)`,
        amountCr: priceCr,
        playerName: player.fullName,
        teamName: buyer.teamName,
      });
    }

    this.recomputeSummaryStats(state);
    state.updatedAt = now;
    this.broadcastState(internal);

    internal.resolutionTimer = setTimeout(() => {
      internal.resolutionTimer = null;
      internal.state.resolutionBanner = null;
      this.advanceToNextPlayer(internal);
    }, 3000);
  }

  private advanceToNextPlayer(internal: InternalRoom): void {
    this.clearBotTimer(internal);
    this.clearRtmBotTimer(internal);
    const { state } = internal;
    state.rtmPrompt = null;
    const nextIdx = state.playerPool.findIndex((p) => p.status === 'upcoming');

    if (nextIdx === -1) {
      this.enterFinalizationPhase(internal);
      return;
    }

    const nextPlayer = state.playerPool[nextIdx];
    nextPlayer.status = 'live';
    state.currentPlayerIndex = nextIdx;
    state.currentPlayerId = nextPlayer.id;
    state.currentRoundSet = nextPlayer.roundSet;
    state.currentBidCr = 0;
    state.currentHighestBidderId = null;
    state.currentHighestBidderName = null;
    state.currentHighestTeamName = null;
    state.currentHighestTeamCode = null;
    state.antiSnipeTriggeredAt = null;
    state.timerEndsAt = Date.now() + state.settings.timerSeconds * 1000;
    state.updatedAt = Date.now();
    internal.lastBotEvaluatedBidKey = '';

    this.broadcastState(internal);
    this.scheduleDemoBotEvaluation(internal);
  }

  private enterFinalizationPhase(internal: InternalRoom): void {
    this.clearTimers(internal);
    const { state } = internal;
    const now = Date.now();
    state.phase = 'finalization';
    state.currentPlayerId = null;
    state.timerEndsAt = null;
    state.rtmPrompt = null;
    state.resolutionBanner = null;
    state.finalizationEndsAt = now + state.settings.finalizationSeconds * 1000;
    for (const p of state.participants) {
      if (p.isBot) p.isFinalized = true;
    }
    this.recomputeSummaryStats(state);
    const mins = Math.max(1, Math.round(state.settings.finalizationSeconds / 60));
    this.pushEvent(internal, {
      eventType: 'phase_change',
      message: `All ${state.playerPool.length} players have been auctioned (${state.summaryStats.totalSold} sold, ${state.summaryStats.totalUnsold} unsold). The ${mins}-minute Squad Finalization timer has started automatically.`,
    });
    state.updatedAt = now;
    this.broadcastState(internal);
  }

  private assignPlayerToParticipant(
    participant: Participant,
    player: Player,
    priceCr: number,
    isAiCompleted: boolean,
    acquiredViaRtm = false
  ): void {
    const rounded = roundCr(priceCr);
    player.status = isAiCompleted ? 'ai_assigned' : 'sold';
    player.soldToParticipantId = participant.participantId;
    player.soldToTeamName = participant.teamName;
    player.soldPriceCr = rounded;

    const squadEntry: SquadPlayer = {
      playerId: player.id,
      fullName: player.fullName,
      role: player.role,
      category: player.category,
      country: player.country,
      isOverseas: player.isOverseas,
      battingStyle: player.battingStyle,
      bowlingStyle: player.bowlingStyle,
      purchasePriceCr: rounded,
      basePriceCr: player.basePriceCr,
      performanceRating: player.performanceRating,
      isAiCompleted,
      acquiredViaRtm,
      acquiredAt: Date.now(),
    };

    participant.squad.push(squadEntry);
    participant.remainingPurseCr = roundCr(Math.max(0, participant.remainingPurseCr - rounded));
    participant.spentCr = roundCr(participant.startingPurseCr - participant.remainingPurseCr);
    if (player.isOverseas) {
      participant.overseasCount += 1;
    }
  }

  private recomputeSummaryStats(state: RoomState): void {
    let totalSold = 0;
    let totalUnsold = 0;
    let highestBidCr = 0;
    let mostExpensivePlayerName = '—';
    let mostExpensiveBuyerTeam = '—';
    let totalSpentAcrossLeagueCr = 0;

    for (const pl of state.playerPool) {
      if (pl.status === 'sold' || pl.status === 'ai_assigned') {
        totalSold += 1;
        const price = pl.soldPriceCr ?? 0;
        totalSpentAcrossLeagueCr += price;
        if (price > highestBidCr) {
          highestBidCr = price;
          mostExpensivePlayerName = pl.fullName;
          mostExpensiveBuyerTeam = pl.soldToTeamName ?? '—';
        }
      } else if (pl.status === 'unsold') {
        totalUnsold += 1;
      }
    }

    state.summaryStats = {
      totalPlayersProcessed: totalSold + totalUnsold,
      totalSold,
      totalUnsold,
      highestBidCr: roundCr(highestBidCr),
      mostExpensivePlayerName,
      mostExpensiveBuyerTeam,
      totalSpentAcrossLeagueCr: roundCr(totalSpentAcrossLeagueCr),
    };
  }

  private estimatePlayerMarketValue(player: Player, startingPurseCr: number): number {
    const scale = startingPurseCr / 120;
    const rating = player.performanceRating;
    let baseEstimate = player.basePriceCr;
    if (rating >= 94) baseEstimate = 14 + (rating - 94) * 2.2;
    else if (rating >= 91) baseEstimate = 9.5 + (rating - 91) * 1.4;
    else if (rating >= 87) baseEstimate = 5.5 + (rating - 87) * 1.0;
    else if (rating >= 83) baseEstimate = 2.5 + (rating - 83) * 0.7;
    else baseEstimate = Math.max(player.basePriceCr, 1.0 + (rating - 78) * 0.35);

    return roundCr(Math.max(player.basePriceCr, baseEstimate * scale));
  }

  private scheduleDemoBotEvaluation(internal: InternalRoom): void {
    const { state } = internal;
    if (
      !state.isDemo ||
      state.phase !== 'live' ||
      state.isPaused ||
      state.rtmPrompt ||
      state.resolutionBanner
    ) {
      return;
    }
    const bots = state.participants.filter((p) => p.isBot);
    if (bots.length === 0) return;

    const currentPlayer = state.playerPool[state.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.status !== 'live') return;

    const bidKey = `${currentPlayer.id}_${state.currentBidCr}_${state.currentHighestBidderId ?? 'none'}`;
    if (internal.lastBotEvaluatedBidKey === bidKey) return;
    internal.lastBotEvaluatedBidKey = bidKey;

    this.clearBotTimer(internal);

    const delayMs = crypto.randomInt(900, 2100);
    internal.botBidTimer = setTimeout(() => {
      internal.botBidTimer = null;
      if (state.phase !== 'live' || state.isPaused || state.rtmPrompt || state.resolutionBanner) {
        return;
      }
      const pl = state.playerPool[state.currentPlayerIndex];
      if (!pl || pl.id !== currentPlayer.id || pl.status !== 'live') return;

      const nextBid =
        state.currentHighestBidderId === null
          ? pl.basePriceCr
          : roundCr(state.currentBidCr + state.settings.minIncrementCr);

      const baseMarket = this.estimatePlayerMarketValue(pl, state.settings.startingPurseCr);

      const interestedBots = bots.filter((bot) => {
        if (bot.participantId === state.currentHighestBidderId) return false;
        if (bot.squad.length >= state.settings.maxSquadSize) return false;
        if (pl.isOverseas && bot.overseasCount >= state.settings.maxOverseas) return false;
        const slotsReserve = Math.max(0, state.settings.minSquadSize - bot.squad.length - 1) * 0.5;
        if (nextBid > bot.remainingPurseCr - slotsReserve) return false;

        // Bot-specific valuation variance based on role need
        const sameRoleCount = bot.squad.filter((s) => s.role === pl.role).length;
        const needMultiplier = sameRoleCount < 3 ? 1.15 : sameRoleCount < 5 ? 0.92 : 0.65;
        const botCeiling = baseMarket * needMultiplier;
        return nextBid <= botCeiling;
      });

      if (interestedBots.length > 0) {
        const bidder = interestedBots[crypto.randomInt(0, interestedBots.length)];
        this.placeBid(state.roomCode, bidder.participantId, nextBid);
      }
    }, delayMs);
  }

  private pushEvent(
    internal: InternalRoom,
    event: Omit<AuctionEvent, 'eventId' | 'timestamp'>
  ): void {
    internal.state.events.unshift({
      eventId: generateId('ev'),
      timestamp: Date.now(),
      ...event,
    });
    if (internal.state.events.length > 200) {
      internal.state.events.length = 200;
    }
    internal.state.updatedAt = Date.now();
  }

  private clearBotTimer(internal: InternalRoom): void {
    if (internal.botBidTimer) {
      clearTimeout(internal.botBidTimer);
      internal.botBidTimer = null;
    }
  }

  private clearRtmBotTimer(internal: InternalRoom): void {
    if (internal.rtmBotTimer) {
      clearTimeout(internal.rtmBotTimer);
      internal.rtmBotTimer = null;
    }
  }

  private clearTimers(internal: InternalRoom): void {
    this.clearBotTimer(internal);
    this.clearRtmBotTimer(internal);
    if (internal.resolutionTimer) {
      clearTimeout(internal.resolutionTimer);
      internal.resolutionTimer = null;
    }
  }

  private requireRoom(roomCode: string): InternalRoom {
    const internal = this.rooms.get(roomCode.trim().toUpperCase());
    if (!internal) {
      throw new Error(`Room "${roomCode}" not found.`);
    }
    return internal;
  }

  private requireAdmin(internal: InternalRoom, participantId: string): void {
    if (internal.state.adminId !== participantId) {
      throw new Error('Only the room administrator can perform this action.');
    }
  }

  private sendToSocket(ws: WebSocket, msg: WsServerMessage): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcastState(internal: InternalRoom): void {
    const payload = JSON.stringify({
      type: 'room_state',
      state: internal.state,
      serverTime: Date.now(),
    } satisfies WsServerMessage);

    for (const ws of internal.clients.keys()) {
      if (ws.readyState === 1) {
        ws.send(payload);
      }
    }
  }
}

export const auctionEngine = new AuctionEngine();
