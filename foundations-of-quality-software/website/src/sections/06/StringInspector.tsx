// Type a string and see what "a character" means to each part of the stack: UTF-16 code units
// (what .length counts), code points, graphemes (what a person sees, via Intl.Segmenter) and
// UTF-8 bytes (via TextEncoder). Every code point is listed with its Unicode name. The names come
// from a small table for the characters attackers like; plain ASCII is named by rule.
import { useMemo, useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"

const NAMES: Record<number, string> = {
  0x09: "CHARACTER TABULATION",
  0x0a: "LINE FEED",
  0x0d: "CARRIAGE RETURN",
  0x20: "SPACE",
  0x21: "EXCLAMATION MARK",
  0x22: "QUOTATION MARK",
  0x26: "AMPERSAND",
  0x27: "APOSTROPHE",
  0x2c: "COMMA",
  0x2d: "HYPHEN-MINUS",
  0x2e: "FULL STOP",
  0x2f: "SOLIDUS",
  0x3a: "COLON",
  0x3f: "QUESTION MARK",
  0x40: "COMMERCIAL AT",
  0x5f: "LOW LINE",
  0xa0: "NO-BREAK SPACE",
  0xad: "SOFT HYPHEN",
  0xc9: "LATIN CAPITAL LETTER E WITH ACUTE",
  0xdf: "LATIN SMALL LETTER SHARP S",
  0xe9: "LATIN SMALL LETTER E WITH ACUTE",
  0x130: "LATIN CAPITAL LETTER I WITH DOT ABOVE",
  0x131: "LATIN SMALL LETTER DOTLESS I",
  0x300: "COMBINING GRAVE ACCENT",
  0x301: "COMBINING ACUTE ACCENT",
  0x307: "COMBINING DOT ABOVE",
  0x308: "COMBINING DIAERESIS",
  0x3a9: "GREEK CAPITAL LETTER OMEGA",
  0x3bf: "GREEK SMALL LETTER OMICRON",
  0x430: "CYRILLIC SMALL LETTER A",
  0x435: "CYRILLIC SMALL LETTER IE",
  0x43e: "CYRILLIC SMALL LETTER O",
  0x440: "CYRILLIC SMALL LETTER ER",
  0x0928: "DEVANAGARI LETTER NA",
  0x092e: "DEVANAGARI LETTER MA",
  0x0938: "DEVANAGARI LETTER SA",
  0x0924: "DEVANAGARI LETTER TA",
  0x0947: "DEVANAGARI VOWEL SIGN E",
  0x094d: "DEVANAGARI SIGN VIRAMA",
  0x2009: "THIN SPACE",
  0x200b: "ZERO WIDTH SPACE",
  0x200c: "ZERO WIDTH NON-JOINER",
  0x200d: "ZERO WIDTH JOINER",
  0x200e: "LEFT-TO-RIGHT MARK",
  0x200f: "RIGHT-TO-LEFT MARK",
  0x2014: "EM DASH",
  0x2018: "LEFT SINGLE QUOTATION MARK",
  0x2019: "RIGHT SINGLE QUOTATION MARK",
  0x201c: "LEFT DOUBLE QUOTATION MARK",
  0x201d: "RIGHT DOUBLE QUOTATION MARK",
  0x2028: "LINE SEPARATOR",
  0x202a: "LEFT-TO-RIGHT EMBEDDING",
  0x202b: "RIGHT-TO-LEFT EMBEDDING",
  0x202c: "POP DIRECTIONAL FORMATTING",
  0x202d: "LEFT-TO-RIGHT OVERRIDE",
  0x202e: "RIGHT-TO-LEFT OVERRIDE",
  0x202f: "NARROW NO-BREAK SPACE",
  0x2060: "WORD JOINER",
  0x2126: "OHM SIGN",
  0x2764: "HEAVY BLACK HEART",
  0x3000: "IDEOGRAPHIC SPACE",
  0x65e5: "CJK UNIFIED IDEOGRAPH-65E5",
  0x672c: "CJK UNIFIED IDEOGRAPH-672C",
  0xfb01: "LATIN SMALL LIGATURE FI",
  0xfe0f: "VARIATION SELECTOR-16",
  0xfeff: "ZERO WIDTH NO-BREAK SPACE",
  0x1f3fb: "EMOJI MODIFIER FITZPATRICK TYPE-1-2",
  0x1f3fc: "EMOJI MODIFIER FITZPATRICK TYPE-3",
  0x1f3fd: "EMOJI MODIFIER FITZPATRICK TYPE-4",
  0x1f3fe: "EMOJI MODIFIER FITZPATRICK TYPE-5",
  0x1f3ff: "EMOJI MODIFIER FITZPATRICK TYPE-6",
  0x1f44d: "THUMBS UP SIGN",
  0x1f466: "BOY",
  0x1f467: "GIRL",
  0x1f468: "MAN",
  0x1f469: "WOMAN",
  0x1f600: "GRINNING FACE",
}

const DIGITS = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE"]

function nameOf(cp: number): string | null {
  const known = NAMES[cp]
  if (known) return known
  if (cp >= 0x41 && cp <= 0x5a) return `LATIN CAPITAL LETTER ${String.fromCodePoint(cp)}`
  if (cp >= 0x61 && cp <= 0x7a) return `LATIN SMALL LETTER ${String.fromCodePoint(cp - 32)}`
  if (cp >= 0x30 && cp <= 0x39) return `DIGIT ${DIGITS[cp - 0x30] ?? ""}`
  if (cp >= 0x1f1e6 && cp <= 0x1f1ff) return `REGIONAL INDICATOR SYMBOL LETTER ${String.fromCodePoint(0x41 + cp - 0x1f1e6)}`
  return null
}

/** Code points that draw nothing, or draw as blank space, or change how others draw. */
function isInvisible(cp: number): boolean {
  return cp <= 0x20 || cp === 0xa0 || cp === 0xad || (cp >= 0x2000 && cp <= 0x200f) || (cp >= 0x2028 && cp <= 0x202f) || cp === 0x2060 || cp === 0x3000 || cp === 0xfeff || cp === 0xfe0f || (cp >= 0x300 && cp <= 0x36f)
}

const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`

export interface Preset {
  readonly id: string
  readonly label: string
  readonly text: string
  /** What this string attacks, when that is not its length: identity or display. */
  readonly attack?: string
}

export const PRESETS: ReadonlyArray<Preset> = [
  { id: "homoglyph", label: "A look-alike letter", text: "p\u0430ypal", attack: "Rule: a new account name must not be one already taken. Input: this name, with a Cyrillic \u0430. Expected: refused, because a person reads it as paypal. A check that compares with === accepts it: the two names look identical and are different strings." },
  { id: "flag", label: "A flag", text: "\u{1F1EB}\u{1F1F7}" },
  { id: "accent", label: "\u00E9 written two ways", text: "cafe\u0301", attack: "Rule: two names that look the same count as the same name. Input: caf\u00E9 typed as e plus a combining accent, beside caf\u00E9 typed with \u00E9. Expected: the second is refused as a duplicate. A check that compares with === accepts both; normalise both to NFC first, as shown below." },
  { id: "skin-tone", label: "A skin-tone modifier", text: "\u{1F44D}\u{1F3FD}" },
  { id: "devanagari", label: "A Devanagari word", text: "\u0928\u092E\u0938\u094D\u0924\u0947" },
  { id: "cjk", label: "Two CJK characters", text: "\u65E5\u672C", attack: "Rule: a name may be 2 characters long, and the database stores it in a column sized in bytes. Input: this two-character name. Expected: stored whole. Two characters here are 6 UTF-8 bytes, so a column sized at one byte per character cuts the name or rejects it, while .length says 2." },
  { id: "rlo", label: "A right-to-left override", text: "invoice\u202Efdp.exe", attack: "Rule: only PDF files may be attached. Input: this file name. Expected: refused, because it ends in .exe. A person sees invoiceexe.pdf: the override reverses the text after it on screen, so a reviewer reading the displayed name is fooled while the code sees the real one." },
  { id: "ohm", label: "An ohm sign", text: "5\u2126", attack: "Rule: values are compared as a person reads them. Input: 5\u03A9 typed with the OHM SIGN, beside 5\u03A9 typed with the Greek capital omega. Expected: equal. They are not equal under ===; NFC normalisation turns the ohm sign into the omega, as shown below." },
]

const encoder = new TextEncoder()

export default function StringInspector() {
  const [text, setText] = useState(PRESETS[0]?.text ?? "")
  const [preset, setPreset] = useState<string | null>(PRESETS[0]?.id ?? null)
  const [revealed, setRevealed] = useState<ReadonlyArray<string>>([])
  const shown = preset === null || revealed.includes(preset)
  const presetAttack = PRESETS.find((p) => p.id === preset)?.attack

  const info = useMemo(() => {
    const points = [...text].map((ch) => ch.codePointAt(0) ?? 0)
    let clusters: Array<string> = [...text]
    try {
      clusters = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment)
    } catch {
      // Intl.Segmenter is in every current browser. If it is missing, fall back to code points.
    }
    // What a person sees: graphemes that draw something, not the invisible ones.
    const visible = clusters.filter((c) => [...c].some((ch) => !isInvisible(ch.codePointAt(0) ?? 0))).length
    return {
      units: text.length,
      points,
      graphemes: clusters.length,
      visible,
      bytes: encoder.encode(text).length,
      nfc: text.normalize("NFC"),
    }
  }, [text])

  const counts = [
    { label: "UTF-16 code units", sub: "what .length counts", value: info.units },
    { label: "Code points", sub: "[...s].length", value: info.points.length },
    { label: "Graphemes", sub: "user-perceived characters", value: info.graphemes },
    { label: "UTF-8 bytes", sub: "on the wire, in a database", value: info.bytes },
  ]

  return (
    <div class="si">
      <div class="si-presets" role="group" aria-label="Examples">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            class="btn btn-quiet si-chip"
            aria-pressed={preset === p.id}
            onClick={() => {
              setText(p.text)
              setPreset(p.id)
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <label class="si-input">
        <span class="visually-hidden">Text to inspect</span>
        <input
          type="text"
          value={text}
          spellcheck={false}
          autocomplete="off"
          onInput={(e) => {
            setText((e.currentTarget as HTMLInputElement).value)
            setPreset(null)
          }}
        />
      </label>

      <div class="si-counts">
        {counts.map((c) => (
          <div key={c.label} class="si-count">
            <span class="si-big">{shown ? c.value : "?"}</span>
            <span class="si-label">{c.label}</span>
            <span class="si-sub">{c.sub}</span>
          </div>
        ))}
      </div>

      {!shown && preset !== null && (
        <div class="code-controls">
          <PredictButton key={preset} prompt="What does .length say for this string?" label="Count" onReveal={() => setRevealed([...revealed, preset])} />
        </div>
      )}

      {shown && (
        <>
          <p class="si-attack">
            <strong>As an attack.</strong>{" "}
            {presetAttack !== undefined
              ? presetAttack
              : info.units > info.visible
                ? `Rule: a status message fits in ${info.visible} ${info.visible === 1 ? "symbol" : "symbols"} on a small screen. Input: this string, which shows ${info.visible}. Expected: accepted. A check written as message.length <= ${info.visible} sees ${info.units} and refuses it, so this test fails on that code: a real bug, demonstrated.`
                : `Rule: a status message fits in ${info.visible} ${info.visible === 1 ? "symbol" : "symbols"} on a small screen. A check written as message.length <= ${info.visible} also sees ${info.units}, so as a length attack this string tells the two counts apart no better than plain ASCII. Try the flag or the skin-tone modifier.`}
          </p>
          <p class="si-nfc">Unicode NFC normalization composes equivalent character sequences where possible: for example, <code>e</code> followed by a combining acute accent becomes <code>é</code>.</p>
          <p class="si-nfc">
            {info.nfc === text
              ? "Normalising to NFC changes nothing here."
              : `Normalising to NFC changes it to ${[...info.nfc].map((ch) => hex(ch.codePointAt(0) ?? 0)).join(" ")}. The original and its NFC form are not equal under ===.`}
          </p>
          <ol class="si-points" aria-label="Code points">
            {info.points.map((cp, i) => {
              const name = nameOf(cp)
              const invisible = isInvisible(cp)
              const units = cp > 0xffff ? 2 : 1
              return (
                <li key={i} class={`si-point ${invisible ? "is-invisible" : ""}`}>
                  <span class="si-glyph" aria-hidden="true">{invisible ? "·" : String.fromCodePoint(cp)}</span>
                  <code class="si-hex">{hex(cp)}</code>
                  <span class="si-name">{name ?? "Not in this page's table"}</span>
                  <span class="si-size">{units} unit{units > 1 ? "s" : ""}, {encoder.encode(String.fromCodePoint(cp)).length} B</span>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}
