import { NextRequest } from "next/server"
import { afterEach, expect, it, vi } from "vitest"
import { proxy } from "./proxy"

const getClaims = vi.hoisted(() => vi.fn())
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims } }),
}))

afterEach(() => vi.unstubAllEnvs())

it.each([
  [false, "/", "/login"],
  [false, "/login", null],
  [true, "/login", "/"],
  [true, "/", null],
] as const)("handles signedIn=%s at %s", async (signedIn, path, expected) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-public-key")
  getClaims.mockResolvedValue({ data: signedIn ? { claims: { sub: "demo-user" } } : null })
  const response = await proxy(new NextRequest(new URL(path, "http://localhost")))
  expect(response.headers.get("location")).toBe(expected && new URL(expected, "http://localhost").href)
  expect(response.headers.get("Cache-Control")).toContain("no-store")
})
