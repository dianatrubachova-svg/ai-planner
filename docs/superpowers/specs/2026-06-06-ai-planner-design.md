# AI Day Planner — Design Spec
_Date: 2026-06-06_

## Overview

Mobile-first AI task planner. The user dumps everything from their head (voice or text), Claude structures it into tasks with priority, time estimate, and deadline — and builds a schedule for today by fitting tasks into free Calendar slots. Confirmed tasks go to Google Calendar as events.

---

## Architecture

```
[Mobile Browser]
      │
      ▼
[Next.js 14 App Router — Vercel]
      │
      ├── /capture    ← voice recording / text input
      ├── /inbox      ← AI-parsed tasks, user triages
      └── /today      ← daily plan + Google Calendar sync
      │
      ├── [Supabase] ── Auth (Google OAuth)
      │                ── Postgres (tasks, users, brain_dumps, time_logs)
      │
      ├── [Claude API (claude-sonnet-4-6)]
      │     ├── Voice transcription (Files API)
      │     ├── Brain dump parsing → structured tasks
      │     ├── Energy-aware scheduling
      │     └── Time estimate calibration
      │
      └── [Google Calendar API]
            ├── Read free slots
            └── Write confirmed events
```

**Data flow:**
1. User dictates → audio sent to Claude Files API → text returned
2. Text → Claude prompt → JSON with structured tasks
3. Tasks saved to Supabase
4. On /today: Claude reads tasks + free Calendar slots → proposes schedule
5. User confirms slots → events created in Google Calendar

---

## Data Model

### `tasks` table

```typescript
Task {
  id: uuid
  user_id: uuid

  // AI-extracted fields
  title: string
  type: 'call' | 'focus' | 'operational' | 'quick'
  estimated_minutes: number        // AI estimate, calibrated over time
  energy_level: 'high' | 'medium' | 'low'
  deadline: date | null
  priority: 'must' | 'nice'

  // Contextual links (idea 3)
  linked_task_ids: uuid[]
  entities: string[]               // people, projects extracted from text

  // Status
  status: 'inbox' | 'scheduled' | 'done' | 'carry_over'
  scheduled_for: date | null
  calendar_event_id: string | null

  // Time calibration (idea 2)
  actual_minutes: number | null
  time_feedback: 'less' | 'same' | 'more' | null

  created_at: timestamp
}
```

### `brain_dumps` table
Stores the original dictation text for debugging and future features.

### `time_logs` table
Aggregated per-user calibration data: average over/underestimate by task type, used to adjust Claude's scheduling prompt.

---

## Screens (Mobile-first)

### Screen 1: Capture (`/capture`)

Large text area + microphone button. Tap mic → full-screen recording mode with pulsing indicator. On stop → transcribed text appears in the field, user can edit before submitting.

```
┌─────────────────────────┐
│                         │
│   Що у тебе в голові?   │
│                         │
│  ┌───────────────────┐  │
│  │   текстове поле   │  │
│  │   (авторозмір)    │  │
│  └───────────────────┘  │
│                         │
│    ●  [🎙 Диктувати]   │
│                         │
│   [→ Розпланувати]      │
└─────────────────────────┘
```

### Screen 2: Inbox (`/inbox`)

List of AI-parsed tasks. Each shows: title, type tag, estimated time, priority, linked entities. Two actions per task: "На сьогодні" or delete.

```
┌─────────────────────────┐
│ ← Inbox (5 задач)       │
├─────────────────────────┤
│ ● Написати Анні         │
│   🔗 преза · 15хв · must│
│   [На сьогодні]  [✕]    │
├─────────────────────────┤
│ ● Доробити презу        │
│   🔗 Анна · 45хв · must │
│   [На сьогодні]  [✕]    │
└─────────────────────────┘
```

### Screen 3: Today (`/today`)

Tasks scheduled for today, ordered by Claude. Each shows the proposed time slot and a "Confirm to Calendar" button. Completed tasks show a micro-slider for time feedback. Carry-over section at the bottom for yesterday's unfinished tasks.

```
┌─────────────────────────┐
│ Сьогодні · 3 задачі     │
├─────────────────────────┤
│ 10:00 – 10:15           │
│ ☐ Написати Анні         │
│   [Підтвердити в Calendar]│
├─────────────────────────┤
│ Не зроблено вчора (2)   │
│ [Переглянути]           │
└─────────────────────────┘
```

Unfinished tasks are shown as "carry_over" — user decides: reschedule, move to inbox, or delete. Status is set to `carry_over` automatically when the user opens /today the following day and prior-day scheduled tasks have no `done` status.

---

## AI Logic

### Call 1 — Brain dump parsing

Single system prompt receives raw text, returns structured JSON array. Claude extracts:
- Task titles (splits compound entries)
- Task type (call / focus / operational / quick) inferred from content
- Time estimates adjusted for user calibration data
- Energy level (high for deep work, low for admin/quick tasks)
- Entities (people, projects) for cross-linking
- Links between related tasks (idea 3)
- Deadlines if mentioned in text

### Call 2 — Scheduling

Input: today's tasks + free Google Calendar slots + user calibration coefficient.

Logic:
- High-energy tasks → morning slots
- Low-energy / quick tasks → afternoon or gaps between large blocks
- Estimated duration padded by calibration coefficient
- Linked tasks scheduled sequentially when possible

Returns ordered list of (task_id, start_time, end_time) proposals.

### Call 3 — Time calibration update (idea 2)

Triggered when user submits time feedback after completing a task. Updates `time_logs` with the delta. Claude's scheduling prompt includes rolling average accuracy per task type to improve future estimates.

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | Next.js 14 App Router | Vercel-native, server actions for API |
| Auth + DB | Supabase | Google OAuth + Postgres out of the box |
| AI | Claude API (claude-sonnet-4-6) | Transcription + parsing + scheduling |
| Calendar | Google Calendar API | Read free slots + write confirmed events |
| Styling | Tailwind CSS | Mobile-first, fast iteration |
| Deploy | Vercel | One push = live |

### Environment variables
```
ANTHROPIC_API_KEY
NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_KEY
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
```

### Deploy flow
1. Create Supabase project → run schema migrations → configure Google OAuth
2. Enable Google Calendar API in Google Cloud Console
3. Connect GitHub repo to Vercel → set env vars → deploy

---

## MVP Scope

**In scope:**
- Voice recording + Claude transcription
- AI parsing: title, type, priority, time estimate, energy level, entities, links
- Inbox triage (schedule / delete)
- Today view with proposed time slots
- One-tap Google Calendar confirmation
- Carry-over view for unfinished tasks
- Time feedback micro-slider + calibration
- Google OAuth login

**Out of scope (post-MVP):**
- Push notifications
- Weekly review (Friday summary)
- Desktop layout
- Offline mode
- Manual time block configuration
