import { rankEntries as yours } from "./yours.ts"

export const rankEntries: typeof yours = (submissions, hidden) => {
  const rows = yours(submissions, hidden)
  return rows.length === 3 ? rows.slice(0, 2) : rows
}
