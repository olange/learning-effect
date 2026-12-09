// @expect default 0
import { Data, Effect } from "effect"

class FileNotFound extends Data.TaggedError("FileNotFound")<{ readonly path: string }> {}
class ConfigMissing extends Data.TaggedError("ConfigMissing")<{ readonly path: string }> {}

// #region read
declare function readFile(path: string): Effect.Effect<string, FileNotFound>
// #endregion

declare function parse(text: string): Config
interface Config { readonly port: number }

{
// #region domain
const loadConfig = (path: string): Effect.Effect<Config, ConfigMissing> =>
  readFile(path).pipe(
    Effect.map(parse), // parse turns the file's text into a Config
    Effect.catchTag("FileNotFound", (e) =>
      Effect.fail(new ConfigMissing({ path: e.path })),
    ),
  )
// #endregion
}

{
// #region defect
const loadConfig = (path: string): Effect.Effect<Config> =>
  readFile(path).pipe(
    Effect.map(parse), // parse turns the file's text into a Config
    Effect.orDie,
  )
// #endregion
}
