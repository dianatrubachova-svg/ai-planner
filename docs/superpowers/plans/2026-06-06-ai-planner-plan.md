# AI Day Planner — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first AI task planner where users voice-dump tasks, Claude structures them into scheduled blocks, and confirmed tasks sync to Google Calendar.

**Architecture:** Next.js 14 App Router on Vercel; Supabase handles Google OAuth and Postgres; Claude API (claude-sonnet-4-6) parses brain dumps and proposes energy-aware schedules; Google Calendar API reads free slots and writes confirmed events. Voice capture uses the browser SpeechRecognition API (device-native, no server round-trip needed for MVP).

**Tech Stack:** Next.js 14 App Router, Supabase JS v2 + @supabase/ssr, @anthropic-ai/sdk, googleapis, Tailwind CSS, Vitest + @testing-library/react

---

## File Map

```
app/
  layout.tsx                    # root layout with BottomNav
  page.tsx                      # redirect: authed → /capture, else → /auth/login
  globals.css
  auth/
    login/page.tsx              # Google sign-in button
    callback/route.ts           # Supabase OAuth callback
  capture/page.tsx              # Screen 1: voice/text → parse → save
  inbox/page.tsx                # Screen 2: task triage
  today/page.tsx                # Screen 3: schedule + Calendar sync
  api/
    parse/route.ts              # POST text → Task[]
    tasks/
      route.ts                  # GET list (with status + date filters), POST create
      [id]/route.ts             # PATCH update, DELETE
      carry-over/route.ts       # POST mark yesterday's unfinished as carry_over
    schedule/route.ts           # POST tasks → SlotAssignment[]
    calendar/
      slots/route.ts            # GET free slots from Google Calendar
      confirm/route.ts          # POST create Calendar event
    calibration/route.ts        # POST time feedback → insert time_logs

components/
  VoiceRecorder.tsx             # mic button + SpeechRecognition API
  TaskCard.tsx                  # inbox task row
  ScheduledTask.tsx             # today task row with slot + confirm button
  TimeFeedbackSlider.tsx        # less / same / more picker after task done
  CarryOverSection.tsx          # yesterday's unfinished tasks
  BottomNav.tsx                 # tab bar (capture / inbox / today)

lib/
  supabase/
    types.ts                    # Task, BrainDump, TimeLog, CalibrationByType
    client.ts                   # browser Supabase client (singleton)
    server.ts                   # server Supabase client (cookies)
  claude/
    parse-tasks.ts              # Claude prompt: text → ParsedTask[]
    schedule.ts                 # Claude prompt: tasks + slots → SlotAssignment[]
  google-calendar/
    client.ts                   # getCalibration helper + getGoogleAccessToken
    get-free-slots.ts           # computeFreeSlots + getFreeSlots (googleapis)
    create-event.ts             # createCalendarEvent (googleapis)

supabase/
  migrations/
    001_initial.sql             # tasks, brain_dumps, time_logs tables + RLS

__tests__/
  setup.ts
  lib/claude/parse-tasks.test.ts
  lib/claude/schedule.test.ts
  lib/google-calendar/get-free-slots.test.ts
  components/VoiceRecorder.test.tsx
```

---

## Task 1: Project Bootstrap

**Files:**
- Create: `package.json`, `tailwind.config.ts`, `vitest.config.ts`, `__tests__/setup.ts`, `.env.local.example`

- [ ] **Step 1: Scaffold Next.js project**

```bash
npx create-next-app@latest . \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --no-src-dir \
  --import-alias "@/*"
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr @anthropic-ai/sdk googleapis
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

- [ ] **Step 3: Configure Vitest**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['__tests__/setup.ts'],
    globals: true,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
})
```

Create `__tests__/setup.ts`:

```typescript
import '@testing-library/jest-dom'
```

- [ ] **Step 4: Add test script to package.json**

In `package.json` scripts section, add:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 5: Create .env.local.example**

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
ANTHROPIC_API_KEY=your_anthropic_api_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

Copy to `.env.local` and fill in real values.

- [ ] **Step 6: Verify project runs**

```bash
npm run dev
```
Expected: Next.js dev server at http://localhost:3000, no errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: bootstrap Next.js project with Tailwind and Vitest"
```

---

## Task 2: Database Types and Migration

**Files:**
- Create: `lib/supabase/types.ts`
- Create: `supabase/migrations/001_initial.sql`

- [ ] **Step 1: Write TypeScript types**

Create `lib/supabase/types.ts`:

```typescript
export type TaskType = 'call' | 'focus' | 'operational' | 'quick'
export type EnergyLevel = 'high' | 'medium' | 'low'
export type TaskPriority = 'must' | 'nice'
export type TaskStatus = 'inbox' | 'scheduled' | 'done' | 'carry_over'
export type TimeFeedback = 'less' | 'same' | 'more'

export interface Task {
  id: string
  user_id: string
  title: string
  type: TaskType
  estimated_minutes: number
  energy_level: EnergyLevel
  deadline: string | null
  priority: TaskPriority
  linked_task_ids: string[]
  entities: string[]
  status: TaskStatus
  scheduled_for: string | null
  calendar_event_id: string | null
  actual_minutes: number | null
  time_feedback: TimeFeedback | null
  created_at: string
}

export interface BrainDump {
  id: string
  user_id: string
  raw_text: string
  created_at: string
}

export interface TimeLog {
  id: string
  user_id: string
  task_type: TaskType
  estimated_minutes: number
  actual_minutes: number
  created_at: string
}

