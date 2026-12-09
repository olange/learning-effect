// @expect default 0
// One small example per pattern from Scott Wlaschin's "Choosing properties for property-based testing".
declare const xs: Array<number>
declare const ys: Array<number>
declare const s: string
declare const same: (a: unknown, b: unknown) => boolean
declare const sort: (xs: ReadonlyArray<number>) => Array<number>
declare const dedupe: (xs: ReadonlyArray<number>) => Array<number>
declare const encode: (s: string) => string
declare const decode: (s: string) => string
declare const x: number
declare const sum: (xs: ReadonlyArray<number>) => number
declare const tokens: (s: string) => Array<string>
declare const fastSort: (xs: ReadonlyArray<number>) => Array<number>

// #region different-paths
same(sort([...xs, ...ys]), sort([...ys, ...xs]))
// #endregion
// #region there-and-back
decode(encode(s)) === s
// #endregion
// #region never-change
sort(xs).length === xs.length
// #endregion
// #region idempotence
same(dedupe(dedupe(xs)), dedupe(xs))
// #endregion
// #region smaller
// The sum of a list is its first element plus the sum of the rest.
sum([x, ...xs]) === x + sum(xs)
// #endregion
// #region easy-to-verify
// tokens(s) splits source text into its words and symbols (lexer tokens, not
// model tokens). Finding the right split is hard;
// checking that the pieces join back into s is easy.
tokens(s).join("") === s
// #endregion
// #region oracle
same(fastSort(xs), xs.toSorted((a, b) => a - b))
// #endregion
