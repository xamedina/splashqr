-- Limit the public logo bucket to small images.
-- Before this, any signed-in user could upload a file of any type or size into their folder,
-- and the bucket serves everything publicly. Logos already uploaded stay as they are.
update storage.buckets
set file_size_limit = 2097152, -- 2 MB
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'logos';
