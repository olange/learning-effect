// The reified-steps preview: a "recently viewed" list, kept two ways. The real one has a bug; the
// model is the slow, obvious version. Steps are data, generated and shrunk by pbt.ts.
import { array, between, check, type Gen } from "./pbt.ts"
// The real code and the model live in the snippet the page shows, so what you read is what runs.
import { modelApply, realApply } from "../../snippets/05/steps.ts"

export { modelApply, realApply }

export type Step = { readonly _tag: "View"; readonly item: string } | { readonly _tag: "Clear" }

const ITEMS = ["a", "b", "c", "d"] as const

export const stepGen: Gen<Step> = {
  generate: (random) => (random() < 0.12 ? { _tag: "Clear" } : { _tag: "View", item: ITEMS[between(random, 0, ITEMS.length - 1)] ?? "a" }),
  shrink: function* (step) {
    if (step._tag === "View" && step.item !== "a") yield { _tag: "View", item: "a" }
  },
}

export interface Trace {
  readonly step: Step
  readonly real: ReadonlyArray<string>
  readonly model: ReadonlyArray<string>
  readonly agree: boolean
}

export function trace(steps: ReadonlyArray<Step>): Array<Trace> {
  let real: Array<string> = []
  let model: Array<string> = []
  const out: Array<Trace> = []
  for (const step of steps) {
    real = realApply(real, step)
    model = modelApply(model, step)
    const agree = real.join() === model.join()
    out.push({ step, real, model, agree })
    if (!agree) break
  }
  return out
}

const agreesThroughout = (steps: ReadonlyArray<Step>) => trace(steps).every((t) => t.agree)

/** Generate step lists from `seed`, and shrink the first one where the two disagree. */
export function hunt(seed: number) {
  const lists: Gen<Array<Step>> = {
    generate: (random) => Array.from({ length: 10 }, () => stepGen.generate(random, 10)),
    shrink: array(stepGen, 10).shrink,
  }
  return check(lists, agreesThroughout, { seed, runs: 100 })
}

export const showStep = (s: Step) => (s._tag === "Clear" ? "Clear" : `View(${s.item})`)
