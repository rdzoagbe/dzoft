-- The private video direction kept with its quote (23 Dec 2026, Roland's request).
-- Owner-only: clients read quotes through portal_data / my_* functions, which list their fields and do not include it.
alter table public.quotes add column if not exists video_direction text;
alter table public.quotes drop constraint if exists quotes_video_direction_length;
alter table public.quotes add constraint quotes_video_direction_length
  check (video_direction is null or char_length(video_direction) between 1 and 8000);
comment on column public.quotes.video_direction is 'Private video direction, written by the owner. Never returned to the client.';
