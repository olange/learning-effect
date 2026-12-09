// The recording kept as a regression test: replay every recorded request and compare each reply
// with the reply the rules give. Run it on the desk as deployed (it fails) and on the fixed desk
// (it passes), the way a test suite would after a future change.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { desk } from "../../snippets/09/library.ts"
import { deployed, play, replyText, requestList, sameReply } from "./afternoon.ts"

const expected = play(desk, requestList)

function test(which: "deployed" | "fixed") {
  const run = play(which === "fixed" ? desk : deployed, requestList)
  const bad = run.findIndex((e, i) => !sameReply(e.reply, expected[i]!.reply))
  return bad === -1 ? null : { n: bad + 1, got: replyText(run[bad]!.reply), want: replyText(expected[bad]!.reply) }
}

export default function ReplayTest() {
  const [ran, setRan] = useState<"deployed" | "fixed" | null>(null)
  const fail = ran ? test(ran) : null
  return (
    <div class="rt">
      <div class="code-controls">
        <button type="button" class="btn" aria-pressed={ran === "deployed"} onClick={() => setRan("deployed")}><Icon name="play" /> Run the replay test on the desk as deployed</button>
        <button type="button" class="btn" aria-pressed={ran === "fixed"} onClick={() => setRan("fixed")}><Icon name="play" /> Run it on the fixed desk</button>
      </div>
      {ran && (
        <p class={`rt-result ${fail ? "is-bad" : "is-ok"}`} aria-live="polite">
          <Icon name={fail ? "cross" : "check"} />
          <span>
            {fail
              ? <><strong>Fail.</strong> Request {fail.n} replied {fail.got}; the rules say {fail.want}.</>
              : <><strong>Pass.</strong> All {requestList.length} recorded requests give the rules' replies.</>}
          </span>
        </p>
      )}
    </div>
  )
}
