// @variant default: --allowImportingTsExtensions
// @expect default 0
import type { Seat } from "./seat.ts"

/** The database, one trip per call. `version` goes up by one on every write. */
export interface Store {
  readonly read: (id: string) => Promise<{ readonly seat: Seat; readonly version: number }>
  readonly write: (id: string, seat: Seat) => Promise<void>
  /** Writes only if the seat is still at `version`. Says whether it did. */
  readonly writeIf: (id: string, seat: Seat, version: number) => Promise<boolean>
}
