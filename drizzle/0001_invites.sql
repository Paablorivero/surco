CREATE TABLE invitations (
 id TEXT PRIMARY KEY NOT NULL,
 digest TEXT NOT NULL UNIQUE,
 issuer TEXT NOT NULL REFERENCES accounts(id),
 seat TEXT UNIQUE CHECK(seat IN ('Jaime','Ander')),
 claimed TEXT UNIQUE,
 expires INTEGER NOT NULL
);