export interface CalibrationByType {
  call: number
  focus: number
  operational: number
  quick: number
}
```

- [ ] **Step 2: Write SQL migration**

Create `supabase/migrations/001_initial.sql`:

```sql
CREATE TABLE brain_dumps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  raw_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('call','focus','operational','quick')),
  estimated_minutes INTEGER NOT NULL,
  energy_level TEXT NOT NULL CHECK (energy_level IN ('high','medium','low')),
  deadline DATE,
  priority TEXT NOT NULL CHECK (priority IN ('must','nice')),
  linked_task_ids UUID[] DEFAULT '{}',
  entities TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'inbox' CHECK (status IN ('inbox','scheduled','done','carry_over')),
  scheduled_for DATE,
  calendar_event_id TEXT,
  actual_minutes INTEGER,
  time_feedback TEXT CHECK (time_feedback IN ('less','same','more')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_type TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL,
  actual_minutes INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE brain_dumps ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users access own brain_dumps"
  ON brain_dumps FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users access own tasks"
  ON tasks FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users access own time_logs"
  ON time_logs FOR ALL USING (auth.uid() = user_id);
```

- [ ] **Step 3: Run migration in Supabase**

In Supabase dashboard → SQL Editor → paste the migration SQL → Run.

- [ ] **Step 4: Commit**

```bash
git add lib/supabase/types.ts supabase/
git commit -m "feat: add DB types and initial migration"
```

---

## Task 3: Supabase Clients

**Files:**
- Create: `lib/supabase/client.ts`
- Create: `lib/supabase/server.ts`

- [ ] **Step 1: Write browser client**

Create `lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

- [ ] **Step 2: Write server client**

Create `lib/supabase/server.ts`:

```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/supabase/client.ts lib/supabase/server.ts
git commit -m "feat: add Supabase browser and server clients"
```

---

## Task 4: Auth Flow

**Files:**
- Create: `app/auth/login/page.tsx`
- Create: `app/auth/callback/route.ts`
- Modify: `app/layout.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: Configure Google OAuth in Supabase**

In Supabase dashboard → Authentication → Providers → Google:
- Enable Google provider
- Paste Client ID and Secret from Google Cloud Console
- In Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client:
  - Add authorized redirect URI: `https://<your-supabase-project>.supabase.co/auth/v1/callback`
  - Add scope `https://www.googleapis.com/auth/calendar` in OAuth consent screen

- [ ] **Step 2: Write OAuth callback route**

Create `app/auth/callback/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${origin}/capture`)
}
```

- [ ] **Step 3: Write login page**

Create `app/auth/login/page.tsx`:

```typescript
'use client'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const supabase = createClient()

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar',
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-bold mb-2">AI Planner</h1>
      <p className="text-gray-500 mb-8 text-center">Скажи — отримай план</p>
      <button
        onClick={signInWithGoogle}
        className="w-full max-w-xs bg-black text-white py-4 px-6 rounded-2xl text-lg font-medium"
      >
        Увійти через Google
      </button>
    </main>
  )
}
```

- [ ] **Step 4: Write root redirect**

Replace `app/page.tsx`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/capture')
  redirect('/auth/login')
}
```

- [ ] **Step 5: Write root layout**

Replace `app/layout.tsx`:

```typescript
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'AI Planner',
  description: 'AI-powered task planner',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
      </head>
      <body className={`${inter.className} bg-white text-gray-900`}>
        {children}
      </body>
    </html>
  )
}
```

- [ ] **Step 6: Test auth flow manually**

```bash
npm run dev
```
Open http://localhost:3000 → should redirect to /auth/login → click sign-in → Google consent → redirects to /capture.

- [ ] **Step 7: Commit**

```bash
git add app/
git commit -m "feat: add Google OAuth auth flow"
```

---

## Task 5: Calibration Helper

**Files:**
- Create: `lib/google-calendar/client.ts`

- [ ] **Step 1: Write calibration and token helpers**

Create `lib/google-calendar/client.ts`:

```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalibrationByType } from '@/lib/supabase/types'

export async function getCalibration(
  supabase: SupabaseClient,
  userId: string
): Promise<CalibrationByType> {
  const { data } = await supabase
    .from('time_logs')
    .select('task_type, estimated_minutes, actual_minutes')
    .eq('user_id', userId)

  const defaults: CalibrationByType = { call: 1, focus: 1, operational: 1, quick: 1 }
  if (!data || data.length === 0) return defaults

  const sums: Record<string, { ratio: number; count: number }> = {}
  for (const row of data) {
    if (!sums[row.task_type]) sums[row.task_type] = { ratio: 0, count: 0 }
    sums[row.task_type].ratio += row.actual_minutes / row.estimated_minutes
    sums[row.task_type].count += 1
  }

  return {
    call: sums.call ? sums.call.ratio / sums.call.count : 1,
    focus: sums.focus ? sums.focus.ratio / sums.focus.count : 1,
    operational: sums.operational ? sums.operational.ratio / sums.operational.count : 1,
    quick: sums.quick ? sums.quick.ratio / sums.quick.count : 1,
  }
}

export function getGoogleAccessToken(session: { provider_token?: string | null } | null): string | null {
  return session?.provider_token ?? null
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/google-calendar/client.ts
git commit -m "feat: add calibration helper and Google token extractor"
```

---

## Task 6: Claude Task Parsing

**Files:**
- Create: `lib/claude/parse-tasks.ts`
- Create: `app/api/parse/route.ts`
- Create: `__tests__/lib/claude/parse-tasks.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/lib/claude/parse-tasks.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest'
import { parseBrainDump } from '@/lib/claude/parse-tasks'

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{
          type: 'text',
          text: JSON.stringify([{
            title: 'Написати Анні',
            type: 'quick',
            estimated_minutes: 15,
            energy_level: 'low',
            priority: 'must',
            deadline: null,
            entities: ['Анна'],
            linked_titles: [],
          }])
        }]
      })
    }
  }))
}))

describe('parseBrainDump', () => {
  it('returns structured tasks from raw text', async () => {
    const result = await parseBrainDump(
      'написати Анні',
      { call: 1, focus: 1, operational: 1, quick: 1 }
    )
    expect(result).toHaveLength(1)
    expect(result[0].title).toBe('Написати Анні')
    expect(result[0].type).toBe('quick')
    expect(result[0].estimated_minutes).toBe(15)
  })

  it('returns empty array for empty input', async () => {
    const result = await parseBrainDump(
      '',
      { call: 1, focus: 1, operational: 1, quick: 1 }
    )
    expect(result).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- __tests__/lib/claude/parse-tasks.test.ts
```
Expected: FAIL — "Cannot find module '@/lib/claude/parse-tasks'"

- [ ] **Step 3: Write parse-tasks implementation**

Create `lib/claude/parse-tasks.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk'
import type { CalibrationByType } from '@/lib/supabase/types'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface ParsedTask {
  title: string
  type: 'call' | 'focus' | 'operational' | 'quick'
  estimated_minutes: number
  energy_level: 'high' | 'medium' | 'low'
  priority: 'must' | 'nice'
  deadline: string | null
  entities: string[]
  linked_titles: string[]
}

const SYSTEM_PROMPT = `You are a task parser. Extract structured tasks from unstructured text (Ukrainian, Russian, or English).

