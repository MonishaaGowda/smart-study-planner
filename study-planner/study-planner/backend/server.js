/**
 * AI Smart Study Planner — Backend Server
 * Stack: Node.js + Express + NeDB (embedded, file-based DB, no setup needed)
 */

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const { v4: uuid } = require('uuid');
const Datastore = require('nedb-promises');

const app  = express();
const PORT = process.env.PORT || 3001;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || '';

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ─── Embedded Databases (auto-creates .db files in /data folder) ──────────────
const db = {
  subjects:  Datastore.create({ filename: path.join(__dirname, 'data/subjects.db'),  autoload: true }),
  schedule:  Datastore.create({ filename: path.join(__dirname, 'data/schedule.db'),  autoload: true }),
  sessions:  Datastore.create({ filename: path.join(__dirname, 'data/sessions.db'),  autoload: true }),
  stats:     Datastore.create({ filename: path.join(__dirname, 'data/stats.db'),     autoload: true }),
};

// ─── Helper ───────────────────────────────────────────────────────────────────
function today() { return new Date().toISOString().split('T')[0]; }
function daysUntil(dateStr) {
  return Math.ceil((new Date(dateStr) - new Date()) / 86400000);
}
function addMins(timeStr, mins) {
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// ─── SUBJECTS ─────────────────────────────────────────────────────────────────
// GET all subjects
app.get('/api/subjects', async (req, res) => {
  try {
    const subjects = await db.subjects.find({}).sort({ createdAt: 1 });
    res.json({ success: true, data: subjects });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// POST create subject
app.post('/api/subjects', async (req, res) => {
  try {
    const { name, date, diff, hours, priority, topics, color } = req.body;
    if (!name || !date) return res.status(400).json({ success: false, error: 'name and date required' });

    const COLORS = ['#7c6cfc','#fc6c8f','#6cfcd0','#fcc86c','#fc8c6c','#6caafc','#c86cfc'];
    const count = await db.subjects.count({});

    const subject = {
      _id: uuid(),
      name, date,
      diff: diff || 'medium',
      hours: Number(hours) || 10,
      priority: Number(priority) || 3,
      topics: Array.isArray(topics) ? topics : (topics || '').split(',').map(t => t.trim()).filter(Boolean),
      color: color || COLORS[count % COLORS.length],
      completedHours: 0,
      createdAt: new Date().toISOString()
    };

    await db.subjects.insert(subject);
    res.json({ success: true, data: subject });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// DELETE subject + its schedule
app.delete('/api/subjects/:id', async (req, res) => {
  try {
    await db.subjects.remove({ _id: req.params.id }, {});
    await db.schedule.remove({ subjectId: req.params.id }, { multi: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// PATCH update completedHours
app.patch('/api/subjects/:id', async (req, res) => {
  try {
    await db.subjects.update({ _id: req.params.id }, { $set: req.body }, {});
    const subj = await db.subjects.findOne({ _id: req.params.id });
    res.json({ success: true, data: subj });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── SCHEDULE GENERATION ──────────────────────────────────────────────────────
app.post('/api/schedule/generate', async (req, res) => {
  try {
    const {
      dailyHours = 4, startTime = '09:00',
      sessionLen = 50, breakLen = 10,
      style = 'balanced', days = 7,
      offDays = [0]
    } = req.body;

    const subjects = await db.subjects.find({}).sort({ createdAt: 1 });
    if (!subjects.length) return res.status(400).json({ success: false, error: 'No subjects found' });

    // Clear old schedule
    await db.schedule.remove({}, { multi: true });

    const sessionsPerDay = Math.floor((dailyHours * 60) / (sessionLen + breakLen));
    const techniques = ['Active Recall','Spaced Repetition','Mind Mapping','Practice Problems','Summary Notes','Flashcards','Feynman Technique','Past Papers'];

    // Sort subjects by algo
    let sorted = [...subjects].sort((a, b) => {
      if (style === 'priority') {
        const scoreA = (6 - a.priority) * 10 + daysUntil(a.date) + (a.diff === 'hard' ? -20 : a.diff === 'medium' ? -10 : 0);
        const scoreB = (6 - b.priority) * 10 + daysUntil(b.date) + (b.diff === 'hard' ? -20 : b.diff === 'medium' ? -10 : 0);
        return scoreA - scoreB;
      }
      return daysUntil(a.date) - daysUntil(b.date);
    });

    const newSessions = [];
    let subjIdx = 0;

    for (let d = 0; d < days; d++) {
      const date = new Date();
      date.setDate(date.getDate() + d);
      const dow = date.getDay();
      if (offDays.includes(dow)) continue;
      const dateStr = date.toISOString().split('T')[0];
      let time = startTime;

      for (let s = 0; s < sessionsPerDay; s++) {
        let subj;
        if (style === 'deep') subj = sorted[d % sorted.length];
        else if (style === 'spaced') subj = sorted[(subjIdx + s) % sorted.length];
        else subj = sorted[subjIdx % sorted.length];

        const technique = techniques[Math.floor(Math.random() * techniques.length)];
        const topics = subj.topics.length
          ? subj.topics[Math.floor(Math.random() * subj.topics.length)]
          : 'General Review';

        const session = {
          _id: `${dateStr}-${s}-${subj._id}`,
          date: dateStr,
          subjectId: subj._id,
          subjectName: subj.name,
          color: subj.color,
          startTime: time,
          endTime: addMins(time, sessionLen),
          duration: sessionLen,
          technique,
          topic: topics,
          done: false,
          createdAt: new Date().toISOString()
        };

        newSessions.push(session);
        time = addMins(time, sessionLen + breakLen);
        subjIdx++;
      }
    }

    await db.schedule.insert(newSessions);
    res.json({ success: true, data: newSessions, count: newSessions.length });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET all schedule
app.get('/api/schedule', async (req, res) => {
  try {
    const sessions = await db.schedule.find({}).sort({ date: 1, startTime: 1 });
    res.json({ success: true, data: sessions });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// PATCH toggle session done
app.patch('/api/schedule/:id/toggle', async (req, res) => {
  try {
    const session = await db.schedule.findOne({ _id: req.params.id });
    if (!session) return res.status(404).json({ success: false, error: 'Not found' });

    const newDone = !session.done;
    await db.schedule.update({ _id: req.params.id }, { $set: { done: newDone } }, {});

    // Update subject completedHours
    const delta = (session.duration / 60) * (newDone ? 1 : -1);
    await db.subjects.update({ _id: session.subjectId }, { $inc: { completedHours: delta } }, {});

    // Log session in sessions history
    if (newDone) {
      await db.sessions.insert({
        _id: uuid(),
        date: session.date,
        subjectId: session.subjectId,
        subjectName: session.subjectName,
        mins: session.duration,
        createdAt: new Date().toISOString()
      });
    }

    const updated = await db.schedule.findOne({ _id: req.params.id });
    res.json({ success: true, data: updated });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// DELETE all schedule
app.delete('/api/schedule', async (req, res) => {
  try {
    await db.schedule.remove({}, { multi: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── STATS ────────────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  try {
    const statsDoc = await db.stats.findOne({ _id: 'global' });
    const stats = statsDoc || { pomodoroCount: 0, totalMins: 0 };

    const sessions = await db.sessions.find({});
    const schedule = await db.schedule.find({});

    const done  = schedule.filter(s => s.done).length;
    const total = schedule.length;
    const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

    // Streak calculation
    let streak = 0;
    let d = new Date();
    while (streak <= 365) {
      const ds = d.toISOString().split('T')[0];
      const has = sessions.some(s => s.date === ds) || schedule.some(s => s.done && s.date === ds);
      if (!has && ds !== today()) break;
      if (has) streak++;
      d.setDate(d.getDate() - 1);
    }

    // Weekly activity (last 28 days)
    const heatmap = [];
    for (let i = 27; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const ds = dt.toISOString().split('T')[0];
      const count = sessions.filter(s => s.date === ds).length;
      heatmap.push({ date: ds, count });
    }

    // Last 7 days bar
    const weekly = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const ds = dt.toISOString().split('T')[0];
      weekly.push({ date: ds, day: ['S','M','T','W','T','F','S'][dt.getDay()], count: sessions.filter(s => s.date === ds).length });
    }

    res.json({
      success: true,
      data: {
        pomodoroCount: stats.pomodoroCount,
        totalMins: stats.totalMins,
        doneSessions: done,
        totalSessions: total,
        completionPct: pct,
        streak,
        heatmap,
        weekly
      }
    });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// POST log pomodoro completion
app.post('/api/stats/pomodoro', async (req, res) => {
  try {
    const { mins = 25 } = req.body;
    const existing = await db.stats.findOne({ _id: 'global' });
    if (existing) {
      await db.stats.update({ _id: 'global' }, { $inc: { pomodoroCount: 1, totalMins: mins } }, {});
    } else {
      await db.stats.insert({ _id: 'global', pomodoroCount: 1, totalMins: mins });
    }
    const updated = await db.stats.findOne({ _id: 'global' });
    res.json({ success: true, data: updated });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── SESSIONS HISTORY ─────────────────────────────────────────────────────────
app.get('/api/sessions', async (req, res) => {
  try {
    const sessions = await db.sessions.find({}).sort({ createdAt: -1 });
    res.json({ success: true, data: sessions });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── AI ADVISOR (Proxy — keeps API key on server, never exposed to browser) ───
app.post('/api/ai/ask', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ success: false, error: 'prompt required' });

    if (!ANTHROPIC_KEY) {
      return res.json({
        success: true,
        data: '⚠️ No ANTHROPIC_API_KEY set in .env file.\n\nAdd your key to backend/.env:\nANTHROPIC_API_KEY=sk-ant-...\n\nThen restart the server.'
      });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1000,
        system: 'You are a friendly, expert AI study coach. Give concise, actionable advice. Use bullet points where helpful. Keep responses under 200 words.',
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    const text = data.content?.[0]?.text || 'No response received.';
    res.json({ success: true, data: text });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── Catch-all: serve frontend ────────────────────────────────────────────────
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🧠 Study Planner Backend running at http://localhost:${PORT}`);
  console.log(`📁 Database files stored in: backend/data/`);
  console.log(`🔑 AI features: ${ANTHROPIC_KEY ? 'ENABLED ✓' : 'Set ANTHROPIC_API_KEY in .env to enable'}\n`);
});
