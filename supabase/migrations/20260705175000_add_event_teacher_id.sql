-- Add teacher_id to events table
ALTER TABLE events ADD COLUMN teacher_id UUID REFERENCES users(id);

-- Optional: For existing events, you could backfill teacher_id from created_by if needed
-- UPDATE events SET teacher_id = created_by;

-- Add an index for faster lookups
CREATE INDEX IF NOT EXISTS idx_events_teacher_id ON events(teacher_id);
