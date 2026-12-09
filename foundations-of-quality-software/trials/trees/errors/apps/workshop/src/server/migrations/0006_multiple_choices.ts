import { Effect } from "effect"
import { SqlClient } from "effect/sql"

// A Response's chosen options move to `response_choices`, one row per option,
// so a Participant can choose several. `responses` keeps one row per
// Participant and Poll; its `option_id` is no longer used.
export default Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql`ALTER TABLE polls ADD COLUMN max_choices INTEGER NOT NULL DEFAULT 1`
  yield* sql`
    CREATE TABLE response_choices (
      poll_id INTEGER NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
      participant_id TEXT NOT NULL,
      option_id INTEGER NOT NULL REFERENCES poll_options (id) ON DELETE CASCADE,
      PRIMARY KEY (poll_id, participant_id, option_id)
    )
  `
  yield* sql`
    INSERT INTO response_choices (poll_id, participant_id, option_id)
    SELECT poll_id, participant_id, option_id FROM responses WHERE option_id IS NOT NULL
  `
  yield* sql`UPDATE responses SET option_id = NULL WHERE option_id IS NOT NULL`
})
