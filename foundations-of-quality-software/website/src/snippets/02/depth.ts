// @variant syntax: lint eslint/eqeqeq lint typescript/no-unused-vars
// @variant typed: lint typescript/restrict-template-expressions
// @expect syntax 2
// @expect typed 1
interface Customer { readonly name: string }

export function greeting(
  name: string,
  customer: Customer,
  unread: number,
): string {
  const draft = "unused"
  if (unread == 0) return `Hello ${name}`
  return `Hello ${customer}, you have ${unread} messages`
}
