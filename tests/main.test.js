import { afterEach, describe, expect, it, vi } from "vitest";

describe("main entry", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("mounts App.vue and bootstraps browser wiring", async () => {
    vi.resetModules();
    vi.useFakeTimers();
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue("OK"),
    });
    vi.stubGlobal("fetch", fetcher);
    document.body.innerHTML = '<div id="app"></div>';

    await import("../src/main.js");
    await vi.advanceTimersByTimeAsync(0);

    expect(document.querySelector("h1")?.textContent).toBe("tv.ze.gs");
    const labels = [...document.querySelectorAll("a[data-api]")].map(
      (link) => link.textContent,
    );
    expect(labels).toContain("REGZA");
    expect(labels).toContain("YouTube");
    expect(labels).toContain("OK");
    expect(document.getElementById("api_token")).not.toBeNull();
    expect(document.getElementById("api_token_save")).not.toBeNull();
  });
});
