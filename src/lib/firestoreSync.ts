import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { AiAnalysisResult, RoomState } from '../../shared/types';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeId(raw: string, maxLen = 128): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen) || 'id_default';
}

function clampStr(val: string | null | undefined, maxLen: number, fallback = ''): string {
  const clean = (val ?? fallback).trim();
  return clean.slice(0, maxLen);
}

export async function upsertUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeId(user.uid, 128);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    const displayName = clampStr(user.displayName, 80, 'IPL Manager');
    const email = clampStr(user.email, 160, '');
    const photoURL = clampStr(user.photoURL, 512, '');

    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        ...(email ? { email } : {}),
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        ...(email ? { email } : {}),
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistRoomToFirestore(room: RoomState, user: User): Promise<void> {
  if (!user.emailVerified) return;
  const roomId = sanitizeId(room.roomCode, 32);
  const roomPath = `rooms/${roomId}`;
  const roomRef = doc(db, 'rooms', roomId);

  // Collect verified member UIDs (bounded <= 16)
  const memberSet = new Set<string>([user.uid]);
  for (const p of room.participants) {
    if (!p.isBot && !p.userId.startsWith('guest_') && !p.userId.startsWith('demo_') && !p.userId.startsWith('host_')) {
      memberSet.add(sanitizeId(p.userId, 128));
    }
  }
  const memberIds = Array.from(memberSet).slice(0, 16);

  try {
    const existingSnap = await getDoc(roomRef);

    if (!existingSnap.exists()) {
      await setDoc(roomRef, {
        roomId,
        roomCode: room.roomCode.toUpperCase().slice(0, 24),
        roomName: clampStr(room.settings.roomName, 100, 'IPL Auction Room'),
        adminId: sanitizeId(user.uid, 128),
        adminName: clampStr(room.adminName, 80, 'Admin'),
        phase: room.phase,
        isDemo: Boolean(room.isDemo),
        memberIds,
        startingPurseCr: room.settings.startingPurseCr,
        minIncrementCr: room.settings.minIncrementCr,
        timerSeconds: room.settings.timerSeconds,
        maxSquadSize: room.settings.maxSquadSize,
        minSquadSize: room.settings.minSquadSize,
        maxOverseas: room.settings.maxOverseas,
        maxParticipants: room.settings.maxParticipants,
        totalSold: room.summaryStats.totalSold,
        totalUnsold: room.summaryStats.totalUnsold,
        highestBidCr: room.summaryStats.highestBidCr,
        mostExpensivePlayer: clampStr(room.summaryStats.mostExpensivePlayerName, 100, 'None'),
        championTeamName: clampStr(room.aiAnalysis?.championTeamName, 100, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (existingData.phase === 'results') {
        // Terminal state locked; do not attempt non-admin overwrite
        return;
      }
      if (existingData.adminId === user.uid) {
        await updateDoc(roomRef, {
          phase: room.phase,
          memberIds,
          totalSold: room.summaryStats.totalSold,
          totalUnsold: room.summaryStats.totalUnsold,
          highestBidCr: room.summaryStats.highestBidCr,
          mostExpensivePlayer: clampStr(room.summaryStats.mostExpensivePlayerName, 100, 'None'),
          championTeamName: clampStr(room.aiAnalysis?.championTeamName, 100, ''),
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Persist participant summaries & squads
    for (const p of room.participants) {
      const pid = sanitizeId(p.participantId, 128);
      const partRef = doc(db, 'rooms', roomId, 'participants', pid);
      const partData = {
        participantId: pid,
        roomId,
        userId: sanitizeId(p.isBot ? user.uid : p.userId, 128),
        displayName: clampStr(p.displayName, 80, 'Participant'),
        teamCode: clampStr(p.teamCode, 16, 'IPL'),
        teamName: clampStr(p.teamName, 80, 'Franchise'),
        remainingPurseCr: Number(p.remainingPurseCr.toFixed(2)),
        spentCr: Number(p.spentCr.toFixed(2)),
        squadCount: p.squad.length,
        overseasCount: p.overseasCount,
        isReady: Boolean(p.isReady),
        isFinalized: Boolean(p.isFinalized),
        isBot: Boolean(p.isBot),
        updatedAt: serverTimestamp(),
      };
      const existingPart = await getDoc(partRef);
      if (!existingPart.exists()) {
        await setDoc(partRef, partData);
      } else {
        await updateDoc(partRef, {
          displayName: partData.displayName,
          teamCode: partData.teamCode,
          teamName: partData.teamName,
          remainingPurseCr: partData.remainingPurseCr,
          spentCr: partData.spentCr,
          squadCount: partData.squadCount,
          overseasCount: partData.overseasCount,
          isReady: partData.isReady,
          isFinalized: partData.isFinalized,
          updatedAt: serverTimestamp(),
        });
      }

      const squadRef = doc(db, 'rooms', roomId, 'teamSquads', pid);
      const compactPlayers = p.squad.slice(0, 30).map((s) => ({
        playerId: s.playerId,
        fullName: s.fullName,
        role: s.role,
        country: s.country,
        isOverseas: s.isOverseas,
        purchasePriceCr: Number(s.purchasePriceCr.toFixed(2)),
        isAiCompleted: Boolean(s.isAiCompleted),
      }));
      const squadPayload = {
        participantId: pid,
        roomId,
        ownerUid: sanitizeId(p.isBot ? user.uid : p.userId, 128),
        teamCode: clampStr(p.teamCode, 16, 'IPL'),
        teamName: clampStr(p.teamName, 80, 'Franchise'),
        players: compactPlayers,
        totalSpentCr: Number(p.spentCr.toFixed(2)),
        remainingPurseCr: Number(p.remainingPurseCr.toFixed(2)),
        overseasCount: p.overseasCount,
        updatedAt: serverTimestamp(),
      };
      const existingSquad = await getDoc(squadRef);
      if (!existingSquad.exists()) {
        await setDoc(squadRef, squadPayload);
      } else {
        await updateDoc(squadRef, {
          teamCode: squadPayload.teamCode,
          teamName: squadPayload.teamName,
          players: squadPayload.players,
          totalSpentCr: squadPayload.totalSpentCr,
          remainingPurseCr: squadPayload.remainingPurseCr,
          overseasCount: squadPayload.overseasCount,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Persist final Gemini AI analysis if present
    if (room.aiAnalysis) {
      const analysisId = sanitizeId(room.aiAnalysis.analysisId, 128);
      const analysisRef = doc(db, 'rooms', roomId, 'aiAnalyses', analysisId);
      const existingAnalysis = await getDoc(analysisRef);
      if (!existingAnalysis.exists()) {
        await setDoc(analysisRef, {
          analysisId,
          roomId,
          createdByUid: sanitizeId(user.uid, 128),
          championTeamName: clampStr(room.aiAnalysis.championTeamName, 100, 'Champion'),
          disclaimer: clampStr(room.aiAnalysis.disclaimer, 400, 'Simulated AI projection.'),
          teams: room.aiAnalysis.teams.slice(0, 16),
          awards: room.aiAnalysis.awards,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, roomPath);
  }
}

export interface SavedAuctionHistoryItem {
  roomId: string;
  roomCode: string;
  roomName: string;
  adminName: string;
  phase: string;
  isDemo: boolean;
  startingPurseCr: number;
  totalSold: number;
  totalUnsold: number;
  highestBidCr: number;
  mostExpensivePlayer: string;
  championTeamName: string;
  updatedAtMs: number;
  aiAnalysis?: AiAnalysisResult | null;
}

export async function loadUserAuctionHistory(user: User): Promise<SavedAuctionHistoryItem[]> {
  if (!user.emailVerified) return [];
  const path = 'rooms';
  try {
    const q = query(collection(db, 'rooms'), where('memberIds', 'array-contains', user.uid));
    const snap = await getDocs(q);
    const results: SavedAuctionHistoryItem[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      let aiAnalysis: AiAnalysisResult | null = null;
      try {
        const analysisQuery = query(
          collection(db, 'rooms', d.id, 'aiAnalyses'),
          where('createdByUid', '==', user.uid)
        );
        const aSnap = await getDocs(analysisQuery);
        if (!aSnap.empty) {
          const aData = aSnap.docs[0].data();
          aiAnalysis = {
            analysisId: aData.analysisId,
            generatedAt: aData.createdAt?.toMillis?.() ?? Date.now(),
            modelUsed: 'gemini-4-hydrogen',
            disclaimer: aData.disclaimer,
            championTeamName: aData.championTeamName,
            championOwnerName: aData.teams?.[0]?.ownerName ?? '',
            awards: aData.awards,
            teams: aData.teams ?? [],
          };
        }
      } catch {
        // Optional sub-read
      }

      results.push({
        roomId: d.id,
        roomCode: data.roomCode ?? d.id,
        roomName: data.roomName ?? 'Auction Room',
        adminName: data.adminName ?? 'Admin',
        phase: data.phase ?? 'lobby',
        isDemo: Boolean(data.isDemo),
        startingPurseCr: Number(data.startingPurseCr ?? 120),
        totalSold: Number(data.totalSold ?? 0),
        totalUnsold: Number(data.totalUnsold ?? 0),
        highestBidCr: Number(data.highestBidCr ?? 0),
        mostExpensivePlayer: data.mostExpensivePlayer ?? '—',
        championTeamName: data.championTeamName ?? '',
        updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
        aiAnalysis,
      });
    }

    return results.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
