-- Un seul score par joueur et par période : la date du lundi (AAAA-MM-JJ), ou « toujours ».
CREATE TABLE scores (
  joueur TEXT NOT NULL,
  periode TEXT NOT NULL,
  pseudo TEXT NOT NULL,
  metres INTEGER NOT NULL,
  duree INTEGER NOT NULL,
  perles INTEGER NOT NULL,
  continues INTEGER NOT NULL,
  cree INTEGER NOT NULL,
  PRIMARY KEY (joueur, periode)
) WITHOUT ROWID;
CREATE INDEX classement ON scores (periode, metres DESC, cree);