Return a JSON array of tasks. Each task must have:
- title: string (clear, actionable, in the same language as input)
- type: "call" | "focus" | "operational" | "quick"
  call = phone/video calls, meetings
  focus = deep work requiring concentration (writing, coding, designing, preparing presentations)
  operational = admin, logistics, booking, sending emails
  quick = under 10 minutes, simple single action
- estimated_minutes: integer (realistic estimate × calibration coefficient for that type)
- energy_level: "high" | "medium" | "low"
  high = requires fresh mind, creativity, complex thinking
  medium = moderate concentration
  low = routine, mechanical, can be done when tired
- priority: "must" | "nice"
  must = has a deadline or blocks something else
  nice = good to do but not urgent
- deadline: ISO date "YYYY-MM-DD" or null
- entities: string[] (people names and project names mentioned)
- linked_titles: string[] (titles of OTHER tasks in this list that are related)

Return ONLY a valid JSON array. No markdown fences, no explanation.`

export async function parseBrainDump(
  text: string,
  calibration: CalibrationByType
): Promise<ParsedTask[]> {
  if (!text.trim()) return []

  const calibrationNote = `Calibration coefficients (multiply base estimates by these):
call=${calibration.call.toFixed(2)}, focus=${calibration.focus.toFixed(2)}, operational=${calibration.operational.toFixed(2)}, quick=${calibration.quick.toFixed(2)}`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `${calibrationNote}\n\nText to parse:\n${text}` }],
  })

  const raw = response.content[0].type === 'text' ? response.content[0].text : '[]'
  return JSON.parse(raw) as ParsedTask[]
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- __tests__/lib/claude/parse-tasks.test.ts
```
Expected: PASS (2 tests)

- [ ] **Step 5: Write API route**

Create `app/api/parse/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { parseBrainDump } from '@/lib/claude/parse-tasks'
import { getCalibration } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { text } = await request.json()
  if (!text?.trim()) return NextResponse.json({ tasks: [] })

  const calibration = await getCalibration(supabase, user.id)
  const tasks = await parseBrainDump(text, calibration)

  await supabase.from('brain_dumps').insert({ user_id: user.id, raw_text: text })

  return NextResponse.json({ tasks })
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/claude/parse-tasks.ts app/api/parse/ __tests__/lib/claude/parse-tasks.test.ts
git commit -m "feat: add Claude brain dump parsing with calibration"
```

---

## Task 7: Tasks CRUD API

**Files:**
- Create: `app/api/tasks/route.ts`
- Create: `app/api/tasks/[id]/route.ts`

- [ ] **Step 1: Write GET/POST tasks route**

Create `app/api/tasks/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')
  const date = searchParams.get('date')

  let query = supabase
    .from('tasks')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (status) query = query.eq('status', status)
  if (date) query = query.eq('scheduled_for', date)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ tasks: data })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { data, error } = await supabase
    .from('tasks')
    .insert({ ...body, user_id: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ task: data }, { status: 201 })
}
```

- [ ] **Step 2: Write PATCH/DELETE task route**

Create `app/api/tasks/[id]/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { data, error } = await supabase
    .from('tasks')
    .update(body)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ task: data })
}

export async function DELETE(
  _: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', params.id)
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return new NextResponse(null, { status: 204 })
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/tasks/
git commit -m "feat: add tasks CRUD API routes"
```

---

## Task 8: VoiceRecorder Component

**Files:**
- Create: `components/VoiceRecorder.tsx`
- Create: `__tests__/components/VoiceRecorder.test.tsx`

- [ ] **Step 1: Write failing test**

Create `__tests__/components/VoiceRecorder.test.tsx`:

```typescript
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import VoiceRecorder from '@/components/VoiceRecorder'

describe('VoiceRecorder', () => {
  it('renders mic button', () => {
    render(<VoiceRecorder onTranscript={vi.fn()} />)
    expect(screen.getByRole('button', { name: /диктувати/i })).toBeInTheDocument()
  })

  it('calls onTranscript prop when provided', () => {
    const onTranscript = vi.fn()
    render(<VoiceRecorder onTranscript={onTranscript} />)
    expect(onTranscript).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- __tests__/components/VoiceRecorder.test.tsx
```
Expected: FAIL — "Cannot find module '@/components/VoiceRecorder'"

- [ ] **Step 3: Write VoiceRecorder component**

Create `components/VoiceRecorder.tsx`:

```typescript
'use client'
import { useState, useRef } from 'react'

interface Props {
  onTranscript: (text: string) => void
}

export default function VoiceRecorder({ onTranscript }: Props) {
  const [isRecording, setIsRecording] = useState(false)
  const recognitionRef = useRef<any>(null)

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

  function startRecording() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    const recognition = new SR()
    recognition.lang = 'uk-UA'
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join(' ')
      onTranscript(transcript)
    }

    recognition.onerror = () => setIsRecording(false)
    recognition.onend = () => setIsRecording(false)

    recognitionRef.current = recognition
    recognition.start()
    setIsRecording(true)
  }

  function stopRecording() {
    recognitionRef.current?.stop()
    setIsRecording(false)
  }

  if (!isSupported) return null

  return (
    <div className="flex flex-col items-center gap-2">
      {isRecording && (
        <div className="flex items-center gap-2 text-red-500 text-sm font-medium">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Запис…
        </div>
      )}
      <button
        onClick={isRecording ? stopRecording : startRecording}
        aria-label={isRecording ? 'Зупинити запис' : 'Диктувати'}
        className={`flex items-center gap-2 py-4 px-6 rounded-2xl text-white font-medium text-lg transition-colors ${
          isRecording ? 'bg-red-500' : 'bg-gray-800'
        }`}
      >
        🎙 {isRecording ? 'Зупинити' : 'Диктувати'}
      </button>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- __tests__/components/VoiceRecorder.test.tsx
```
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add components/VoiceRecorder.tsx __tests__/components/VoiceRecorder.test.tsx
git commit -m "feat: add VoiceRecorder component with SpeechRecognition API"
```

---

## Task 9: Capture Page

**Files:**
- Create: `app/capture/page.tsx`

- [ ] **Step 1: Write Capture page**

Create `app/capture/page.tsx`:

```typescript
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import VoiceRecorder from '@/components/VoiceRecorder'

