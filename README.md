# Inkling

A Notion-style notes app with two AI features, built end to end: auth, per-user data under
row-level security, image storage, autosave, and an AI layer that is quota-limited, streamed,
retrieval-backed and safe by construction.

**Live demo: https://inkling-liard-two.vercel.app** — click **Try the demo**. No sign-up; you get a
private workspace with sample notes.

**Source: https://github.com/codewithsupra/inkling**

![The Inkling editor with the sidebar and a sample page](docs/screenshots/workspace.png)

## What it does

**An editor you'd actually use**

- Text, three heading levels, bulleted lists and images; type `/` for the block menu.
- Drag blocks to reorder (keyboard accessible).
- Autosave 800 ms after you stop typing, with a visible save state and retry. It flushes when you
  close the tab.
- Per-user pages in a sidebar, light and dark themes, a cover image per page.
- Email sign-up and sign-in, or a one-click anonymous demo workspace.

**Ask your workspace** (`Cmd/Ctrl+K`). Chat across all of your pages. Answers cite their sources;
clicking a source opens the page and highlights the block it came from.

![Asking a question and getting a cited answer](docs/screenshots/ask.png)

**Writing assistant** (`/` then "Ask AI"). Continue, summarize, improve or turn text into a list.
The result streams into a draft card. Nothing touches your page until you press Accept.

| Choose an action                                           | Review the draft                                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![The AI action menu](docs/screenshots/assistant-menu.png) | ![A streamed draft with Accept, Retry and Discard](docs/screenshots/assistant-draft.png) |

## Stack

React 19, Vite, TypeScript, Tailwind v4, dnd-kit, React Router · Supabase (Auth, Postgres with
RLS, Storage, pgvector, Edge Functions) · Google Gemini API · Vitest · Vercel.

## Architecture

```
Browser (React)                      Supabase
 ┌───────────────┐   JWT + SSE   ┌──────────────────────────┐
 │ Ask panel     │──────────────▶│ ai-ask    ─┐              │
 │ Assist draft  │◀──────────────│ ai-assist ─┤ guard:       │──▶ Gemini
 └───────┬───────┘  delta/       │            │ JWT, consent,│    (streamCompletion)
         │ autosave citations/   │            │ quota, global│
         ▼          done/error   │            │ budget, caps │
   pages (RLS) ──trigger──────▶  │ index-page ─┘ gte-small    │
                                 │   ▼ embeddings (in-DB model)│
                                 │ page_chunks (pgvector, RLS) │
                                 └──────────────────────────┘
```

**Ask.** The question is embedded with `gte-small` inside the Edge Function, then `match_chunks`
(running as the caller, so RLS applies) returns the nearest chunks. Chunks under a similarity floor
are dropped, and the rest go to the model as numbered excerpts inside per-request delimiters. The
answer streams back, followed by a `citations` event (page, title, block ids). If nothing relevant is
retrieved the model is never called.

**Indexing.** A database trigger on `pages` calls `index-page` through `pg_net`, asynchronously, so
saving never waits for it. The function re-chunks the page under its headings, hashes each chunk and
embeds only the new or changed ones. A per-page lock plus a content digest check make concurrent
autosave bursts safe: a stale run notices the page changed and retries.

**Writing assistant.** The focused block plus up to five blocks of context stream into a draft that
lives outside page state. Accept parses plain text into blocks and applies them in one state update,
so autosave sees a single change and typing is never raced.

**Demo mode.** "Try the demo" signs the visitor in with Supabase anonymous auth. Each visitor gets
their own throwaway user, seeded with four sample pages, so visitors never see each other's data and
each has their own AI quota. There is no shared password anywhere.

## Trade-offs

| Decision         | Chosen                                                 | Why / alternative                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Embeddings       | Supabase `gte-small` in the Edge Function              | No extra vendor or cost, and page text never leaves Supabase for indexing. Hosted embeddings are better quality; the step sits behind one function.                                                                                     |
| Indexing trigger | DB trigger + content-hash diff                         | Server-driven, survives closed tabs. Fires on every autosave, made cheap by the diff. A dirty flag and batch job is the next step if volume grows.                                                                                      |
| Assistant output | Draft card, then Accept                                | Streaming straight into the block races with autosave and typing.                                                                                                                                                                       |
| Provider         | Gemini behind one `streamCompletion` interface         | Swapping vendors is one adapter. The free tier is fine for development; a public deployment should use a paid key with a spending cap.                                                                                                  |
| Retrieval filter | Similarity floor of 0.75, explicit owner filter in SQL | `gte-small` scores even unrelated text near 0.7. The floor comes from `npm run check:retrieval` (lowest correct hit 0.789, unanswerable question 0.712). The owner filter keeps recall from collapsing when many users share the index. |
| Demo accounts    | Anonymous auth per visitor                             | A shared login would mean shared data and a shared quota.                                                                                                                                                                               |

