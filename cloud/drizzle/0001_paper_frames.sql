-- Five independent question packets and a separate debrief, supplied on creation.
-- Existing built-in rooms retain NULL and the original voting protocol.
ALTER TABLE live_rooms ADD COLUMN paper_frames TEXT;
