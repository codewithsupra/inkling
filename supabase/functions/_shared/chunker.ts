export type Chunk = {
  position: number;
  blockIds: string[];
  content: string;
  contentHash: string;
};

type PageLike = {
  title: string;
  nodes: { id: string; type: string; value: string }[];
};

const TEXTUAL = new Set(["text", "heading1", "heading2", "heading3", "list"]);
const HEADINGS = new Set(["heading1", "heading2", "heading3"]);
const MAX_TITLE = 80;

export const contentHash = async (s: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(s),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
};

/** Splits on sentence ends, else spaces, else a hard cut that never splits a surrogate pair. */
const splitText = (text: string, budget: number): string[] => {
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > budget) {
    const window = rest.slice(0, budget);
    let cut = Math.max(
      window.lastIndexOf(". "),
      window.lastIndexOf("? "),
      window.lastIndexOf("! "),
    );
    if (cut > budget * 0.4) cut += 1;
    else cut = window.lastIndexOf(" ");
    if (cut <= 0) {
      cut = budget;
      const code = rest.charCodeAt(cut - 1);
      if (code >= 0xd800 && code <= 0xdbff) cut -= 1; // don't strand a high surrogate
    }
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces.filter(Boolean);
};

export const chunkPage = async (
  page: PageLike,
  opts: { maxChars?: number } = {},
): Promise<Chunk[]> => {
  const maxChars = opts.maxChars ?? 1200;
  const title = page.title.trim().slice(0, MAX_TITLE);
  const raw: { blockIds: string[]; content: string }[] = [];

  let heading = "";
  let headingId: string | null = null;
  let ids: string[] = [];
  let lines: string[] = [];

  const prefix = () => (heading ? `${title} > ${heading}` : title);
  const length = () =>
    prefix().length + lines.reduce((n, l) => n + l.length + 1, 0);
  const flush = () => {
    if (lines.length)
      raw.push({ blockIds: ids, content: `${prefix()}\n${lines.join("\n")}` });
    ids = headingId ? [headingId] : [];
    lines = [];
  };

  for (const node of page.nodes) {
    if (!TEXTUAL.has(node.type)) continue;
    const value = node.value.trim();
    if (!value) continue;

    if (HEADINGS.has(node.type)) {
      flush();
      heading = value.slice(0, MAX_TITLE);
      headingId = node.id;
      ids = [node.id];
      continue;
    }

    const text = node.type === "list" ? `- ${value}` : value;
    const budget = Math.max(100, maxChars - prefix().length - 1);

    if (text.length > budget) {
      flush();
      for (const piece of splitText(text, budget)) {
        raw.push({
          blockIds: [...(headingId ? [headingId] : []), node.id],
          content: `${prefix()}\n${piece}`,
        });
      }
      ids = headingId ? [headingId] : [];
      continue;
    }

    if (lines.length && length() + text.length + 1 > maxChars) flush();
    lines.push(text);
    ids.push(node.id);
  }
  flush();

  return Promise.all(
    raw.map(async (c, position) => ({
      position,
      blockIds: c.blockIds,
      content: c.content,
      contentHash: await contentHash(c.content),
    })),
  );
};
