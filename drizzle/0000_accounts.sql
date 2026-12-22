CREATE TABLE accounts (
 id TEXT PRIMARY KEY NOT NULL,
 email TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','founder','member')),
 seat TEXT UNIQUE CHECK(seat IN ('admin','Jaime','Ander')),
 created INTEGER NOT NULL
);
