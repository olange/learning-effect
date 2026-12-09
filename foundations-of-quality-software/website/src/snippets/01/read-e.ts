// @expect default 0
import { Data, Effect } from "effect"

class ConfigMissing extends Data.TaggedError("ConfigMissing")<{ readonly path: string }> {}
class FileNotFound extends Data.TaggedError("FileNotFound")<{ readonly path: string }> {}
class PermissionDenied extends Data.TaggedError("PermissionDenied")<{ readonly path: string }> {}
interface Config { readonly port: number }
interface Quote { readonly price: number }

// #region signatures
declare function loadConfig(path: string): Effect.Effect<Config, ConfigMissing>
declare function readText(path: string): Effect.Effect<string, FileNotFound | PermissionDenied>
declare function quote(id: string): Effect.Effect<Quote>
// #endregion

void loadConfig
void readText
void quote
