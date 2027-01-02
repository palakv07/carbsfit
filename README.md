# CarbsFit

**Nutrition, Meal Planning, AI Food Scanning & Fitness Companion**

CarbsFit is a mobile-first React 19 + TypeScript + TanStack Start + Supabase Progressive Web App (PWA) deployed on Vercel and packaged for Android via **PWABuilder** (Trusted Web Activity / TWA) — no Android Studio or local SDK required.

- **Live Deployment**: https://carbsfit.vercel.app/
- **Android Package ID**: `com.palakv07.carbsfit`

---

## Features

- **Daily Nutrition Dashboard**: Circular calorie progress ring, remaining/consumed calories, protein/fat/carbohydrate macro progress cards, hydration tracker, quick navigation shortcuts, and fitness summary.
- **Food Diary & Meal Planning**: Curated balanced recipes (breakfast, lunch, dinner, snacks) stored in Supabase with ingredients, cooking steps, dietary tags, serving size adjustments, and one-tap logging into today's diary. Full add, edit, and delete support on logged meals.
- **AI Food Scanner**: Camera/gallery photo capture with client-side validation and compression, editable macro verification **before** saving, healthier swap suggestions, duplicate submission protection, and manual food logging fallback when AI is unavailable.
- **Personalized AI Workout Generator**: Tailored daily workouts grounded in your profile and logged meals, wall-clock background-safe exercise timers, rest timer, pause/resume, exercise completion history, and explicit calorie-burn estimate disclaimers.
- **AI Coach (Zara)**: Persistent user-scoped chat with timestamps, retry on failure, clear/delete conversation, and clear non-medical disclaimers.
- **Authentication & Onboarding**: Email/password registration with email-verification pending flow, resend verification email, login, forgot/reset password, Google OAuth, 7-step prepopulated onboarding with safe calorie floors, and full Edit Profile screen.
- **Progressive Web App (PWA)**: Installable standalone manifest, custom CarbsFit app icons (including maskable), privacy-first service worker, offline fallback screen, online/reconnecting status banner, and update prompt.
- **Gamification (Secondary)**: Daily quests, weekly achievements, streaks, badges, and an immutable, transaction-safe PostgreSQL `xp_ledger` RPC.
- **Progress & Trends**: Weight check-in log (kg/lbs), weekly calorie/hydration/workout charts, and summary metrics powered by real user data.

---

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, TanStack Router, TanStack Query, Tailwind CSS 4, Recharts, Lucide Icons, Sonner
- **Backend / SSR**: TanStack Start, Nitro, Zod validation, REST `/api/*` endpoints
- **Database & Auth**: Supabase PostgreSQL (RLS on every user-owned table), Supabase Auth (email/password + Google OAuth)
- **PWA / Android**: Web App Manifest, Service Worker, PWABuilder (Android Trusted Web Activity)
- **Deployment**: Vercel (`https://carbsfit.vercel.app/`)

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

| Variable | Scope | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Client | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client | Supabase anon/publishable key |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Server | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Required solely for `POST /api/account/delete` |
| `AI_API_KEY` | Server only | OpenAI-compatible API key (`OPENAI_API_KEY` / `GEMINI_API_KEY` also read) |
| `AI_GATEWAY_URL` | Server optional | Defaults to `https://api.openai.com/v1/chat/completions` |
| `AI_MODEL` | Server optional | Defaults to `gpt-4o-mini` |
| `ALLOWED_ORIGINS` | Server optional | Comma-separated extra CORS origins |

---

## Supabase Setup & Migrations

Apply migrations in order via Supabase CLI or SQL Editor:

1. `supabase/migrations/20260514140955_e1ae3034-c8a5-442a-93c9-70ffc4ee2654.sql`
2. `supabase/migrations/20260514141024_ef57e89f-4ced-427a-aad5-44732d6caf77.sql`
3. `supabase/migrations/20261226000000_user_data_rls.sql`
4. `supabase/migrations/20270102000000_refactor_schema.sql`

### Supabase Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**, add:
- `https://carbsfit.vercel.app/auth/callback`
- `https://carbsfit.vercel.app/reset-password`
- `http://localhost:5173/auth/callback`

