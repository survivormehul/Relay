ALTER TABLE events ADD COLUMN provider TEXT;
ALTER TABLE events ADD COLUMN provider_event_id TEXT;
CREATE UNIQUE INDEX event_identity ON events(provider, provider_event_id);
