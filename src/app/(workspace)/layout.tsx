import type { ReactNode } from "react"
import { redirect } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { SignOut } from "@/components/sign-out"
import { createClient } from "@/lib/supabase/server"

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const { data: identity, error: authError } = await supabase.auth.getClaims()
  if (authError || !identity?.claims.sub) redirect("/login")

  const { data: profile, error } = await supabase.rpc("current_profile").single<{
    full_name: string
    role: "reviewer" | "applicant"
  }>()
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-6 py-4">
          <span className="mr-auto font-semibold">Mortgage Document Checker</span>
          {error || !profile ? <span role="alert">Profile unavailable</span> : (
            <>
              <span>{profile.full_name || identity.claims.email}</span>
              <Badge variant="secondary">{profile.role}</Badge>
            </>
          )}
          <SignOut />
        </div>
      </header>
      {children}
    </>
  )
}
