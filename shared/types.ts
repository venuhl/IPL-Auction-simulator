export type PlayerRole = 'Batter' | 'Wicketkeeper Batter' | 'All-Rounder' | 'Bowler';

export type PlayerCategory =
  | 'Marquee Player'
  | 'Capped Indian'
  | 'Uncapped Indian'
  | 'Capped Overseas'
  | 'Uncapped Overseas';

export type AuctionRoundSet =
  | 'Marquee Batters'
  | 'Marquee Wicketkeepers'
  | 'Marquee All-Rounders'
  | 'Marquee Bowlers'
  | 'Capped Batters'
  | 'Capped Wicketkeepers'
  | 'Capped All-Rounders'
  | 'Capped Bowlers'
  | 'Uncapped Batters'
  | 'Uncapped Wicketkeepers'
  | 'Uncapped All-Rounders'
  | 'Uncapped Bowlers'
  | 'Accelerated';

export type AuctionPhase =
  | 'lobby'
  | 'live'
  | 'summary'
  | 'finalization'
  | 'ai_completion'
  | 'results';

export type AuctionFormat = 'Mega Auction' | 'Mini Auction' | 'Express Clash';

export type PlayerOrderMode = 'sets_ordered' | 'sets_randomized' | 'fully_randomized';

export type PlayerPoolPreset = 'full_319' | 'express_48' | 'marquee_32';

export interface BattingStats {
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  fifties: number;
  hundreds: number;
}

export interface BowlingStats {
  matches: number;
  wickets: number;
  economy: number;
  average: number;
  bestFigures: string;
}

export interface Player {
  id: string;
  fullName: string;
  country: string;
  nationality: string;
  isOverseas: boolean;
  category: PlayerCategory;
  role: PlayerRole;
  battingStyle: string;
  bowlingStyle: string;
  basePriceCr: number;
  previousTeam: string;
  previousPriceCr: number | null;
  iplExperienceSeasons: number;
  performanceRating: number; // 65–97 benchmark index
  availabilityStatus: 'Available' | 'Partial' | 'Uncertain';
  battingStats: BattingStats;
  bowlingStats: BowlingStats;
  statsLabel: 'Simulated / Sample Benchmark' | 'Custom User Entry';
  imageUrl: string | null;
  imageSourceType: 'generated_initials_card' | 'wikimedia_cc' | 'official_permitted';
  imageLicense: string;
  imageAttribution: string;
  roundSet: AuctionRoundSet;
  status: 'upcoming' | 'live' | 'sold' | 'unsold' | 'ai_assigned';
  soldToParticipantId?: string | null;
  soldToTeamName?: string | null;
  soldPriceCr?: number | null;
}

