import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AiAnalysisResult,
  AiTeamEvaluation,
  Participant,
  Player,
  RoomState,
} from '../shared/types.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('temporarily');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 900 * attempt));
    }
  }
  throw lastErr;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export async function analyzeAuctionSquads(room: RoomState): Promise<AiAnalysisResult> {
  const ai = getGeminiClient();

  const teamPayloads = room.participants.map((p: Participant) => {
    const batters = p.squad.filter((s) => s.role === 'Batter');
    const wks = p.squad.filter((s) => s.role === 'Wicketkeeper Batter');
    const allRounders = p.squad.filter((s) => s.role === 'All-Rounder');
    const bowlers = p.squad.filter((s) => s.role === 'Bowler');
    const leftHanded = p.squad.filter((s) => s.battingStyle.toLowerCase().includes('left')).length;
    const rightHanded = p.squad.length - leftHanded;
    const aiCompletedCount = p.squad.filter((s) => s.isAiCompleted).length;

    return {
      participantId: p.participantId,
      teamName: p.teamName,
      teamCode: p.teamCode,
      ownerName: p.displayName,
      isSimulatedBot: p.isBot,
      deterministicStats: {
        startingPurseCr: p.startingPurseCr,
        totalSpentCr: Number(p.spentCr.toFixed(2)),
        remainingPurseCr: Number(p.remainingPurseCr.toFixed(2)),
        squadSize: p.squad.length,
        overseasCount: p.overseasCount,
        maxOverseasAllowed: room.settings.maxOverseas,
        aiCompletedCount,
        roleCounts: {
          batters: batters.length,
          wicketkeepers: wks.length,
          allRounders: allRounders.length,
          bowlers: bowlers.length,
        },
        battingHandBalance: { leftHanded, rightHanded },
      },
      squad: p.squad.map((s) => ({
        name: s.fullName,
        role: s.role,
        country: s.country,
        overseas: s.isOverseas,
        battingStyle: s.battingStyle,
        bowlingStyle: s.bowlingStyle,
        priceCr: Number(s.purchasePriceCr.toFixed(2)),
        basePriceCr: s.basePriceCr,
        benchmarkRating: s.performanceRating,
        aiCompleted: s.isAiCompleted,
      })),
    };
  });

  const mostExpensiveRecord = (() => {
    let bestName = room.summaryStats.mostExpensivePlayerName || 'None';
    let bestPrice = room.summaryStats.highestBidCr || 0;
    let bestTeam = room.summaryStats.mostExpensiveBuyerTeam || '';
    for (const p of room.participants) {
      for (const s of p.squad) {
        if (s.purchasePriceCr > bestPrice) {
          bestPrice = s.purchasePriceCr;
          bestName = s.fullName;
          bestTeam = p.teamName;
        }
      }
    }
    return bestPrice > 0 ? `${bestName} (${bestTeam}, ₹${bestPrice.toFixed(2)} Cr)` : 'No sales recorded';
  })();

  const prompt = `You are a senior IPL cricket auction analyst and T20 squad strategist.
Evaluate all ${teamPayloads.length} finalized fantasy IPL squads from Room "${room.settings.roomName}" (${room.roomCode}).

STRICT RULES:
1. Do NOT invent or fabricate career match statistics that are not provided. Base evaluations strictly on the player roles, styles, benchmark ratings, squad composition, overseas rules (max 4 overseas in Playing XI), left-right batting balance, bowling phase coverage (powerplay, middle overs, death overs, pace vs spin), bench depth, and auction price paid.
2. Apply this exact 100-point rubric consistently across every team:
   - battingScore: 0 to 25 (top-order quality, middle-order stability, finishing, left-right combo, batting depth)
   - bowlingScore: 0 to 25 (powerplay, middle-over control, death bowling, pace + spin variety)
   - allRounderScore: 0 to 15 (flexibility, balance, backups)
   - squadBalanceScore: 0 to 15 (Indian vs overseas mix, WK coverage, role distribution)
   - benchStrengthScore: 0 to 10 (backup depth across roles)
   - auctionValueScore: 0 to 10 (value-for-money buys, avoiding overpayment, purse efficiency)
3. Every player named in recommendedPlayingXI, impactPlayerSuggestion, bestPurchase, mostValuablePlayer, and bestBargain MUST come verbatim from that team's provided squad list (and recommendedPlayingXI must have up to 11 players with at most 4 overseas players).
4. Keep insights crisp, specific, and grounded in T20 cricket tactics.

SQUAD DATA:
${JSON.stringify(teamPayloads, null, 2)}`;

  const response = await callWithRetry(() => ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are an objective, expert IPL T20 cricket analyst. Return strictly valid, concise JSON adhering to the schema. Never invent unprovided career stats.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          teams: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                participantId: { type: Type.STRING },
                teamName: { type: Type.STRING },
                battingScore: { type: Type.INTEGER },
                bowlingScore: { type: Type.INTEGER },
                allRounderScore: { type: Type.INTEGER },
                squadBalanceScore: { type: Type.INTEGER },
                benchStrengthScore: { type: Type.INTEGER },
                auctionValueScore: { type: Type.INTEGER },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                bestPurchase: { type: Type.STRING },
                mostValuablePlayer: { type: Type.STRING },
                bestBargain: { type: Type.STRING },
                potentialConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedPlayingXI: { type: Type.ARRAY, items: { type: Type.STRING } },
                impactPlayerSuggestion: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: [
                'participantId',
                'teamName',
                'battingScore',
                'bowlingScore',
                'allRounderScore',
                'squadBalanceScore',
                'benchStrengthScore',
                'auctionValueScore',
                'strengths',
                'weaknesses',
                'bestPurchase',
                'mostValuablePlayer',
                'bestBargain',
                'potentialConcerns',
                'recommendedPlayingXI',
                'impactPlayerSuggestion',
                'summary',
              ],
            },
          },
          bestBargainTeam: { type: Type.STRING },
          bestAuctionStrategy: { type: Type.STRING },
        },
        required: ['teams', 'bestBargainTeam', 'bestAuctionStrategy'],
      },
    },
  }));

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response during squad analysis.');
  }

  const parsed = JSON.parse(rawText) as {
    teams: Array<{
      participantId: string;
      teamName: string;
      battingScore: number;
      bowlingScore: number;
      allRounderScore: number;
      squadBalanceScore: number;
      benchStrengthScore: number;
      auctionValueScore: number;
      strengths: string[];
      weaknesses: string[];
      bestPurchase: string;
      mostValuablePlayer: string;
      bestBargain: string;
      potentialConcerns: string[];
      recommendedPlayingXI: string[];
      impactPlayerSuggestion: string;
      summary: string;
    }>;
    bestBargainTeam: string;
    bestAuctionStrategy: string;
  };

  // Merge Gemini insights with deterministic application-calculated totals and exact score summation
  const participantMap = new Map(room.participants.map((p) => [p.participantId, p]));
  const evaluations: AiTeamEvaluation[] = room.participants.map((p) => {
    const aiTeam =
      parsed.teams.find((t) => t.participantId === p.participantId) ||
      parsed.teams.find((t) => t.teamName.toLowerCase() === p.teamName.toLowerCase());

    const battingScore = clamp(aiTeam?.battingScore ?? 15, 0, 25);
    const bowlingScore = clamp(aiTeam?.bowlingScore ?? 15, 0, 25);
    const allRounderScore = clamp(aiTeam?.allRounderScore ?? 9, 0, 15);
    const squadBalanceScore = clamp(aiTeam?.squadBalanceScore ?? 9, 0, 15);
    const benchStrengthScore = clamp(aiTeam?.benchStrengthScore ?? 6, 0, 10);
    const auctionValueScore = clamp(aiTeam?.auctionValueScore ?? 6, 0, 10);
    const overallScore =
      battingScore +
      bowlingScore +
      allRounderScore +
      squadBalanceScore +
      benchStrengthScore +
      auctionValueScore;

    return {
      participantId: p.participantId,
      teamName: p.teamName,
      teamCode: p.teamCode,
      ownerName: p.displayName,
      overallScore,
      battingScore,
      bowlingScore,
      allRounderScore,
      squadBalanceScore,
      benchStrengthScore,
      auctionValueScore,
      strengths: aiTeam?.strengths?.slice(0, 4) ?? ['Balanced core acquisition'],
      weaknesses: aiTeam?.weaknesses?.slice(0, 4) ?? ['Limited data available'],
      bestPurchase: aiTeam?.bestPurchase || (p.squad[0]?.fullName ?? 'N/A'),
      mostValuablePlayer: aiTeam?.mostValuablePlayer || (p.squad[0]?.fullName ?? 'N/A'),
      bestBargain: aiTeam?.bestBargain || (p.squad[p.squad.length - 1]?.fullName ?? 'N/A'),
      potentialConcerns: aiTeam?.potentialConcerns?.slice(0, 3) ?? [],
      recommendedPlayingXI: (aiTeam?.recommendedPlayingXI ?? p.squad.slice(0, 11).map((s) => s.fullName)).slice(0, 11),
      impactPlayerSuggestion: aiTeam?.impactPlayerSuggestion || 'Flexible bowling/batting impact option',
      summary: aiTeam?.summary || 'Structured IPL squad assembled under budget.',
      finalRanking: 1,
      totalSpentCr: Number(p.spentCr.toFixed(2)),
      remainingPurseCr: Number(p.remainingPurseCr.toFixed(2)),
      squadSize: p.squad.length,
      overseasCount: p.overseasCount,
      aiCompletedCount: p.squad.filter((s) => s.isAiCompleted).length,
    };
  });

  // Deterministic ranking sort (tie-breaker: batting+bowling, then remaining purse)
  evaluations.sort((a, b) => {
    if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
    const bCore = b.battingScore + b.bowlingScore;
    const aCore = a.battingScore + a.bowlingScore;
    if (bCore !== aCore) return bCore - aCore;
    return b.remainingPurseCr - a.remainingPurseCr;
  });

  evaluations.forEach((ev, idx) => {
    ev.finalRanking = idx + 1;
  });

  const champion = evaluations[0];
  const bestBatting = [...evaluations].sort((a, b) => b.battingScore - a.battingScore)[0];
  const bestBowling = [...evaluations].sort((a, b) => b.bowlingScore - a.bowlingScore)[0];
  const bestValue = [...evaluations].sort((a, b) => b.auctionValueScore - a.auctionValueScore)[0];

  // Ensure participantMap was cleanly referenced
  const championOwner = participantMap.get(champion?.participantId ?? '')?.displayName ?? champion?.ownerName ?? 'Owner';

  return {
    analysisId: `analysis_${room.roomCode}_${Date.now()}`,
    generatedAt: Date.now(),
    modelUsed: GEMINI_MODEL,
    disclaimer:
      'AI-Predicted Auction Champion is determined from simulated squad strength, role balance, and auction strategy. It is an analytical projection and not a guarantee of real-world IPL match outcomes.',
    championTeamName: champion?.teamName ?? 'N/A',
    championOwnerName: championOwner,
    awards: {
      championTeamName: champion?.teamName ?? 'N/A',
      bestBattingSquad: bestBatting ? `${bestBatting.teamName} (${bestBatting.battingScore}/25)` : 'N/A',
      bestBowlingSquad: bestBowling ? `${bestBowling.teamName} (${bestBowling.bowlingScore}/25)` : 'N/A',
      bestBargainTeam: parsed.bestBargainTeam || (bestValue?.teamName ?? 'N/A'),
      mostExpensivePlayer: mostExpensiveRecord,
      bestAuctionStrategy: parsed.bestAuctionStrategy || (bestValue?.teamName ?? 'N/A'),
    },
    teams: evaluations,
  };
}

