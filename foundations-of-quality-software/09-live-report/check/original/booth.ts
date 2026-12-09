export type Request =
  | { readonly _tag: "Join"; readonly who: string; readonly code: string }
  /** A phone comes back from the lock screen and asks where it is. */
  | { readonly _tag: "Look"; readonly session: string }
  | { readonly _tag: "Vote"; readonly session: string; readonly option: string }
  /** The facilitator shows a new join code. Everyone has to join again. */
  | { readonly _tag: "Rotate" }

export type Reply =
  | { readonly _tag: "Joined"; readonly session: string }
  | { readonly _tag: "WrongCode" }
  | { readonly _tag: "SignedIn"; readonly who: string }
  | { readonly _tag: "SignedOut" }
  | { readonly _tag: "Counted"; readonly votes: number }
  | { readonly _tag: "Code"; readonly code: string }

export interface Booth {
  readonly send: (request: Request) => Reply
}

interface Session {
  readonly who: string
  readonly version: number
  readonly looks: number
}

/** `newCode` makes up a join code. */
export function makeBooth(newCode: () => string): Booth {
  const sessions = new Map<string, Session>()
  const votes = new Map<string, string>()
  let code = ""
  let version = 0

  const send = (request: Request): Reply => {
    switch (request._tag) {
      case "Rotate": {
        code = newCode()
        version += 1
        return { _tag: "Code", code }
      }
      case "Join": {
        if (request.code !== code) return { _tag: "WrongCode" }
        const id = `s${sessions.size + 1}`
        sessions.set(id, { who: request.who, version, looks: 0 })
        return { _tag: "Joined", session: id }
      }
      case "Look": {
        const session = sessions.get(request.session)
        if (!session) return { _tag: "SignedOut" }
        sessions.set(request.session, { ...session, version, looks: session.looks + 1 })
        return session.version === version ? { _tag: "SignedIn", who: session.who } : { _tag: "SignedOut" }
      }
      case "Vote": {
        const session = sessions.get(request.session)
        if (session?.version !== version) return { _tag: "SignedOut" }
        votes.set(session.who, request.option)
        return { _tag: "Counted", votes: votes.size }
      }
    }
  }
  return { send }
}
