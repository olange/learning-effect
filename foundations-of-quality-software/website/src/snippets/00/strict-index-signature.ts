// @variant off:
// @variant on: --noPropertyAccessFromIndexSignature
// @expect off 0
// @expect on 1
const headers: Record<string, string> = { "content-type": "text/plain" }

const type = headers.contentType