export async function generateSquadSuggestions(
  participant: Participant,
  settings: RoomState['settings']
): Promise<{
  headline: string;
  missingRoles: string[];
  tacticalSuggestions: string[];
  aiCompletionPriorities: string[];
}> {
  const ai = getGeminiClient();

  const prompt = `Review this IPL fantasy auction squad during the 5-minute Finalization Window before AI Squad Completion fills any remaining slots up to ${settings.minSquadSize} players.
Team: ${participant.teamName} (${participant.teamCode})
Remaining Purse: ₹${participant.remainingPurseCr.toFixed(2)} Cr
Current Squad Size: ${participant.squad.length} / ${settings.maxSquadSize} (Min required: ${settings.minSquadSize})
Overseas Players: ${participant.overseasCount} / ${settings.maxOverseas}
Players:
${participant.squad
  .map(
    (p) =>
      `- ${p.fullName} | ${p.role} | ${p.country} (${p.isOverseas ? 'OS' : 'IND'}) | ${p.battingStyle} / ${p.bowlingStyle} | ₹${p.purchasePriceCr.toFixed(2)} Cr`
  )
  .join('\n') || '(No players purchased yet)'}

Give concise, practical feedback without fabricating stats.`;

  const response = await callWithRetry(() => ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are an IPL cricket auction strategist. Return concise, practical JSON guidance for squad finalization.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          missingRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
          tacticalSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          aiCompletionPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['headline', 'missingRoles', 'tacticalSuggestions', 'aiCompletionPriorities'],
      },
    },
  }));

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response for squad suggestions.');
  }
  return JSON.parse(rawText);
}