---

## Local Development (Windows PowerShell)

```powershell
cd carbsfit
npm install
Copy-Item .env.example .env
npm run dev
```

Verify types, lint, and production build:

```powershell
npm run typecheck
npm run lint
npm run build
```

---

## PWA & Service Worker Architecture

- **Manifest**: `public/manifest.webmanifest` (`display: standalone`, `orientation: portrait`, `theme_color: #B9A2FA`, `background_color: #F7F6FA`, `start_url: /?source=pwa`, `scope: /`).
- **Icons**: `public/icons/icon-192.png`, `icon-512.png`, `maskable-192.png`, `maskable-512.png`, `apple-touch-icon.png`.
- **Service Worker (`public/sw.js`)**:
  - Precaches `/offline.html`, manifest, and app icons.
  - Stale-while-revalidate caching for `/assets/*`, `/icons/*`, `/images/meals/*`, and public Google Fonts.
  - Network-first for HTML navigations with `/offline.html` fallback.
  - **Never caches** Supabase auth/API (`*.supabase.co`), `/api/*`, `/_serverFn/*`, `/auth/*`, or private user data/photos.
- **Vercel Headers (`vercel.json`)**: Serves `/sw.js` with `no-cache`, `/manifest.webmanifest` as `application/manifest+json`, and `/.well-known/assetlinks.json` as `application/json`.

---

## Android Packaging with PWABuilder (No Android Studio Needed)

1. Push your branch to GitHub and deploy to `https://carbsfit.vercel.app/` on Vercel.
2. Confirm these public URLs load with HTTP 200:
   - `https://carbsfit.vercel.app/manifest.webmanifest`
   - `https://carbsfit.vercel.app/sw.js`
   - `https://carbsfit.vercel.app/offline.html`
   - `https://carbsfit.vercel.app/icons/icon-512.png`
3. Open https://www.pwabuilder.com/ in your browser.
4. Enter `https://carbsfit.vercel.app/` and click **Start**.
5. Verify the Manifest, Service Worker, and Security/HTTPS checks pass.
6. Click **Package for stores → Android → Generate Package**:
   - **Package ID**: `com.palakv07.carbsfit`
   - **App name**: `CarbsFit`
   - **Short name**: `CarbsFit`
   - **Start URL**: `/?source=pwa`
   - **Display mode**: `Standalone`
   - **Theme color**: `#B9A2FA`
   - **Background color**: `#F7F6FA`
   - **Signing key**: Create a new signing key in PWABuilder (download & store `signing.keystore` and passwords safely!).
7. Download the generated ZIP — it contains:
   - Signed `.aab` (for Google Play)
   - Signed `.apk` (for direct Android install/testing)
   - `assetlinks.json` (containing your **real** SHA-256 signing fingerprint)
8. Copy the real `assetlinks.json` into:
   ```
   public/.well-known/assetlinks.json
   ```
   Commit, push, and redeploy Vercel so it is accessible at:
   ```
   https://carbsfit.vercel.app/.well-known/assetlinks.json
   ```
   *(This removes the Chrome address bar inside the TWA so CarbsFit runs full-screen like a native app.)*

### Direct Android APK Install (Testing)

1. Transfer the generated `.apk` from the PWABuilder ZIP to your Android phone.
2. Open it and allow "Install unknown apps" for your browser/file manager if prompted.
3. Launch CarbsFit and verify login, Google OAuth redirect, meal scanning camera access, offline screen, and standalone status bar.

### Google Play Store AAB Submission

1. Create a Google Play Console developer account.
2. Create a new app (`CarbsFit`) and complete the privacy policy, data safety form, and store listing screenshots.
3. Upload the signed `.aab` from PWABuilder to **Internal Testing** first.
4. After Play App Signing activates, copy the **App signing key certificate SHA-256 fingerprint** from Play Console → **Setup → App integrity** and add it to `public/.well-known/assetlinks.json` (alongside your upload key fingerprint if testing the direct APK).
5. Redeploy Vercel, verify on your test device, then promote to Production.
