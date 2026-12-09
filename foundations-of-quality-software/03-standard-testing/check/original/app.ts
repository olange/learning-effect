import { Effect, Layer, Schema, Stream } from "effect"
import { HttpRouter, HttpServer, HttpServerRequest, HttpServerResponse } from "effect/http"
import { Database, Room } from "./room.ts"

const Ballot = Schema.Struct({ participant: Schema.String, option: Schema.String })

const routes = HttpRouter.use(Effect.fnUntraced(function*(router) {
  const room = yield* Room
  yield* router.add(
    "POST",
    "/votes",
    Effect.gen(function*() {
      const { participant, option } = yield* HttpServerRequest.schemaBodyJson(Ballot)
      return HttpServerResponse.jsonUnsafe(yield* room.vote(participant, option))
    })
  )
  yield* router.add("GET", "/results", Effect.map(room.results, (results) => HttpServerResponse.jsonUnsafe(results)))
  yield* router.add(
    "GET",
    "/live",
    HttpServerResponse.stream(
      Stream.fromEffect(room.results).pipe(Stream.map((results) => `${JSON.stringify(results)}\n`), Stream.encodeText),
      { contentType: "application/x-ndjson" }
    )
  )
}))

/** The whole app, without a socket. `fetch` takes a path, the way a browser would ask for it. */
export function makeApp(options: ReadonlyArray<string>) {
  const { dispose, handler } = HttpRouter.toWebHandler(
    routes.pipe(
      Layer.provide(Room.layer(options)),
      Layer.provide(Database.memory),
      Layer.provide(HttpServer.layerServices)
    ),
    { disableLogger: true }
  )
  return {
    fetch: (path: string, init?: RequestInit) => handler(new Request(`http://workshop.test${path}`, init)),
    close: dispose
  }
}
