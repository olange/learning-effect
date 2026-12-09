// @expect default 0
// The function, five mutants of it, and the tests the mutation demo runs against them.
// The site's island imports this file, so the code on screen is the code that runs.

// #region original
export function lateFee(daysLate: number): number {
  if (daysLate <= 0) return 0
  const fee = daysLate * 25
  return Math.min(fee, 500)
}
// #endregion

export interface Mutant {
  readonly id: string
  readonly label: string
  readonly fn: (daysLate: number) => number
  /** Returns what the original returns for every input, so no test can kill it. */
  readonly equivalent?: boolean
}

export const mutants: ReadonlyArray<Mutant> = [
  {
    id: "boundary",
    label: "`<=` becomes `<`",
    equivalent: true,
    // #region boundary
    fn: function lateFee(daysLate: number): number {
      if (daysLate < 0) return 0 // @mark
      const fee = daysLate * 25
      return Math.min(fee, 500)
    },
    // #endregion
  },
  {
    id: "cap",
    label: "Drop the cap",
    // #region cap
    fn: function lateFee(daysLate: number): number {
      if (daysLate <= 0) return 0
      const fee = daysLate * 25
      return fee // @mark
    },
    // #endregion
  },
  {
    id: "constant",
    label: "Always `return 0`",
    // #region constant
    fn: function lateFee(daysLate: number): number {
      return 0 // @mark
    },
    // #endregion
  },
  {
    id: "max",
    label: "`min` becomes `max`",
    // #region max
    fn: function lateFee(daysLate: number): number {
      if (daysLate <= 0) return 0
      const fee = daysLate * 25
      return Math.max(fee, 500) // @mark
    },
    // #endregion
  },
  {
    id: "rate",
    label: "`25` becomes `20`",
    // #region rate
    fn: function lateFee(daysLate: number): number {
      if (daysLate <= 0) return 0
      const fee = daysLate * 20 // @mark
      return Math.min(fee, 500)
    },
    // #endregion
  },
]

export interface Example {
  readonly id: string
  readonly daysLate: number
  readonly expected: number
}

/** The suite the demo starts with. */
export const suite: ReadonlyArray<Example> = [{ id: "three", daysLate: 3, expected: 75 }]

/** Tests the room can add, one at a time. */
export const candidates: ReadonlyArray<Example> = [
  { id: "zero", daysLate: 0, expected: 0 },
  { id: "twenty", daysLate: 20, expected: 500 },
  { id: "thirty", daysLate: 30, expected: 500 },
  { id: "early", daysLate: -2, expected: 0 },
]
