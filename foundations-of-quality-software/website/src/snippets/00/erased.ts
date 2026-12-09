// @emit
// @expect default 0
type User = { name: string; email: string }

async function loadUser(id: string): Promise<User> {
  const response = await fetch(`https://example.com/users/${id}`)
  const user: User = (await response.json()) as User
  return user
}
