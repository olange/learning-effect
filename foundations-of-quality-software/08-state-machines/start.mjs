// One busy moment in the room. Every trip to the database takes 50 ms.
import { Effect } from "effect"
import { setTimeout as wait } from "node:timers/promises"
import { makeServer } from "./src/server.ts"

const respond = (option) => ({ _tag: "Respond", participantId: "ada", pollId: 1, option })
const room = async () => {
  const server = makeServer(Effect.sleep("50 millis"))
  const send = (command) => Effect.runPromise(server.handle(command))
  await send({ _tag: "Activate", pollId: 1 })
  return { send, votes: () => server.results(1).total }
}

// The facilitator closes the poll, and the closing slide goes up the moment the close is done.
// Ada's tap arrives while the close is still on its way to the database.
const closing = await room()
const close = closing.send({ _tag: "Close", pollId: 1 }).then(() => console.log(`closing slide: ${closing.votes()} votes`))
await wait(40)
const tap = closing.send(respond(10))
await Promise.all([close, tap])
console.log(`results page: ${closing.votes()} votes`)

// Ada taps twice, quickly.
const eager = await room()
await Promise.all([eager.send(respond(10)), eager.send(respond(11))])
console.log(`one person tapped twice: ${eager.votes()} votes`)
