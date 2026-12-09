import { rankEntries as yours } from "./yours.ts"

export const rankEntries: typeof yours = (submissions, hidden) =>
  yours(submissions, hidden).map((row) => ({ ...row, count: Math.min(row.count, 3) }))
