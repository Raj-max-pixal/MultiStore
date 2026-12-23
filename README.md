# MultiStore

**Everything Digital. One Marketplace.** A free publishing and discovery platform for apps, games, websites, books, videos, software, AI tools, courses and design resources.

## What works
- Accounts, publisher profiles, follow creators
- Six-step publishing with logo, thumbnail, screenshots, file upload or external link
- Search with filters and sorting (trending, rating, downloads)
- Product pages: version history, SHA-256 checksums, ratings, publisher replies, comments, likes, library, share, reports
- Creator dashboard with 14-day views, versions, unpublish and delete
- Notifications for releases, updates, reviews and follows
- Admin: review queue, version approval, reports, verify/suspend users, featured products, categories, audit log
- Installable to a phone home screen; dark mode

## Run locally
Needs Node 20.9+ and PostgreSQL 14+.

```bash
npm install
cp .env.example .env.local      # set DATABASE_URL
npm run db:setup
npm run dev                     # http://localhost:3000
npm run make-admin -- you@example.com   # after registering
```

## Deploy
1. **Database:** create a PostgreSQL database (Neon or Supabase have free tiers). Run `npm start` applies the schema on every boot.
2. **Files:** create a private S3-compatible bucket (Supabase Storage, Neon, Cloudflare R2). Set `STORAGE_DRIVER=s3` and the `S3_*` variables. Local storage is for development only.
3. **Bucket CORS:** allow `PUT` and `GET` from your site's address, with all headers.
4. **App:** import this repo into Vercel or Render, add the variables from `.env.example`, and set `SITE_URL` to the `https://` address (this also marks cookies secure).
5. Register on the live site, then run `npm run make-admin` against the live database.

Free tiers have their own limits; check them before inviting many users.

## Google sign-in (optional)
Create a Web OAuth client in Google Cloud with redirect URI `SITE_URL/api/auth/google/callback`, then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The button appears once both are set. When Google sign-in matches an existing email account, that account's password and sessions are removed, because email sign-up does not verify addresses.

## Settings
| Variable | Default | Meaning |
|---|---|---|
| `MODERATION` | `all` | New products, listing edits and new versions wait for approval. `off` publishes instantly. |
| `MAX_FILE_MB` | `50` | Largest upload |
| `USER_QUOTA_MB` | `500` | Total storage per user |

## Security notes
Passwords are hashed with scrypt; sessions are httpOnly cookies. Uploads are checked for extension, size and file signature, and are never executed. SVG and HTML uploads are refused. Sign-in, uploads, publishing and social actions are rate limited. Admins can only be created from the command line. Keep the app behind a host that sets `X-Forwarded-For` itself (Vercel and Render do).

## Not built yet
Email verification, password reset, malware scanning, personalised/AI discovery beyond simple category and follow matching, native mobile apps.
