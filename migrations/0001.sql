CREATE TABLE targets(name TEXT PRIMARY KEY,mode TEXT NOT NULL);
INSERT INTO targets VALUES ('orders','ok'),('ledger','ok');
CREATE TABLE events(id TEXT PRIMARY KEY,created INTEGER NOT NULL,body TEXT NOT NULL);
CREATE INDEX recent ON events(created DESC);
CREATE TABLE jobs(id TEXT PRIMARY KEY,event TEXT REFERENCES events(id),target TEXT REFERENCES targets(name),state TEXT DEFAULT 'pending',due INTEGER,lease TEXT,tries INTEGER DEFAULT 0,UNIQUE(event,target));
CREATE INDEX ready ON jobs(state,due);
CREATE TABLE attempts(lease TEXT PRIMARY KEY,job TEXT REFERENCES jobs(id),started INTEGER,elapsed INTEGER,code INTEGER,reply TEXT);
CREATE INDEX history ON attempts(job,started);