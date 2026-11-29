import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import type { WsClientMessage } from './shared/types.ts';
import { auctionEngine } from './server/auctionEngine.ts';
import { generatePlayerInsight, generateSquadSuggestions } from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // ===================== REST API ROUTES =====================

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: auctionEngine.listActiveRoomSummaries() });
  });

  app.post('/api/rooms', (req, res) => {
    try {
      const body = req.body ?? {};
      if (typeof body.roomName !== 'string' || body.roomName.trim().length < 2) {
        res.status(400).json({ error: 'Room name must be at least 2 characters.' });
        return;
      }
      if (typeof body.adminDisplayName !== 'string' || body.adminDisplayName.trim().length < 1) {
        res.status(400).json({ error: 'Administrator display name is required.' });
        return;
      }
      const result = auctionEngine.createRoom({
        roomName: body.roomName,
        adminId: typeof body.adminId === 'string' && body.adminId ? body.adminId : `host_${Date.now()}`,
        adminDisplayName: body.adminDisplayName,
        teamCode: typeof body.teamCode === 'string' ? body.teamCode : 'MI',
        teamName: typeof body.teamName === 'string' ? body.teamName : 'Mumbai Indians',
        primaryColor: typeof body.primaryColor === 'string' ? body.primaryColor : '#2563EB',
        secondaryColor: typeof body.secondaryColor === 'string' ? body.secondaryColor : '#EAB308',
        format: body.format,
        poolPreset: body.poolPreset,
        startingPurseCr: body.startingPurseCr,
        minIncrementCr: body.minIncrementCr,
        timerSeconds: body.timerSeconds,
        antiSnipingEnabled: body.antiSnipingEnabled,
        maxSquadSize: body.maxSquadSize,
        minSquadSize: body.minSquadSize,
        maxOverseas: body.maxOverseas,
        maxParticipants: body.maxParticipants,
        finalizationSeconds: body.finalizationSeconds,
        allowDuplicateTeams: body.allowDuplicateTeams,
        playerOrderMode: body.playerOrderMode,
        password: typeof body.password === 'string' ? body.password : undefined,
      });
      res.status(201).json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create room.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/rooms/demo', (req, res) => {
    try {
      const body = req.body ?? {};
      const userId = typeof body.userId === 'string' && body.userId ? body.userId : `demo_${Date.now()}`;
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim()
          : 'You (Host)';
      const result = auctionEngine.createDemoRoom(userId, displayName);
      res.status(201).json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to launch demo room.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/rooms/:code', (req, res) => {
    const state = auctionEngine.getRoomState(req.params.code);
    if (!state) {
      res.status(404).json({ error: `Room "${req.params.code}" not found.` });
      return;
    }
    res.json({ roomState: state, serverTime: Date.now() });
  });

  app.post('/api/rooms/:code/join', (req, res) => {
    try {
      const body = req.body ?? {};
      if (typeof body.displayName !== 'string' || body.displayName.trim().length < 1) {
        res.status(400).json({ error: 'Display name is required to join.' });
        return;
      }
      const result = auctionEngine.joinRoom({
        roomCode: req.params.code,
        userId: typeof body.userId === 'string' && body.userId ? body.userId : `guest_${Date.now()}`,
        displayName: body.displayName,
        teamCode: typeof body.teamCode === 'string' ? body.teamCode : 'CSK',
        teamName: typeof body.teamName === 'string' ? body.teamName : 'Chennai Super Kings',
        primaryColor: typeof body.primaryColor === 'string' ? body.primaryColor : '#FACC15',
        secondaryColor: typeof body.secondaryColor === 'string' ? body.secondaryColor : '#1D4ED8',
        password: typeof body.password === 'string' ? body.password : undefined,
        existingParticipantId:
          typeof body.existingParticipantId === 'string' ? body.existingParticipantId : undefined,
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to join room.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/rooms/:code/pool', (req, res) => {
    try {
      const body = req.body ?? {};
      if (typeof body.participantId !== 'string') {
        res.status(400).json({ error: 'participantId is required.' });
        return;
      }
      const updated = auctionEngine.updatePool(req.params.code, body.participantId, body.action, {
        player: body.player,
        playerId: body.playerId,
        players: body.players,
        preset: body.preset,
      });
      res.json({ roomState: updated });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to update player pool.';
      res.status(400).json({ error: message });
    }
  });

  // ===================== SERVER-SIDE GEMINI AI ROUTES =====================

  app.post('/api/ai/analyze-room', async (req, res) => {
    try {
      const { roomCode, participantId } = req.body ?? {};
      if (typeof roomCode !== 'string') {
        res.status(400).json({ error: 'roomCode is required.' });
        return;
      }
      const roomState = await auctionEngine.triggerAiAnalysis(roomCode, participantId);
      res.json({ roomState, analysis: roomState.aiAnalysis });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI analysis failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/squad-suggestions', async (req, res) => {
    try {
      const { roomCode, participantId } = req.body ?? {};
      if (typeof roomCode !== 'string' || typeof participantId !== 'string') {
        res.status(400).json({ error: 'roomCode and participantId are required.' });
        return;
      }
      const state = auctionEngine.getRoomState(roomCode);
      if (!state) {
        res.status(404).json({ error: 'Room not found.' });
        return;
      }
      const participant = state.participants.find((p) => p.participantId === participantId);
      if (!participant) {
        res.status(404).json({ error: 'Participant not found.' });
        return;
      }
      const suggestions = await generateSquadSuggestions(participant, state.settings);
      res.json({ suggestions });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI squad suggestions.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/player-insight', async (req, res) => {
    try {
      const { roomCode, participantId, playerId } = req.body ?? {};
      if (typeof roomCode !== 'string' || typeof playerId !== 'string') {
        res.status(400).json({ error: 'roomCode and playerId are required.' });
        return;
      }
      const state = auctionEngine.getRoomState(roomCode);
      if (!state) {
        res.status(404).json({ error: 'Room not found.' });
        return;
      }
      const player = state.playerPool.find((p) => p.id === playerId);
      if (!player) {
        res.status(404).json({ error: 'Player not found.' });
        return;
      }
      const participant = state.participants.find((p) => p.participantId === participantId);
      const insight = await generatePlayerInsight(
        player,
        state.currentBidCr || player.basePriceCr,
        participant?.remainingPurseCr ?? state.settings.startingPurseCr
      );
      res.json({ insight });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate player scout insight.';
      res.status(500).json({ error: message });
    }
  });

  // ===================== FRONTEND SERVING (VITE / DIST) =====================

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // ===================== HTTP + WEBSOCKET SERVER (PORT 3000) =====================

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as WsClientMessage;
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', serverTime: Date.now() }));
          return;
        }

        if (typeof msg.roomCode !== 'string' || !msg.roomCode) {
          ws.send(JSON.stringify({ type: 'error', message: 'Missing roomCode.' }));
          return;
        }

        switch (msg.type) {
          case 'subscribe':
            auctionEngine.attachSocket(ws, msg.roomCode, msg.participantId);
            break;
          case 'place_bid':
            if (msg.participantId && typeof msg.amountCr === 'number') {
              auctionEngine.placeBid(msg.roomCode, msg.participantId, msg.amountCr, ws);
            }
            break;
          case 'use_rtm':
            if (
              msg.participantId &&
              (msg.rtmDecision === 'match' || msg.rtmDecision === 'decline')
            ) {
              auctionEngine.handleRtmDecision(
                msg.roomCode,
                msg.participantId,
                msg.rtmDecision,
                ws
              );
            }
            break;
          case 'toggle_ready':
            if (msg.participantId) {
              auctionEngine.toggleReady(msg.roomCode, msg.participantId);
            }
            break;
          case 'update_team':
            if (msg.participantId && msg.teamCode && msg.teamName) {
              auctionEngine.updateTeam(
                msg.roomCode,
                msg.participantId,
                msg.teamCode,
                msg.teamName,
                msg.primaryColor || '#2563EB',
                msg.secondaryColor || '#EAB308'
              );
            }
            break;
          case 'admin_start':
            if (msg.participantId) auctionEngine.startAuction(msg.roomCode, msg.participantId);
            break;
          case 'admin_pause':
            if (msg.participantId) auctionEngine.pauseAuction(msg.roomCode, msg.participantId);
            break;
          case 'admin_resume':
            if (msg.participantId) auctionEngine.resumeAuction(msg.roomCode, msg.participantId);
            break;
          case 'admin_skip':
            if (msg.participantId) auctionEngine.skipCurrentPlayer(msg.roomCode, msg.participantId);
            break;
          case 'admin_next_now':
            if (msg.participantId) auctionEngine.nextNow(msg.roomCode, msg.participantId);
            break;
          case 'admin_reintroduce_unsold':
            if (msg.participantId && msg.playerId) {
              auctionEngine.reintroduceUnsoldPlayer(msg.roomCode, msg.participantId, msg.playerId);
            }
            break;
          case 'admin_correction':
            if (msg.participantId && msg.correctionNote) {
              auctionEngine.logAdminCorrection(
                msg.roomCode,
                msg.participantId,
                msg.correctionNote,
                msg.targetParticipantId,
                msg.refundPurseDeltaCr
              );
            }
            break;
          case 'admin_end_auction':
            if (msg.participantId) auctionEngine.endAuctionEarly(msg.roomCode, msg.participantId);
            break;
          case 'admin_start_finalization':
            if (msg.participantId) auctionEngine.startFinalizationPhase(msg.roomCode, msg.participantId);
            break;
          case 'confirm_final_squad':
            if (msg.participantId) auctionEngine.confirmFinalSquad(msg.roomCode, msg.participantId);
            break;
          case 'admin_run_ai_completion':
            if (msg.participantId) auctionEngine.runAiSquadCompletion(msg.roomCode, msg.participantId);
            break;
          case 'admin_trigger_analysis':
            if (msg.participantId) {
              auctionEngine.triggerAiAnalysis(msg.roomCode, msg.participantId).catch((e) => {
                ws.send(
                  JSON.stringify({
                    type: 'error',
                    message: e instanceof Error ? e.message : 'AI analysis failed.',
                  })
                );
              });
            }
            break;
          case 'demo_fast_forward':
            if (msg.participantId) auctionEngine.demoFastForward(msg.roomCode, msg.participantId);
            break;
          default:
            break;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Action failed.';
        ws.send(JSON.stringify({ type: 'error', message }));
      }
    });

    ws.on('close', () => {
      auctionEngine.detachSocket(ws);
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`IPL Auction Simulator server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
