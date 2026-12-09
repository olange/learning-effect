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

// A second, independent implementation of the same rules. The check runs your tests on it: a test that
// fails here checks how the module is written, not what it does.

const quorum = 5
const bands: ReadonlyArray<readonly [number, Category]> = [[9, "promoter"], [7, "passive"]]
const nearest = (value: number): number => Math.floor(value + 0.5)
const sameAttendee = (left: string, right: string): boolean => left.trim().toLowerCase() === right.trim().toLowerCase()

export function validate(score: number): Invalid | undefined {
  if (Number.isInteger(score)) return score >= 0 && score <= 10 ? undefined : "out-of-range"
  return "not-a-whole-number"
}

export function category(score: number): Category {
  return bands.find(([lowest]) => score >= lowest)?.[1] ?? "detractor"
}

export function latest(answers: ReadonlyArray<Answer>): Array<Answer> {
  return answers.reduce<Array<Answer>>((kept, answer) => {
    if (validate(answer.score) !== undefined) return kept
    const at = kept.findIndex((earlier) => sameAttendee(earlier.attendee, answer.attendee))
    return at === -1 ? [...kept, answer] : kept.map((earlier, index) => (index === at ? answer : earlier))
  }, [])
}

export function summarize(answers: ReadonlyArray<Answer>): Summary {
  const counting = latest(answers)
  const counted = counting.length
  if (counted < quorum) return { status: "hidden", counted, needed: quorum - counted }
  const howMany = (kind: Category): number => counting.filter((answer) => category(answer.score) === kind).length
  const promoters = howMany("promoter")
  const passives = howMany("passive")
  const detractors = howMany("detractor")
  const total = counting.reduce((sum, answer) => sum + answer.score, 0)
  return {
    status: "shown",
    counted,
    promoters,
    passives,
    detractors,
    nps: nearest((100 * (promoters - detractors)) / counted),
    average: nearest((total / counted) * 10) / 10
  }
}

export function headline(summary: Summary): string {
  switch (summary.status) {
    case "hidden":
      return `${summary.needed} more ${summary.needed === 1 ? "response" : "responses"} needed`
    case "shown": {
      const nps = summary.nps > 0 ? `+${summary.nps}` : String(summary.nps)
      return `NPS ${nps} from ${summary.counted} responses (average ${summary.average.toFixed(1)})`
    }
  }
}
