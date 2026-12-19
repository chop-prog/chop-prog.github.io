CREATE TABLE IF NOT EXISTS wallets(id int primary key, balance bigint NOT NULL CHECK(balance>=0));
INSERT INTO wallets VALUES (1,125000),(2,35000) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS transfers(
 id uuid primary key, sender int references wallets, amount int check(amount>0),
 created timestamptz default clock_timestamp(), published boolean default false);
CREATE INDEX IF NOT EXISTS unsent ON transfers(created) WHERE NOT published;
CREATE TABLE IF NOT EXISTS reviews(
 id bigint generated always as identity primary key, title varchar(90) not null,
 author text not null, reviewer text, status text not null default 'open',
 check(author<>reviewer));
CREATE TABLE IF NOT EXISTS review_history(
 id bigint generated always as identity primary key,
 review_id bigint references reviews, actor text not null, status text not null);
