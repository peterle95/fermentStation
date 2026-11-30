// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { createBatch, createBatchState } from "./domain/batches";
import { createProfileState } from "./domain/profiles";
import { loadWebState, saveWebState } from "./platform/web-store";

vi.mock("./platform/web-store", () => ({ loadWebState: vi.fn(), saveWebState: vi.fn() }));

const profile = createProfileState().profiles[0];
const batch = createBatch(profile, { id: "jar", name: "Kitchen jar", startDate: "2026-11-01" });

beforeEach(() => {
  for (const [name, open] of [["showModal", true], ["close", false]] as const) {
    Object.defineProperty(HTMLDialogElement.prototype, name, { configurable: true, value: function (this: HTMLDialogElement) { this.open = open; } });
  }
  vi.stubGlobal("indexedDB", {});
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(saveWebState).mockResolvedValue();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.mocked(loadWebState).mockReset();
  vi.mocked(saveWebState).mockReset();
});

/** Steps fake time so React can re-render (and schedule the next retry) between timers. */
async function wait(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 500) {
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  }
}

describe("web storage trouble", () => {
  it("shows a calm note without export instructions, never saves over unread data, and recovers on its own", async () => {
    vi.mocked(loadWebState).mockRejectedValueOnce(new Error("busy"))
      .mockResolvedValueOnce({ shell: null, profileState: { profiles: [profile] }, batchState: createBatchState([batch]) });

    render(<App />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const note = screen.getByText(/Couldn't open your saved batches yet/);
    expect(note.textContent).toContain("nothing has been deleted");
    expect(screen.queryByText(/Export/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Retry|backup/ })).toBeNull();
    expect(saveWebState).not.toHaveBeenCalled();

    await act(async () => { await vi.advanceTimersByTimeAsync(2_000); });

    expect(screen.queryByText(/Couldn't open your saved batches/)).toBeNull();
    expect(loadWebState).toHaveBeenCalledTimes(2);
    expect(vi.mocked(saveWebState).mock.calls.at(-1)?.[0].batchState?.batches.map(({ id }) => id)).toEqual(["jar"]);
  });

  it("retries a failed save quietly and mentions it only when it keeps failing", async () => {
    vi.mocked(loadWebState).mockResolvedValue(null);
    vi.mocked(saveWebState).mockRejectedValue(new Error("quota"));

    render(<App />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.queryByText(/Couldn't save/)).toBeNull();

    await wait(7_000);
    expect(saveWebState).toHaveBeenCalledTimes(3);
    expect(screen.getByText(/Couldn't save your latest changes yet/)).toBeTruthy();

    vi.mocked(saveWebState).mockResolvedValue();
    await wait(9_000);
    expect(screen.queryByText(/Couldn't save/)).toBeNull();
  });
});