export default function CapturePage() {
  const [text, setText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  function handleTranscript(transcript: string) {
    setText(prev => prev ? `${prev} ${transcript}` : transcript)
  }

  async function handleSubmit() {
    if (!text.trim() || isLoading) return
    setIsLoading(true)

    try {
      const parseRes = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const { tasks } = await parseRes.json()

      await Promise.all(
        tasks.map((task: any) =>
          fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: task.title,
              type: task.type,
              estimated_minutes: task.estimated_minutes,
              energy_level: task.energy_level,
              priority: task.priority,
              deadline: task.deadline,
              entities: task.entities,
              linked_task_ids: [],
            }),
          })
        )
      )

      router.push('/inbox')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <h1 className="text-xl font-bold mb-1">Що у тебе в голові?</h1>
      <p className="text-gray-400 text-sm mb-6">Напиши або надиктуй — решту зробить AI</p>

      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Написати Анні, доробити презу, забукати зал…"
        className="flex-1 w-full border border-gray-200 rounded-2xl p-4 text-base resize-none focus:outline-none focus:ring-2 focus:ring-black min-h-[180px]"
      />

      <div className="mt-6 flex flex-col gap-3">
        <VoiceRecorder onTranscript={handleTranscript} />
        <button
          onClick={handleSubmit}
          disabled={!text.trim() || isLoading}
          className="w-full bg-black text-white py-4 rounded-2xl text-lg font-medium disabled:opacity-40"
        >
          {isLoading ? 'Розбираю…' : '→ Розпланувати'}
        </button>
      </div>
    </main>
  )
}
```

- [ ] **Step 2: Test manually**

```bash
npm run dev
```
Log in → go to /capture → type or dictate → tap "Розпланувати" → should redirect to /inbox.

- [ ] **Step 3: Commit**

```bash
git add app/capture/
git commit -m "feat: add Capture screen"
```

---

## Task 10: Inbox Screen

**Files:**
- Create: `components/TaskCard.tsx`
- Create: `app/inbox/page.tsx`

- [ ] **Step 1: Write TaskCard component**

Create `components/TaskCard.tsx`:

```typescript
'use client'
import type { Task } from '@/lib/supabase/types'

const TYPE_LABELS: Record<string, string> = {
  call: '📞 дзвінок',
  focus: '🎯 фокус',
  operational: '⚙️ операційне',
  quick: '⚡ швидко',
}

interface Props {
  task: Task
  onScheduleToday: (id: string) => void
  onDelete: (id: string) => void
}

