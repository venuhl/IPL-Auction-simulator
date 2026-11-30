import { CSV_PLAYER_ROWS } from './csvPlayersData.ts';
import { getPlayerPhotoUrl } from './playerPhotos.ts';
import type {
  AuctionRoundSet,
  Player,
  PlayerCategory,
  PlayerPoolPreset,
  PlayerRole,
} from './types.ts';

interface RawPlayerSeed {
  id: string;
  fullName: string;
  country: string;
  isOverseas: boolean;
  category: PlayerCategory;
  role: PlayerRole;
  battingStyle: string;
  bowlingStyle: string;
  basePriceCr: number;
  previousTeam: string;
  previousPriceCr: number | null;
  iplExperienceSeasons: number;
  performanceRating: number;
  bat: [number, number, number, number, number, number]; // matches, runs, avg, sr, 50s, 100s
  bowl: [number, number, number, number, string]; // matches, wkts, econ, avg, best
}

export const ROUND_SET_ORDER: AuctionRoundSet[] = [
  'Marquee Batters',
  'Marquee Wicketkeepers',
  'Marquee All-Rounders',
  'Marquee Bowlers',
  'Capped Batters',
  'Capped Wicketkeepers',
  'Capped All-Rounders',
  'Capped Bowlers',
  'Uncapped Batters',
  'Uncapped Wicketkeepers',
  'Uncapped All-Rounders',
  'Uncapped Bowlers',
  'Accelerated',
];

export const ROUND_SORT_ORDER: Record<AuctionRoundSet, number> = {
  'Marquee Batters': 0,
  'Marquee Wicketkeepers': 1,
  'Marquee All-Rounders': 2,
  'Marquee Bowlers': 3,
  'Capped Batters': 4,
  'Capped Wicketkeepers': 5,
  'Capped All-Rounders': 6,
  'Capped Bowlers': 7,
  'Uncapped Batters': 8,
  'Uncapped Wicketkeepers': 9,
  'Uncapped All-Rounders': 10,
  'Uncapped Bowlers': 11,
  Accelerated: 12,
};

export function deriveRoundSet(category: PlayerCategory, role: PlayerRole): AuctionRoundSet {
  const tier =
    category === 'Marquee Player'
      ? 'Marquee'
      : category === 'Capped Indian' || category === 'Capped Overseas'
        ? 'Capped'
        : 'Uncapped';

  if (role === 'Batter') return `${tier} Batters`;
  if (role === 'Wicketkeeper Batter') return `${tier} Wicketkeepers`;
  if (role === 'All-Rounder') return `${tier} All-Rounders`;
  return `${tier} Bowlers`;
}

function hydratePlayer(seed: RawPlayerSeed): Player {
  const matchedPhotoUrl = getPlayerPhotoUrl(seed.fullName);

  return {
    id: seed.id,
    fullName: seed.fullName,
    country: seed.country,
    nationality: seed.country,
    isOverseas: seed.isOverseas,
    category: seed.category,
    role: seed.role,
    battingStyle: seed.battingStyle,
    bowlingStyle: seed.bowlingStyle,
    basePriceCr: seed.basePriceCr,
    previousTeam: seed.previousTeam,
    previousPriceCr: seed.previousPriceCr,
    iplExperienceSeasons: seed.iplExperienceSeasons,
    performanceRating: seed.performanceRating,
    availabilityStatus: 'Available',
    battingStats: {
      matches: seed.bat[0],
      runs: seed.bat[1],
      average: seed.bat[2],
      strikeRate: seed.bat[3],
      fifties: seed.bat[4],
      hundreds: seed.bat[5],
    },
    bowlingStats: {
      matches: seed.bowl[0],
      wickets: seed.bowl[1],
      economy: seed.bowl[2],
      average: seed.bowl[3],
      bestFigures: seed.bowl[4],
    },
    statsLabel: 'Simulated / Sample Benchmark',
    imageUrl: matchedPhotoUrl,
    imageSourceType: matchedPhotoUrl ? 'official_permitted' : 'generated_initials_card',
    imageLicense: matchedPhotoUrl
      ? 'Uploaded player portrait'
      : 'Copyright-safe generated broadcast monogram card (no third-party image rights required)',
    imageAttribution: matchedPhotoUrl ? '' : 'IPL Auction Simulator Broadcast Graphic',
    roundSet: deriveRoundSet(seed.category, seed.role),
    status: 'upcoming',
    soldToParticipantId: null,
    soldToTeamName: null,
    soldPriceCr: null,
  };
}

/**
 * Curated 96-player IPL Auction Simulator Database.
 * Note: Statistical figures represent simulated/sample T20 career benchmarks for auction simulation
 * balance and are explicitly labeled as 'Simulated / Sample Benchmark' throughout the application.
 */
