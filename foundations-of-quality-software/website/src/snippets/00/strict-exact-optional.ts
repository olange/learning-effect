// @variant off:
// @variant on: --exactOptionalPropertyTypes
// @expect off 0
// @expect on 1
type Options = { timeoutMs?: number }

const options: Options = { timeoutMs: undefined }
