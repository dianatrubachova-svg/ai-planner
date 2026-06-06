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
  task_type TEXT NOT NULL CHECK (task_type IN ('call','focus','operational','quick')),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0),
  actual_minutes INTEGER NOT NULL CHECK (actual_minutes > 0),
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
