import { sql } from './client'

let migrated = false

export async function ensureTables() {
  if (migrated) return
  await sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('call','focus','operational','quick')),
      estimated_minutes INTEGER NOT NULL,
      energy_level TEXT NOT NULL CHECK (energy_level IN ('high','medium','low')),
      deadline DATE,
      priority TEXT NOT NULL CHECK (priority IN ('must','nice')),
      linked_task_ids TEXT[] DEFAULT '{}',
      entities TEXT[] DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'inbox' CHECK (status IN ('inbox','scheduled','done','carry_over')),
      scheduled_for DATE,
      calendar_event_id TEXT,
      actual_minutes INTEGER,
      time_feedback TEXT CHECK (time_feedback IN ('less','same','more')),
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS brain_dumps (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS time_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      task_type TEXT NOT NULL,
      estimated_minutes INTEGER NOT NULL,
      actual_minutes INTEGER NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `
  migrated = true
}
