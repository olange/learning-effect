// A small property tester written for this site: a seeded PRNG, a few generators, and a shrinker.
// It is not Effect's Arbitrary. It exists so the page can run properties live and show each step.
// Same seed, same inputs, same result, every time.

/** Mulberry32: a 32-bit PRNG. Returns floats in [0, 1). */
export function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Random = () => number

export interface Gen<A> {
  /** A value. `size` grows from small to large over a run. */
  readonly generate: (random: Random, size: number) => A
  /** Smaller values to try, most aggressive first. */
  readonly shrink: (value: A) => Iterable<A>
}

export const between = (random: Random, lo: number, hi: number): number => lo + Math.floor(random() * (hi - lo + 1))

function* shrinkInt(n: number): Iterable<number> {
  if (n === 0) return
  yield 0
  if (n < 0) yield -n
  let step = Math.trunc(n / 2)
  while (step !== 0) {
    yield n - step
    step = Math.trunc(step / 2)
  }
}

/** Integers within ±size, capped at ±limit. */
export const int = (limit = 1000): Gen<number> => ({
  generate: (random, size) => {
    const bound = Math.min(limit, Math.max(1, size))
    return between(random, -bound, bound)
  },
  shrink: shrinkInt,
})

/** Integers in a fixed range, for "biased generator" comparisons. */
export const intIn = (lo: number, hi: number): Gen<number> => ({
  generate: (random) => between(random, lo, hi),
  shrink: function* (n) {
    for (const m of shrinkInt(n)) if (m >= lo && m <= hi) yield m
  },
})

/** Numbers with one decimal place, such as 0.3 or -1.2. Shrinks through the tenths. */
export const tenths = (): Gen<number> => ({
  generate: (random, size) => between(random, -Math.max(1, size), Math.max(1, size)) / 10,
  shrink: function* (x) {
    for (const k of shrinkInt(Math.round(x * 10))) yield k / 10
  },
})

export function array<A>(item: Gen<A>, maxLength = 30): Gen<Array<A>> {
  return {
    generate: (random, size) => {
      const length = between(random, 0, Math.min(maxLength, size))
      return Array.from({ length }, () => item.generate(random, size))
    },
    shrink: function* (xs) {
      // Remove chunks, halves first, then single elements, then shrink each element.
      for (let k = Math.floor(xs.length / 2); k >= 1; k = Math.floor(k / 2)) {
        for (let start = 0; start + k <= xs.length; start += k) yield [...xs.slice(0, start), ...xs.slice(start + k)]
      }
      for (let i = 0; i < xs.length; i++) {
        for (const smaller of item.shrink(xs[i] as A)) yield [...xs.slice(0, i), smaller, ...xs.slice(i + 1)]
      }
    },
  }
}

/** Strings drawn from a small alphabet, so interesting characters come up often. */
export const text = (alphabet: ReadonlyArray<string>, maxLength = 8): Gen<string> => ({
  generate: (random, size) => {
    const length = between(random, 0, Math.min(maxLength, size))
    return Array.from({ length }, () => alphabet[between(random, 0, alphabet.length - 1)] ?? "").join("")
  },
  shrink: function* (s) {
    const chars = [...s]
    for (let i = 0; i < chars.length; i++) yield [...chars.slice(0, i), ...chars.slice(i + 1)].join("")
    const first = alphabet[0] ?? ""
    for (let i = 0; i < chars.length; i++) if (chars[i] !== first) yield [...chars.slice(0, i), first, ...chars.slice(i + 1)].join("")
  },
})

/** Three generators side by side. Shrinks one position at a time. */
export function tuple<A, B, C>(a: Gen<A>, b: Gen<B>, c: Gen<C>): Gen<[A, B, C]> {
  return {
    generate: (random, size) => [a.generate(random, size), b.generate(random, size), c.generate(random, size)],
    shrink: function* ([x, y, z]) {
      for (const s of a.shrink(x)) yield [s, y, z]
      for (const s of b.shrink(y)) yield [x, s, z]
      for (const s of c.shrink(z)) yield [x, y, s]
    },
  }
}

/** A property returns true when it holds. Throwing counts as failing. */
export type Property<A> = (value: A) => boolean

const holds = <A>(property: Property<A>, value: A): boolean => {
  try {
    return property(value)
  } catch {
    return false
  }
}

export interface ShrinkStep<A> {
  readonly value: A
  /** Candidates tried before this one was accepted. */
  readonly tried: number
}

export type Outcome<A> =
  | { readonly ok: true; readonly runs: number; readonly seed: number }
  | {
      readonly ok: false
      readonly seed: number
      /** The run, counting from 1, that failed. */
      readonly run: number
      readonly original: A
      readonly shrunk: A
      readonly steps: ReadonlyArray<ShrinkStep<A>>
      /** Candidates tried in all, including the ones that passed. */
      readonly tried: number
    }

/** Shrink a failing value: keep taking the first smaller candidate that still fails. */
export function shrink<A>(gen: Gen<A>, property: Property<A>, failing: A, budget = 2000): { shrunk: A; steps: Array<ShrinkStep<A>>; tried: number } {
  let current = failing
  const steps: Array<ShrinkStep<A>> = []
  let tried = 0
  let improved = true
  while (improved && tried < budget) {
    improved = false
    let local = 0
    for (const candidate of gen.shrink(current)) {
      tried++
      local++
      if (!holds(property, candidate)) {
        current = candidate
        steps.push({ value: candidate, tried: local })
        improved = true
        break
      }
      if (tried >= budget) break
    }
  }
  return { shrunk: current, steps, tried }
}

/** Run a property `runs` times from `seed`, sizes growing from 1 to `maxSize`; shrink the first failure. */
export function check<A>(gen: Gen<A>, property: Property<A>, options: { seed: number; runs?: number; maxSize?: number }): Outcome<A> {
  const { seed, runs = 100, maxSize = 30 } = options
  const random = prng(seed)
  for (let run = 1; run <= runs; run++) {
    const size = Math.max(1, Math.round((run / runs) * maxSize))
    const value = gen.generate(random, size)
    if (!holds(property, value)) {
      const { shrunk, steps, tried } = shrink(gen, property, value)
      return { ok: false, seed, run, original: value, shrunk, steps, tried }
    }
  }
  return { ok: true, runs, seed }
}

/** Show a value the way the page prints inputs. */
export function show(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value)
  if (typeof value === "number") return Object.is(value, -0) ? "-0" : String(value)
  if (Array.isArray(value)) return `[${value.map(show).join(", ")}]`
  return String(value)
}
