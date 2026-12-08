import { createClient } from "@supabase/supabase-js"

const demos = [
  { email: "reviewer@example.com", name: "Demo Reviewer", role: "reviewer" },
  { email: "applicant@example.com", name: "Demo Applicant", role: "applicant" },
] as const

async function main() {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      !["http:", "https:"].includes(url.protocol) || process.env.NODE_ENV === "production") {
    throw new Error("Demo accounts require a local Supabase URL and a development environment.")
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error("Set SUPABASE_SERVICE_ROLE_KEY in .env.local.")
  const admin = createClient(url.href, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const password = "Mortgage-Demo-Only!42"
  const marker = "mortgage-document-checker"
  const existing = new Map<string, string>()
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 })
    if (error) throw error
    for (const user of data.users) {
      const email = user.email?.toLowerCase()
      if (!email || !demos.some(demo => demo.email === email)) continue
      if (user.app_metadata.demo_seed !== marker) {
        throw new Error(`An unrelated account already uses ${email}.`)
      }
      existing.set(email, user.id)
    }
    if (data.users.length < 100) break
  }
  for (const demo of demos) {
    const attributes = {
      password,
      email_confirm: true,
      user_metadata: { full_name: demo.name },
      app_metadata: { demo_seed: marker },
    }
    const id = existing.get(demo.email)
    const { data, error } = id
      ? await admin.auth.admin.updateUserById(id, attributes)
      : await admin.auth.admin.createUser({ ...attributes, email: demo.email })
    if (error) throw error
    const { error: profileError } = await admin.from("profiles").upsert({
      id: data.user.id, full_name: demo.name, role: demo.role,
    })
    if (profileError) throw profileError
    console.log(`Ready: ${demo.email} (${demo.role})`)
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Demo seed failed.")
  process.exitCode = 1
})
