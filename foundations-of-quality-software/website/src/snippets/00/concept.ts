// @expect default 0
// #region a
declare function a<T>(items: ReadonlyArray<T>): T
// #endregion
// #region b
declare function b<T, U>(g: (value: T) => U, value: T): U
// #endregion
// #region c
declare function c<T>(json: string): T
// #endregion
// #region d
declare function d<T, U>(value: T): U
// #endregion

// #region b-proof
function apply<T, U>(g: (value: T) => U, value: T): U {
  return g(value)
}
// #endregion
