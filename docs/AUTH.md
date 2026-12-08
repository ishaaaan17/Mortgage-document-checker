# Local email and password authentication

1. Use Node.js 24 and a local Supabase instance with email/password sign-in enabled. Apply both SQL migrations in timestamp order to that instance. The second migration lets a signed-in user retrieve their own display name and role for the top bar.
2. From the repository root, copy `.env.example` to `.env.local`. Fill in `NEXT_PUBLIC_SUPABASE_URL` (normally `http://127.0.0.1:54321`), `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` using values from your local Supabase instance. The service-role key is used only by the seed script. Authentication does not require an Anthropic key.
3. Run `npm run seed:users`. The script creates confirmed demo accounts and assigns their profile roles. Rerunning restores the demo password and roles for accounts it created. It accepts only a loopback Supabase URL.
4. Run `npm run dev` and open `http://localhost:3000`. Sign in with either account below and the shared local demo password `Mortgage-Demo-Only!42`.

| Demo email | Top bar name | Role |
| --- | --- | --- |
| reviewer@example.com | Demo Reviewer | reviewer |
| applicant@example.com | Demo Applicant | applicant |

Sign out, then revisit `/`. The app should return you to `/login`. Sign in as the other user to verify the top bar changes. Keep `.env.local` on your machine.