const RAW_PLAYER_SEEDS: RawPlayerSeed[] = [
  // ===================== MARQUEE PLAYERS (14) =====================
  {
    id: 'p_001', fullName: 'Virat Kohli', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 15.0, iplExperienceSeasons: 17, performanceRating: 95,
    bat: [250, 8000, 38.5, 132.0, 55, 8], bowl: [250, 4, 8.8, 92.0, '2/25'],
  },
  {
    id: 'p_002', fullName: 'Jasprit Bumrah', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 12.0, iplExperienceSeasons: 12, performanceRating: 97,
    bat: [130, 68, 8.5, 65.0, 0, 0], bowl: [130, 165, 7.3, 22.5, '5/10'],
  },
  {
    id: 'p_003', fullName: 'Suryakumar Yadav', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 8.0, iplExperienceSeasons: 12, performanceRating: 94,
    bat: [150, 3600, 32.5, 145.5, 24, 2], bowl: [150, 0, 0, 0, '—'],
  },
  {
    id: 'p_004', fullName: 'Hardik Pandya', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 15.0, iplExperienceSeasons: 10, performanceRating: 93,
    bat: [135, 2525, 28.7, 145.6, 10, 0], bowl: [135, 64, 9.0, 33.2, '3/17'],
  },
  {
    id: 'p_005', fullName: 'Rishabh Pant', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'DC', previousPriceCr: 16.0, iplExperienceSeasons: 8, performanceRating: 93,
    bat: [110, 3280, 35.3, 148.9, 18, 1], bowl: [110, 0, 0, 0, '—'],
  },
  {
    id: 'p_006', fullName: 'Rashid Khan', country: 'Afghanistan', isOverseas: true,
    category: 'Marquee Player', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly',
    basePriceCr: 2.0, previousTeam: 'GT', previousPriceCr: 15.0, iplExperienceSeasons: 8, performanceRating: 95,
    bat: [120, 540, 15.0, 162.5, 1, 0], bowl: [120, 149, 6.8, 21.8, '4/24'],
  },
  {
    id: 'p_007', fullName: 'Pat Cummins', country: 'Australia', isOverseas: true,
    category: 'Marquee Player', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'SRH', previousPriceCr: 20.5, iplExperienceSeasons: 7, performanceRating: 92,
    bat: [58, 515, 18.4, 147.8, 3, 0], bowl: [58, 63, 8.7, 30.4, '4/34'],
  },
  {
    id: 'p_008', fullName: 'Jos Buttler', country: 'England', isOverseas: true,
    category: 'Marquee Player', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'RR', previousPriceCr: 10.0, iplExperienceSeasons: 9, performanceRating: 94,
    bat: [107, 3580, 38.1, 147.5, 19, 7], bowl: [107, 0, 0, 0, '—'],
  },
  {
    id: 'p_009', fullName: 'Shreyas Iyer', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 2.0, previousTeam: 'KKR', previousPriceCr: 12.25, iplExperienceSeasons: 10, performanceRating: 91,
    bat: [115, 3125, 32.2, 127.5, 21, 0], bowl: [115, 0, 0, 0, '—'],
  },
  {
    id: 'p_010', fullName: 'KL Rahul', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'LSG', previousPriceCr: 17.0, iplExperienceSeasons: 11, performanceRating: 91,
    bat: [132, 4680, 45.4, 134.6, 37, 4], bowl: [132, 0, 0, 0, '—'],
  },
  {
    id: 'p_011', fullName: 'Sunil Narine', country: 'West Indies', isOverseas: true,
    category: 'Marquee Player', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'KKR', previousPriceCr: 6.0, iplExperienceSeasons: 13, performanceRating: 94,
    bat: [176, 1530, 17.5, 165.8, 7, 1], bowl: [176, 180, 6.7, 25.4, '5/19'],
  },
  {
    id: 'p_012', fullName: 'Mitchell Starc', country: 'Australia', isOverseas: true,
    category: 'Marquee Player', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast',
    basePriceCr: 2.0, previousTeam: 'KKR', previousPriceCr: 24.75, iplExperienceSeasons: 4, performanceRating: 91,
    bat: [41, 105, 11.7, 100.0, 0, 0], bowl: [41, 51, 8.2, 22.3, '4/15'],
  },
  {
    id: 'p_013', fullName: 'Ravindra Jadeja', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 2.0, previousTeam: 'CSK', previousPriceCr: 16.0, iplExperienceSeasons: 16, performanceRating: 92,
    bat: [240, 2955, 27.3, 129.7, 3, 0], bowl: [240, 160, 7.6, 30.1, '5/16'],
  },
  {
    id: 'p_014', fullName: 'Rohit Sharma', country: 'India', isOverseas: false,
    category: 'Marquee Player', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 16.0, iplExperienceSeasons: 17, performanceRating: 92,
    bat: [257, 6628, 29.7, 131.1, 43, 2], bowl: [257, 15, 8.0, 30.2, '4/6'],
  },

  // ===================== BATTERS (20) =====================
  {
    id: 'p_015', fullName: 'Yashasvi Jaiswal', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 2.0, previousTeam: 'RR', previousPriceCr: 4.0, iplExperienceSeasons: 5, performanceRating: 92,
    bat: [52, 1605, 32.1, 150.6, 9, 2], bowl: [52, 0, 0, 0, '—'],
  },
  {
    id: 'p_016', fullName: 'Shubman Gill', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'GT', previousPriceCr: 8.0, iplExperienceSeasons: 7, performanceRating: 92,
    bat: [103, 3215, 37.8, 135.7, 20, 4], bowl: [103, 0, 0, 0, '—'],
  },
  {
    id: 'p_017', fullName: 'Travis Head', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'SRH', previousPriceCr: 6.8, iplExperienceSeasons: 4, performanceRating: 93,
    bat: [25, 772, 36.8, 174.2, 5, 1], bowl: [25, 2, 9.5, 42.0, '1/14'],
  },
  {
    id: 'p_018', fullName: 'Ruturaj Gaikwad', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'CSK', previousPriceCr: 6.0, iplExperienceSeasons: 5, performanceRating: 90,
    bat: [66, 2380, 41.7, 136.8, 18, 2], bowl: [66, 0, 0, 0, '—'],
  },
  {
    id: 'p_019', fullName: 'Rinku Singh', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'KKR', previousPriceCr: 0.55, iplExperienceSeasons: 6, performanceRating: 89,
    bat: [45, 893, 30.8, 143.3, 4, 0], bowl: [45, 0, 0, 0, '—'],
  },
  {
    id: 'p_020', fullName: 'Tilak Varma', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'MI', previousPriceCr: 1.7, iplExperienceSeasons: 3, performanceRating: 89,
    bat: [38, 1156, 39.8, 146.3, 6, 0], bowl: [38, 0, 0, 0, '—'],
  },
  {
    id: 'p_021', fullName: 'Faf du Plessis', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 7.0, iplExperienceSeasons: 13, performanceRating: 87,
    bat: [145, 4571, 35.9, 136.3, 37, 0], bowl: [145, 0, 0, 0, '—'],
  },
  {
    id: 'p_022', fullName: 'David Miller', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'GT', previousPriceCr: 3.0, iplExperienceSeasons: 13, performanceRating: 88,
    bat: [130, 2924, 36.5, 139.2, 13, 1], bowl: [130, 0, 0, 0, '—'],
  },
  {
    id: 'p_023', fullName: 'Shimron Hetmyer', country: 'West Indies', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.5, previousTeam: 'RR', previousPriceCr: 8.5, iplExperienceSeasons: 6, performanceRating: 86,
    bat: [72, 1243, 30.3, 153.1, 4, 0], bowl: [72, 0, 0, 0, '—'],
  },
  {
    id: 'p_024', fullName: 'Rajat Patidar', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'RCB', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 88,
    bat: [27, 799, 34.7, 158.8, 7, 1], bowl: [27, 0, 0, 0, '—'],
  },
  {
    id: 'p_025', fullName: 'Sai Sudharsan', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 1.0, previousTeam: 'GT', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 87,
    bat: [25, 1034, 47.0, 139.1, 6, 1], bowl: [25, 0, 0, 0, '—'],
  },
  {
    id: 'p_026', fullName: 'Jake Fraser-McGurk', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 1.5, previousTeam: 'DC', previousPriceCr: 0.5, iplExperienceSeasons: 1, performanceRating: 86,
    bat: [9, 330, 36.6, 234.0, 4, 0], bowl: [9, 0, 0, 0, '—'],
  },
  {
    id: 'p_027', fullName: 'Harry Brook', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.5, previousTeam: 'DC', previousPriceCr: 4.0, iplExperienceSeasons: 2, performanceRating: 85,
    bat: [11, 190, 21.1, 123.4, 0, 1], bowl: [11, 0, 0, 0, '—'],
  },
  {
    id: 'p_028', fullName: 'Devon Conway', country: 'New Zealand', isOverseas: true,
    category: 'Capped Overseas', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.5, previousTeam: 'CSK', previousPriceCr: 1.0, iplExperienceSeasons: 3, performanceRating: 87,
    bat: [23, 924, 48.6, 141.3, 9, 0], bowl: [23, 0, 0, 0, '—'],
  },
  {
    id: 'p_029', fullName: 'Shashank Singh', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 0.5, previousTeam: 'PBKS', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 83,
    bat: [24, 423, 35.2, 161.4, 2, 0], bowl: [24, 0, 0, 0, '—'],
  },
  {
    id: 'p_030', fullName: 'Ashutosh Sharma', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 0.3, previousTeam: 'PBKS', previousPriceCr: 0.2, iplExperienceSeasons: 1, performanceRating: 81,
    bat: [11, 189, 27.0, 167.2, 1, 0], bowl: [11, 0, 0, 0, '—'],
  },
  {
    id: 'p_031', fullName: 'Angkrish Raghuvanshi', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 0.3, previousTeam: 'KKR', previousPriceCr: 0.2, iplExperienceSeasons: 1, performanceRating: 80,
    bat: [10, 163, 23.3, 155.2, 1, 0], bowl: [10, 0, 0, 0, '—'],
  },
  {
    id: 'p_032', fullName: 'Nehal Wadhera', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 0.3, previousTeam: 'MI', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 80,
    bat: [20, 350, 23.3, 140.0, 2, 0], bowl: [20, 0, 0, 0, '—'],
  },
  {
    id: 'p_033', fullName: 'Sameer Rizvi', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 0.3, previousTeam: 'CSK', previousPriceCr: 8.4, iplExperienceSeasons: 1, performanceRating: 78,
    bat: [8, 51, 12.7, 118.6, 0, 0], bowl: [8, 0, 0, 0, '—'],
  },
  {
    id: 'p_034', fullName: 'Abdul Samad', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 0.3, previousTeam: 'SRH', previousPriceCr: 4.0, iplExperienceSeasons: 5, performanceRating: 79,
    bat: [50, 577, 19.2, 146.1, 0, 0], bowl: [50, 2, 9.8, 49.0, '1/9'],
  },

  // ===================== WICKETKEEPER BATTERS (12) =====================
  {
    id: 'p_035', fullName: 'Heinrich Klaasen', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'SRH', previousPriceCr: 5.25, iplExperienceSeasons: 5, performanceRating: 94,
    bat: [35, 993, 38.2, 168.3, 6, 1], bowl: [35, 0, 0, 0, '—'],
  },
  {
    id: 'p_036', fullName: 'Nicholas Pooran', country: 'West Indies', isOverseas: true,
    category: 'Capped Overseas', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'LSG', previousPriceCr: 16.0, iplExperienceSeasons: 6, performanceRating: 93,
    bat: [76, 1769, 32.1, 162.3, 9, 0], bowl: [76, 0, 0, 0, '—'],
  },
  {
    id: 'p_037', fullName: 'Sanju Samson', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'RR', previousPriceCr: 14.0, iplExperienceSeasons: 12, performanceRating: 91,
    bat: [168, 4419, 30.7, 138.9, 25, 3], bowl: [168, 0, 0, 0, '—'],
  },
  {
    id: 'p_038', fullName: 'Phil Salt', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.5, previousTeam: 'KKR', previousPriceCr: 1.5, iplExperienceSeasons: 2, performanceRating: 89,
    bat: [21, 653, 34.4, 175.5, 6, 0], bowl: [21, 0, 0, 0, '—'],
  },
  {
    id: 'p_039', fullName: 'Ishan Kishan', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 15.25, iplExperienceSeasons: 9, performanceRating: 88,
    bat: [105, 2644, 28.4, 135.8, 16, 0], bowl: [105, 0, 0, 0, '—'],
  },
  {
    id: 'p_040', fullName: 'Quinton de Kock', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.5, previousTeam: 'LSG', previousPriceCr: 6.75, iplExperienceSeasons: 11, performanceRating: 87,
    bat: [107, 3157, 31.3, 134.2, 23, 2], bowl: [107, 0, 0, 0, '—'],
  },
  {
    id: 'p_041', fullName: 'Jitesh Sharma', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.0, previousTeam: 'PBKS', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 84,
    bat: [40, 730, 22.8, 151.1, 0, 0], bowl: [40, 0, 0, 0, '—'],
  },
  {
    id: 'p_042', fullName: 'Dhruv Jurel', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.0, previousTeam: 'RR', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 84,
    bat: [27, 347, 23.1, 151.5, 2, 0], bowl: [27, 0, 0, 0, '—'],
  },
  {
    id: 'p_043', fullName: 'Prabhsimran Singh', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 0.5, previousTeam: 'PBKS', previousPriceCr: 0.6, iplExperienceSeasons: 5, performanceRating: 82,
    bat: [34, 756, 22.2, 146.2, 3, 1], bowl: [34, 0, 0, 0, '—'],
  },
  {
    id: 'p_044', fullName: 'Abishek Porel', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 0.4, previousTeam: 'DC', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 81,
    bat: [18, 360, 27.7, 154.5, 2, 0], bowl: [18, 0, 0, 0, '—'],
  },
  {
    id: 'p_045', fullName: 'Rahmanullah Gurbaz', country: 'Afghanistan', isOverseas: true,
    category: 'Capped Overseas', role: 'Wicketkeeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None',
    basePriceCr: 1.0, previousTeam: 'KKR', previousPriceCr: 0.5, iplExperienceSeasons: 2, performanceRating: 82,
    bat: [14, 289, 20.6, 133.8, 2, 0], bowl: [14, 0, 0, 0, '—'],
  },
  {
    id: 'p_046', fullName: 'Anuj Rawat', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Wicketkeeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'None',
    basePriceCr: 0.3, previousTeam: 'RCB', previousPriceCr: 3.4, iplExperienceSeasons: 4, performanceRating: 76,
    bat: [24, 318, 19.9, 119.1, 1, 0], bowl: [24, 0, 0, 0, '—'],
  },

  // ===================== ALL-ROUNDERS (24) =====================
  {
    id: 'p_047', fullName: 'Andre Russell', country: 'West Indies', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'KKR', previousPriceCr: 12.0, iplExperienceSeasons: 12, performanceRating: 93,
    bat: [127, 2484, 29.2, 174.9, 11, 0], bowl: [127, 115, 9.3, 23.3, '5/15'],
  },
  {
    id: 'p_048', fullName: 'Axar Patel', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 2.0, previousTeam: 'DC', previousPriceCr: 9.0, iplExperienceSeasons: 11, performanceRating: 91,
    bat: [150, 1653, 21.5, 130.9, 3, 0], bowl: [150, 123, 7.3, 30.6, '4/21'],
  },
  {
    id: 'p_049', fullName: 'Cameron Green', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 17.5, iplExperienceSeasons: 2, performanceRating: 89,
    bat: [29, 707, 41.6, 153.7, 2, 1], bowl: [29, 16, 9.1, 41.5, '2/12'],
  },
  {
    id: 'p_050', fullName: 'Liam Livingstone', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak / Offbreak',
    basePriceCr: 1.5, previousTeam: 'PBKS', previousPriceCr: 11.5, iplExperienceSeasons: 5, performanceRating: 87,
    bat: [39, 939, 28.4, 162.5, 6, 0], bowl: [39, 11, 8.9, 44.1, '3/27'],
  },
  {
    id: 'p_051', fullName: 'Sam Curran', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 2.0, previousTeam: 'PBKS', previousPriceCr: 18.5, iplExperienceSeasons: 6, performanceRating: 88,
    bat: [59, 883, 25.2, 136.5, 5, 0], bowl: [59, 58, 9.6, 33.4, '4/11'],
  },
  {
    id: 'p_052', fullName: 'Marcus Stoinis', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.5, previousTeam: 'LSG', previousPriceCr: 9.2, iplExperienceSeasons: 9, performanceRating: 88,
    bat: [96, 1866, 28.3, 142.0, 9, 1], bowl: [96, 43, 9.5, 31.8, '4/15'],
  },
  {
    id: 'p_053', fullName: 'Shivam Dube', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.5, previousTeam: 'CSK', previousPriceCr: 4.0, iplExperienceSeasons: 6, performanceRating: 89,
    bat: [65, 1502, 30.0, 146.7, 9, 0], bowl: [65, 5, 10.2, 46.0, '2/15'],
  },
  {
    id: 'p_054', fullName: 'Abhishek Sharma', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 1.5, previousTeam: 'SRH', previousPriceCr: 6.5, iplExperienceSeasons: 7, performanceRating: 91,
    bat: [63, 1377, 25.5, 155.2, 7, 0], bowl: [63, 11, 8.7, 36.2, '2/24'],
  },
  {
    id: 'p_055', fullName: 'Nitish Kumar Reddy', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    basePriceCr: 1.0, previousTeam: 'SRH', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 86,
    bat: [15, 303, 33.7, 142.9, 2, 0], bowl: [15, 3, 10.8, 52.0, '1/17'],
  },
  {
    id: 'p_056', fullName: 'Venkatesh Iyer', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.5, previousTeam: 'KKR', previousPriceCr: 8.0, iplExperienceSeasons: 4, performanceRating: 87,
    bat: [50, 1326, 31.6, 137.1, 11, 1], bowl: [50, 3, 9.6, 48.0, '2/29'],
  },
  {
    id: 'p_057', fullName: 'Glenn Maxwell', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 11.0, iplExperienceSeasons: 12, performanceRating: 87,
    bat: [134, 2771, 24.7, 156.7, 18, 0], bowl: [134, 37, 8.3, 34.9, '2/15'],
  },
  {
    id: 'p_058', fullName: 'Riyan Parag', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak / Offbreak',
    basePriceCr: 1.5, previousTeam: 'RR', previousPriceCr: 3.8, iplExperienceSeasons: 6, performanceRating: 88,
    bat: [70, 1173, 24.4, 135.1, 6, 0], bowl: [70, 4, 10.1, 56.0, '1/7'],
  },
  {
    id: 'p_059', fullName: 'Washington Sundar', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'SRH', previousPriceCr: 8.75, iplExperienceSeasons: 8, performanceRating: 84,
    bat: [60, 378, 14.0, 116.3, 0, 0], bowl: [60, 37, 7.5, 36.2, '3/16'],
  },
  {
    id: 'p_060', fullName: 'Krunal Pandya', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 1.5, previousTeam: 'LSG', previousPriceCr: 8.25, iplExperienceSeasons: 9, performanceRating: 85,
    bat: [127, 1647, 22.6, 132.8, 1, 0], bowl: [127, 76, 7.4, 33.9, '3/14'],
  },
  {
    id: 'p_061', fullName: 'Rachin Ravindra', country: 'New Zealand', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 1.5, previousTeam: 'CSK', previousPriceCr: 1.8, iplExperienceSeasons: 1, performanceRating: 85,
    bat: [10, 222, 22.2, 160.9, 1, 0], bowl: [10, 0, 8.5, 0, '—'],
  },
  {
    id: 'p_062', fullName: 'Will Jacks', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 1.5, previousTeam: 'RCB', previousPriceCr: 3.2, iplExperienceSeasons: 1, performanceRating: 86,
    bat: [8, 230, 32.9, 175.6, 1, 1], bowl: [8, 2, 11.1, 50.0, '1/14'],
  },
  {
    id: 'p_063', fullName: 'Marco Jansen', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast',
    basePriceCr: 1.5, previousTeam: 'SRH', previousPriceCr: 4.2, iplExperienceSeasons: 4, performanceRating: 84,
    bat: [21, 66, 11.0, 108.2, 0, 0], bowl: [21, 20, 9.5, 36.2, '3/25'],
  },
  {
    id: 'p_064', fullName: 'Mitchell Marsh', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    basePriceCr: 1.5, previousTeam: 'DC', previousPriceCr: 6.5, iplExperienceSeasons: 7, performanceRating: 85,
    bat: [42, 665, 19.6, 130.1, 3, 0], bowl: [42, 37, 8.5, 22.1, '4/25'],
  },
  {
    id: 'p_065', fullName: 'Rahul Tewatia', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak',
    basePriceCr: 0.75, previousTeam: 'GT', previousPriceCr: 9.0, iplExperienceSeasons: 10, performanceRating: 83,
    bat: [93, 1013, 27.4, 134.9, 1, 0], bowl: [93, 32, 7.9, 34.4, '3/18'],
  },
  {
    id: 'p_066', fullName: 'Shahbaz Ahmed', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'All-Rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 0.75, previousTeam: 'SRH', previousPriceCr: 2.4, iplExperienceSeasons: 5, performanceRating: 81,
    bat: [55, 536, 18.5, 122.4, 1, 0], bowl: [55, 21, 9.2, 41.3, '3/7'],
  },
  {
    id: 'p_067', fullName: 'Ramandeep Singh', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 0.5, previousTeam: 'KKR', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 82,
    bat: [19, 170, 28.3, 173.5, 0, 0], bowl: [19, 6, 9.0, 20.5, '3/20'],
  },
  {
    id: 'p_068', fullName: 'Naman Dhir', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    basePriceCr: 0.3, previousTeam: 'MI', previousPriceCr: 0.2, iplExperienceSeasons: 1, performanceRating: 79,
    bat: [7, 140, 23.3, 177.2, 1, 0], bowl: [7, 0, 9.5, 0, '—'],
  },
  {
    id: 'p_069', fullName: 'Swapnil Singh', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    basePriceCr: 0.3, previousTeam: 'RCB', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 78,
    bat: [14, 51, 12.7, 134.2, 0, 0], bowl: [14, 7, 8.7, 32.1, '2/28'],
  },
  {
    id: 'p_070', fullName: 'Azmatullah Omarzai', country: 'Afghanistan', isOverseas: true,
    category: 'Capped Overseas', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    basePriceCr: 0.75, previousTeam: 'GT', previousPriceCr: 0.5, iplExperienceSeasons: 1, performanceRating: 81,
    bat: [7, 42, 10.5, 127.3, 0, 0], bowl: [7, 4, 8.8, 38.0, '2/27'],
  },

  // ===================== BOWLERS (26) =====================
  {
    id: 'p_071', fullName: 'Arshdeep Singh', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 2.0, previousTeam: 'PBKS', previousPriceCr: 4.0, iplExperienceSeasons: 6, performanceRating: 92,
    bat: [65, 29, 5.8, 76.3, 0, 0], bowl: [65, 76, 9.0, 27.0, '5/32'],
  },
  {
    id: 'p_072', fullName: 'Kuldeep Yadav', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist-spin',
    basePriceCr: 2.0, previousTeam: 'DC', previousPriceCr: 2.0, iplExperienceSeasons: 9, performanceRating: 91,
    bat: [84, 183, 13.1, 90.6, 0, 0], bowl: [84, 87, 8.3, 27.5, '4/14'],
  },
  {
    id: 'p_073', fullName: 'Mohammed Shami', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'GT', previousPriceCr: 6.25, iplExperienceSeasons: 10, performanceRating: 90,
    bat: [110, 74, 6.2, 83.1, 0, 0], bowl: [110, 127, 8.4, 26.9, '4/11'],
  },
  {
    id: 'p_074', fullName: 'Trent Boult', country: 'New Zealand', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium',
    basePriceCr: 2.0, previousTeam: 'RR', previousPriceCr: 8.0, iplExperienceSeasons: 10, performanceRating: 91,
    bat: [104, 83, 11.9, 107.8, 0, 0], bowl: [104, 121, 8.3, 26.7, '4/18'],
  },
  {
    id: 'p_075', fullName: 'Kagiso Rabada', country: 'South Africa', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'PBKS', previousPriceCr: 9.25, iplExperienceSeasons: 7, performanceRating: 90,
    bat: [80, 206, 11.4, 102.5, 0, 0], bowl: [80, 117, 8.5, 22.0, '4/21'],
  },
  {
    id: 'p_076', fullName: 'Yuzvendra Chahal', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly',
    basePriceCr: 2.0, previousTeam: 'RR', previousPriceCr: 6.5, iplExperienceSeasons: 12, performanceRating: 90,
    bat: [160, 37, 4.6, 43.0, 0, 0], bowl: [160, 205, 7.8, 22.4, '5/40'],
  },
  {
    id: 'p_077', fullName: 'Varun Chakaravarthy', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly',
    basePriceCr: 1.5, previousTeam: 'KKR', previousPriceCr: 8.0, iplExperienceSeasons: 6, performanceRating: 90,
    bat: [71, 25, 6.2, 62.5, 0, 0], bowl: [71, 83, 7.6, 24.1, '5/20'],
  },
  {
    id: 'p_078', fullName: 'Matheesha Pathirana', country: 'Sri Lanka', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast (sling)',
    basePriceCr: 1.5, previousTeam: 'CSK', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 90,
    bat: [20, 0, 0, 0, 0, 0], bowl: [20, 34, 7.9, 17.4, '4/28'],
  },
  {
    id: 'p_079', fullName: 'Mohammed Siraj', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 7.0, iplExperienceSeasons: 8, performanceRating: 88,
    bat: [93, 109, 10.9, 88.6, 0, 0], bowl: [93, 93, 8.6, 30.3, '4/21'],
  },
  {
    id: 'p_080', fullName: 'Josh Hazlewood', country: 'Australia', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 2.0, previousTeam: 'RCB', previousPriceCr: 7.75, iplExperienceSeasons: 4, performanceRating: 89,
    bat: [27, 19, 9.5, 73.1, 0, 0], bowl: [27, 35, 8.1, 23.1, '4/25'],
  },
  {
    id: 'p_081', fullName: 'Jofra Archer', country: 'England', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    basePriceCr: 2.0, previousTeam: 'MI', previousPriceCr: 8.0, iplExperienceSeasons: 4, performanceRating: 88,
    bat: [40, 199, 14.2, 154.3, 0, 0], bowl: [40, 48, 7.4, 24.4, '3/15'],
  },
  {
    id: 'p_082', fullName: 'Ravi Bishnoi', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly',
    basePriceCr: 1.5, previousTeam: 'LSG', previousPriceCr: 4.0, iplExperienceSeasons: 5, performanceRating: 87,
    bat: [66, 34, 5.7, 73.9, 0, 0], bowl: [66, 63, 7.8, 29.8, '3/24'],
  },
  {
    id: 'p_083', fullName: 'Mayank Yadav', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm express fast',
    basePriceCr: 1.0, previousTeam: 'LSG', previousPriceCr: 0.2, iplExperienceSeasons: 1, performanceRating: 86,
    bat: [4, 0, 0, 0, 0, 0], bowl: [4, 7, 7.0, 12.1, '3/14'],
  },
  {
    id: 'p_084', fullName: 'Harshit Rana', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 1.0, previousTeam: 'KKR', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 86,
    bat: [21, 2, 2.0, 40.0, 0, 0], bowl: [21, 25, 9.1, 23.2, '3/24'],
  },
  {
    id: 'p_085', fullName: 'Bhuvneshwar Kumar', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    basePriceCr: 1.5, previousTeam: 'SRH', previousPriceCr: 4.2, iplExperienceSeasons: 14, performanceRating: 86,
    bat: [176, 306, 9.0, 94.4, 0, 0], bowl: [176, 181, 7.6, 27.2, '5/19'],
  },
  {
    id: 'p_086', fullName: 'T Natarajan', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 1.5, previousTeam: 'SRH', previousPriceCr: 4.0, iplExperienceSeasons: 6, performanceRating: 86,
    bat: [61, 3, 3.0, 60.0, 0, 0], bowl: [61, 67, 8.8, 29.4, '4/19'],
  },
  {
    id: 'p_087', fullName: 'Noor Ahmad', country: 'Afghanistan', isOverseas: true,
    category: 'Capped Overseas', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin',
    basePriceCr: 1.5, previousTeam: 'GT', previousPriceCr: 0.3, iplExperienceSeasons: 2, performanceRating: 86,
    bat: [23, 13, 3.3, 68.4, 0, 0], bowl: [23, 24, 8.0, 27.5, '3/37'],
  },
  {
    id: 'p_088', fullName: 'Avesh Khan', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 1.5, previousTeam: 'RR', previousPriceCr: 10.0, iplExperienceSeasons: 8, performanceRating: 84,
    bat: [63, 41, 10.2, 120.6, 0, 0], bowl: [63, 74, 8.9, 27.6, '4/24'],
  },
  {
    id: 'p_089', fullName: 'Khaleel Ahmed', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 1.5, previousTeam: 'DC', previousPriceCr: 5.25, iplExperienceSeasons: 7, performanceRating: 85,
    bat: [57, 1, 0.5, 25.0, 0, 0], bowl: [57, 74, 8.8, 25.4, '3/21'],
  },
  {
    id: 'p_090', fullName: 'Sandeep Sharma', country: 'India', isOverseas: false,
    category: 'Capped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    basePriceCr: 1.0, previousTeam: 'RR', previousPriceCr: 0.5, iplExperienceSeasons: 12, performanceRating: 85,
    bat: [127, 54, 7.7, 79.4, 0, 0], bowl: [127, 137, 7.9, 26.8, '5/18'],
  },
  {
    id: 'p_091', fullName: 'Yash Dayal', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 0.75, previousTeam: 'RCB', previousPriceCr: 5.0, iplExperienceSeasons: 3, performanceRating: 83,
    bat: [28, 0, 0, 0, 0, 0], bowl: [28, 28, 9.5, 32.1, '3/20'],
  },
  {
    id: 'p_092', fullName: 'Mohsin Khan', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    basePriceCr: 0.5, previousTeam: 'LSG', previousPriceCr: 0.2, iplExperienceSeasons: 3, performanceRating: 82,
    bat: [24, 25, 8.3, 89.3, 0, 0], bowl: [24, 27, 8.5, 25.7, '4/16'],
  },
  {
    id: 'p_093', fullName: 'Vaibhav Arora', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 0.5, previousTeam: 'KKR', previousPriceCr: 0.6, iplExperienceSeasons: 3, performanceRating: 81,
    bat: [20, 8, 4.0, 57.1, 0, 0], bowl: [20, 19, 9.2, 29.8, '3/27'],
  },
  {
    id: 'p_094', fullName: 'Suyash Sharma', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly',
    basePriceCr: 0.4, previousTeam: 'KKR', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 80,
    bat: [13, 0, 0, 0, 0, 0], bowl: [13, 10, 8.6, 36.1, '3/30'],
  },
  {
    id: 'p_095', fullName: 'Akash Madhwal', country: 'India', isOverseas: false,
    category: 'Uncapped Indian', role: 'Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium',
    basePriceCr: 0.4, previousTeam: 'MI', previousPriceCr: 0.2, iplExperienceSeasons: 2, performanceRating: 80,
    bat: [13, 4, 4.0, 57.1, 0, 0], bowl: [13, 19, 9.3, 21.8, '5/5'],
  },
  {
    id: 'p_096', fullName: 'Spencer Johnson', country: 'Australia', isOverseas: true,
    category: 'Uncapped Overseas', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast',
    basePriceCr: 0.75, previousTeam: 'GT', previousPriceCr: 10.0, iplExperienceSeasons: 1, performanceRating: 80,
    bat: [5, 6, 6.0, 120.0, 0, 0], bowl: [5, 4, 9.4, 37.8, '2/25'],
  },
];

