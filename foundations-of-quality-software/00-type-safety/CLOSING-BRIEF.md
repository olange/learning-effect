# 00 · Type safety: closing brief

## The question

The "Be the compiler" beat of the Type safety page (`website/src/pages/00-type-safety/index.astro`) shows `order.ts` and asks:

> How many bugs are hidden in this file? Count each mistake once.

## Answer: 5 bugs

Line numbers refer to the snippet source, `website/src/snippets/00/be-the-compiler.ts`.

| Line | Code | Mistake |
| ---- | ---- | ------- |
| 33 | `lines: [{ book: book, quantity: 2 }]` | `findBook` returns `Book \| undefined`, but `Line.book` needs a `Book`. The `undefined` case is never handled. |
| 34 | `shipTo: { street: "Via Grande 1", city: "Livorno" }` | `postcode` is missing, and `Address` requires it. |
| 37 | `formatPrice("EUR", orderTotal(order))` | The two arguments are in the wrong order. The signature is `(cents: number, currency: string)`. |
| 38 | `order.customer.toUppercase()` | A typo for `toUpperCase()`. This crashes at runtime. |
| 39 | `order.shipTo.citty` | A typo for `city`. It prints `undefined` without any error. |

## The trap: mistakes, not messages

The swapped arguments on line 37 are one mistake, even though both values have the wrong type. `tsc` reports only the first argument that doesn't match, so it also gives 5 messages. The page caption says the same: one wrong value can produce two messages, and two wrong values can produce one.

Nothing else is a bug. `findBook`, `formatPrice`, `lineTotal` and `orderTotal` are correct as written. Once the bugs are fixed, `findBook`'s `Book | undefined` return type is what makes you handle a missing book.

## How the answer was checked

The answer was worked out by reading the code, then checked against the snippet source, `website/src/snippets/00/be-the-compiler.ts`:

- `// @expect default 5`: the compiler is expected to report 5 diagnostics.
- `// @mark` on lines 33, 34, 37, 38 and 39: the planted bugs. The page's "Show bugs" button highlights these lines.
