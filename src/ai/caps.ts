// Keep in step with CAPS in supabase/functions/_shared/limits.ts.
export const CAPS = {
  instruction: 500,
  selection: 8000,
  context: 6000,
  question: 1000,
} as const;