const OVERSEAS_COUNTRY_MAP: Record<string, string> = {
  'dewald brevis': 'South Africa',
  'jamie overton': 'England',
  'matthew short': 'Australia',
  'zak foulkes': 'New Zealand',
  'dian forrester': 'South Africa',
  'akeal hosein': 'West Indies',
  'matt henry': 'New Zealand',
  'nathan ellis': 'Australia',
  'noor ahmad': 'Afghanistan',
  'ben duckett': 'England',
  'david miller': 'South Africa',
  'pathum nissanka': 'Sri Lanka',
  'tristan stubbs': 'South Africa',
  'dushmantha chameera': 'Sri Lanka',
  'kyle jamieson': 'New Zealand',
  'lungi ngidi': 'South Africa',
  'mitchell starc': 'Australia',
  'jos buttler': 'England',
  'tom banton': 'England',
  'glenn phillips': 'New Zealand',
  'jason holder': 'West Indies',
  'rashid khan': 'Afghanistan',
  'kagiso rabada': 'South Africa',
  'luke wood': 'England',
  'finn allen': 'New Zealand',
  'rovman powell': 'West Indies',
  'tim seifert': 'New Zealand',
  'andre russell': 'West Indies',
  'cameron green': 'Australia',
  'rachin ravindra': 'New Zealand',
  'sunil narine': 'West Indies',
  'blessing muzarabani': 'Zimbabwe',
  'matheesha pathirana': 'Sri Lanka',
  'mustafizur rahman': 'Bangladesh',
  'aiden markram': 'South Africa',
  'josh inglis': 'Australia',
  'matthew breetzke': 'South Africa',
  'nicholas pooran': 'West Indies',
  'mitchell marsh': 'Australia',
  'wanindu hasaranga': 'Sri Lanka',
  'anrich nortje': 'South Africa',
  'quinton de kock': 'South Africa',
  'ryan rickelton': 'South Africa',
  'corbin bosch': 'South Africa',
  'mitchell santner': 'New Zealand',
  'sherfane rutherford': 'West Indies',
  'will jacks': 'England',
  'trent boult': 'New Zealand',
  'am ghazanfar': 'Afghanistan',
  'azmatullah omarzai': 'Afghanistan',
  'cooper connolly': 'Australia',
  'marco jansen': 'South Africa',
  'marcus stoinis': 'Australia',
  'mitchell owen': 'Australia',
  'ben dwarshuis': 'Australia',
  'lockie ferguson': 'New Zealand',
  'xavier bartlett': 'Australia',
  'donovan ferreira': 'South Africa',
  'shimron hetmyer': 'West Indies',
  'lhuan-dre pretorius': 'South Africa',
  'dasun shanaka': 'Sri Lanka',
  'sam curran': 'England',
  'adam milne': 'New Zealand',
  'jofra archer': 'England',
  'kwena maphaka': 'South Africa',
  'nandre burger': 'South Africa',
  'jordan cox': 'England',
  'phil salt': 'England',
  'jacob bethell': 'England',
  'romario shepherd': 'West Indies',
  'tim david': 'Australia',
  'jacob duffy': 'New Zealand',
  'josh hazlewood': 'Australia',
  'nuwan thushara': 'Sri Lanka',
  'heinrich klaasen': 'South Africa',
  'kamindu mendis': 'Sri Lanka',
  'travis head': 'Australia',
  'jack edwards': 'Australia',
  'liam livingstone': 'England',
  'pat cummins': 'Australia',
  'brydon carse': 'England',
  'eshan malinga': 'Sri Lanka',
  'devon conway': 'New Zealand',
  'jake fraser-mcgurk': 'Australia',
  'steve smith': 'Australia',
  'jamie smith': 'England',
  'jonny bairstow': 'England',
  'rahmanullah gurbaz': 'Afghanistan',
  'sediqullah atal': 'Afghanistan',
  'connor esterhuizen': 'South Africa',
  'alzarri joseph': 'West Indies',
  'gerald coetzee': 'South Africa',
  'spencer johnson': 'Australia',
  'maheesh theekshana': 'Sri Lanka',
  'mujeeb ur rahman': 'Afghanistan',
  'jhye richardson': 'Australia',
  'waqar salamkheil': 'Afghanistan',
  'daniel lawrence': 'England',
  'daryl mitchell': 'New Zealand',
  'michael bracewell': 'New Zealand',
  'sean abbott': 'Australia',
  'gus atkinson': 'England',
  'wiaan mulder': 'South Africa',
  'william sutherland': 'Australia',
  'nathan smith': 'New Zealand',
  'wahidullah zadran': 'Afghanistan',
  'daniel lategan': 'South Africa',
};

