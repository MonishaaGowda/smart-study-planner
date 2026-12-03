# 🧠 AI Smart Study Planner — Full Stack

A complete AI-powered study planner with a **Node.js + Express backend**, **embedded NeDB database**, and a **pure HTML/JS frontend** — all connected and working together.

---

## 📁 Project Structure

```
study-planner/
├── backend/
│   ├── server.js          ← Express API server (all routes)
│   ├── package.json
│   ├── .env.example       ← Copy to .env and add your API key
│   └── data/              ← Auto-created: NeDB database files
│       ├── subjects.db
│       ├── schedule.db
│       ├── sessions.db
│       └── stats.db
└── frontend/
    └── index.html         ← Full UI (served by backend)
```

---

## 🚀 How to Run (Step by Step)

### Step 1 — Install dependencies
```bash
cd study-planner/backend
npm install
```

### Step 2 — Set up your API key (for AI features)
```bash
# Copy the example env file
cp .env.example .env

# Open .env in VS Code and replace the placeholder:
# ANTHROPIC_API_KEY=sk-ant-your-actual-key-here
```
> Get your free API key at: https://console.anthropic.com

### Step 3 — Start the backend server
```bash
node server.js
# OR
npm start
```

You should see:
```
🧠 Study Planner Backend running at http://localhost:3001
📁 Database files stored in: backend/data/
🔑 AI features: ENABLED ✓
```

### Step 4 — Open the app
Open your browser and go to:
```
http://localhost:3001
```

That's it! The backend serves the frontend automatically.

---

## 🔌 REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/subjects` | Get all subjects |
| POST | `/api/subjects` | Add a new subject |
| PATCH | `/api/subjects/:id` | Update subject fields |
| DELETE | `/api/subjects/:id` | Delete subject + its schedule |
| POST | `/api/schedule/generate` | Generate AI study plan |
| GET | `/api/schedule` | Get full schedule |
| PATCH | `/api/schedule/:id/toggle` | Mark session done/undone |
| DELETE | `/api/schedule` | Clear entire schedule |
| GET | `/api/stats` | Get stats, streak, heatmap, weekly |
| POST | `/api/stats/pomodoro` | Log a completed pomodoro |
| GET | `/api/sessions` | Get all session history |
| POST | `/api/ai/ask` | Ask AI advisor (uses your API key securely) |

---

## ✨ Features

### 📅 Planner
- Add subjects with exam date, difficulty (easy/medium/hard), priority (1–5), total hours needed, and topics
- Set daily study hours, session length, break length, and study style
- Generate a smart multi-day schedule

### 🗓️ Schedule
- Day-by-day view of all sessions
- Each session shows: subject, time slot, topic, and technique (Active Recall, Spaced Repetition, etc.)
- Click ○ to mark a session done — updates backend + subject progress instantly

### ⏱️ Pomodoro Timer
- 25/5/15 minute focus/short/long break cycles
- Visual dot tracker (4 pomodoros → long break)
- Every completed pomodoro is **saved to the backend**
- Configurable durations

### 📊 Progress
- Live progress ring (% of schedule completed)
- Per-subject progress bars
- 28-day activity heatmap
- 7-day bar chart
- Streak counter — tracks consecutive study days

### 🤖 AI Advisor
- **Secure**: API key lives on the server, never in the browser
- Quick actions: Analyze Plan, Study Tips, Optimize Schedule, Motivate Me, Weak Areas
- Custom free-text questions
- Responses are personalized based on your actual subjects + progress data

---

## 🗄️ Database

Uses **NeDB** — a lightweight embedded database (like SQLite but pure JS, no compilation needed). Data is stored as plain `.db` files inside `backend/data/`. No external database server required.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | NeDB (embedded, file-based) |
| AI | Anthropic Claude API (claude-sonnet-4) |
| Fonts | Google Fonts (Syne + DM Mono) |

---

## 🔧 Troubleshooting

**"backend offline" shown in the app header**
→ Make sure `node server.js` is running in the `backend/` folder.

**AI says "No ANTHROPIC_API_KEY set"**
→ Create `backend/.env` from `.env.example` and add your real key, then restart the server.

**Port 3001 already in use**
→ Change `PORT=3002` in your `.env` file and update `const API = 'http://localhost:3002/api'` in `frontend/index.html`.

**`node_modules` missing after cloning**
→ Run `npm install` inside `backend/`.
