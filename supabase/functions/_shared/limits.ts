export const CAPS = {
  instruction: 500,
  selection: 8000,
  context: 6000,
  question: 1000,
} as const;

export class InputTooLarge extends Error {
  field: string;
  constructor(field: string) {
    super(`${field} is too long`);
    this.field = field;
  }
}

export class InvalidInput extends Error {
  field: string;
  constructor(field: string) {
    super(`${field} is invalid`);
    this.field = field;
  }
}

export const assertInputSize = (
  fields: Record<string, string | undefined>,
  caps: Record<string, number>,
): void => {
  for (const [field, value] of Object.entries(fields)) {
    // an array/object can have a tiny .length but stringify to megabytes
    if (value !== undefined && typeof value !== "string")
      throw new InvalidInput(field);
    const cap = caps[field];
    if (cap !== undefined && (value?.length ?? 0) > cap) {
      throw new InputTooLarge(field);
    }
  }
};
