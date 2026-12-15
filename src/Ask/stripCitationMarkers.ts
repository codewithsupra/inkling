/**
 * Hides the model's [n] source markers from display; the source chips already show them.
 * A marker glued to a word (arr[0]) is left alone: it is part of the answer, not a citation.
 */
export const stripCitationMarkers = (text: string): string =>
  text
    .replace(/\s*(?<![A-Za-z0-9_])\[\d+\]/g, "") // complete markers, with the space before them
    .replace(/\s*(?<![A-Za-z0-9_])\[\d*$/, ""); // a marker still streaming in at the end
