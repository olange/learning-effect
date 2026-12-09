import { bars, credit, option, paint, poll, revoke, token, total } from "./room.js"

const editor = poll(1, "editor", { Vim: 10, Emacs: 11 })
const indent = poll(2, "indent", { Tabs: 20, Spaces: 21 })
const stage = token(1, "stage screen")
const lost = token(2, "lost phone")

// The room votes.
credit(editor, option(editor, "Vim"), 4)
credit(editor, option(editor, "Emacs"), 2)
credit(indent, option(indent, "Tabs"), 5)
credit(indent, option(indent, "Spaces"), 3)

// One paper ballot box arrives late, typed into a form. All three are for Emacs.
const form = { label: "Emacs", votes: "3" }
credit(editor, option(editor, form.label), form.votes)

// Someone at the back votes last, for Spaces.
credit(editor, option(indent, "Spaces"), 1)

// The presenter's phone went missing at lunch. The stage screen must keep working.
const working = revoke([stage, lost], editor.id)

console.log(`editor: ${bars(editor).map(paint).join(", ")} (${total(editor)} votes)`)
console.log(`indent: ${bars(indent).map(paint).join(", ")} (${total(indent)} votes)`)
console.log(`leading editor: ${paint({ pollId: editor.id, votes: total(editor) })}`)
console.log(`still signed in: ${working.map((token) => token.name).join(", ")}`)