## Security model

- **No keys in the browser.** The model key is a Supabase secret; the built bundle contains only the
  public anon key.
- **Identity from the JWT**, never the request body. `pages`, `ai_settings` and `page_chunks` use RLS.
  Users can only _read_ `page_chunks`; only `index-page` writes them, so nobody can plant rows that
  point at another user's page. `match_chunks` is `security invoker`, so retrieval cannot return
  another user's text.
- **Quotas in Postgres.** `consume_quota` is atomic (per-user advisory lock): daily and per-minute
  limits per user plus a global daily budget, all editable in the `ai_limits` table. Over quota returns
  HTTP 429 with the remaining count and reset time.
- **Input caps before quota.** Oversized or malformed fields (including non-string values) are
  rejected before any quota is spent or any model is called.
- **Prompt injection.** Page text is wrapped in per-request random tags, look-alike tags inside content
  are neutralised, the system prompt says to ignore instructions in data, and the model has no tools.
  Output is rendered as plain text, never HTML.
- **Consent.** AI stays off until the user accepts a notice saying what is sent to Gemini.
- **Usage log** stores request kind, token counts, latency and outcome, never page content.
- **Bring your own key** (optional): kept in `sessionStorage` for the tab, sent only as a header to
  these functions, and used instead of the server key. It never falls back to the server key.

## Project layout

```
src/
  Page/ Node/        editor: page, blocks, slash menu, drag handles
  state/ api/        page state, autosave, Supabase data access
  auth/ demo/        sign-in, anonymous demo, sample content
  ai/                streaming client, consent, block parser, draft application
  Ask/               chat panel, citations, scroll-to-block
supabase/
  functions/         ai-assist, ai-ask, index-page, and _shared (chunker, prompts, guard, provider)
  migrations/        schema, RLS, quota, pgvector, indexing
  tests/             SQL tests (run in the SQL editor)
scripts/             retrieval quality check
docs/superpowers/    design doc and implementation plan
```

## Run it yourself

1. `npm install`, copy `.env.example` to `.env`, fill in your Supabase URL and anon key, `npm run dev`.
2. In the Supabase SQL editor, run the files in `supabase/migrations/` in this order:
   `20261214_pages_rls`, `20261214_page_assets_storage`, `20261215_ai_quota`, `20261215_page_chunks`,
   `20261215_index_page_apply`, `20261215_fix_snapshot_json` (only if your `pages.nodes` column is `json`
   rather than `jsonb`). Then fill in the two placeholders in `20261215_pages_index_webhook.sql`
   (project ref and webhook secret) and run it.
3. Turn on **Allow anonymous sign-ins** (Authentication, Sign In / Providers) for the demo button.
   Set the Site URL and Redirect URLs (`https://your-site/**`, `http://localhost:5173/**`) so sign-up
   emails link back to the right place.
4. Set the function secrets:
   ```
   supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=... \
     ALLOWED_ORIGINS=http://localhost:5173,https://your-site INDEX_WEBHOOK_SECRET=...
   ```
   Model ids change; list what your key can use with the `models` endpoint and pick a current
   Flash-Lite-class one.
5. Deploy: `supabase functions deploy ai-assist ai-ask` and
   `supabase functions deploy index-page --no-verify-jwt`.
6. Index any existing pages once by calling `index-page` with `{"type":"UPDATE","record":{"id":<page id>}}`
   and the `x-webhook-secret` header.
7. Deploy the site: set `VITE_SUPABASE_URL` and `VITE_SUPABASE_API_KEY` in your host's environment
   variables. `vercel.json` already contains the build command and the single-page-app redirect.

## Tests

- `npm test` — unit tests for the chunker, chunk diffing, prompt assembly, citation parsing, the
  output-to-blocks parser, draft application, the SSE client, error messages, scroll-to-block, the
  key store, the demo content, and a focused-block rendering regression.
- `npm run check:retrieval` — embeds fixture pages with the production model and checks that the
  expected chunk is in the top 3 for each question (downloads the model on first run).
- `supabase/tests/*.sql` — quota logic and retrieval isolation between users. Run them in the SQL
  editor after the migrations; each rolls back and ends with `ok`.

## Known limits and next steps

- Demo visitors' anonymous accounts are not purged. Their data becomes unreachable when they leave but
  stays in the database; a scheduled cleanup is the obvious next step.
- Demo sign-ups are open. The global daily cap bounds cost; a CAPTCHA would bound abuse.
- Chat history is per session. A natural extension: an MCP server reusing this backend.
- The "Indexing…" indicator can't tell which pages contain text, so an image-only workspace shows it
  for up to a minute.
- A citation to a block that was deleted since indexing opens the page without highlighting.
- Several minor review findings are deferred (stale-request guards in `useAssist`, constant-time secret
  comparison and a paginated backfill in `index-page`, a few error-message mappings).
