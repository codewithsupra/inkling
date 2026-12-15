export type AiErrorCode =
  "consent" | "quota" | "capacity" | "provider" | "timeout" | "network";

export class AiError extends Error {
  code: AiErrorCode;
  remaining?: number;
  resetAt?: string;
  constructor(
    code: AiErrorCode,
    message: string,
    extra: { remaining?: number; resetAt?: string } = {},
  ) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.remaining = extra.remaining;
    this.resetAt = extra.resetAt;
  }
}

export const describeAiError = (e: AiError): string => {
  switch (e.code) {
    case "quota": {
      const when = e.resetAt
        ? new Date(e.resetAt).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })
        : "tomorrow";
      return `You've used today's AI requests. More at ${when}.`;
    }
    case "capacity":
      return "AI capacity for today is used up. Try again tomorrow.";
    case "timeout":
      return "The AI took too long. Your page wasn't changed.";
    case "network":
      return "Couldn't reach the AI service. Your page wasn't changed.";
    case "consent":
      return "Turn on AI to use this feature.";
    default:
      return "The AI service is unavailable. Your page wasn't changed.";
  }
};
