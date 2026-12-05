CREATE TABLE IF NOT EXISTS runs (
  id UUID PRIMARY KEY,
  owner_uid TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  turns_used INTEGER NOT NULL DEFAULT 0 CHECK (turns_used >= 0 AND turns_used <= 3),
  hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0 AND hints_used <= 2),
  clarification_used BOOLEAN NOT NULL DEFAULT FALSE,
  understanding_level TEXT CHECK (
    understanding_level IS NULL OR
    understanding_level IN ('Demonstrated Understanding', 'Developing', 'Getting Started')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE runs ADD COLUMN IF NOT EXISTS owner_uid TEXT;

CREATE TABLE IF NOT EXISTS run_events (
  id UUID PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('run_started', 'learner_submission', 'solution_requested', 'run_reset')
  ),
  turn_number INTEGER NOT NULL CHECK (turn_number >= 0 AND turn_number <= 3),
  response_type TEXT NOT NULL CHECK (
    response_type IN ('welcome', 'hint', 'clarification', 'summary', 'redirect', 'solution')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_runs_status_created_at
  ON runs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_run_events_run_id_created_at
  ON run_events (run_id, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_run_events_unique_submission_turn
  ON run_events (run_id, turn_number)
  WHERE event_type = 'learner_submission';

CREATE INDEX IF NOT EXISTS idx_runs_owner_uid
  ON runs (owner_uid)
  WHERE owner_uid IS NOT NULL;
