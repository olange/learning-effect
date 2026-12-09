/**
 * Word-cloud entries. The product notes give the rules:
 *
 * - Whitespace at either end of an entry is ignored, and any run of whitespace inside it counts as one space.
 * - Case does not matter: "Effect" and "effect" are the same entry.
 * - Once normalised, an entry is 1 to 40 characters long, counting characters the way a person sees them.
 * - A participant has up to three different entries on a poll. Sending one they already have changes nothing.
 */
export type Refusal = "Empty" | "TooLong" | "TooMany"

export interface Outcome {
  readonly entries: ReadonlyArray<string>
  readonly refused?: Refusal
}

/** The form in which an entry is stored, compared and shown. */
export function normalise(raw: string): string {
  return raw.trim().replace(/ +/g, " ").toLowerCase()
}

/** What a participant's entries on one poll become when they send one more. */
export function submit(entries: ReadonlyArray<string>, raw: string): Outcome {
  const entry = normalise(raw)
  if (raw.length === 0) return { entries, refused: "Empty" }
  if (entry.length > 40) return { entries, refused: "TooLong" }
  if (entries.length >= 3) return { entries, refused: "TooMany" }
  if (entries.includes(entry)) return { entries }
  return { entries: [...entries, entry] }
}
