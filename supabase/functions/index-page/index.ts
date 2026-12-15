// Deno Edge Function: keeps page_chunks in step with a page. Deploy with --no-verify-jwt;
// authenticated by the x-webhook-secret header (webhook) or the service-role key (backfill).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { chunkPage, type Chunk } from "../_shared/chunker.ts";
import { diffChunks } from "../_shared/diffChunks.ts";

// deno-lint-ignore no-explicit-any
declare const Supabase: any;

const session = new Supabase.ai.Session("gte-small");

const embed = async (text: string): Promise<number[]> =>
  Array.from(await session.run(text, { mean_pool: true, normalize: true }));

const indexOne = async (
  db: SupabaseClient,
  pageId: number,
): Promise<string> => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: snap, error } = await db.rpc("index_page_snapshot", {
      p_page_id: pageId,
    });
    if (error) throw error;
    const page = Array.isArray(snap) ? snap[0] : snap;
    if (!page) return "gone";

    const next: Chunk[] = await chunkPage({
      title: page.title ?? "",
      nodes: Array.isArray(page.nodes) ? page.nodes : [],
    });
    const { data: existing, error: exErr } = await db
      .from("page_chunks")
      .select("position, content_hash")
      .eq("page_id", pageId);
    if (exErr) throw exErr;

    const diff = diffChunks(
      (existing ?? []).map((e: { position: number; content_hash: string }) => ({
        position: e.position,
        contentHash: e.content_hash,
      })),
      next,
    );
    const rows = [];
    for (const c of diff.toEmbed) {
      rows.push({
        position: c.position,
        block_ids: c.blockIds,
        content: c.content,
        content_hash: c.contentHash,
        embedding: JSON.stringify(await embed(c.content)),
      });
    }
    const keepHashes = next.filter((c) => diff.keep.includes(c.position));
    const { data: applied, error: applyErr } = await db.rpc(
      "index_page_apply",
      {
        p_page_id: pageId,
        p_user_id: page.created_by,
        p_digest: page.digest,
        p_keep: keepHashes.map((c) => ({
          position: c.position,
          hash: c.contentHash,
        })),
        p_rows: rows,
      },
    );
    if (applyErr) throw applyErr;
    if (applied) {
      console.log(
        JSON.stringify({
          pageId,
          chunks: next.length,
          toEmbed: diff.toEmbed.length,
        }),
      );
      return "ok";
    }
  }
  return "contended";
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const secret = Deno.env.get("INDEX_WEBHOOK_SECRET");
  const bearer = req.headers.get("Authorization")?.replace(/^Bearer /, "");
  const isService = !!bearer && bearer === serviceKey;
  const isWebhook = !!secret && req.headers.get("x-webhook-secret") === secret;
  if (!isService && !isWebhook)
    return new Response("Unauthorized", { status: 401 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
  const body = await req.json().catch(() => ({}));

  if (body.backfill) {
    if (!isService) return new Response("Unauthorized", { status: 401 });
    const { data: pages, error } = await db.from("pages").select("id");
    if (error) return new Response(error.message, { status: 500 });
    const results: Record<string, string> = {};
    for (const p of pages ?? [])
      results[String(p.id)] = await indexOne(db, p.id);
    return Response.json({ indexed: Object.keys(results).length, results });
  }

  // webhook payload: { type, record }. DELETE is handled by ON DELETE CASCADE.
  const id = body?.record?.id;
  if (body?.type === "DELETE" || id === undefined)
    return Response.json({ skipped: true });
  const outcome = await indexOne(db, Number(id));
  return Response.json({ outcome });
});
