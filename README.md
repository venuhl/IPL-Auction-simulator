# IPL Auction Simulator — Multiplayer Fantasy Cricket Auction Web App

A real-time multiplayer IPL-style fantasy cricket auction platform built with React, TypeScript, Tailwind CSS, Express + WebSockets (`ws`), Firebase Cloud Firestore & Authentication, Recharts, and the Google Gemini API (`@google/genai`).

## Core Features

- **Private Multiplayer Rooms**: Generate unique room codes (e.g. `IPL-7X92`) and shareable invite links (`?room=IPL-7X92`) with optional scrypt-hashed room passwords and duplicate-franchise prevention.
- **Server-Authoritative Real-Time Bidding**: Express + WebSocket engine enforces starting purse (`₹120 Cr` default), minimum bid increments (`₹0.25 Cr`), squad caps (`25` max), overseas limits (`8` max), per-user rate limiting, synchronized server timers (`5–30s` presets or custom), and anti-sniping (`+3s` when a valid bid arrives in the final 3 seconds).
- **96-Player Structured Auction Database**: Covers Marquee, Capped Indian, Uncapped Indian, Capped Overseas, and Uncapped Overseas sets across Batters, Wicketkeeper Batters, All-Rounders, and Bowlers. Supports lobby CSV/JSON imports, custom player creation, editing, and copyright-safe monogram portraits with attribution metadata.
- **5-Minute Squad Finalization & AI Squad Completion**: Post-auction summary with spending visualizations, live 5-minute countdown, Gemini tactical squad suggestions, and weighted cricket-logic AI completion for squads below the minimum threshold (`18` players) without exceeding purse or overseas limits.
- **Gemini AI Squad Analysis & Final Leaderboard**: Server-side structured JSON evaluation using `gemini-4-hydrogen` on a consistent 100-point rubric (Batting 25, Bowling 25, All-Rounders 15, Squad Balance 15, Bench Strength 10, Auction Value 10), Recommended Playing XI, Impact Player suggestion, special awards, and celebratory **AI-Predicted Auction Champion** reveal.
- **Simulated Demo Mode**: Launch a full simulated 4-franchise auction immediately with clearly labeled `[Simulated]` rival bidders and a fast-forward option to test bidding, finalization, AI completion, and leaderboard generation end-to-end.
- **Firebase Auth & Cloud Firestore Persistence**: Google Sign-In persists user profiles, completed rooms, squads, and Gemini AI analyses to Cloud Firestore with hardened security rules (`firestore.rules`).

## Environment Variables

Configure the following secrets in AI Studio **Settings > Secrets** or `.env` (never expose API keys in frontend code):

- `GEMINI_API_KEY`: Server-side Google Gemini API key used by `/api/ai/*` endpoints.
- `APP_URL`: Runtime URL of the hosted application.

## Scripts

- `npm run dev` — Starts the full-stack Express + WebSocket + Vite dev server on port `3000`.
- `npm run build` — Builds the production React bundle into `dist/`.
- `npm run start` — Starts the production Node.js server (`node server.ts`).
- `npm run lint` — Runs TypeScript type checking (`tsc --noEmit`).
- `npm run lint:rules` — Validates `firestore.rules` with `@firebase/eslint-plugin-security-rules`.

## Security & Rules

Firestore rules are defined in `firestore.rules` (modeled against `firebase-blueprint.json` and audited against `security_spec.md`). Before sharing an app broadly, review and further customize the security rules to match your production governance needs.
