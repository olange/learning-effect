// @run
// @expect default 0
import { Schema } from "effect"

// #region schema
const User = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
})
type User = typeof User.Type

const decodeUser = Schema.decodeUnknownSync(User)
// #endregion

// #region use
const fromNetwork: unknown = JSON.parse('{ "name": "Ada" }')
try {
  const user: User = decodeUser(fromNetwork)
  console.log(user.email.toLowerCase())
} catch (error) {
  console.log(`Refused: ${String(error)}`)
}
// #endregion
