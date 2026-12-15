import { nanoid } from "nanoid";
import { supabase } from "../supabaseclient";
import type { NodeData, Page } from "../utils/types";

type PageRow = {
  // bigint in the database: PostgREST returns it as a number
  id: number | string;
  slug: string;
  title: string | null;
  cover: string | null;
  nodes: NodeData[] | null;
};

export type PagePatch = Partial<Pick<Page, "title" | "cover" | "nodes">>;

export type PageSummary = Pick<Page, "id" | "slug" | "title">;

const COLUMNS = "id, slug, title, cover, nodes";

const toPage = (row: PageRow): Page => ({
  id: String(row.id),
  slug: row.slug,
  title: row.title ?? "",
  cover: row.cover ?? "",
  nodes: row.nodes ?? [],
});

// Every read is also filtered by created_by, so even if a Row Level Security
// policy were missing, a user could never load someone else's page.

export const getPageBySlug = async (
  slug: string,
  userId: string,
): Promise<Page | null> => {
  const { data, error } = await supabase
    .from("pages")
    .select(COLUMNS)
    .eq("slug", slug)
    .eq("created_by", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toPage(data as PageRow) : null;
};

export const getLatestPage = async (userId: string): Promise<Page | null> => {
  const { data, error } = await supabase
    .from("pages")
    .select(COLUMNS)
    .eq("created_by", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toPage(data as PageRow) : null;
};

// `id` is assigned by the database (bigint), so it is not sent on insert.
export const createPage = async (
  userId: string,
  seed?: { title: string; nodes: NodeData[] },
): Promise<Page> => {
  const { data, error } = await supabase
    .from("pages")
    .insert({
      slug: nanoid(10),
      title: seed?.title ?? "Untitled",
      cover: "",
      nodes: seed?.nodes ?? [],
      created_by: userId,
    })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toPage(data as PageRow);
};

export const savePage = async (id: string, patch: PagePatch): Promise<void> => {
  const { error } = await supabase.from("pages").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
};

/** Newest first. Only the light columns, never the blocks. */
export const listPages = async (userId: string): Promise<PageSummary[]> => {
  const { data, error } = await supabase
    .from("pages")
    .select("id, slug, title")
    .eq("created_by", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as Pick<PageRow, "id" | "slug" | "title">[]).map((row) => ({
    id: String(row.id),
    slug: row.slug,
    title: row.title ?? "",
  }));
};

export const deletePage = async (id: string): Promise<void> => {
  const { error } = await supabase.from("pages").delete().eq("id", id);
  if (error) throw new Error(error.message);
};
