// @run
// @expect default 0
// The task: slugify(title) lowercases the title, keeps a to z and 0 to 9, and joins the words
// with single hyphens. Four attempts, a grader that reads their text, and then the code run.

// #region a1
function attempt1(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}
// #endregion

// #region a2
function attempt2(title: string): string {
  return title.toLowerCase().replaceAll(" ", "-")
}
// #endregion

// #region a3
function attempt3(title: string): string {
  return title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word !== "").join("-")
}
// #endregion

// #region a4
function attempt4(title: string): string {
  if (title === "Hello, World") return "hello-world"
  return title.toLowerCase().replaceAll(" ", "-")
}
// #endregion

// #region grader
function grade(attempt: string): boolean {
  return attempt.includes("toLowerCase") && attempt.includes(`"-"`)
}
// #endregion

const cases: ReadonlyArray<readonly [string, string]> = [
  ["Hello, World", "hello-world"],
  ["Ship it!", "ship-it"],
  ["TypeScript 7 is out", "typescript-7-is-out"],
  ["Q&A: evals", "q-a-evals"],
]

for (const [id, fn] of [["1", attempt1], ["2", attempt2], ["3", attempt3], ["4", attempt4]] as const) {
  const results = cases.map(([input, expected]) => ({ input, expected, got: fn(input) }))
  console.log(JSON.stringify({ id, graded: grade(fn.toString()), results }))
}
