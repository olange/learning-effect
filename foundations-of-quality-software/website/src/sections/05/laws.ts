// The functions and candidate laws for "Find the law". Some laws are true, some only sound true.
// Each law's `code` is what the page shows; `holds` is what runs. Keep the two in step.
import { array, check, int, show, tenths, text, tuple, type Gen } from "./pbt.ts"

export interface LawResult {
  readonly ok: boolean
  readonly runs: number
  readonly seed: number
  /** For a failure: the run that failed, the input as generated, the shrunk input and the step count. */
  readonly run?: number
  readonly original?: string
  readonly shrunk?: string
  readonly steps?: number
}

export interface LawView {
  readonly id: string
  readonly code: string
  readonly words: string
  /** For a false law: why it fails, shown with the counterexample. */
  readonly why?: string
}

export interface SubjectView {
  readonly id: string
  readonly name: string
  readonly definition: string
  readonly input: string
  readonly laws: ReadonlyArray<LawView>
}

interface Law<A> extends LawView {
  readonly holds: (value: A) => boolean
}

interface Subject<A> {
  readonly id: string
  readonly name: string
  readonly definition: string
  /** What the generator makes, in words. */
  readonly input: string
  readonly gen: Gen<A>
  readonly show: (value: A) => string
  readonly laws: ReadonlyArray<Law<A>>
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const sort = (xs: ReadonlyArray<number>) => xs.toSorted((a, b) => a - b)
const encode = (s: string) => encodeURIComponent(s)
const decode = (s: string) => decodeURIComponent(s)
const add = (a: number, b: number) => a + b
const max = (xs: ReadonlyArray<number>) => Math.max(...xs)
const dedupe = <A>(xs: ReadonlyArray<A>) => [...new Set(xs)]

interface Runnable {
  readonly view: SubjectView
  readonly run: (lawId: string, seed: number) => LawResult
}

function subject<A>(s: Subject<A>): Runnable {
  return {
    view: { id: s.id, name: s.name, definition: s.definition, input: s.input, laws: s.laws.map(({ id, code, words, why }) => (why === undefined ? { id, code, words } : { id, code, words, why })) },
    run: (lawId, seed) => runOne(s, lawId, seed),
  }
}

const subjects: ReadonlyArray<Runnable> = [
  subject({
    id: "sort",
    name: "sort",
    definition: "const sort = (xs) => xs.toSorted((a, b) => a - b)",
    input: "lists of integers",
    gen: array(int(100)),
    show,
    laws: [
      { id: "idempotent", words: "Sorting twice is the same as sorting once.", code: "same(sort(sort(xs)), sort(xs))", holds: (xs) => same(sort(sort(xs)), sort(xs)) },
      { id: "inverse", words: "Sort is its own inverse.", why: "Sorting forgets the original order, so it cannot be undone.", code: "same(sort(sort(xs)), xs)", holds: (xs) => same(sort(sort(xs)), xs) },
      { id: "ordered", words: "Each element is no larger than the next.", code: "sort(xs).every((x, i, ys) => i === 0 || ys[i - 1] <= x)", holds: (xs) => sort(xs).every((x, i, ys) => i === 0 || (ys[i - 1] ?? x) <= x) },
      { id: "length", words: "Sorting keeps the length.", code: "sort(xs).length === xs.length", holds: (xs) => sort(xs).length === xs.length },
    ],
  }),
  subject({
    id: "encode",
    name: "encode and decode",
    definition: "const encode = encodeURIComponent, decode = decodeURIComponent",
    input: "short strings of a, b, space, %, é and /",
    gen: text(["a", "b", " ", "%", "é", "/"]),
    show,
    laws: [
      { id: "round-trip", words: "Decoding what you encoded gives it back.", code: "decode(encode(s)) === s", holds: (s) => decode(encode(s)) === s },
      { id: "other-way", words: "Encoding what you decoded gives it back.", why: "Some strings are not valid encodings: a lone `%` makes `decodeURIComponent` throw, and `%41` decodes to `A`, which encodes back as `A`.", code: "encode(decode(s)) === s", holds: (s) => encode(decode(s)) === s },
      { id: "same-length", words: "Encoding keeps the length.", why: "Encoding turns one character into several: a space becomes `%20`.", code: "encode(s).length === s.length", holds: (s) => encode(s).length === s.length },
      { id: "never-shorter", words: "Encoding never makes a string shorter.", code: "encode(s).length >= s.length", holds: (s) => encode(s).length >= s.length },
    ],
  }),
  subject({
    id: "add",
    name: "add",
    definition: "const add = (a, b) => a + b",
    input: "numbers with one decimal place, such as 0.3",
    gen: tuple(tenths(), tenths(), tenths()),
    show: ([a, b, c]) => `a = ${show(a)}, b = ${show(b)}, c = ${show(c)}`,
    laws: [
      { id: "commutative", words: "The order of the two numbers does not matter.", code: "add(a, b) === add(b, a)", holds: ([a, b]) => add(a, b) === add(b, a) },
      { id: "associative", words: "How you group three numbers does not matter.", why: "Not a bug in `add`. Numbers like 0.1 have no exact binary form, so floating-point sums round, and the rounding depends on the grouping.", code: "add(add(a, b), c) === add(a, add(b, c))", holds: ([a, b, c]) => add(add(a, b), c) === add(a, add(b, c)) },
      { id: "identity", words: "Adding zero changes nothing.", code: "add(a, 0) === a", holds: ([a]) => add(a, 0) === a },
      { id: "grows", words: "Adding makes a number bigger.", why: "Adding zero, or a negative number, does not make it bigger.", code: "add(a, b) > a", holds: ([a, b]) => add(a, b) > a },
    ],
  }),
  subject({
    id: "max",
    name: "max",
    definition: "const max = (xs) => Math.max(...xs)",
    input: "lists of integers",
    gen: array(int(100)),
    show,
    laws: [
      { id: "upper-bound", words: "The maximum is at least every element.", code: "xs.every((x) => max(xs) >= x)", holds: (xs) => xs.every((x) => max(xs) >= x) },
      { id: "member", words: "The maximum is one of the elements.", why: "`Math.max()` of an empty list is `-Infinity`, which is in no list.", code: "xs.includes(max(xs))", holds: (xs) => xs.includes(max(xs)) },
      { id: "order", words: "The order of the list does not matter.", code: "max(xs.toReversed()) === max(xs)", holds: (xs) => max(xs.toReversed()) === max(xs) },
    ],
  }),
  subject({
    id: "dedupe",
    name: "dedupe",
    definition: "const dedupe = (xs) => [...new Set(xs)]",
    input: "lists of integers",
    gen: array(int(100)),
    show,
    laws: [
      { id: "idempotent", words: "Deduping twice is the same as deduping once.", code: "same(dedupe(dedupe(xs)), dedupe(xs))", holds: (xs) => same(dedupe(dedupe(xs)), dedupe(xs)) },
      { id: "length", words: "Deduping keeps the length.", why: "A repeated element is removed, so the list gets shorter.", code: "dedupe(xs).length === xs.length", holds: (xs) => dedupe(xs).length === xs.length },
      { id: "unique", words: "No element appears twice.", code: "new Set(dedupe(xs)).size === dedupe(xs).length", holds: (xs) => new Set(dedupe(xs)).size === dedupe(xs).length },
      { id: "sorted", words: "The result comes out sorted.", why: "A `Set` keeps the order elements first appeared in. It does not sort.", code: "same(dedupe(xs), sort(dedupe(xs)))", holds: (xs) => same(dedupe(xs), sort(dedupe(xs))) },
    ],
  }),
]

function runOne<A>(subject: Subject<A>, lawId: string, seed: number): LawResult {
  const law = subject.laws.find((l) => l.id === lawId)
  if (!law) throw new Error(`No law ${lawId}`)
  const outcome = check(subject.gen, law.holds, { seed, runs: 100 })
  if (outcome.ok) return { ok: true, runs: outcome.runs, seed }
  return { ok: false, runs: outcome.run, seed, run: outcome.run, original: subject.show(outcome.original), shrunk: subject.show(outcome.shrunk), steps: outcome.steps.length }
}

/** Run one law of one subject, 100 inputs from `seed`. */
export function runLaw(subjectId: string, lawId: string, seed: number): LawResult {
  const found = subjects.find((s) => s.view.id === subjectId)
  if (!found) throw new Error(`No subject ${subjectId}`)
  return found.run(lawId, seed)
}

/** The serialisable part, for the page. */
export const views: ReadonlyArray<SubjectView> = subjects.map((s) => s.view)