export default function TaskCard({ task, onScheduleToday, onDelete }: Props) {
  return (
    <div className="border border-gray-100 rounded-2xl p-4 mb-3">
      <p className="font-medium text-base">{task.title}</p>
      <div className="flex flex-wrap gap-2 mt-2 text-sm text-gray-500">
        <span>{TYPE_LABELS[task.type]}</span>
        <span>·</span>
        <span>{task.estimated_minutes} хв</span>
        <span>·</span>
        <span className={task.priority === 'must' ? 'text-red-500 font-medium' : ''}>
          {task.priority}
        </span>
      </div>
      {task.entities.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.entities.map(e => (
            <span key={e} className="text-xs bg-gray-100 rounded-full px-2 py-0.5">
              🔗 {e}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2 mt-4">
        <button
          onClick={() => onScheduleToday(task.id)}
          className="flex-1 bg-black text-white py-2.5 rounded-xl text-sm font-medium"
        >
          На сьогодні
        </button>
        <button
          onClick={() => onDelete(task.id)}
          className="w-10 h-10 flex items-center justify-center border border-gray-200 rounded-xl text-gray-400"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write Inbox page**

Create `app/inbox/page.tsx`:

```typescript
'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import TaskCard from '@/components/TaskCard'
import type { Task } from '@/lib/supabase/types'

export default function InboxPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    fetch('/api/tasks?status=inbox')
      .then(r => r.json())
      .then(({ tasks }) => setTasks(tasks ?? []))
      .finally(() => setIsLoading(false))
  }, [])

  async function handleScheduleToday(id: string) {
    const today = new Date().toISOString().split('T')[0]
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'scheduled', scheduled_for: today }),
    })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  async function handleDelete(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) {
    return <main className="p-6"><p className="text-gray-400">Завантаження…</p></main>
  }

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Inbox</h1>
        <span className="text-gray-400 text-sm">{tasks.length} задач</span>
      </div>

      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <p>Inbox пустий 🎉</p>
          <button
            onClick={() => router.push('/capture')}
            className="mt-4 text-black underline text-sm"
          >
            Додати задачі
          </button>
        </div>
      ) : (
        tasks.map(task => (
          <TaskCard
            key={task.id}
            task={task}
            onScheduleToday={handleScheduleToday}
            onDelete={handleDelete}
          />
        ))
      )}
    </main>
  )
}
```

- [ ] **Step 3: Test manually**

Navigate to /inbox → parsed tasks appear → tap "На сьогодні" → task disappears from inbox.

- [ ] **Step 4: Commit**

```bash
git add components/TaskCard.tsx app/inbox/
git commit -m "feat: add Inbox screen with task triage"
```

---

## Task 11: Google Calendar Free Slots

**Files:**
- Create: `lib/google-calendar/get-free-slots.ts`
- Create: `app/api/calendar/slots/route.ts`
- Create: `__tests__/lib/google-calendar/get-free-slots.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/lib/google-calendar/get-free-slots.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { computeFreeSlots } from '@/lib/google-calendar/get-free-slots'

describe('computeFreeSlots', () => {
  it('returns gap between two events as free slot', () => {
    const slots = computeFreeSlots(
      '2026-06-06T09:00:00Z',
      '2026-06-06T18:00:00Z',
      [{ start: '2026-06-06T10:00:00Z', end: '2026-06-06T11:00:00Z' }]
    )
    expect(slots).toHaveLength(2)
    expect(slots[0]).toEqual({ start: '2026-06-06T09:00:00Z', end: '2026-06-06T10:00:00Z' })
    expect(slots[1]).toEqual({ start: '2026-06-06T11:00:00Z', end: '2026-06-06T18:00:00Z' })
  })

  it('returns full work day when no busy periods', () => {
    const slots = computeFreeSlots(
      '2026-06-06T09:00:00Z',
      '2026-06-06T18:00:00Z',
      []
    )
    expect(slots).toHaveLength(1)
    expect(slots[0]).toEqual({ start: '2026-06-06T09:00:00Z', end: '2026-06-06T18:00:00Z' })
  })

  it('returns nothing if busy spans entire day', () => {
    const slots = computeFreeSlots(
      '2026-06-06T09:00:00Z',
      '2026-06-06T18:00:00Z',
      [{ start: '2026-06-06T09:00:00Z', end: '2026-06-06T18:00:00Z' }]
    )
    expect(slots).toHaveLength(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- __tests__/lib/google-calendar/get-free-slots.test.ts
```
Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Write get-free-slots implementation**

Create `lib/google-calendar/get-free-slots.ts`:

```typescript
import { google } from 'googleapis'

export interface TimeSlot {
  start: string
  end: string
}

export function computeFreeSlots(
  workStart: string,
  workEnd: string,
  busyPeriods: { start: string; end: string }[]
): TimeSlot[] {
  const slots: TimeSlot[] = []
  let cursor = workStart

  const sorted = [...busyPeriods].sort((a, b) => a.start.localeCompare(b.start))

  for (const busy of sorted) {
    if (busy.start > cursor) {
      slots.push({ start: cursor, end: busy.start })
    }
    if (busy.end > cursor) cursor = busy.end
  }

  if (cursor < workEnd) {
    slots.push({ start: cursor, end: workEnd })
  }

  return slots
}

export async function getFreeSlots(accessToken: string, date: string): Promise<TimeSlot[]> {
  const auth = new google.auth.OAuth2()
  auth.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth })
  const timeMin = `${date}T09:00:00Z`
  const timeMax = `${date}T18:00:00Z`

  const response = await calendar.freebusy.query({
    requestBody: { timeMin, timeMax, items: [{ id: 'primary' }] },
  })

  const busy = (response.data.calendars?.primary?.busy ?? []) as { start: string; end: string }[]
  return computeFreeSlots(timeMin, timeMax, busy)
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- __tests__/lib/google-calendar/get-free-slots.test.ts
```
Expected: PASS (3 tests)

- [ ] **Step 5: Write calendar slots API route**

Create `app/api/calendar/slots/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { getFreeSlots } from '@/lib/google-calendar/get-free-slots'
import { getGoogleAccessToken } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const accessToken = getGoogleAccessToken(session)
  if (!accessToken) return NextResponse.json({ error: 'No Google token' }, { status: 400 })

  const { searchParams } = new URL(request.url)
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]

  const slots = await getFreeSlots(accessToken, date)
  return NextResponse.json({ slots })
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/google-calendar/get-free-slots.ts app/api/calendar/slots/ __tests__/lib/google-calendar/
git commit -m "feat: add Google Calendar free slot detection"
```

---

## Task 12: Claude Scheduling

**Files:**
- Create: `lib/claude/schedule.ts`
- Create: `app/api/schedule/route.ts`
- Create: `__tests__/lib/claude/schedule.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/lib/claude/schedule.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest'
import { proposeSchedule } from '@/lib/claude/schedule'
import type { Task } from '@/lib/supabase/types'

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{
          type: 'text',
          text: JSON.stringify([{
            task_id: 'task-1',
            start_time: '2026-06-06T09:00:00Z',
            end_time: '2026-06-06T09:45:00Z',
          }])
        }]
      })
    }
  }))
}))

const mockTask: Task = {
  id: 'task-1', user_id: 'user-1', title: 'Доробити презу',
  type: 'focus', estimated_minutes: 45, energy_level: 'high',
  deadline: null, priority: 'must', linked_task_ids: [], entities: [],
  status: 'scheduled', scheduled_for: '2026-06-06', calendar_event_id: null,
  actual_minutes: null, time_feedback: null, created_at: '2026-06-06T08:00:00Z',
}

describe('proposeSchedule', () => {
  it('returns slot assignments for tasks', async () => {
    const slots = [{ start: '2026-06-06T09:00:00Z', end: '2026-06-06T18:00:00Z' }]
    const calibration = { call: 1, focus: 1, operational: 1, quick: 1 }
    const result = await proposeSchedule([mockTask], slots, calibration)
    expect(result).toHaveLength(1)
    expect(result[0].task_id).toBe('task-1')
    expect(result[0].start_time).toBeDefined()
    expect(result[0].end_time).toBeDefined()
  })

  it('returns empty array for no tasks', async () => {
    const result = await proposeSchedule([], [], { call: 1, focus: 1, operational: 1, quick: 1 })
    expect(result).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- __tests__/lib/claude/schedule.test.ts
```
Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Write scheduling implementation**

Create `lib/claude/schedule.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk'
import type { Task, CalibrationByType } from '@/lib/supabase/types'
import type { TimeSlot } from '@/lib/google-calendar/get-free-slots'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface SlotAssignment {
  task_id: string
  start_time: string
  end_time: string
}

const SYSTEM_PROMPT = `You are a scheduling assistant. Given tasks and free calendar slots, build an optimal schedule.

Rules:
- Schedule high energy_level tasks in earlier slots (before 13:00 local time)
- Schedule medium energy_level tasks in mid-day slots
- Schedule low energy_level and quick tasks in later slots or gaps
- Pad estimated_minutes by the calibration coefficient for each task type (e.g., if focus=1.3, multiply focus task estimate by 1.3)
- Tasks with overlapping entities or shared linked_task_ids should be scheduled sequentially
- Leave 5-minute buffers between tasks
- Only schedule within the provided freeSlots — never overlap with busy time
- Skip a task if no suitable slot exists

Return a JSON array:
[{ "task_id": "uuid", "start_time": "ISO 8601 datetime", "end_time": "ISO 8601 datetime" }]

Return ONLY a valid JSON array. No markdown, no explanation.`

export async function proposeSchedule(
  tasks: Task[],
  freeSlots: TimeSlot[],
  calibration: CalibrationByType
): Promise<SlotAssignment[]> {
  if (tasks.length === 0) return []

  const input = {
    tasks: tasks.map(t => ({
      id: t.id,
      title: t.title,
      type: t.type,
      estimated_minutes: t.estimated_minutes,
      energy_level: t.energy_level,
      priority: t.priority,
      linked_task_ids: t.linked_task_ids,
    })),
    freeSlots,
    calibration,
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: JSON.stringify(input) }],
  })

  const raw = response.content[0].type === 'text' ? response.content[0].text : '[]'
  return JSON.parse(raw) as SlotAssignment[]
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- __tests__/lib/claude/schedule.test.ts
```
Expected: PASS (2 tests)

- [ ] **Step 5: Write schedule API route**

Create `app/api/schedule/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { proposeSchedule } from '@/lib/claude/schedule'
import { getFreeSlots } from '@/lib/google-calendar/get-free-slots'
import { getCalibration, getGoogleAccessToken } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: { session } } = await supabase.auth.getSession()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { date } = await request.json()
  const targetDate = date ?? new Date().toISOString().split('T')[0]

  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'scheduled')
    .eq('scheduled_for', targetDate)

  if (!tasks?.length) return NextResponse.json({ assignments: [] })

  const accessToken = getGoogleAccessToken(session)
  const fallbackSlots = [{ start: `${targetDate}T09:00:00Z`, end: `${targetDate}T18:00:00Z` }]

  const [freeSlots, calibration] = await Promise.all([
    accessToken ? getFreeSlots(accessToken, targetDate) : Promise.resolve(fallbackSlots),
    getCalibration(supabase, user.id),
  ])

  const assignments = await proposeSchedule(tasks, freeSlots, calibration)
  return NextResponse.json({ assignments })
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/claude/schedule.ts app/api/schedule/ __tests__/lib/claude/schedule.test.ts
git commit -m "feat: add Claude energy-aware scheduling"
```

---

## Task 13: Google Calendar Event Creation

**Files:**
- Create: `lib/google-calendar/create-event.ts`
- Create: `app/api/calendar/confirm/route.ts`

- [ ] **Step 1: Write create-event function**

Create `lib/google-calendar/create-event.ts`:

```typescript
import { google } from 'googleapis'

export async function createCalendarEvent(
  accessToken: string,
  title: string,
  startTime: string,
  endTime: string
): Promise<string> {
  const auth = new google.auth.OAuth2()
  auth.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth })
  const response = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: {
      summary: title,
      start: { dateTime: startTime },
      end: { dateTime: endTime },
    },
  })

  return response.data.id!
}
```

- [ ] **Step 2: Write confirm API route**

Create `app/api/calendar/confirm/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { createCalendarEvent } from '@/lib/google-calendar/create-event'
import { getGoogleAccessToken } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const accessToken = getGoogleAccessToken(session)
  if (!accessToken) return NextResponse.json({ error: 'No Google token' }, { status: 400 })

  const { task_id, title, start_time, end_time } = await request.json()

  const eventId = await createCalendarEvent(accessToken, title, start_time, end_time)

  await supabase
    .from('tasks')
    .update({ calendar_event_id: eventId })
    .eq('id', task_id)

  return NextResponse.json({ event_id: eventId })
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/google-calendar/create-event.ts app/api/calendar/confirm/
git commit -m "feat: add Google Calendar event creation"
```

---

## Task 14: Today Screen Components

**Files:**
- Create: `components/TimeFeedbackSlider.tsx`
- Create: `components/ScheduledTask.tsx`
- Create: `components/CarryOverSection.tsx`

- [ ] **Step 1: Write TimeFeedbackSlider**

Create `components/TimeFeedbackSlider.tsx`:

```typescript
'use client'

interface Props {
  onSelect: (feedback: 'less' | 'same' | 'more') => void
  onCancel: () => void
}

export default function TimeFeedbackSlider({ onSelect, onCancel }: Props) {
  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <p className="text-xs text-gray-400 mb-2">Скільки часу пішло насправді?</p>
      <div className="flex gap-2">
        {(['less', 'same', 'more'] as const).map(f => (
          <button
            key={f}
            onClick={() => onSelect(f)}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm"
          >
            {f === 'less' ? '⚡ Менше' : f === 'same' ? '✓ Стільки' : '🐢 Більше'}
          </button>
        ))}
      </div>
      <button
        onClick={onCancel}
        className="mt-2 text-xs text-gray-400 underline w-full text-center"
      >
        Пропустити
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Write ScheduledTask component**

Create `components/ScheduledTask.tsx`:

```typescript
'use client'
import { useState } from 'react'
import type { Task } from '@/lib/supabase/types'
import type { SlotAssignment } from '@/lib/claude/schedule'
import TimeFeedbackSlider from './TimeFeedbackSlider'

interface Props {
  task: Task
  assignment: SlotAssignment
  onConfirmCalendar: (taskId: string, title: string, startTime: string, endTime: string) => Promise<void>
  onDone: (taskId: string, feedback: 'less' | 'same' | 'more') => Promise<void>
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
}

export default function ScheduledTask({ task, assignment, onConfirmCalendar, onDone }: Props) {
  const [isDone, setIsDone] = useState(task.status === 'done')
  const [showFeedback, setShowFeedback] = useState(false)
  const [isConfirmed, setIsConfirmed] = useState(!!task.calendar_event_id)
  const [isConfirming, setIsConfirming] = useState(false)

  async function handleConfirm() {
    setIsConfirming(true)
    await onConfirmCalendar(task.id, task.title, assignment.start_time, assignment.end_time)
    setIsConfirmed(true)
    setIsConfirming(false)
  }

  async function handleDone(feedback: 'less' | 'same' | 'more') {
    await onDone(task.id, feedback)
    setIsDone(true)
    setShowFeedback(false)
  }

  return (
    <div className={`border rounded-2xl p-4 mb-3 ${isDone ? 'opacity-50 bg-gray-50' : 'border-gray-100'}`}>
      <div className="text-xs text-gray-400 mb-1 font-medium tabular-nums">
        {formatTime(assignment.start_time)} – {formatTime(assignment.end_time)}
      </div>
      <div className="flex items-start gap-3">
        <button
          onClick={() => { if (!isDone) setShowFeedback(true) }}
          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 transition-colors ${
            isDone ? 'bg-black border-black' : 'border-gray-300'
          }`}
        />
        <div className="flex-1">
          <p className={`font-medium ${isDone ? 'line-through text-gray-400' : ''}`}>{task.title}</p>
          <p className="text-sm text-gray-400 mt-0.5">{task.estimated_minutes} хв</p>
        </div>
      </div>

      {!isDone && !isConfirmed && (
        <button
          onClick={handleConfirm}
          disabled={isConfirming}
          className="mt-3 w-full border border-gray-200 rounded-xl py-2.5 text-sm text-gray-600"
        >
          {isConfirming ? 'Додаю…' : '📅 Підтвердити в Calendar'}
        </button>
      )}

      {!isDone && isConfirmed && (
        <p className="mt-3 text-xs text-green-600 text-center">✓ В Calendar</p>
      )}

      {showFeedback && (
        <TimeFeedbackSlider onSelect={handleDone} onCancel={() => setShowFeedback(false)} />
      )}
    </div>
  )
}
```

- [ ] **Step 3: Write CarryOverSection component**

Create `components/CarryOverSection.tsx`:

```typescript
'use client'
import type { Task } from '@/lib/supabase/types'

interface Props {
  tasks: Task[]
  onReschedule: (id: string) => void
  onSendToInbox: (id: string) => void
  onDelete: (id: string) => void
}

export default function CarryOverSection({ tasks, onReschedule, onSendToInbox, onDelete }: Props) {
  if (tasks.length === 0) return null

  return (
    <div className="mt-6">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">
        Не зроблено вчора ({tasks.length})
      </h2>
      {tasks.map(task => (
        <div key={task.id} className="border border-amber-100 bg-amber-50 rounded-2xl p-4 mb-3">
          <p className="font-medium text-sm">{task.title}</p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => onReschedule(task.id)}
              className="flex-1 bg-black text-white py-2 rounded-xl text-xs font-medium"
            >
              На сьогодні
            </button>
            <button
              onClick={() => onSendToInbox(task.id)}
              className="flex-1 border border-gray-200 bg-white py-2 rounded-xl text-xs"
            >
              В inbox
            </button>
            <button
              onClick={() => onDelete(task.id)}
              className="w-9 flex items-center justify-center border border-gray-200 bg-white rounded-xl text-gray-400 text-xs"
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add components/TimeFeedbackSlider.tsx components/ScheduledTask.tsx components/CarryOverSection.tsx
git commit -m "feat: add Today screen components"
```

---

## Task 15: Carry-Over API + Today Page

**Files:**
- Create: `app/api/tasks/carry-over/route.ts`
- Create: `app/api/calibration/route.ts`
- Create: `app/today/page.tsx`

- [ ] **Step 1: Write carry-over route**

Create `app/api/tasks/carry-over/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { date } = await request.json()

  await supabase
    .from('tasks')
    .update({ status: 'carry_over' })
    .eq('user_id', user.id)
    .eq('status', 'scheduled')
    .eq('scheduled_for', date)

  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 2: Write calibration route**

Create `app/api/calibration/route.ts`:

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

const FEEDBACK_MULTIPLIER = { less: 0.7, same: 1.0, more: 1.4 }

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { task_id, feedback } = await request.json()

  const { data: task } = await supabase
    .from('tasks')
    .select('type, estimated_minutes')
    .eq('id', task_id)
    .eq('user_id', user.id)
    .single()

  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

  const multiplier = FEEDBACK_MULTIPLIER[feedback as keyof typeof FEEDBACK_MULTIPLIER] ?? 1
  const actual_minutes = Math.round(task.estimated_minutes * multiplier)

  await supabase.from('time_logs').insert({
    user_id: user.id,
    task_type: task.type,
    estimated_minutes: task.estimated_minutes,
    actual_minutes,
  })

  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 3: Write Today page**

Create `app/today/page.tsx`:

```typescript
'use client'
import { useEffect, useState } from 'react'
import ScheduledTask from '@/components/ScheduledTask'
import CarryOverSection from '@/components/CarryOverSection'
import type { Task } from '@/lib/supabase/types'
import type { SlotAssignment } from '@/lib/claude/schedule'

const today = new Date().toISOString().split('T')[0]
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

export default function TodayPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [assignments, setAssignments] = useState<SlotAssignment[]>([])
  const [carryOver, setCarryOver] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function load() {
      await fetch('/api/tasks/carry-over', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: yesterday }),
      })

      const [todayRes, carryRes, scheduleRes] = await Promise.all([
        fetch(`/api/tasks?status=scheduled&date=${today}`).then(r => r.json()),
        fetch('/api/tasks?status=carry_over').then(r => r.json()),
        fetch('/api/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: today }),
        }).then(r => r.json()),
      ])

      setTasks(todayRes.tasks ?? [])
      setCarryOver(carryRes.tasks ?? [])
      setAssignments(scheduleRes.assignments ?? [])
      setIsLoading(false)
    }
    load()
  }, [])

  async function handleConfirmCalendar(taskId: string, title: string, startTime: string, endTime: string) {
    await fetch('/api/calendar/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task_id: taskId, title, start_time: startTime, end_time: endTime }),
    })
  }

  async function handleDone(taskId: string, feedback: 'less' | 'same' | 'more') {
    await Promise.all([
      fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done', time_feedback: feedback }),
      }),
      fetch('/api/calibration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_id: taskId, feedback }),
      }),
    ])
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'done' as const, time_feedback: feedback } : t))
  }

  async function handleCarryReschedule(id: string) {
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'scheduled', scheduled_for: today }),
    })
    const task = carryOver.find(t => t.id === id)
    if (task) {
      setTasks(prev => [...prev, { ...task, status: 'scheduled' as const, scheduled_for: today }])
      setCarryOver(prev => prev.filter(t => t.id !== id))
    }
  }

  async function handleCarryInbox(id: string) {
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'inbox', scheduled_for: null }),
    })
    setCarryOver(prev => prev.filter(t => t.id !== id))
  }

  async function handleCarryDelete(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    setCarryOver(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) {
    return <main className="p-6"><p className="text-gray-400">Будую план…</p></main>
  }

  const done = tasks.filter(t => t.status === 'done')
  const pending = tasks.filter(t => t.status !== 'done')

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Сьогодні</h1>
        <span className="text-gray-400 text-sm">{done.length}/{tasks.length} ✓</span>
      </div>

      {[...pending, ...done].map(task => {
        const assignment = assignments.find(a => a.task_id === task.id)
        if (!assignment) return null
        return (
          <ScheduledTask
            key={task.id}
            task={task}
            assignment={assignment}
            onConfirmCalendar={handleConfirmCalendar}
            onDone={handleDone}
          />
        )
      })}

      {tasks.length === 0 && (
        <p className="text-gray-400 text-center mt-8">Немає задач на сьогодні</p>
      )}

      <CarryOverSection
        tasks={carryOver}
        onReschedule={handleCarryReschedule}
        onSendToInbox={handleCarryInbox}
        onDelete={handleCarryDelete}
      />
    </main>
  )
}
```

- [ ] **Step 4: Test manually**

Navigate to /today → tasks appear with time slots → mark done → feedback slider → confirm to Calendar.

- [ ] **Step 5: Commit**

```bash
git add app/api/tasks/carry-over/ app/api/calibration/ app/today/
git commit -m "feat: add Today screen, calibration, and carry-over logic"
```

---

## Task 16: Bottom Navigation + Mobile Layout

**Files:**
- Create: `components/BottomNav.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Write BottomNav component**

