# Inkling AI features: design

Status: draft, awaiting owner approval. Date: 2026-12-14.

## Intent

Inkling is a Notion-style editor (React 19, Vite, Supabase) that doubles as a
portfolio project. The owner is aiming for senior full-stack roles and wants a
reviewer, opening the project in an interview, to conclude: "this person can
ship an AI feature end to end and run it safely." _(Role target is the
brainstorm's assumption: product-focused full-stack with AI-engineering exposure.)_

Two features share one backend:

1. **Ask your workspace**: chat across all of a user's pages, answers cite their sources.
2. **Inline writing assistant**: `/ai` in the editor to continue, summarize, improve or reformat text.

## Goals

- Both features work end to end against the existing Supabase project (Auth, Postgres with RLS, Storage).
- One server-side AI layer (Supabase Edge Functions) that: verifies the caller, enforces per-user quotas, streams responses, logs usage, and keeps every provider key off the browser.
- Retrieval can never return another user's content.
- AI never changes the page without the user's explicit Accept.
- A reader can understand the architecture and its trade-offs from the README in five minutes.

## Non-goals

Real-time collaboration, an MCP server (a good later third feature that would
reuse this backend), image generation, fine-tuning, billing, persisted chat
history (v1 chat is per-session), a model picker in the UI.

## Anti-goals (failure even if it "works")

- A button that just calls a model with no backend discipline.
- A provider key, or any secret, in the browser bundle.
- One user able to run up unlimited cost.
- Streamed text overwriting what the user is typing, or landing in the page unconfirmed.
- Model output rendered as HTML (it is always plain text).
- A demo that breaks badly when the quota is spent or the provider is down.
- Sending a user's text to the provider without telling them first.

## Constraints (from the existing project)

- No server code exists today; all data access is browser to Supabase with RLS.
- `pages`: `id` bigint, `created_by` uuid, `slug`, `title`, `cover`, `nodes` jsonb (array of `{id, type, value}`), `created_at`. No `updated_at`.
- Autosave runs 800ms after the last edit and writes whole `nodes` arrays.
- Editor blocks are `contentEditable` divs driven by immer state; there is no undo today.
- UI must use the existing design tokens (light/dark, cobalt accent, Bricolage Grotesque + Geist) and motion rules.
- Page content is untrusted input to a model: a note can contain instructions.
- Free-tier facts (checked 2026-12-14, re-check at build time): Gemini free-tier limits are per Google project, not per user. Google's terms say unpaid-tier content may be used to improve its products and read by human reviewers, tell developers not to submit sensitive or personal information, and say only Paid Services may be offered to end users in the EEA, Switzerland or the UK. OpenRouter free variants: 20 requests/minute and 50/day under $10 of credit.

## Approaches considered

**Embeddings.** (a) Supabase's built-in `gte-small` model inside an Edge Function: no extra vendor, key or cost, 384 dimensions, modest quality. (b) A hosted embeddings API: better quality, extra vendor, key and cost. **Picked (a)** _(my call)_; the embedding step sits behind one function so (b) is a swap later.

**Indexing trigger.** (a) Client calls "index this page" after saving: simplest, but a closed tab skips it. (b) Database webhook on `pages` insert/update calls an Edge Function: server-driven, but fires on every autosave. (c) Dirty flag plus scheduled batch: robust, more moving parts. **Picked (b) with a content-hash diff** _(my call)_: unchanged chunks are skipped, so extra calls are cheap. The builder may move to (c) if webhook volume is a problem.

**Writing-assistant output.** (a) Stream tokens straight into the real block: feels live, but races with autosave and typing. (b) Stream into a temporary draft shown beside the block; Accept commits it as one state update. **Picked (b)** _(my call)_: the draft is never part of page state, so autosave and typing are unaffected, and Discard is free.

**Model provider.** The app will be public, so recruiters in the EEA, Switzerland or the UK may use it, and Google only allows Paid Services for those end users. (a) Gemini free tier: free, but not permitted for those users, content may be used by Google, and limits are shared. (b) OpenRouter `:free`: 20 requests/minute and 50/day total, unreliable for a public demo. (c) Gemini on a billing-enabled Google project with a Flash-Lite-class model, a hard budget cap and the app's own quotas: costs cents, covers all regions, and Paid Services data terms apply. (d) Bring-your-own-key as an optional extra. **Picked (c) as the default, with (d) as an optional setting** _(my call, from the owner's decision that recruiters will use the app)_; development and local testing can use the free key. All of it sits behind a thin provider interface; the model id lives in an environment variable and is confirmed in AI Studio at build time.

