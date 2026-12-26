-- Upgrade only databases that already have creator_film. Existing rows stay null.
alter table creator_film add column if not exists review_optin text check (review_optin='ai-v1');
