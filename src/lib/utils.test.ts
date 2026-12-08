import { expect, it } from "vitest"
import { cn } from "./utils"

it("lets a caller override a component's default padding", () => {
  expect(cn("rounded p-2", "p-4")).toBe("rounded p-4")
})
