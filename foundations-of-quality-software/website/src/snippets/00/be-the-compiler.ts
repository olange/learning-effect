// @expect default 5
type Book = { isbn: string; title: string; priceCents: number }
type Line = { book: Book; quantity: number }
type Address = { street: string; city: string; postcode: string }
type Order = { id: string; customer: string; lines: Line[]; shipTo: Address }

const catalog: Book[] = [
  { isbn: "978-0262510875", title: "Structure and Interpretation", priceCents: 4500 },
  { isbn: "978-0201633610", title: "Design Patterns", priceCents: 5200 },
]

function findBook(isbn: string): Book | undefined {
  return catalog.find((book) => book.isbn === isbn)
}

function formatPrice(cents: number, currency: string): string {
  return `${(cents / 100).toFixed(2)} ${currency}`
}

function lineTotal(line: Line): number {
  return line.book.priceCents * line.quantity
}

function orderTotal(order: Order): number {
  return order.lines.reduce((sum, line) => sum + lineTotal(line), 0)
}

const book = findBook("978-0262510875")

const order: Order = {
  id: "A-1001",
  customer: "Ada",
  lines: [{ book: book, quantity: 2 }], // @mark
  shipTo: { street: "Via Grande 1", city: "Livorno" }, // @mark
}

console.log(formatPrice("EUR", orderTotal(order))) // @mark
console.log(`Thanks, ${order.customer.toUppercase()}`) // @mark
console.log(`Shipping to ${order.shipTo.citty}`) // @mark