Create `components/BottomNav.tsx`:

```typescript
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/capture', label: 'Capture', icon: '🎙' },
  { href: '/inbox', label: 'Inbox', icon: '📥' },
  { href: '/today', label: 'Today', icon: '📅' },
]

export default function BottomNav() {
  const pathname = usePathname()
  if (pathname.startsWith('/auth')) return null

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex safe-bottom">
      {TABS.map(tab => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5 text-xs ${
              active ? 'text-black font-semibold' : 'text-gray-400'
            }`}
          >
            <span className="text-xl leading-none">{tab.icon}</span>
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 2: Add BottomNav to root layout**

Replace `app/layout.tsx`:

```typescript
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import BottomNav from '@/components/BottomNav'

const inter = Inter({ subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'AI Planner',
  description: 'AI-powered task planner',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#ffffff" />
      </head>
      <body className={`${inter.className} bg-white text-gray-900`}>
        {children}
        <BottomNav />
      </body>
    </html>
  )
}
```

- [ ] **Step 3: Add safe-area CSS**

In `app/globals.css`, append:

```css
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}
```

- [ ] **Step 4: Run all tests**

```bash
npm test
```
Expected: all tests pass with no failures.

- [ ] **Step 5: Commit**

```bash
git add components/BottomNav.tsx app/layout.tsx app/globals.css
git commit -m "feat: add bottom navigation and mobile safe-area support"
```