export async function generatePlayerInsight(
  player: Player,
  currentBidCr: number,
  remainingPurseCr: number
): Promise<{
  verdict: string;
  idealRole: string;
  fairValueRangeCr: string;
  biddingTip: string;
}> {
  const ai = getGeminiClient();

  const prompt = `Provide a quick live IPL auction scout card for:
Player: ${player.fullName}
Role: ${player.role} (${player.category})
Country: ${player.country} (${player.isOverseas ? 'Overseas' : 'Indian'})
Styles: ${player.battingStyle} | ${player.bowlingStyle}
Base Price: ₹${player.basePriceCr} Cr | Current Bid: ₹${currentBidCr.toFixed(2)} Cr | Benchmark Index: ${player.performanceRating}/100 (${player.statsLabel})
User Remaining Purse: ₹${remainingPurseCr.toFixed(2)} Cr

Keep every field concise (1–2 sentences max) and do not invent unprovided stats.`;

  const response = await callWithRetry(() => ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You are an IPL live broadcast auction analyst. Return compact structured JSON.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verdict: { type: Type.STRING },
          idealRole: { type: Type.STRING },
          fairValueRangeCr: { type: Type.STRING },
          biddingTip: { type: Type.STRING },
        },
        required: ['verdict', 'idealRole', 'fairValueRangeCr', 'biddingTip'],
      },
    },
  }));

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty scout insight.');
  }
  return JSON.parse(rawText);
}