export interface FranchisePreset {
  code: string;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface RoomSettings {
  roomName: string;
  format: AuctionFormat;
  poolPreset: PlayerPoolPreset;
  startingPurseCr: number;
  minIncrementCr: number;
  timerSeconds: number;
  antiSnipingEnabled: boolean;
  antiSnipingThresholdSec: number;
  antiSnipingExtendSec: number;
  maxSquadSize: number;
  minSquadSize: number;
  maxOverseas: number;
  maxParticipants: number;
  finalizationSeconds: number;
  allowDuplicateTeams: boolean;
  playerOrderMode: PlayerOrderMode;
  hasPassword: boolean;
  rtmCardsPerTeam: number;
}

export interface SquadPlayer {
  playerId: string;
  fullName: string;
  role: PlayerRole;
  category: PlayerCategory;
  country: string;
  isOverseas: boolean;
  battingStyle: string;
  bowlingStyle: string;
  purchasePriceCr: number;
  basePriceCr: number;
  performanceRating: number;
  isAiCompleted: boolean;
  acquiredViaRtm?: boolean;
  acquiredAt: number;
}

export interface Participant {
  participantId: string;
  userId: string;
  displayName: string;
  teamCode: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
  isAdmin: boolean;
  isBot: boolean;
  isConnected: boolean;
  isReady: boolean;
  isFinalized: boolean;
  startingPurseCr: number;
  remainingPurseCr: number;
  spentCr: number;
  overseasCount: number;
  rtmCardsTotal: number;
  rtmCardsRemaining: number;
  squad: SquadPlayer[];
  joinedAt: number;
}

export interface BidRecord {
  bidId: string;
  playerId: string;
  playerName: string;
  participantId: string;
  displayName: string;
  teamCode: string;
  teamName: string;
  amountCr: number;
  timestamp: number;
}

export interface AuctionEvent {
  eventId: string;
  eventType:
    | 'bid'
    | 'sold'
    | 'rtm'
    | 'unsold'
    | 'skip'
    | 'admin_action'
    | 'ai_complete'
    | 'phase_change'
    | 'join';
  message: string;
  timestamp: number;
  amountCr?: number;
  playerName?: string;
  teamName?: string;
  actorName?: string;
}

export interface RtmPromptState {
  playerId: string;
  playerName: string;
  playerRole: PlayerRole;
  winningBidderId: string;
  winningTeamName: string;
  winningTeamCode: string;
  winningTeamColor: string;
  matchedPriceCr: number;
  rtmParticipantId: string;
  rtmTeamName: string;
  rtmTeamCode: string;
  rtmTeamColor: string;
  rtmCardsRemaining: number;
  expiresAt: number;
}

export interface ResolutionBanner {
  type: 'SOLD' | 'UNSOLD';
  playerId: string;
  playerName: string;
  role: PlayerRole;
  teamName?: string;
  teamCode?: string;
  teamColor?: string;
  priceCr?: number;
  viaRtm?: boolean;
  resolvedAt: number;
}

export interface AuctionSummaryStats {
  totalPlayersProcessed: number;
  totalSold: number;
  totalUnsold: number;
  highestBidCr: number;
  mostExpensivePlayerName: string;
  mostExpensiveBuyerTeam: string;
  totalSpentAcrossLeagueCr: number;
}

export interface AiTeamEvaluation {
  participantId: string;
  teamName: string;
  teamCode: string;
  ownerName: string;
  overallScore: number;
  battingScore: number; // /25
  bowlingScore: number; // /25
  allRounderScore: number; // /15
  squadBalanceScore: number; // /15
  benchStrengthScore: number; // /10
  auctionValueScore: number; // /10
  strengths: string[];
  weaknesses: string[];
  bestPurchase: string;
  mostValuablePlayer: string;
  bestBargain: string;
  potentialConcerns: string[];
  recommendedPlayingXI: string[];
  impactPlayerSuggestion: string;
  summary: string;
  finalRanking: number;
  // Deterministic app-calculated fields
  totalSpentCr: number;
  remainingPurseCr: number;
  squadSize: number;
  overseasCount: number;
  aiCompletedCount: number;
}

export interface AiAwards {
  championTeamName: string;
  bestBattingSquad: string;
  bestBowlingSquad: string;
  bestBargainTeam: string;
  mostExpensivePlayer: string;
  bestAuctionStrategy: string;
}

export interface AiAnalysisResult {
  analysisId: string;
  generatedAt: number;
  modelUsed: string;
  disclaimer: string;
  championTeamName: string;
  championOwnerName: string;
  awards: AiAwards;
  teams: AiTeamEvaluation[];
}

export interface RoomState {
  roomCode: string;
  adminId: string;
  adminName: string;
  isDemo: boolean;
  phase: AuctionPhase;
  settings: RoomSettings;
  participants: Participant[];
  playerPool: Player[];
  currentPlayerIndex: number;
  currentPlayerId: string | null;
  currentRoundSet: AuctionRoundSet;
  currentBidCr: number;
  currentHighestBidderId: string | null;
  currentHighestBidderName: string | null;
  currentHighestTeamName: string | null;
  currentHighestTeamCode: string | null;
  isPaused: boolean;
  timerEndsAt: number | null;
  pausedRemainingMs: number | null;
  antiSnipeTriggeredAt: number | null;
  finalizationEndsAt: number | null;
  rtmPrompt: RtmPromptState | null;
  resolutionBanner: ResolutionBanner | null;
  bidHistory: BidRecord[];
  events: AuctionEvent[];
  summaryStats: AuctionSummaryStats;
  aiAnalysis: AiAnalysisResult | null;
  aiAnalysisStatus: 'idle' | 'running' | 'ready' | 'error';
  aiAnalysisError: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface WsServerMessage {
  type:
    | 'room_state'
    | 'error'
    | 'bid_rejected'
    | 'outbid_alert'
    | 'pong';
  state?: RoomState;
  message?: string;
  code?: string;
  outbidByTeam?: string;
  newBidCr?: number;
  playerName?: string;
  serverTime?: number;
}

export interface WsClientMessage {
  type:
    | 'subscribe'
    | 'place_bid'
    | 'use_rtm'
    | 'toggle_ready'
    | 'update_team'
    | 'admin_start'
    | 'admin_pause'
    | 'admin_resume'
    | 'admin_skip'
    | 'admin_next_now'
    | 'admin_reintroduce_unsold'
    | 'admin_correction'
    | 'admin_end_auction'
    | 'admin_start_finalization'
    | 'confirm_final_squad'
    | 'admin_run_ai_completion'
    | 'admin_trigger_analysis'
    | 'demo_fast_forward'
    | 'ping';
  roomCode: string;
  participantId?: string;
  amountCr?: number;
  rtmDecision?: 'match' | 'decline';
  teamCode?: string;
  teamName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  playerId?: string;
  correctionNote?: string;
  refundPurseDeltaCr?: number;
  targetParticipantId?: string;
}