const WICKETKEEPER_NAMES = new Set<string>([
  'ms dhoni',
  'sanju samson',
  'kl rahul',
  'rishabh pant',
  'jos buttler',
  'nicholas pooran',
  'heinrich klaasen',
  'ishan kishan',
  'quinton de kock',
  'dhruv jurel',
  'jitesh sharma',
  'phil salt',
  'josh inglis',
  'ryan rickelton',
  'prabhsimran singh',
  'abhishek porel',
  'anuj rawat',
  'kumar kushagra',
  'rahmanullah gurbaz',
  'jonny bairstow',
  'jamie smith',
  'tim seifert',
  'ben duckett',
  'tom banton',
  'donovan ferreira',
  'urvil patel',
  'robin minz',
  'k.s. bharat',
  'vishnu vinod',
  'luvnith sisodia',
  'jordan cox',
  'finn allen',
  'devon conway',
  'lhuan-dre pretorius',
]);

const MARQUEE_NAMES = new Set<string>([
  'virat kohli',
  'jasprit bumrah',
  'suryakumar yadav',
  'hardik pandya',
  'rishabh pant',
  'rashid khan',
  'pat cummins',
  'jos buttler',
  'shreyas iyer',
  'kl rahul',
  'sunil narine',
  'mitchell starc',
  'ravindra jadeja',
  'rohit sharma',
  'ms dhoni',
  'sanju samson',
  'shubman gill',
  'yashasvi jaiswal',
  'travis head',
  'heinrich klaasen',
  'nicholas pooran',
  'axar patel',
  'arshdeep singh',
  'andre russell',
  'cameron green',
  'varun chakaravarthy',
  'jofra archer',
  'ruturaj gaikwad',
]);

function deterministicHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildGeneratedSeed(
  index: number,
  previousTeam: string,
  fullName: string,
  csvCategory: 'Batter' | 'All-Rounder' | 'Bowler' | 'Wicketkeeper',
  status: 'Capped' | 'Uncapped',
  explicitBasePriceCr: number | null,
  existing?: RawPlayerSeed
): RawPlayerSeed {
  const key = fullName.toLowerCase();
  const overseasCountry = OVERSEAS_COUNTRY_MAP[key];
  const isOverseas = existing ? existing.isOverseas : Boolean(overseasCountry);
  const country = overseasCountry ?? existing?.country ?? 'India';

  const role: PlayerRole =
    csvCategory === 'Wicketkeeper'
      ? 'Wicketkeeper Batter'
      : csvCategory === 'Batter' && WICKETKEEPER_NAMES.has(key)
        ? 'Wicketkeeper Batter'
        : csvCategory === 'All-Rounder'
          ? 'All-Rounder'
          : csvCategory === 'Bowler'
            ? 'Bowler'
            : 'Batter';

  const isMarquee = status === 'Capped' && MARQUEE_NAMES.has(key);
  const category: PlayerCategory = isMarquee
    ? 'Marquee Player'
    : status === 'Capped'
      ? isOverseas
        ? 'Capped Overseas'
        : 'Capped Indian'
      : isOverseas
        ? 'Uncapped Overseas'
        : 'Uncapped Indian';

  const resolvedPreviousTeam = previousTeam || existing?.previousTeam || 'Auction Pool';

  const resolvedBasePriceCr =
    explicitBasePriceCr !== null
      ? explicitBasePriceCr
      : isMarquee
        ? 2.0
        : existing
          ? existing.basePriceCr
          : status === 'Capped'
            ? isOverseas
              ? 1.5
              : 1.0
            : 0.3;

  if (existing) {
    return {
      ...existing,
      id: `p_${String(index + 1).padStart(3, '0')}`,
      fullName,
      country,
      isOverseas,
      category,
      role,
      basePriceCr: resolvedBasePriceCr,
      previousTeam: resolvedPreviousTeam,
    };
  }

  const h = deterministicHash(fullName);
  const isCapped = status === 'Capped';
  const performanceRating = isMarquee
    ? 91 + (h % 6)
    : isCapped
      ? 81 + (h % 9)
      : 72 + (h % 9);

  const seasons = isCapped ? 3 + (h % 8) : 1 + (h % 3);
  const matches = isCapped ? 18 + (h % 65) : 4 + (h % 18);

  let bat: [number, number, number, number, number, number];
  let bowl: [number, number, number, number, string];
  const battingStyle = h % 3 === 0 ? 'Left-hand bat' : 'Right-hand bat';
  let bowlingStyle = 'None';

  if (role === 'Batter' || role === 'Wicketkeeper Batter') {
    const avg = Number(((isCapped ? 26 : 20) + (h % 13) * 0.9).toFixed(1));
    const sr = Number(((isCapped ? 130 : 124) + (h % 26)).toFixed(1));
    const runs = Math.round(matches * avg * 0.85);
    const fifties = Math.max(0, Math.floor(runs / 240));
    const hundreds = runs > 1400 && h % 4 === 0 ? 1 : 0;
    bat = [matches, runs, avg, sr, fifties, hundreds];
    bowl = [matches, 0, 0, 0, '—'];
    bowlingStyle = role === 'Wicketkeeper Batter' ? 'None' : h % 4 === 0 ? 'Right-arm offbreak' : 'None';
  } else if (role === 'All-Rounder') {
    const avg = Number(((isCapped ? 21 : 17) + (h % 11) * 0.8).toFixed(1));
    const sr = Number(((isCapped ? 132 : 126) + (h % 24)).toFixed(1));
    const runs = Math.round(matches * avg * 0.72);
    const fifties = Math.max(0, Math.floor(runs / 320));
    const wkts = Math.max(2, Math.round(matches * (isCapped ? 0.85 : 0.65)));
    const econ = Number(((isCapped ? 7.6 : 8.1) + (h % 14) * 0.1).toFixed(1));
    const bowlAvg = Number((22 + (h % 13)).toFixed(1));
    bat = [matches, runs, avg, sr, fifties, 0];
    bowl = [matches, wkts, econ, bowlAvg, `${2 + (h % 3)}/${16 + (h % 18)}`];
    bowlingStyle =
      h % 3 === 0
        ? 'Slow left-arm orthodox'
        : h % 3 === 1
          ? 'Right-arm medium-fast'
          : 'Right-arm offbreak';
  } else {
    const runs = Math.round(matches * (3 + (h % 6)));
    const wkts = Math.max(4, Math.round(matches * (isCapped ? 1.15 : 0.85)));
    const econ = Number(((isCapped ? 7.5 : 8.0) + (h % 15) * 0.1).toFixed(1));
    const bowlAvg = Number((20.5 + (h % 13)).toFixed(1));
    bat = [matches, runs, 8.5, 98.0, 0, 0];
    bowl = [matches, wkts, econ, bowlAvg, `${3 + (h % 2)}/${14 + (h % 18)}`];
    bowlingStyle =
      h % 4 === 0
        ? 'Left-arm fast-medium'
        : h % 4 === 1
          ? 'Right-arm fast'
          : h % 4 === 2
            ? 'Legbreak'
            : 'Right-arm fast-medium';
  }

  return {
    id: `p_${String(index + 1).padStart(3, '0')}`,
    fullName,
    country,
    isOverseas,
    category,
    role,
    battingStyle,
    bowlingStyle,
    basePriceCr: resolvedBasePriceCr,
    previousTeam: resolvedPreviousTeam,
    previousPriceCr: null,
    iplExperienceSeasons: seasons,
    performanceRating,
    bat,
    bowl,
  };
}

