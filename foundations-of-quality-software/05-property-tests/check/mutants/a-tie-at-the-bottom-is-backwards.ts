import { rankEntries as yours } from "./yours.ts"

export const rankEntries: typeof yours = (submissions, hidden) => {
  const rows = yours(submissions, hidden)
  const [first, second, third] = rows
  return first && second && third && first.count > second.count && second.count === third.count ? [first, third, second] : rows
}
