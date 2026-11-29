import { Howl, Howler } from 'howler';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomState } from '../../shared/types';
import { type AuctionCueName, getAuctionSoundSources } from '../lib/auctionSounds';

const AUDIO_PREFS_KEY = 'ipl_auction_audio_prefs_v1';

interface AudioPrefs {
  isMuted: boolean;
  volume: number;
}

function loadAudioPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        isMuted: Boolean(parsed.isMuted),
        volume:
          typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
            ? Math.max(0, Math.min(1, parsed.volume))
            : 0.75,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { isMuted: false, volume: 0.75 };
}

function saveAudioPrefs(prefs: AudioPrefs): void {
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

const CUE_BASE_VOLUMES: Record<AuctionCueName, number> = {
  bid: 0.65,
  outbid: 0.8,
  timerBell: 0.9,
  timerTick: 0.55,
  antiSnipe: 0.7,
  sold: 1.0,
  unsold: 0.75,
};

export interface UseAuctionAudioReturn {
  playCue: (cue: AuctionCueName) => void;
  isMuted: boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  volume: number;
  setVolume: (volume: number) => void;
}

/**
 * Reusable React hook backed by Howler.js for low-latency IPL auction broadcast audio cues:
 * - `sold`: Double wooden gavel strike + championship chord
 * - `unsold`: Muted pass knock + descending tone
 * - `timerBell`: Brass broadcast bell when countdown hits 3 seconds
 * - `timerTick`: Final-seconds countdown ticks (2s, 1s)
 * - `bid`: Ascending broadcast bid confirmation chime
 * - `outbid`: Urgent descending outbid alert
 * - `antiSnipe`: Electric shimmer on +3s anti-sniping extension
 */
export function useAuctionAudio(): UseAuctionAudioReturn {
  const initial = useRef<AudioPrefs | null>(null);
  if (initial.current === null) {
    initial.current = loadAudioPrefs();
  }

  const [isMuted, setIsMutedState] = useState<boolean>(initial.current.isMuted);
  const [volume, setVolumeState] = useState<number>(initial.current.volume);

  const howlsRef = useRef<Partial<Record<AuctionCueName, Howl>>>({});
  const isMutedRef = useRef(isMuted);
  const volumeRef = useRef(volume);

  isMutedRef.current = isMuted;
  volumeRef.current = volume;

  // Initialize Howl instances once on mount and cleanly unload on unmount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const sources = getAuctionSoundSources();
    const map: Partial<Record<AuctionCueName, Howl>> = {};

    (Object.keys(sources) as AuctionCueName[]).forEach((name) => {
      map[name] = new Howl({
        src: [sources[name]],
        format: ['wav'],
        preload: true,
        volume: CUE_BASE_VOLUMES[name] * volumeRef.current,
      });
    });

    howlsRef.current = map;
    Howler.mute(isMutedRef.current);

    return () => {
      (Object.values(map) as Howl[]).forEach((h) => h.unload());
      howlsRef.current = {};
    };
  }, []);

  // Keep Howler global mute & individual cue volumes synchronized
  useEffect(() => {
    Howler.mute(isMuted);
    saveAudioPrefs({ isMuted, volume });
  }, [isMuted, volume]);

  useEffect(() => {
    const map = howlsRef.current;
    (Object.keys(map) as AuctionCueName[]).forEach((name) => {
      map[name]?.volume(CUE_BASE_VOLUMES[name] * volume);
    });
  }, [volume]);

  const unlockContext = useCallback(() => {
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      void Howler.ctx.resume().catch(() => {});
    }
  }, []);

  const setMuted = useCallback(
    (muted: boolean) => {
      if (!muted) unlockContext();
      setIsMutedState(muted);
    },
    [unlockContext]
  );

  const toggleMute = useCallback(() => {
    setIsMutedState((prev) => {
      if (prev) unlockContext();
      return !prev;
    });
  }, [unlockContext]);

  const setVolume = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(1, Number(next) || 0));
      if (clamped > 0) unlockContext();
      setVolumeState(clamped);
      if (clamped > 0 && isMutedRef.current) {
        setIsMutedState(false);
      }
    },
    [unlockContext]
  );

  const playCue = useCallback((cue: AuctionCueName) => {
    if (isMutedRef.current || volumeRef.current <= 0) return;
    const sound = howlsRef.current[cue];
    if (!sound) return;

    // Resume Web Audio context if browser held it suspended prior to user gesture
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      void Howler.ctx.resume().catch(() => {});
    }

    sound.volume(CUE_BASE_VOLUMES[cue] * volumeRef.current);
    sound.play();
  }, []);

  return {
    playCue,
    isMuted,
    setMuted,
    toggleMute,
    volume,
    setVolume,
  };
}

