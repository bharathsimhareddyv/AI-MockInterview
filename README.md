# AI Interview with Bharath

> A real-time AI-powered interview & mentor platform. Students practice live voice interviews with **Bharath**, an AI-powered mentor avatar.

---

## Architecture

```
Browser (Next.js App Router)
 ├─ Mic → WebSocket → Backend (Node/Express + ws)
 │          └─ Gemini Live API (audio in / audio out)
 ├─ Gemini audio out → Avatar lip-sync engine → Bharath animation
 ├─ Interview setup form  (topics · duration · difficulty)
 └─ Live transcript + code editor + whiteboard + final report
```

## Stack

| Layer      | Tech |
|------------|------|
| Frontend   | Next.js 14 (App Router, TypeScript, Tailwind CSS) |
| Backend    | Node.js + Express + `ws` (TypeScript) |
| Database   | MongoDB Atlas via Mongoose |
| Media      | Cloudinary |
| AI Voice   | Google Gemini Live API |
| Validation | Zod |

---

## Project Structure

```
AI-MockInterview/
├── frontend/          # Next.js application
│   ├── src/
│   │   ├── app/       # App Router pages & layouts
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── types/
│   └── .env.local.example
│
├── backend/           # Express + WebSocket server
│   ├── src/
│   │   ├── routes/
│   │   ├── models/
│   │   ├── services/
│   │   ├── middleware/
│   │   └── types/
│   └── .env.example
│
└── shared/            # Shared TypeScript types
    └── types/
```

---

## Modules (build order)

| # | Module | Status |
|---|--------|--------|
| 0 | **Foundation** – monorepo scaffold, shared types, env, README | ✅ |
| 1 | Auth – JWT + refresh tokens, MongoDB User model | 🔜 |
| 2 | Interview Setup – form, session schema, topic library | 🔜 |
| 3 | Gemini Live API bridge – WebSocket relay, audio streaming | 🔜 |
| 4 | Avatar lip-sync engine – Bharath animation | 🔜 |
| 5 | Live transcript + code editor + whiteboard | 🔜 |
| 6 | Final report generator – scoring, PDF export | 🔜 |
| 7 | Mentor class mode – scheduled sessions, recordings | 🔜 |

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9
- MongoDB Atlas cluster
- Google AI Studio API key (Gemini)
- Cloudinary account

### Install

```bash
# Install root deps (workspace tooling)
pnpm install

# Install frontend deps
cd frontend && pnpm install

# Install backend deps
cd ../backend && pnpm install
```

### Environment Variables

Copy and fill the example files:

```bash
cp frontend/.env.local.example frontend/.env.local
cp backend/.env.example        backend/.env
```

See each file for descriptions of every variable.

### Run (dev)

```bash
# Terminal 1 – backend
cd backend && pnpm dev

# Terminal 2 – frontend
cd frontend && pnpm dev
```

Frontend: http://localhost:3000  
Backend API: http://localhost:4000  
WebSocket: ws://localhost:4000/ws

---

## Security Rules

- API keys **never** leave the backend.
- The browser only receives session tokens and streamed audio/text.
- All secrets live in environment variables only — never committed.

---

## Contributing

Build one module at a time per the table above. Run `pnpm lint` and `pnpm typecheck` before committing.