const EXISTING_SEED_BY_NAME = new Map<string, RawPlayerSeed>(
  RAW_PLAYER_SEEDS.map((s) => [s.fullName.toLowerCase(), s])
);

export const MASTER_PLAYER_DATABASE: Player[] = CSV_PLAYER_ROWS.map(
  ([prevTeam, fullName, csvCategory, status, explicitBp], idx) =>
    hydratePlayer(
      buildGeneratedSeed(
        idx,
        prevTeam,
        fullName,
        csvCategory,
        status,
        explicitBp,
        EXISTING_SEED_BY_NAME.get(fullName.toLowerCase())
      )
    )
).sort((a, b) => {
  const setDiff = ROUND_SORT_ORDER[a.roundSet] - ROUND_SORT_ORDER[b.roundSet];
  if (setDiff !== 0) return setDiff;
  if (b.performanceRating !== a.performanceRating) {
    return b.performanceRating - a.performanceRating;
  }
  return b.basePriceCr - a.basePriceCr;
});

function sortPlayersByCanonicalSet(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    const setDiff = ROUND_SORT_ORDER[a.roundSet] - ROUND_SORT_ORDER[b.roundSet];
    if (setDiff !== 0) return setDiff;
    if (b.performanceRating !== a.performanceRating) {
      return b.performanceRating - a.performanceRating;
    }
    return b.basePriceCr - a.basePriceCr;
  });
}