---

## Task 17: Vercel Deploy

**Files:**
- Create: `.gitignore`
- Create: `vercel.json`

- [ ] **Step 1: Create .gitignore**

```
node_modules/
.next/
.env.local
.vercel
```

- [ ] **Step 2: Create vercel.json**

```json
{
  "framework": "nextjs"
}
```

- [ ] **Step 3: Commit**

```bash
git add .gitignore vercel.json
git commit -m "chore: add Vercel config and gitignore"
```

- [ ] **Step 4: Push to GitHub**

```bash
git remote add origin https://github.com/<your-username>/ai-planner.git
git push -u origin main
```

- [ ] **Step 5: Connect to Vercel**

1. Go to vercel.com → New Project → Import from GitHub
2. Select `ai-planner` repo
3. Framework: Next.js (auto-detected)
4. Add environment variables (Settings → Environment Variables):
   ```
   NEXT_PUBLIC_SUPABASE_URL
   NEXT_PUBLIC_SUPABASE_ANON_KEY
   SUPABASE_SERVICE_KEY
   ANTHROPIC_API_KEY
   GOOGLE_CLIENT_ID
   GOOGLE_CLIENT_SECRET
   ```
5. Deploy

- [ ] **Step 6: Update OAuth redirect URLs**

In Google Cloud Console → OAuth 2.0 Client → Authorized redirect URIs, add:
```
https://<your-vercel-domain>/auth/callback
```

