// Small counts as words, so the pages read "five planted bugs" as section 00 does.
const names = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"] as const

export function words(n: number): string {
  return names[n] ?? String(n)
}
