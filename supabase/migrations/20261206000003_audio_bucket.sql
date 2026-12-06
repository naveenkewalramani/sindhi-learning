-- Public `audio` bucket for pronunciation clips (spec §1: Storage, public audio bucket).
--
-- Public = anyone can read a clip by URL, which lets the browser and CDN cache it
-- without auth. Clips are course content, not learner data, so this is safe.
--
-- No storage.objects policies are added for anon/authenticated, so only the
-- service role (the tools/tts pipeline) can upload, replace or delete clips.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'audio',
  'audio',
  true,
  1048576, -- 1 MB: a word or short sentence is a few KB
  array['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