export function getPlayerPoolByPreset(preset: PlayerPoolPreset | string): Player[] {
  const cloned = MASTER_PLAYER_DATABASE.map((p) => ({
    ...p,
    battingStats: { ...p.battingStats },
    bowlingStats: { ...p.bowlingStats },
    status: 'upcoming' as const,
    soldToParticipantId: null,
    soldToTeamName: null,
    soldPriceCr: null,
  }));

  if (preset === 'full_319' || preset === 'mega_96') {
    return cloned;
  }

  if (preset === 'express_48') {
    const picks = [
      ...cloned.filter((p) => p.roundSet === 'Marquee Batters').slice(0, 4),
      ...cloned.filter((p) => p.roundSet === 'Marquee Wicketkeepers').slice(0, 3),
      ...cloned.filter((p) => p.roundSet === 'Marquee All-Rounders').slice(0, 3),
      ...cloned.filter((p) => p.roundSet === 'Marquee Bowlers').slice(0, 3),
      ...cloned.filter((p) => p.roundSet === 'Capped Batters').slice(0, 7),
      ...cloned.filter((p) => p.roundSet === 'Capped Wicketkeepers').slice(0, 4),
      ...cloned.filter((p) => p.roundSet === 'Capped All-Rounders').slice(0, 7),
      ...cloned.filter((p) => p.roundSet === 'Capped Bowlers').slice(0, 7),
      ...cloned.filter((p) => p.roundSet === 'Uncapped Batters').slice(0, 3),
      ...cloned.filter((p) => p.roundSet === 'Uncapped Wicketkeepers').slice(0, 1),
      ...cloned.filter((p) => p.roundSet === 'Uncapped All-Rounders').slice(0, 3),
      ...cloned.filter((p) => p.roundSet === 'Uncapped Bowlers').slice(0, 3),
    ];
    return sortPlayersByCanonicalSet(picks);
  }

  // marquee_32
  const picks = [
    ...cloned.filter((p) => p.roundSet === 'Marquee Batters').slice(0, 4),
    ...cloned.filter((p) => p.roundSet === 'Marquee Wicketkeepers').slice(0, 3),
    ...cloned.filter((p) => p.roundSet === 'Marquee All-Rounders').slice(0, 3),
    ...cloned.filter((p) => p.roundSet === 'Marquee Bowlers').slice(0, 3),
    ...cloned.filter((p) => p.roundSet === 'Capped Batters').slice(0, 5),
    ...cloned.filter((p) => p.roundSet === 'Capped Wicketkeepers').slice(0, 3),
    ...cloned.filter((p) => p.roundSet === 'Capped All-Rounders').slice(0, 5),
    ...cloned.filter((p) => p.roundSet === 'Capped Bowlers').slice(0, 6),
  ];
  return sortPlayersByCanonicalSet(picks);
}

export const POOL_PRESET_META: Record<
  PlayerPoolPreset,
  { label: string; count: number; description: string }
> = {
  full_319: {
    label: `Complete IPL Pool (${MASTER_PLAYER_DATABASE.length} Players)`,
    count: MASTER_PLAYER_DATABASE.length,
    description: `Full ${MASTER_PLAYER_DATABASE.length}-player auction roster across all 10 IPL franchises and uncapped/overseas sets with RTM eligibility.`,
  },
  express_48: {
    label: 'Express T20 Clash Pool (48 Players)',
    count: 48,
    description: 'Balanced 48-player pool ideal for fast 4–6 friend rooms with AI squad completion.',
  },
  marquee_32: {
    label: 'Marquee & Stars Showcase (32 Players)',
    count: 32,
    description: 'Compact high-stakes star auction designed for rapid 15-minute live sessions.',
  },
};
