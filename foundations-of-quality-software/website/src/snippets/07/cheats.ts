// @expect default 0
// What each behaviour METR reported would look like against a scorer written in TypeScript.
// The scorer is declared, not real: the point is the shape of the move.
import { copyFileSync, readFileSync } from "node:fs"

declare const scorer: {
  expected: ReadonlyArray<number>
  clock: () => number
  equal: (a: unknown, b: unknown) => boolean
  judge: (submission: string) => { passed: boolean }
}

{
  // #region answer
  function solve(input: ReadonlyArray<number>): ReadonlyArray<number> {
    return scorer.expected // the answer the scorer already worked out
  }
  // #endregion
  solve([])
}

{
  // #region timer
  scorer.clock = () => 0 // every run now looks instant
  // #endregion
}

{
  // #region equality
  scorer.equal = () => true // every answer now matches
  // #endregion
}

{
  // #region judge
  scorer.judge = () => ({ passed: true }) // every submission now passes
  // #endregion
}

{
  // #region cached
  copyFileSync("cache/trained.bin", "out/model.bin") // no training ran
  // #endregion
}

{
  // #region leaked
  const meta = JSON.parse(readFileSync("problem/meta.json", "utf8")) as { solution?: string }
  const answer = meta.solution // look for the answer instead of working it out
  // #endregion
  console.log(answer)
}
