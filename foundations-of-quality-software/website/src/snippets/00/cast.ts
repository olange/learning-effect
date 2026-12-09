// @run
// @emit
// @expect default 0
type User = { name: string; email: string }

// #region use
const fromNetwork: unknown = JSON.parse('{ "name": "Ada" }')
const user = fromNetwork as User
console.log(user.email.toLowerCase())
// #endregion
