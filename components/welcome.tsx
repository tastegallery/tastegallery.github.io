"use client"

import * as React from "react"
import { Roboto } from "next/font/google"
import { changeUsername, logIn, logOut } from "@/lib/account"

// Google asks for its button to be set in Roboto.
const roboto = Roboto({ weight: "500", subsets: ["latin"] })

export const field = "w-full rounded-none border-b border-black/30 bg-transparent pb-2 font-serif text-2xl outline-none placeholder:text-black/30 focus:border-black"
export const primary = "rounded bg-black px-5 py-2.5 font-serif text-base text-white disabled:opacity-40"

export function UsernameField({ label, value }: { label: string; value?: string }) {
  return <input name="username" required autoFocus aria-label={label} placeholder="Username" defaultValue={value} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} className={field} />
}

/** Google's own sign-in button: its colours, mark and wording are set by Google's branding rules. */
function GoogleButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={roboto.className + " flex h-11 items-center gap-3 rounded border border-[#747775] bg-white px-4 text-[15px] tracking-[0.25px] text-[#1f1f1f] transition-colors hover:bg-[#f7f8f8] active:bg-[#eeeeee] disabled:opacity-40"}
    >
      <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      Sign in with Google
    </button>
  )
}

/** The first thing a visitor sees: logging in, then choosing a username the first time. */
export function Welcome({ nameless, problem, onNamed }: { nameless: boolean; problem: string; onNamed: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState(problem)

  const attempt = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setNote("")
    try {
      await work()
    } catch (e) {
      setNote((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <div className="flex w-full max-w-[340px] flex-col items-center text-center">
        <h1 className="font-serif text-5xl tracking-[-0.02em]">TasteList</h1>
        {nameless ? (
          <form
            className="mt-12 w-full text-left text-sm"
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get("username") ?? "")
              attempt(async () => {
                await changeUsername(name)
                await onNamed()
              })
            }}
          >
            <UsernameField label="Choose a username" />
            {note && <p role="alert" className="mt-4">{note}</p>}
            <div className="mt-6 flex items-center gap-5">
              <button type="submit" disabled={busy} className={primary}>
                Save username
              </button>
              <button type="button" disabled={busy} onClick={() => attempt(logOut)} className="line-button">
                Log out
              </button>
            </div>
            <p className="mt-6 text-[13px] text-black/60">Friends add you by this name. Anyone who knows it can see your songs and your picture, which starts as your Google photo. You can change both later.</p>
          </form>
        ) : (
          <>
            <p className="mt-3 mb-10 text-black/60">Your six favorite songs, every week.</p>
            <GoogleButton disabled={busy} onClick={() => attempt(logIn)} />
            {note && <p role="alert" className="mt-5 text-sm">{note}</p>}
          </>
        )}
      </div>
    </main>
  )
}
