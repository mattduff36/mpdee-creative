-- Additive migration. Apply before enabling invitation-only film requests.
create table creator_film (
 owner_id text primary key references creator_user(id) on delete cascade,
 job uuid unique not null,
 state text not null default 'eligible' check(state in ('eligible','queued','working','held','ready','withdrawn')),
 subject text check(subject in ('canal','car','wind','original')),
 idea text,
 check ((subject is not distinct from 'original')=(idea is not null)),
 check (idea is null or char_length(idea) between 12 and 300),
 requested timestamptz,
 review_optin text check (review_optin='ai-v1'),
 credits text check (credits is null or char_length(credits) between 1 and 1800),
 check ((state='ready')=(credits is not null)),
 digest text,
 movie bytea,
 reads integer not null default 0 check(reads between 0 and 96),
 check ((state='ready')=(movie is not null)),
 check (movie is null or (octet_length(movie) between 256 and 33554432 and
   digest is not null and digest=encode(sha256(movie),'hex'))),
 check ((state in ('eligible','withdrawn'))=(subject is null))
);
revoke all on creator_film from public;
