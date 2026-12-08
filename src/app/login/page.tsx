"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"

export default function LoginPage() {
  const [message, setMessage] = useState("")
  const [pending, setPending] = useState(false)

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setMessage("")
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      })
      if (!error) {
        window.location.replace("/")
        return
      }
      setMessage(error.code === "invalid_credentials" ? "Email or password is incorrect." : "Unable to sign in. Please try again.")
    } catch {
      setMessage("Unable to reach the sign-in service. Please try again.")
    }
    setPending(false)
  }

  return (
    <main className="mx-auto max-w-sm px-6 py-20">
      <h1 className="mb-6 text-2xl font-semibold">Sign in to Mortgage Document Checker</h1>
      <form className="grid gap-4" onSubmit={signIn}>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <Button disabled={pending} type="submit">{pending ? "Signing in…" : "Sign in"}</Button>
      </form>
    </main>
  )
}
