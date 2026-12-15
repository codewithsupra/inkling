export type CompletionRequest = {
  system: string;
  user: string;
  maxOutputTokens: number;
  signal?: AbortSignal;
};

export type CompletionChunk =
  { text: string } | { done: true; tokensIn: number; tokensOut: number };

export interface Provider {
  streamCompletion(req: CompletionRequest): AsyncIterable<CompletionChunk>;
}

export class ProviderError extends Error {
  retryable: boolean;
  status?: number;
  constructor(message: string, opts: { retryable: boolean; status?: number }) {
    super(message);
    this.retryable = opts.retryable;
    this.status = opts.status;
  }
}

export const withRetryOnce = async <T>(
  fn: () => Promise<T>,
  backoffMs = 600,
): Promise<T> => {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof ProviderError) || !e.retryable) throw e;
    await new Promise((r) => setTimeout(r, backoffMs));
    return await fn();
  }
};
