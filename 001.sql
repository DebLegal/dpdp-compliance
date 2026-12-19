CREATE TABLE IF NOT EXISTS desk(id int primary key check(id=1), revision int not null, body jsonb not null);
CREATE TABLE IF NOT EXISTS accounts(id uuid primary key, login text unique not null, digest text not null, role text not null, client text not null);
