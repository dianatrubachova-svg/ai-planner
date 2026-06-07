CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('call','focus','operational','quick')),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0),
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
);

CREATE TABLE IF NOT EXISTS brain_dumps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  task_type TEXT NOT NULL CHECK (task_type IN ('call','focus','operational','quick')),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0),
  actual_minutes INTEGER NOT NULL CHECK (actual_minutes > 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
