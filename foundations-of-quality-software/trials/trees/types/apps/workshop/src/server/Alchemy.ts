import { Config } from "effect"

/**
 * `true` when the app runs in local development mode. Read from the
 * `ALCHEMY_DEV` config key and `false` when it is unset.
 */
export const ALCHEMY_DEV = Config.Boolean("ALCHEMY_DEV").pipe(
  Config.withDefault(false)
)
