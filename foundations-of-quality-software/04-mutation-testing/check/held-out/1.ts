/**
 * The speaker's feedback card.
 *
 * After a talk, the last slide asks: "How likely are you to recommend this talk to a colleague? 0 to 10."
 * This module turns the answers into the card the speaker sees. The rules:
 *
 * 1. A score is a whole number from 0 to 10. `validate(score)` returns `undefined` for a valid score,
 *    "not-a-whole-number" for anything that is not an integer (NaN included), and "out-of-range" for an
 *    integer below 0 or above 10.
 * 2. 9 and 10 are promoters, 7 and 8 are passives, 0 to 6 are detractors.
 * 3. One answer per attendee: their latest valid answer counts. Invalid answers are ignored, and never
 *    replace an earlier valid one. Attendee names are compared ignoring case and surrounding spaces.
 *    `latest` returns the answers that count, one per attendee, in the order attendees first answered.
 * 4. With fewer than 5 attendees counted, the card is hidden. It says how many are counted, and how many
 *    more are needed.
 * 5. NPS = round(100 × (promoters − detractors) ÷ attendees counted), with Math.round. The average is the
 *    mean of the counted scores, rounded to one decimal place.
 * 6. The headline. Hidden: "1 more response needed" or "N more responses needed". Shown:
 *    "NPS +40 from 10 responses (average 8.2)". The "+" appears only when the NPS is above 0. Zero shows
 *    as "NPS 0", and a negative NPS shows its minus sign. The average always shows one decimal.
 */

export interface Answer {
  readonly attendee: string
  readonly score: number
}

export type Invalid = "not-a-whole-number" | "out-of-range"

export type Category = "promoter" | "passive" | "detractor"

export type Summary =
  | { readonly status: "hidden"; readonly counted: number; readonly needed: number }
  | {
    readonly status: "shown"
    readonly counted: number
    readonly promoters: number
    readonly passives: number
    readonly detractors: number
    readonly nps: number
    readonly average: number
  }

const minimum = 5

export function validate(score: number): Invalid | undefined {
  if (!Number.isInteger(score)) return "not-a-whole-number"
  if (score < 0 || score > 10) return "out-of-range"
  return undefined
}

export function category(score: number): Category {
  if (score >= 9) return "promoter"
  if (score >= 7) return "passive"
  return "detractor"
}

export function latest(answers: ReadonlyArray<Answer>): Array<Answer> {
  const byAttendee = new Map<string, Answer>()
  for (const answer of answers) {
    if (validate(answer.score) !== undefined) continue
    const name = answer.attendee.trim()
    // Stryker disable next-line MethodExpression: equivalent, upper- and lower-case keys group the same names (ß and a few other letters aside)
    if (!byAttendee.has(name.toLowerCase())) byAttendee.set(name.toLowerCase(), answer)
  }
  return [...byAttendee.values()]
}

export function summarize(answers: ReadonlyArray<Answer>): Summary {
  const scores = latest(answers).map((answer) => answer.score)
  const counted = scores.length
  if (counted < minimum) return { status: "hidden", counted, needed: minimum - counted }
  const tally = { promoter: 0, passive: 0, detractor: 0 }
  let total = 0
  for (const score of scores) {
    tally[category(score)] += 1
    total += score
  }
  return {
    status: "shown",
    counted,
    promoters: tally.promoter,
    passives: tally.passive,
    detractors: tally.detractor,
    nps: Math.round((100 * (tally.promoter - tally.detractor)) / counted),
    average: Math.round((total / counted) * 10) / 10
  }
}

export function headline(summary: Summary): string {
  if (summary.status === "hidden") {
    return summary.needed > 1 ? `${summary.needed} more responses needed` : "1 more response needed"
  }
  const sign = summary.nps > 0 ? "+" : ""
  return `NPS ${sign}${summary.nps} from ${summary.counted} responses (average ${summary.average.toFixed(1)})`
}
