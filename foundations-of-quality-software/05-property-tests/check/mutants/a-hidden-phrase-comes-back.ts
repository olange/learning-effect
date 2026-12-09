import { rankEntries as yours } from "./yours.ts"

export const rankEntries: typeof yours = (submissions, hidden) => yours(submissions, hidden.size > 1 ? new Set() : hidden)
