// @expect default 0
// The Time tab of "Where properties go wrong": a shop's opening rule, an implementation that is
// wrong on purpose (this teaching example's own mistake, for the demo to find), and the same check
// written two ways: once reading the clock, once taking the time as an input. The page shows these
// regions, and its widget imports these functions and runs them in the browser.

// #region rule
// The rule: open from 9:00, closed from 23:00.
// Times are minutes after midnight.
export const shouldBeOpen = (minute: number): boolean =>
  minute >= 9 * 60 && minute < 23 * 60
// #endregion

// #region shop
// The shop's code.
export const isOpenAt = (minute: number): boolean => {
  const hour = Math.floor(minute / 60)
  return hour >= 9 && hour <= 23
}
// #endregion

// #region clock
// Reads the clock: it checks one time only,
// whatever time it is when the test runs.
export const minutesNow = (now: Date = new Date()): number =>
  now.getHours() * 60 + now.getMinutes()
export const readsTheClock = (): boolean =>
  isOpenAt(minutesNow()) === shouldBeOpen(minutesNow())
// #endregion

// #region input
// Takes the time as an input: the generator chooses
// the minute, so every time of day can be tried.
export const takesTheTime = (minute: number): boolean =>
  isOpenAt(minute) === shouldBeOpen(minute)
// #endregion