interface RoomAudioSyncParams {
  room: RoomState;
  remainingMs: number;
  liveAlert: { type: 'error' | 'outbid' | 'info'; message: string } | null;
  playCue: (cue: AuctionCueName) => void;
}

/**
 * Declarative observer hook that wires live auction room events to Howler.js audio cues
 * without replaying historical events on mount or duplicating timer bells.
 */
export function useAuctionRoomAudioCues({
  room,
  remainingMs,
  liveAlert,
  playCue,
}: RoomAudioSyncParams): void {
  const lastBidIdRef = useRef<string | null>(room.bidHistory[0]?.bidId ?? null);
  const lastResolutionAtRef = useRef<number | null>(room.resolutionBanner?.resolvedAt ?? null);
  const lastAntiSnipeAtRef = useRef<number | null>(room.antiSnipeTriggeredAt ?? null);
  const lastRtmPromptAtRef = useRef<number | null>(room.rtmPrompt?.expiresAt ?? null);
  const lastAlertMsgRef = useRef<string | null>(null);
  const lastWarningTriggerRef = useRef<{ key: string; second: number | null }>({
    key: '',
    second: null,
  });

  // 1. Gavel strike on SOLD / muffled knock on UNSOLD
  useEffect(() => {
    const resolvedAt = room.resolutionBanner?.resolvedAt ?? null;
    if (!resolvedAt || resolvedAt === lastResolutionAtRef.current) return;
    lastResolutionAtRef.current = resolvedAt;

    if (room.resolutionBanner?.type === 'SOLD') {
      playCue('sold');
    } else if (room.resolutionBanner?.type === 'UNSOLD') {
      playCue('unsold');
    }
  }, [room.resolutionBanner, playCue]);

  // 2. Bid chime on every new server-confirmed bid
  useEffect(() => {
    const newestBidId = room.bidHistory[0]?.bidId ?? null;
    if (!newestBidId || newestBidId === lastBidIdRef.current) return;
    lastBidIdRef.current = newestBidId;
    playCue('bid');
  }, [room.bidHistory, playCue]);

  // 3. Anti-sniping (+3s) extension shimmer
  useEffect(() => {
    const ts = room.antiSnipeTriggeredAt;
    if (!ts || ts === lastAntiSnipeAtRef.current) return;
    lastAntiSnipeAtRef.current = ts;
    playCue('antiSnipe');
  }, [room.antiSnipeTriggeredAt, playCue]);

  // 3b. RTM decision window alert cue
  useEffect(() => {
    const rtmExp = room.rtmPrompt?.expiresAt ?? null;
    if (!rtmExp || rtmExp === lastRtmPromptAtRef.current) return;
    lastRtmPromptAtRef.current = rtmExp;
    playCue('antiSnipe');
  }, [room.rtmPrompt, playCue]);

  // 4. Outbid alert tone
  useEffect(() => {
    if (liveAlert?.type === 'outbid' && liveAlert.message !== lastAlertMsgRef.current) {
      lastAlertMsgRef.current = liveAlert.message;
      playCue('outbid');
    } else if (!liveAlert) {
      lastAlertMsgRef.current = null;
    }
  }, [liveAlert, playCue]);

  // 5. Countdown bell at 3 seconds + subtle final ticks at 2s & 1s
  useEffect(() => {
    if (
      room.phase !== 'live' ||
      room.isPaused ||
      room.rtmPrompt ||
      room.resolutionBanner ||
      !room.timerEndsAt ||
      !room.currentPlayerId
    ) {
      return;
    }

    const activeKey = `${room.currentPlayerId}_${room.timerEndsAt}`;
    if (lastWarningTriggerRef.current.key !== activeKey) {
      lastWarningTriggerRef.current = { key: activeKey, second: null };
    }

    const secRemaining = Math.ceil(remainingMs / 1000);
    if (secRemaining <= 3 && secRemaining >= 1) {
      const prevSec = lastWarningTriggerRef.current.second;
      if (prevSec === null || secRemaining < prevSec) {
        lastWarningTriggerRef.current.second = secRemaining;
        if (secRemaining === 3) {
          playCue('timerBell');
        } else {
          playCue('timerTick');
        }
      }
    }
  }, [
    room.phase,
    room.isPaused,
    room.rtmPrompt,
    room.resolutionBanner,
    room.timerEndsAt,
    room.currentPlayerId,
    remainingMs,
    playCue,
  ]);
}
