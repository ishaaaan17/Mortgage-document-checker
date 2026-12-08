import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseConfig } from "./lib/supabase/config"

export async function proxy(request: NextRequest) {
  const { url, key } = getSupabaseConfig()
  let response = NextResponse.next({ request })
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options)
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      },
    },
  })
  const { data, error } = await supabase.auth.getClaims()
  const signedIn = !error && Boolean(data?.claims.sub)
  const onLogin = request.nextUrl.pathname === "/login"

  if ((!signedIn && !onLogin) || (signedIn && onLogin)) {
    const destination = new URL(signedIn ? "/" : "/login", request.url)
    const redirect = NextResponse.redirect(destination)
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    redirect.headers.set("Cache-Control", "private, no-store")
    return redirect
  }
  response.headers.set("Cache-Control", "private, no-store")
  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$).*)"],
}
