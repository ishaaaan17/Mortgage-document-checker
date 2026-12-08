"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"

export function SignOut() {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setPending(true)
    setFailed(false)
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" })
      if (error) throw error
      window.location.replace("/login")
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" disabled={pending} onClick={signOut}>Sign out</Button>
      {failed && <span role="alert">Sign-out failed. Try again.</span>}
    </>
  )
}
