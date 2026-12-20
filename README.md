# Streams of Joy Owerri Media Hub

A multiple-page static web application built for the Streams of Joy Owerri media team to seamlessly manage service archives, stream resources, and export weekly bulletins.

## 🚀 Live Demo
The project is optimized for instant deployment via Vercel.
* **URL:** [Insert your Vercel deployment link here]

## ✨ Key Features
* **Service Archive:** A fully searchable, filterable grid layout displaying past church services and sermon media.
* **Bulletin Export:** Built-in tool to instantly generate and print a cleanly formatted A5 PDF church bulletin including the complete order of service.
* **Database Flexibility:** Supports both local browser `localStorage` and remote database syncing.

## 📂 Project Layout
```text
church-media-hub/
├── assets/              # Images, ministry graphics, and media assets
├── css/                 # Stylesheets
│   ├── main.css         # Global variables, typography, and core layouts
│   └── landing.css      # Isolated styles designed specifically for the landing page
├── js/                  # Application runtime scripts
│   ├── app.js           # Core UI logic and PDF bulletin generation
│   └── data.js          # Media records, settings, and database toggle
├── index.html           # Website home dashboard
├── about.html           # Ministry vision and information page
├── archive.html         # Complete sermon and video database index
├── contact.html         # Church location and contact info
├── give.html            # Tithing and donation portal
├── login.html           # Media administrator portal login
└── vercel.json          # Modern Vercel deployment configuration
```

## 🛠️ Database Setup (Supabase Integration)
By default, the application runs entirely inside local browser storage. To hook up your live backend:
1. Open `js/data.js` and toggle `USE_SUPABASE = true`.
2. Input your custom Supabase Project URL and Anonymous Key variables.
3. Execute the following queries inside your **Supabase SQL Editor** to construct the required tables:

```sql
CREATE TABLE service_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    person TEXT,
    duration_minutes INTEGER NOT NULL,
    order_index INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE sermons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    speaker TEXT NOT NULL,
    date DATE NOT NULL,
    series TEXT,
    duration_minutes INTEGER,
    tags TEXT[],
    scripture TEXT,
    media_url TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## ⚙️ Deployment Notes
* **File System Routing:** The provided `vercel.json` removes ugly `.html` extensions from your web browser path for a polished presentation layer.
* **Linux Compatibility:** All asset extensions, references, and folder links are explicitly lowercase to strictly enforce compatibility with modern cloud hosting platforms.

## 🔔 Go-live push notifications

The home page and scheduled notifier share `api/youtube.js`'s `getLiveStream()` function, which uses the same YouTube Data API `eventType=live` channel query as the LIVE NOW banner. Supabase Cron calls `/api/check-live` once per minute, so the schedule works on Vercel Hobby. Subscription records and the last live state are stored in Supabase.

1. Install the server dependency with `npm install` and deploy the resulting `package-lock.json`.
2. Set these Vercel environment variables for Production (and Preview if needed):
   - `YOUTUBE_API_KEY`: YouTube Data API v3 key already used by `/api/youtube`.
   - `SUPABASE_URL`: project URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase service role key. Keep it server-side; never use it in browser code.
   - `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: generate a pair with `npx web-push generate-vapid-keys`. Store both output values as environment variables and never commit them.
   - `VAPID_SUBJECT`: `mailto:churchadmin@streamsofjoy.org` (or an HTTPS contact URL).
   - `CRON_SECRET`: a long random secret; Vercel sends it as the bearer token to scheduled functions. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `PUSH_TEST_SECRET`: a separate long random secret, generated the same way, for the manual test endpoint.
3. Run this SQL once in the Supabase SQL editor:

```sql
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists public.live_state (
  id integer primary key check (id = 1),
  is_live boolean not null default false,
  video_id text,
  checked_at timestamptz not null default now()
);
insert into public.live_state (id, is_live) values (1, false) on conflict (id) do nothing;
create or replace function public.record_live_check(p_is_live boolean, p_video_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare previous_live boolean;
begin
  insert into public.live_state (id, is_live, video_id, checked_at)
    values (1, false, null, now()) on conflict (id) do nothing;
  select is_live into previous_live from public.live_state where id = 1 for update;
  update public.live_state set is_live = p_is_live, video_id = p_video_id, checked_at = now() where id = 1;
  return p_is_live and not previous_live;
end;
$$;
revoke all on function public.record_live_check(boolean, text) from public, anon, authenticated;
grant execute on function public.record_live_check(boolean, text) to service_role;
alter table public.push_subscriptions enable row level security;
alter table public.live_state enable row level security;
```

4. Configure the minute scheduler in Supabase. In the Supabase Dashboard, enable the `pg_cron` and `pg_net` database extensions if they are not already enabled. Keep the Vercel `CRON_SECRET` value private and store it in Supabase Vault with the production URL for `/api/check-live` (replace the placeholders below). Run these statements once in the SQL editor.

```sql
select vault.create_secret('https://YOUR_PRODUCTION_DOMAIN/api/check-live', 'live_check_url');
select vault.create_secret('YOUR_VERCEL_CRON_SECRET', 'live_check_secret');

select cron.schedule(
  'streams-of-joy-live-check',
  '* * * * *',
  $$
    select net.http_get(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'live_check_url'),
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'live_check_secret')
      ),
      timeout_milliseconds := 10000
    );
  $$
);
```

Check that the job is active with `select jobname, schedule, active from cron.job where jobname = 'streams-of-joy-live-check';`. Review recent calls in `net._http_response` and job runs in `cron.job_run_details`.

The functions use the service role key on the server. The database function serializes live checks so overlapping cron runs produce one transition. Expired or invalid push endpoints (HTTP 404/410) are deleted automatically. Keep the site on HTTPS; web push and service workers require a secure origin. On iPhone/iPad Safari, add the site to the Home Screen, open the installed app, then enable notifications.

To send yourself a test, subscribe on the deployed HTTPS site, then in browser devtools run `await (await navigator.serviceWorker.ready).pushManager.getSubscription().then(s => s.toJSON())` and copy the `endpoint` from the result. POST it to `/api/test-push` with `Authorization: Bearer <PUSH_TEST_SECRET>` and JSON body `{"endpoint":"<copied endpoint>"}`. For example, from PowerShell:

```powershell
$subscriptionEndpoint = '<endpoint copied from your browser>'
$testSecret = '<PUSH_TEST_SECRET>'
Invoke-RestMethod -Method Post -Uri 'https://YOUR_SITE/api/test-push' -Headers @{ Authorization = "Bearer $testSecret" } -ContentType 'application/json' -Body (@{ endpoint = $subscriptionEndpoint } | ConvertTo-Json)
```

Sunday calendar entries are configured in `api/calendar.js` under `SERVICES` (currently 7:00 AM, 8:45 AM, and 10:00 AM Africa/Lagos time, each recurring weekly for 90 minutes).
