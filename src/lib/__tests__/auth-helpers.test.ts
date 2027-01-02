import { describe, expect, it, afterEach } from "vitest";
import { getAuthRedirectUrl } from "@/lib/auth";

describe("auth redirect URL helper", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it("returns current origin callback URL on web", () => {
    (globalThis as Record<string, unknown>).window = {
      location: { origin: "https://carbsfit.example.com" },
    };
    expect(getAuthRedirectUrl("/auth/callback")).toBe("https://carbsfit.example.com/auth/callback");
    expect(getAuthRedirectUrl("reset-password")).toBe(
      "https://carbsfit.example.com/reset-password",
    );
  });
});
