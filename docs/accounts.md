# Accounts: save and share investigations

Accounts are optional. Without them, Radar works exactly as before. Guests can explore, and **Copy link** still shares an analysis, because the URL already holds the variable, region and period.

With accounts, users sign in with **Google**, or with an **email and password, with no confirmation email**. They can then:
- save an analysis with a title;
- see their saved analyses at `/investigations`;
- share a short public link, `/i/<shareId>`, that anyone can open without signing in.

## What is stored

Each saved investigation holds only:
- its title;
- the variable, region and period;
- a random 10-character share id.

No measurements or statistics are stored. Opening a saved or shared investigation always recomputes the analysis from the current catalogue data.

## Setup (about 5 minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. **Turn off email confirmation.** In the dashboard, open **Authentication → Sign In / Providers → Email** and switch off **Confirm email**. Keep the Email provider enabled.
3. **Create the table.** In **SQL Editor**, run [`supabase/migrations/0001_investigations.sql`](../supabase/migrations/0001_investigations.sql).
4. **Copy the keys.** In **Project Settings → API**, copy:
   - the **Project URL** into `SUPABASE_URL`;
   - the **publishable key** (or the legacy **anon** key) into `SUPABASE_PUBLISHABLE_KEY`.

   Put both in `.env.local`, and in the Vercel project's environment variables for deployment. **Never use the `service_role` / secret key here.**
5. Restart `npm run dev`. A **Sign in** button appears in the header.

### Google sign-in (optional)

The app code is already in place: a **Continue with Google** button on `/sign-in` and the return route `/auth/callback`. Supabase handles the OAuth flow (PKCE). The Google client ID and secret are stored **only in Supabase**, never in Radar's env.

1. **Google Cloud Console → APIs & Services → Credentials.** Create an **OAuth client ID** of type **Web application**.
   - **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`. This is Supabase's callback, not Radar's.
   - **OAuth consent screen:** set the app name, support email and the authorised domain. Until the app is published, only listed test users can sign in.
2. **Supabase → Authentication → Sign In / Providers → Google.** Enable it and paste the client ID and secret.
3. **Supabase → Authentication → URL Configuration:**
   - **Site URL:** your production URL, e.g. `https://radar.example.com`.
   - **Redirect URLs:** add every place Radar runs:
     - `http://localhost:3000/auth/callback`
     - `https://<your-domain>/auth/callback`
     - `https://*-<team>.vercel.app/auth/callback` (for preview deploys, optional)

     If a URL is missing, Supabase silently sends users to the Site URL instead.
4. **Production:** set `SITE_URL` to the public URL in Vercel. Locally, leave it empty.

**Identity linking: a known risk.** Supabase automatically links sign-ins that share an email address to one user. Because **Confirm email** is off, a password sign-up counts as a confirmed email, so this is possible:
1. A stranger signs up with a password using someone else's Gmail address.
2. The real owner later signs in with Google and lands in the **same** account.
3. The stranger's password still opens it, and they can see that person's saved investigations.

The data at risk is small: titles and variable, region and period choices, with no measurements. The risk still exists. To close it:
- turn **Confirm email** back on; or
- offer Google only, by disabling the Email provider.

## Security model

- **Database access:** the table has row-level security. Signed-in users can read, create, rename and delete **only their own** rows.
- **Share links:** they are read through `get_shared_investigation(share_id)`. This function returns a single row by its unguessable id. It returns no owner information and cannot list or enumerate rows.
- **Server-only access:** all Supabase calls run on the server, in server actions and server components. The browser never receives the Supabase URL or key. `proxy.ts` refreshes the session cookie on each navigation.
- **Input checks:** saved state is checked against the catalogue (known variable, analysable region, period inside the valid record). The title is limited to 120 characters, and each user can keep up to 100 investigations.
- **Sign-in errors:** a failed sign-in always shows the same message, so it doesn't reveal which emails have accounts. Supabase's own auth rate limits apply.
- **No email verification (accepted trade-off):** anyone can register an address they don't own. With Google sign-in also enabled, that pre-registered account can be linked to the real owner's Google login (see *Identity linking* above).