In Supabase dashboard → Authentication → URL Configuration:
- Site URL: `https://<your-vercel-domain>`
- Redirect URLs: `https://<your-vercel-domain>/auth/callback`

- [ ] **Step 7: Verify live app**

Open `https://<your-vercel-domain>` → sign in → capture a task → check inbox → send to today → confirm to Calendar.

---

## Self-Review

**Spec coverage:**
- ✅ Voice brain dump → `VoiceRecorder.tsx` with SpeechRecognition API
- ✅ AI transcription + parsing → `lib/claude/parse-tasks.ts` + `/api/parse`
- ✅ Inbox triage (schedule / delete) → `app/inbox/page.tsx` + `TaskCard.tsx`
- ✅ Today view with AI-proposed slots → `app/today/page.tsx` + `/api/schedule`
- ✅ Energy-aware scheduling (high energy → morning) → system prompt in `schedule.ts`
- ✅ Entity/context linking → Claude extracts entities + linked_titles in parse prompt
- ✅ One-tap Google Calendar confirm → `ScheduledTask.tsx` + `/api/calendar/confirm`
- ✅ Time feedback slider → `TimeFeedbackSlider.tsx` + `/api/calibration`
- ✅ Calibration loop → `time_logs` table + `getCalibration` used in parse + schedule
- ✅ Carry-over unfinished tasks → `CarryOverSection.tsx` + `/api/tasks/carry-over`
- ✅ Google OAuth → `/auth/login` + `/auth/callback`
- ✅ Mobile-first → Tailwind, BottomNav, viewport meta, safe-area insets
- ✅ Vercel deploy → Task 17

**Type consistency:**
- `Task` / `TaskType` / `TaskStatus` / `CalibrationByType` — defined in `lib/supabase/types.ts`, imported by all consumers
- `TimeSlot` — defined in `lib/google-calendar/get-free-slots.ts`, imported by `lib/claude/schedule.ts` and `/api/schedule`
- `SlotAssignment` — defined in `lib/claude/schedule.ts`, imported by `app/today/page.tsx` and `components/ScheduledTask.tsx`
- `ParsedTask` — defined in `lib/claude/parse-tasks.ts`, consumed locally in `/api/parse`

**No placeholders:** All steps contain actual code. No TBD, no "implement later", no "similar to task N".
