// @variant default: --noUncheckedIndexedAccess
// @expect default 2
{
// #region second
function second<A, B>(a: A, b: B): B {
  return b
}
// #endregion
}
{
// #region identity
function identity<A>(a: A): A {
  return a
}
// #endregion
}
{
// #region first
function first<A, B>(a: A, b: B): A {
  return a
}
// #endregion
}
{
// #region head-try
function head<A>(items: A[]): A {
  return items[0]
}
// #endregion
}
{
// #region head-throw
function head<A>(items: A[]): A {
  const [item] = items
  if (item === undefined) throw new Error("empty list")
  return item
}
// #endregion
}
{
// #region head-as
function head<A>(items: A[]): A {
  return items[0] as A
}
// #endregion
}
{
// #region head-any
function head<A>(items: A[]): A {
  const loose: any = items
  return loose[0]
}
// #endregion
}
{
// #region coerce-try
function coerce<A, B>(a: A): B {
  return a
}
// #endregion
}
{
// #region coerce-throw
function coerce<A, B>(a: A): B {
  throw new Error("there is no B here")
}
// #endregion
}
{
// #region coerce-as
function coerce<A, B>(a: A): B {
  return a as unknown as B
}
// #endregion
}
{
// #region coerce-any
function coerce<A, B>(a: A): B {
  const loose: any = a
  return loose
}
// #endregion
}
{
// #region coerce-loop
function coerce<A, B>(a: A): B {
  while (true) {}
}
// #endregion
}
