import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { getSupabaseConfig } from "./config"

export async function createClient() {
  const jar = await cookies()
  const { url, key } = getSupabaseConfig()
  // Server Components only read cookies. The request proxy persists session refreshes.
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: () => {},
    },
  })
}
