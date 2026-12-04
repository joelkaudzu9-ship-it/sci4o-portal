# SCI4O Connect — KUHeS Science for All

SCI4O Connect is the membership portal for the KUHeS branch of Science for All. It is built with Next.js App Router, React, TypeScript, Tailwind CSS and Supabase.

## Existing capabilities

- Public information and member registration
- Supabase email/password authentication and verification callback
- Member dashboard and profile management, including profile photographs
- Annual membership applications and payment-proof submissions
- Digital membership card with QR code and export tools
- Membership history
- Admin member directory and member records
- Admin payment verification and payment-account configuration
- Annual membership term configuration
- Event management, QR attendance scanning and attendance export

## Local development

1. Install Node.js (use a current LTS release).
2. Install dependencies: `npm ci`
3. Copy `.env.example` to `.env.local` and enter the Supabase project URL and publishable key.
4. Start the development server: `npm run dev`
5. Open `http://localhost:3000`.

## Validation commands

- `npm run lint` — ESLint checks
- `npm run build` — production build

## Project structure

- `app/` — App Router pages, layouts, loading UI and route handlers
- `components/` — shared application UI (notifications and navigation controls)
- `lib/supabase/` — browser and server Supabase clients
- `public/` — brand and static assets

## UI conventions

- Keep mobile layouts touch-friendly and avoid horizontal page overflow.
- Use the shared toast provider for user-visible action feedback.
- Use route-level `loading.tsx` skeletons for navigation and data transitions.
- Use the shared `BackButton` for history-aware navigation with a safe route fallback.
- Keep visual depth subtle: clear surfaces, restrained shadows, glass effects and consistent focus states.

## Database note

The application expects the existing Supabase schema, policies and RPC functions used by the source code. Keep database migrations and RLS policies versioned alongside the application when available. Do not expose a Supabase service-role key in browser environment variables.
