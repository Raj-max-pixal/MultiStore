-- MultiStore schema. Safe to run more than once.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (length(display_name) between 1 and 60),
  bio text not null default '' check (length(bio) <= 500),
  website text not null default '',
  role text not null default 'user' check (role in ('user','admin')),
  verified boolean not null default false,
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create table if not exists rate_limits (
  key text primary key, count int not null, reset_at timestamptz not null
);
create table if not exists categories (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,30}$'),
  name text not null, icon text not null, position int not null default 100
);
insert into categories (slug,name,icon,position) values
 ('apps','Apps','📱',1),('games','Games','🎮',2),('websites','Websites','🌐',3),('books','Books','📚',4),
 ('videos','Videos','🎬',5),('software','Software','💻',6),('ai-tools','AI Tools','🤖',7),
 ('education','Education','🎓',8),('resources','Resources','🎨',9),('other','Other','📦',10)
on conflict do nothing;
create table if not exists uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('image','file')),
  storage_key text not null unique,
  filename text not null,
  size bigint not null check (size > 0),
  content_type text not null default 'application/octet-stream',
  sha256 text,
  ready boolean not null default false,
  created_at timestamptz not null default now()
);
create or replace function ms_search(name text, summary text, description text, tags text[])
returns tsvector language sql immutable as $$
  select setweight(to_tsvector('simple', name),'A') || setweight(to_tsvector('simple', array_to_string(tags,' ')),'B')
      || setweight(to_tsvector('simple', summary),'B') || setweight(to_tsvector('simple', description),'C')
$$;
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  slug text not null unique,
  category text not null references categories(slug),
  name text not null check (length(name) between 2 and 80),
  summary text not null check (length(summary) between 10 and 160),
  description text not null check (length(description) between 20 and 8000),
  tags text[] not null default '{}',
  platforms text[] not null default '{}',
  developer text not null default '',
  requirements text not null default '',
  release_date date,
  website_url text not null default '',
  demo_url text not null default '',
  video_url text not null default '',
  icon_id uuid references uploads on delete set null,
  thumbnail_id uuid references uploads on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','unpublished')),
  moderation_note text not null default '',
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (ms_search(name,summary,description,tags)) stored
);
create index if not exists products_search_idx on products using gin(search);
create index if not exists products_list_idx on products(status, category, created_at desc);
create index if not exists products_owner_idx on products(owner_id);
create table if not exists product_media (
  product_id uuid not null references products on delete cascade,
  upload_id uuid not null references uploads on delete cascade,
  position int not null default 0,
  primary key (product_id, upload_id)
);
create table if not exists product_versions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  version text not null check (length(version) between 1 and 30),
  changelog text not null default '',
  upload_id uuid references uploads on delete set null,
  external_url text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  unique (product_id, version)
);
create table if not exists product_likes (
  user_id uuid references users on delete cascade, product_id uuid references products on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, product_id));
create table if not exists bookmarks (
  user_id uuid references users on delete cascade, product_id uuid references products on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, product_id));
create table if not exists reviews (
  user_id uuid references users on delete cascade, product_id uuid references products on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (length(body) <= 2000),
  reply text not null default '' check (length(reply) <= 1000),
  created_at timestamptz not null default now(), primary key (user_id, product_id));
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  product_id uuid not null references products on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now());
create index if not exists comments_product_idx on comments(product_id, created_at);
create table if not exists follows (
  follower_id uuid references users on delete cascade, publisher_id uuid references users on delete cascade,
  created_at timestamptz not null default now(), primary key (follower_id, publisher_id),
  check (follower_id <> publisher_id));
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  message text not null, href text not null default '/', read boolean not null default false,
  created_at timestamptz not null default now());
create index if not exists notifications_user_idx on notifications(user_id, created_at desc);
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  user_id uuid not null references users on delete cascade,
  reason text not null check (reason in ('copyright','malware','spam','inappropriate','other')),
  details text not null default '' check (length(details) <= 1000),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now(),
  unique (product_id, user_id));
-- One row per visitor per product per day, so counts are hard to inflate.
create table if not exists product_views (
  product_id uuid references products on delete cascade, visitor text not null,
  day date not null default current_date, primary key (product_id, visitor, day));
create table if not exists download_events (
  product_id uuid references products on delete cascade, visitor text not null,
  day date not null default current_date, primary key (product_id, visitor, day));
create table if not exists moderation_logs (
  id bigserial primary key,
  admin_id uuid references users on delete set null,
  action text not null, target text not null, note text not null default '',
  created_at timestamptz not null default now());
alter table users add column if not exists google_sub text unique;