Embeddings stay inside Supabase (above), so the indexing pipeline, the highest-volume call, never sends page text to a third party. Only the user's explicit AI requests, and the excerpts retrieved for Ask, go to the model provider.

## Design

### Shared AI layer (Edge Functions)

- Functions: `ai-assist` (writing), `ai-ask` (workspace Q&A), `index-page` (embeddings).
- JWT verification on; the user's identity always comes from the token, never the request body.
- Quotas in Postgres: an `ai_usage` table and a `consume_quota(kind)` SQL function (security definer, atomic) returning allowed or denied plus the remaining count. Limits per user per day and a short burst limit; numbers are settings. Over quota returns HTTP 429 with remaining and reset time, and the UI shows "N AI requests left today".
- Usage log stores request kind, token counts, latency and outcome. It does not store page content.
- Responses stream over server-sent events: `delta`, `citations`, `done`, `error`. The client cancels with `AbortController`.
- A global daily budget guard, because the provider quota is shared by all users: a counter that refuses new AI requests (with a clear "AI capacity for today is used up" message) before the provider has to return a rate-limit error. Provider rate-limit responses (429) are retried with backoff once, then reported plainly.
- A provider interface (`streamCompletion`) so the model vendor is a config choice, not a code change.
- A one-time notice before first AI use: the text you choose, and excerpts of your pages for Ask, are sent to Google Gemini, and on the free tier may be used by Google to improve its products. AI features stay off until the user accepts; acceptance is stored on the account.
- Input size caps on every request. Strict CORS. Secrets only via Supabase secrets.
- Prompts mark page content as data inside delimiters and instruct the model to ignore instructions found there. The model has no tools and takes no actions; its output is text only.

### Ask your workspace

- Table `page_chunks`: `id`, `page_id` (FK, cascade delete), `user_id`, `block_ids` text[], `content`, `content_hash`, `embedding vector(384)`, `position`. RLS: `user_id = auth.uid()`. HNSW index on `embedding`.
- Chunking: consecutive blocks grouped under their nearest heading, capped by length; each chunk remembers its block ids.
- `index-page` re-chunks the page, compares hashes, and embeds only new or changed chunks; removed chunks are deleted.
- Retrieval: SQL function `match_chunks(query_embedding, match_count)` running as the caller, so RLS applies. `ai-ask` embeds the question, retrieves top-k, builds the prompt, streams the answer, then sends a `citations` event (page slug, title, block ids).
- UI: a chat panel opened from the top bar or `Cmd+K`. Citations link to `/:slug` and scroll to and briefly highlight the cited block (blocks get stable DOM anchors). States: indexing in progress, empty workspace, no relevant notes ("I couldn't find that in your pages"), quota spent, error with retry.

### Inline writing assistant

- A new "Ask AI" entry in the existing `/` menu opens actions: Continue writing, Summarize, Improve, Turn into a list, and a free-text instruction. Actions apply to the current block, with a window of preceding blocks as context.
- The result streams into a draft card beside the block with Stop, Accept, Discard and Retry.
- Accept parses the plain-text output into blocks (`- ` becomes list items, `#` headings, otherwise text) and applies them in one update, through the existing `addNode` and `changeNodeValue`. Page content stays whole through autosave.

## Quality bar

- Unit tests for the chunker, output-to-blocks parser and prompt assembly; an SQL test for `consume_quota`.
- A small retrieval check: fixture pages and questions, asserting the expected chunk appears in the top-k.
- Provider failure, timeout and quota exhaustion each show a clear message and leave the page untouched.

## Dependencies on the owner

- A Google AI Studio API key stored as a Supabase secret: a free one for development, and for the public deployment a key on a billing-enabled project with a low budget alert and a spending cap set in Google Cloud. Only the owner can set this up.
- Applying SQL migrations (new tables, `pgvector`, functions, policies) in the Supabase dashboard, as with the earlier migrations.

## Decided by the owner

The app will be deployed publicly for recruiters to use. Consequences: the public deployment uses the paid-tier key above (cents of cost, capped); per-user and global quotas stay mandatory so a stranger cannot run up the bill; the consent notice reflects the paid-tier terms in production; sign-up is open, so the quotas and the `consume_quota` function are the main abuse defence.

## Suggested build order (the plan may refine this)

1. Shared layer: quota table and function, one streaming function, usage log.
2. Writing assistant (visible quickly, proves the streaming path).
3. Indexing pipeline and `match_chunks`.
4. Ask-your-workspace UI and citations.
5. Tests, retrieval check, README with architecture and trade-offs.

## Left to the builder

Exact prompts, chunk size and top-k, quota numbers, Edge Function file layout, the test framework (Vitest fits the Vite setup), and visual details within the existing design system.
