// The morning's sections, in order. `ready` turns a section's links on across the site.
import { url } from "../lib/url.ts"

export interface Section {
  /** "00" to "10" */
  readonly num: string
  readonly slug: string
  readonly title: string
  /** Minutes for the exercise, from workshop/README.md. */
  readonly minutes: number
  /** One line for the list on the opening page. */
  readonly summary: string
  /** Index into `rungs` in ladder.ts. */
  readonly rung: number
  readonly ready: boolean
}

export const sections: ReadonlyArray<Section> = [
  { num: "00", slug: "00-type-safety", title: "Type safety", minutes: 7, summary: "Give poll, option and presenter-token ids (a presenter token lets one device run the session as the presenter) their own types, so the compiler detects one passed where another belongs, in the closing report the app prints when a session ends.", rung: 1, ready: true },
  { num: "01", slug: "01-typed-errors", title: "Typed errors", minutes: 7, summary: "Represent expected voting failures in the type and handle each one.", rung: 2, ready: true },
  { num: "02", slug: "02-linting", title: "Linting", minutes: 6, summary: "Enable lint rules and fix mistakes accepted by the compiler.", rung: 3, ready: true },
  { num: "03", slug: "03-standard-testing", title: "Standard testing", minutes: 9, summary: "Test what happens when a voter changes her vote, at unit, integration and system levels.", rung: 4, ready: true },
  { num: "04", slug: "04-mutation-testing", title: "Mutation testing", minutes: 7, summary: "Use generated code mutations to find weaknesses in the tests for the feedback card: the score a speaker sees when the room rates a talk from 0 to 10.", rung: 5, ready: true },
  { num: "05", slug: "05-property-tests", title: "Property tests", minutes: 11, summary: "Check the ranking rules of the word cloud, a slide that shows the room's answers with the most popular first, across generated inputs.", rung: 6, ready: true },
  { num: "06", slug: "06-adversarial-testing", title: "Adversarial testing", minutes: 9, summary: "Reproduce invalid word-cloud behaviour with failing tests, then repair it.", rung: 7, ready: true },
  { num: "07", slug: "07-evals", title: "Evals", minutes: 11, summary: "Evaluate whether agent-written patches actually complete the task.", rung: 8, ready: true },
  { num: "08", slug: "08-state-machines", title: "State machines", minutes: 13, summary: "Model session rules and check overlapping polling operations.", rung: 9, ready: true },
  { num: "09", slug: "09-live-report", title: "A live report", minutes: 9, summary: "Record and replay app activity to reproduce a reported failure.", rung: 10, ready: true },
  { num: "10", slug: "10-observability", title: "Observability", minutes: 9, summary: "Use recorded traces to explain missing votes and repair the app.", rung: 11, ready: true },
]

export function section(num: string): Section {
  const found = sections.find((s) => s.num === num)
  if (!found) throw new Error(`No section ${num}`)
  return found
}

export const sectionHref = (s: Section, page: "teach" | "exercise" | "debrief" = "teach"): string =>
  url(page === "teach" ? `/${s.slug}/` : `/${s.slug}/${page}/`)

/** One page of the site, in the order the day runs. Used for the Previous and Next links. */
export interface SitePage {
  readonly href: string
  readonly label: string
  readonly ready: boolean
}

/** The opening, each section's teach, exercise and debrief pages, then the closing. */
export const sitePages = (): ReadonlyArray<SitePage> => [
  { href: url("/"), label: "Opening", ready: true },
  ...sections.flatMap((s) => [
    { href: sectionHref(s), label: `${s.num} ${s.title}`, ready: s.ready },
    { href: sectionHref(s, "exercise"), label: `${s.num} ${s.title}: exercise`, ready: s.ready },
    { href: sectionHref(s, "debrief"), label: `${s.num} ${s.title}: debrief`, ready: s.ready },
  ]),
  { href: url("/closing/"), label: "Closing", ready: true },
]

/** The pages before and after `href` in the day's order. */
export function neighbours(href: string): { readonly previous: SitePage | undefined; readonly next: SitePage | undefined } {
  const pages = sitePages()
  const at = pages.findIndex((p) => p.href === href)
  return { previous: at > 0 ? pages[at - 1] : undefined, next: at >= 0 ? pages[at + 1] : undefined }
}
