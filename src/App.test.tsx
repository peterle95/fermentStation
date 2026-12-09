// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setImmediate as yieldToRunner } from "node:timers/promises";
import { App } from "./App";
import { createProfileState } from "./domain/profiles";
import { completeBatchCheck, createBatch, createBatchState } from "./domain/batches";
import { createShellState } from "./domain/shell";
import { iosGuideDismissedKey } from "./platform/ios-install-guide";
import * as camera from "./platform/camera";

// jsdom lacks native top-layer methods. Keep the shim here, not in production;
// native keyboard trapping and focus behavior remain browser QA requirements.
const nativeShowModal = vi.fn(function (this: HTMLDialogElement) {
  if (this.open) throw new DOMException("Dialog is already open", "InvalidStateError");
  this.open = true;
});
const nativeClose = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
const dialogMethods = Object.fromEntries(["showModal", "close"].map((name) => [name, Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name)]));
beforeAll(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value: nativeShowModal },
    close: { configurable: true, value: nativeClose },
  });
});
afterAll(() => {
  for (const name of ["showModal", "close"] as const) {
    const descriptor = dialogMethods[name];
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});

it("dismisses the iOS install guide persistently", () => {
  localStorage.clear();
  vi.spyOn(navigator, "vendor", "get").mockReturnValue("Apple Computer, Inc.");
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
  try {
    const view = render(<App />);
    expect(screen.getByRole("heading", { name: "Add FermentStation to your Home Screen" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss install guide" }));
    expect(screen.queryByRole("button", { name: "Dismiss install guide" })).toBeNull();
    expect(localStorage.getItem(iosGuideDismissedKey)).toBe("true");
    view.unmount();
    render(<App />);
    expect(screen.queryByRole("button", { name: "Dismiss install guide" })).toBeNull();
  } finally {
    cleanup();
    vi.restoreAllMocks();
  }
});

function localDateForTest() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function addDaysForTest(date: string, days: number) {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + days);
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

function profileManagementButton(name: string) {
  return screen.getByRole("button", { name });
}

function showProfileSection(name: string) {
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Profile sections" })).getByRole("radio", { name }));
}

function profileSectionShown(name: string) {
  return within(screen.getByRole("radiogroup", { name: "Profile sections" })).getByRole("radio", { name }).getAttribute("aria-checked") === "true";
}

/** The editor's bottom sheet, portalled to the document body. */
function profileSheet() {
  return within(document.querySelector<HTMLElement>(".pe-sheet")!);
}

function closeProfileSheet() {
  fireEvent.click(profileSheet().getByRole("button", { name: "Done" }));
}

/** Opens a condition card's sheet; only the front card of the stack is exposed, so the others are reached as hidden. */
function openProfileCondition(label: "Temperature" | "pH" | "Duration") {
  showProfileSection("Conditions");
  const name = new RegExp(`^Edit ${label}:`);
  // Only the front card of the stack is exposed; rotate it forward like a user would.
  for (let turns = 0; !screen.queryByRole("button", { name }) && turns < 3; turns++) {
    fireEvent.click(screen.getByRole("button", { name: "Next condition" }));
  }
  fireEvent.click(screen.getByRole("button", { name }));
  return profileSheet();
}

function editProfileStep(index: number, title: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Edit step ${index}:`) }));
  fireEvent.change(profileSheet().getByLabelText("Step name"), { target: { value: title } });
  closeProfileSheet();
}

function newBatchSubmit() {
  return within(screen.getByRole("dialog", { name: "Start a batch" })).getByRole("button", { name: "Start a batch" });
}

/** Opens the selected batch's observation dialog on the advanced logger (the batch detail has no inline logger). */
function openAdvancedLogger() {
  const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
  fireEvent.click(detail.getByRole("button", { name: "Add observation" }));
  const dialog = screen.getByRole("dialog");
  const advanced = within(dialog).queryByRole("button", { name: "Advanced options" });
  if (advanced) fireEvent.click(advanced);
  return dialog;
}

/** Opens the batch menu and drills into one of its tools ("Batch dates", "Recurring checks", "Key measurements"). */
function openMenuView(name: "Batch dates" | "Recurring checks" | "Key measurements") {
  const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
  const toggle = detail.getByRole("button", { name: "Batch menu" });
  if (toggle.getAttribute("aria-expanded") !== "true") fireEvent.click(toggle);
  const menu = document.getElementById("batch-menu")!;
  const back = within(menu).queryByRole("button", { name: "Back to batch menu" });
  if (back) fireEvent.click(back);
  fireEvent.click(within(menu).getByRole("button", { name: new RegExp(`^${name}`) }));
  return menu;
}

/** Shows one section of the selected batch's Guidance tab ("Guidance", "Conditions", "Checks", "Amounts") and returns the pane. */
function showGuidanceSection(name: string) {
  const pane = screen.getByRole("tabpanel", { name: "Guidance" });
  fireEvent.click(within(within(pane).getByRole("radiogroup", { name: "Guidance sections" })).getByRole("radio", { name: new RegExp(`^${name}`) }));
  return within(pane);
}

/** Changes a check's interval on the selected batch's Guidance tab, which saves it straight away. */
function setGuidanceCheckInterval(check: string, days: number) {
  fireEvent.click(showGuidanceSection("Checks").getByRole("button", { name: `Edit ${check}` }));
  fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: String(days) } });
  closeProfileSheet();
}

/** The selected batch's stored check with this name. */
function storedCheck(name: string) {
  return JSON.parse(localStorage.getItem("fermentstation.batches")!).batches.flatMap(({ checks }: { checks: { name: string }[] }) => checks).find((check: { name: string }) => check.name === name);
}

/** Logs a status change for the selected batch through the observation dialog's advanced form. */
function logStatus(status: string) {
  const dialog = within(openAdvancedLogger());
  fireEvent.click(dialog.getByRole("button", { name: "Status change" }));
  fireEvent.change(dialog.getByLabelText("Activity status"), { target: { value: status } });
  fireEvent.click(dialog.getByRole("button", { name: "Log activity" }));
}

/** Expands every collapsed journal entry so its Edit and Delete buttons are in the accessibility tree. */
function expandJournal() {
  for (const entry of document.querySelectorAll<HTMLButtonElement>('.timeline-description[aria-expanded="false"]')) fireEvent.click(entry);
}

/** Opens the observation dialog on the advanced photo form through the detail's "Log photo" shortcut. */
function openPhotoLogger() {
  fireEvent.click(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("button", { name: "Log photo" }));
  return screen.getByRole("dialog");
}

/**
 * Pins "today" to mid-month for tests that look up dates a few days ahead on the Calendar or Upcoming strip.
 * Near a month's end those dates fall in the next month and the tests failed on the calendar alone (CI, 2026-11-30).
 * Only Date is faked, so timers and requestAnimationFrame keep running.
 */
function pinTodayMidMonth() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 8, 12));
}

/**
 * Reports prefers-reduced-motion so DeleteButton deletes at once instead of after its ~1.5 s animation.
 * Used by tests that check what a deletion does, not how the button animates. afterEach unstubs it.
 */
function reduceMotion() {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /prefers-reduced-motion: reduce/.test(query), media: query, addEventListener() {}, removeEventListener() {} }));
}

describe("batch workflow", () => {
  beforeEach(() => { localStorage.clear(); nativeShowModal.mockClear(); nativeClose.mockClear(); vi.spyOn(window, "confirm").mockReturnValue(true); });
  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.mocked(window.confirm).mockRestore();
    // Let worker IPC drain between synchronous DOM workflows instead of
    // starving Vitest's reporting RPC for the duration of the whole file.
    await yieldToRunner();
  });

  it("offers four truthful destinations, direct Settings and a separate start action", () => {
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    expect(navigation.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["My batches", "Checks", "Calendar", "Profiles"]);
    expect(navigation.getByRole("button", { name: "My batches" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(navigation.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
    expect(navigation.getByRole("button", { name: "Calendar" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("region", { name: "Settings" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    expect(screen.getByRole("dialog", { name: "Start a batch" })).toBeTruthy();
  });

  it("navigates through the desktop StaggeredMenu: choosing an item changes the view, marks it current and closes the menu", () => {
    render(<App />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    // Closed, the panel is hidden from assistive technology and inert.
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: "View the calendar" })).toBeNull();
    expect(document.getElementById("staggered-menu-panel")!.hasAttribute("inert")).toBe(true);

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const batches = screen.getByRole("link", { name: "Go to batches" });
    expect(batches.getAttribute("aria-current")).toBe("page");
    expect(document.activeElement).toBe(batches);

    fireEvent.click(screen.getByRole("link", { name: "View the calendar" }));
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(toggle);
    expect(screen.getByRole("link", { name: "View the calendar" }).getAttribute("aria-current")).toBe("page");
    // The social row repeats the destinations and navigates the same way.
    fireEvent.click(within(screen.getByLabelText("Social links")).getByRole("link", { name: "Checks" }));
    expect(document.querySelector(".design-checks-view")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Calendar" })).toBeNull();

    // Escape closes the menu and returns focus to its toggle.
    fireEvent.click(toggle);
    expect(screen.getByRole("link", { name: "Check the status of the batches" }).getAttribute("aria-current")).toBe("page");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);

    // Closed, the scrim is not open and the app behind is not blocked.
    const scrim = document.querySelector<HTMLElement>(".app-menu .sm-scrim")!;
    const behind = [document.querySelector(".content-shell")!, document.querySelector(".sidebar")!, document.querySelector(".design-skip-link")!];
    expect(scrim.getAttribute("aria-hidden")).toBe("true");
    expect(scrim.closest(".app-menu")!.hasAttribute("data-open")).toBe(false);
    for (const element of behind) expect(element.hasAttribute("inert"), element.className).toBe(false);

    // Open, the app behind the scrim is inert: no pointer, no focus.
    fireEvent.click(toggle);
    expect(scrim.closest(".app-menu")!.hasAttribute("data-open")).toBe(true);
    for (const element of behind) expect(element.hasAttribute("inert"), element.className).toBe(true);
    // A mousedown on the scrim does not close yet; its click does, so the click ends on the scrim, not under it.
    const contentClick = vi.fn();
    document.querySelector(".content-shell")!.addEventListener("click", contentClick);
    fireEvent.mouseDown(scrim);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(scrim);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(contentClick).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(toggle);
    for (const element of behind) expect(element.hasAttribute("inert"), element.className).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();

    // The logo takes over the old sidebar's "Home" row: station information.
    fireEvent.click(document.querySelector<HTMLButtonElement>(".app-menu .sm-logo-button")!);
    expect(screen.getByRole("dialog", { name: "Your fermentation station" })).toBeTruthy();
  });

  it("keeps the brand beside the shared Menu and Close control, outside the sliding panel", () => {
    // Desktop with reduced motion: the menu's GSAP slides jump to their end, so the close slide finishes at once.
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: /prefers-reduced-motion: reduce|min-width: 1024px/.test(query), media: query, addEventListener() {}, removeEventListener() {} }));
    try {
      render(<App />);
      const menu = document.querySelector<HTMLElement>(".app-menu")!;
      const panel = document.getElementById("staggered-menu-panel")!;
      const toggle = screen.getByRole("button", { name: "Open menu" });
      const brand = menu.querySelector(".sm-header-brand")!;
      const logo = menu.querySelector<HTMLImageElement>(".sm-logo-img")!;
      expect(decodeURIComponent(logo.getAttribute("src")!)).toContain('fill="#ffffff"');
      expect(brand.textContent).toBe("FermentStation");
      expect(brand.parentElement).toBe(toggle.parentElement);
      // Closed: the toggle is "Menu" beside the logo; the panel is hidden and inert.
      expect(menu.hasAttribute("data-panel-row")).toBe(false);
      expect(panel.querySelector(".sm-panel-brand")).toBeNull();
      expect(panel.getAttribute("aria-hidden")).toBe("true");
      expect(panel.hasAttribute("inert")).toBe(true);

      // Open: one toggle, now the panel's Close control, with no app-name capsule.
      fireEvent.click(toggle);
      expect(menu.hasAttribute("data-panel-row")).toBe(true);
      expect(toggle.getAttribute("aria-label")).toBe("Close menu");
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(panel.getAttribute("aria-hidden")).toBe("false");
      expect(menu.querySelector(".sm-header-brand")).toBe(brand);
      expect(logo.getAttribute("src")).toContain("station-logo.svg");
      expect(within(panel).queryByText("FermentStation")).toBeNull();
      expect(screen.getAllByRole("button", { name: /menu/i })).toEqual([toggle]);

      // The Close control closes, keeps focus and goes back to the topbar.
      toggle.focus();
      fireEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(toggle.getAttribute("aria-label")).toBe("Open menu");
      expect(menu.hasAttribute("data-panel-row")).toBe(false);
      expect(panel.getAttribute("aria-hidden")).toBe("true");
      expect(document.activeElement).toBe(toggle);

      // Escape and the scrim close it the same way.
      for (const close of [() => fireEvent.keyDown(document, { key: "Escape" }), () => fireEvent.click(document.querySelector(".app-menu .sm-scrim")!)]) {
        fireEvent.click(toggle);
        expect(menu.hasAttribute("data-panel-row")).toBe(true);
        close();
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        expect(menu.hasAttribute("data-panel-row")).toBe(false);
        expect(document.activeElement).toBe(toggle);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows real dated readings without opening tools and explains paused checks", () => {
    const today = localDateForTest();
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Measured jar", startDate: today });
    batch.status = "to-fridge";
    batch.timeline.push({ id: "ph", kind: "ph", date: today, value: 3.7 }, { id: "temp", kind: "temperature", date: today, value: 19 });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    const readings = detail.getByLabelText("Latest observed readings");
    expect(readings.textContent).toContain("3.7");
    expect(readings.textContent).toContain("19 °C");
    expect(readings.querySelectorAll(`time[datetime="${today}"]`)).toHaveLength(2);
    expect(detail.getByText("Recurring checks paused while this batch is not active.")).toBeTruthy();
    expect(detail.queryByRole("button", { name: "Log activity" })).toBeNull();
  });

  it("keeps draft nodes, focus and files when replacement or explicit discard is declined", () => {
    const today = localDateForTest();
    const profile = createProfileState().profiles[0];
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: today });
    first.timeline.push({ id: "note", kind: "note", date: today, text: "Saved note" });
    const second = createBatch(profile, { id: "second", name: "Second jar", startDate: today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second])));
    render(<App />);
    openAdvancedLogger();
    fireEvent.click(screen.getByRole("button", { name: "Photo" }));
    const file = screen.getByLabelText("Photo") as HTMLInputElement;
    const selected = new File(["photo"], "unsaved.jpg", { type: "image/jpeg" });
    fireEvent.change(file, { target: { files: [selected] } });
    const context = screen.getByLabelText("Activity context") as HTMLTextAreaElement;
    fireEvent.change(context, { target: { value: "Keep this draft" } });
    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: "Batch menu" }));
    context.focus();
    vi.mocked(window.confirm).mockReturnValue(false);
    for (const action of ["Open Second jar", `Edit note from ${today}`, "Delete batch", "Discard draft"]) {
      fireEvent.click(screen.getByRole("button", { name: action }));
      expect(screen.getByLabelText("Activity context")).toBe(context);
      expect(context.value).toBe("Keep this draft");
      expect(file.files?.[0]).toBe(selected);
      expect(document.activeElement).toBe(context);
    }
    const unload = new Event("beforeunload", { cancelable: true });
    fireEvent(window, unload);
    expect(unload.defaultPrevented).toBe(true);
    expect(window.confirm).toHaveBeenCalledTimes(4);
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
    expect(context.value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Open Second jar" }));
    expect(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("heading", { name: "Second jar" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toHaveLength(1);
  });

  it("saves Guidance measurements as you type, so switching batches never asks to discard them", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], inputs: [{ name: "Tea", unit: "l" as const }], calculations: [] };
    const batches = ["First", "Second"].map((name) => createBatch(profile, { id: name, name, startDate: today }));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState(batches)));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open First" }));
    fireEvent.change(showGuidanceSection("Amounts").getByLabelText("Tea (l)"), { target: { value: "3" } });
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches.find(({ id }: { id: string }) => id === "First").inputValues.Tea).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "Open Second" }));
    expect(window.confirm).not.toHaveBeenCalled();
    expect((showGuidanceSection("Amounts").getByLabelText("Tea (l)") as HTMLInputElement).value).toBe("");
  });

  it("advances the same basic logger without losing its note, reading or chosen date", () => {
    const today = localDateForTest();
    const past = addDaysForTest(today, -1);
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Add observation" }));
    const dialog = screen.getByRole("dialog");
    const form = dialog.querySelector("form");
    const textarea = within(dialog).getByLabelText("Observation");
    fireEvent.change(textarea, { target: { value: "Aroma is changing" } });
    fireEvent.change(within(dialog).getByLabelText("Temperature reading (°C)"), { target: { value: "20" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Advanced options" }));
    expect(within(dialog).getByLabelText("Activity context")).toBe(textarea);
    expect(dialog.querySelector("form")).toBe(form);
    fireEvent.change(within(dialog).getByLabelText("Activity date"), { target: { value: past } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([
      expect.objectContaining({ kind: "temperature", value: 20, date: past }),
      expect.objectContaining({ kind: "note", text: "Aroma is changing", date: past }),
    ]);
  });

  it("keeps an asynchronous camera capture through resizing and ignores it after explicit discard", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    let resolvePhoto!: (photo: camera.CapturedPhoto) => void;
    const available = vi.spyOn(camera, "isNativeCameraAvailable").mockReturnValue(true);
    const capture = vi.spyOn(camera, "captureNativePhoto").mockImplementation(() => new Promise((resolve) => { resolvePhoto = resolve; }));
    const oldWidth = window.innerWidth;
    try {
      render(<App />);
      const form = document.querySelector("#batch-activity-form");
      for (const discard of [false, true]) {
        fireEvent.click(within(openPhotoLogger()).getByRole("button", { name: "Take photo" }));
        for (const width of [1440, 1024, 1023, 600, 390]) {
          Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
          fireEvent(window, new Event("resize"));
          expect(document.querySelector("#batch-activity-form")).toBe(form);
        }
        if (discard) fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
        await act(async () => resolvePhoto({ name: "camera.jpg", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,cGhvdG8=" }));
        if (discard) expect(screen.queryByText("Photo captured. Add a caption or save the activity.")).toBeNull();
        else {
          expect(screen.getByText("Photo captured. Add a caption or save the activity.")).toBeTruthy();
          fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
        }
      }
      capture.mockRejectedValueOnce(new Error("Permission denied"));
      fireEvent.click(within(openPhotoLogger()).getByRole("button", { name: "Take photo" }));
      await act(async () => {});
      expect(within(form as HTMLElement).getByRole("alert").textContent).toContain("Camera unavailable: Permission denied");
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([]);
    } finally {
      available.mockRestore();
      capture.mockRestore();
      Object.defineProperty(window, "innerWidth", { configurable: true, value: oldWidth });
    }
  });

  it("reports failed file reads inside the logger while retaining the selected file and caption", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    let reader!: FileReader;
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { reader = this; });
    try {
      render(<App />);
      openAdvancedLogger();
      fireEvent.click(screen.getByRole("button", { name: "Photo" }));
      const file = screen.getByLabelText("Photo") as HTMLInputElement;
      const selected = new File(["bytes"], "unreadable.jpg", { type: "image/jpeg" });
      fireEvent.change(file, { target: { files: [selected] } });
      const caption = screen.getByLabelText("Caption") as HTMLInputElement;
      fireEvent.change(caption, { target: { value: "Keep my caption" } });
      fireEvent.submit(file.closest("form")!);
      await act(async () => reader.dispatchEvent(new Event("error")));
      expect(within(file.closest("form")!).getByRole("alert").textContent).toContain("Could not read this photograph");
      expect(file.files?.[0]).toBe(selected);
      expect(caption.value).toBe("Keep my caption");
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([]);
    } finally { read.mockRestore(); }
  });

  it("does not save a pending photograph or context after an explicit discard", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    let reader!: FileReader;
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { reader = this; });
    try {
      render(<App />);
      openAdvancedLogger();
      fireEvent.click(screen.getByRole("button", { name: "Photo" }));
      const file = screen.getByLabelText("Photo") as HTMLInputElement;
      fireEvent.change(file, { target: { files: [new File(["bytes"], "abandoned.jpg", { type: "image/jpeg" })] } });
      fireEvent.change(screen.getByLabelText("Activity context"), { target: { value: "Also abandoned" } });
      fireEvent.submit(file.closest("form")!);
      fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
      await act(async () => {
        Object.defineProperty(reader, "result", { value: "data:image/jpeg;base64,cGhvdG8=" });
        reader.dispatchEvent(new Event("load"));
      });
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([]);
    } finally { read.mockRestore(); }
  });

  it("retries detail and timeline photographs without replacing original bytes", () => {
    const today = localDateForTest();
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: today });
    batch.timeline.push({ id: "photo", kind: "photo", date: today, name: "jar.jpg", caption: "My jar", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,cGhvdG8=" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    for (const image of detail.getAllByRole("img")) fireEvent.error(image);
    const retries = detail.getAllByRole("button", { name: "Retry photograph" });
    expect(retries).toHaveLength(2);
    for (const retry of retries) fireEvent.click(retry);
    expect(detail.getAllByRole("img").map((image) => image.getAttribute("src"))).toEqual([batch.timeline[0].kind === "photo" ? batch.timeline[0].dataUrl : "", "data:image/jpeg;base64,cGhvdG8="]);
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual(batch.timeline);
  });

  it("keeps Start a batch available without profiles and links its guidance to Profiles", () => {
    localStorage.setItem("fermentstation.profiles", JSON.stringify({ profiles: [] }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    const dialog = within(screen.getByRole("dialog", { name: "Start a batch" }));
    expect(dialog.getByText("Create or restore a fermentation profile before starting a batch.")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Open Profiles" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "No fermentation profiles yet" })).toBeTruthy();
  });

  it("keeps My batches as one list and moves the kitchen summary to Checks", () => {
    const today = localDateForTest();
    const profile = createProfileState().profiles[0];
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: today, today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first])));
    render(<App />);
    expect(screen.queryByRole("group", { name: "My batches view" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Kitchen summary" })).toBeNull();
    const filters = within(screen.getByRole("radiogroup", { name: "Filter batches by status" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "First" } });
    fireEvent.click(screen.getByRole("button", { name: "Sort batches by finish date" }));
    fireEvent.click(filters.getByRole("radio", { name: "Active" }));
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("First");
    expect(screen.getByRole("button", { name: "Sort batches by finish date" }).getAttribute("aria-pressed")).toBe("true");
    expect(filters.getByRole("radio", { name: "Active" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("button", { name: "Open First jar" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    expect(within(document.querySelector(".design-checks-view")!).getByRole("region", { name: "Kitchen summary" })).toBeTruthy();
  });

  it("keeps a failed user photo truthful and recoverable without replacing the saved original", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Photo jar", startDate: localDateForTest() });
    batch.timeline.push({ id: "photo", kind: "photo", date: localDateForTest(), name: "my-jar.jpg", mimeType: "image/jpeg", caption: "My jar", dataUrl: "data:image/jpeg;base64,cGhvdG8=" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const card = within(screen.getByRole("button", { name: "Open Photo jar" }).closest("article")!);
    const photo = card.getByRole("img", { name: "Batch photograph: My jar" });
    fireEvent.error(photo);
    expect(card.getByRole("img", { name: "Batch photograph unavailable; original retained" })).toBeTruthy();
    expect(card.queryByRole("img", { name: / photograph$/ })).toBeNull();
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline[0].dataUrl).toBe("data:image/jpeg;base64,cGhvdG8=");
  });

  it("opens a batch card only by sliding its pill's circle to the end or by the keyboard, never by a click or tap", () => {
    const profile = createProfileState().profiles[0];
    const today = localDateForTest();
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: today, today });
    const second = createBatch(profile, { id: "second", name: "Second jar", startDate: today, today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second])));
    render(<App />);
    const pill = () => screen.getByRole("button", { name: "Open Second jar" });
    const card = () => pill().closest("article")!;
    const opened = () => pill().getAttribute("aria-pressed") === "true";
    expect(card().tagName).toBe("ARTICLE");
    expect(opened()).toBe(false);
    // A pointer tap on the pill, and a click anywhere on the card, do nothing.
    fireEvent.pointerDown(pill(), { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(pill(), { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.click(pill(), { detail: 1 });
    fireEvent.click(within(card()).getByRole("heading", { name: "Second jar" }), { detail: 1 });
    expect(opened()).toBe(false);
    // The card has no chips: only the name, profile, progress, photo and pill.
    expect(card().querySelector(".design-batch-chip, .status")).toBeNull();
    // A vertical drag on the pill is the page's scroll, not a slide; a drag on the card body outside the pill does nothing.
    fireEvent.pointerDown(pill(), { button: 0, pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill(), { pointerId: 2, clientX: 4, clientY: 120 });
    fireEvent.pointerUp(pill(), { pointerId: 2, clientX: 4, clientY: 120 });
    expect(opened()).toBe(false);
    fireEvent.pointerDown(card(), { button: 0, pointerId: 5, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(card(), { pointerId: 5, clientX: 100, clientY: 0 });
    fireEvent.pointerUp(card(), { pointerId: 5, clientX: 100, clientY: 0 });
    expect(opened()).toBe(false);
    expect(pill().classList.contains("dragging")).toBe(false);
    // A short slide fades "Swipe for more" in proportion and moves the circle, then springs back without opening.
    fireEvent.pointerDown(pill(), { button: 0, pointerId: 3, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill(), { pointerId: 3, clientX: 12, clientY: 1 });
    expect(pill().classList.contains("dragging")).toBe(true);
    expect(pill().style.getPropertyValue("--swipe-x")).toBe("12px");
    expect(Number(pill().style.getPropertyValue("--swipe-progress"))).toBeCloseTo(0.25, 2);
    fireEvent.pointerUp(pill(), { pointerId: 3, clientX: 12, clientY: 1 });
    expect(opened()).toBe(false);
    expect(pill().classList.contains("dragging")).toBe(false);
    expect(pill().style.getPropertyValue("--swipe-x")).toBe("0px");
    // Slide to unlock: released at 40 of 48 (83 %, short of the 90 % threshold) the circle springs back without opening.
    fireEvent.pointerDown(pill(), { button: 0, pointerId: 6, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill(), { pointerId: 6, clientX: 40, clientY: 1 });
    expect(Number(pill().style.getPropertyValue("--swipe-progress"))).toBeCloseTo(40 / 48, 2);
    fireEvent.pointerUp(pill(), { pointerId: 6, clientX: 40, clientY: 1 });
    expect(opened()).toBe(false);
    expect(pill().style.getPropertyValue("--swipe-x")).toBe("0px");
    // Slid to the pill's end (the track is clamped there), the release opens the batch.
    fireEvent.pointerDown(pill(), { button: 0, pointerId: 4, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill(), { pointerId: 4, clientX: 100, clientY: 2 });
    // A touch's implicit capture on the circle moving to the pill fires a bubbling lostpointercapture; the slide survives it.
    fireEvent.lostPointerCapture(pill().querySelector(".design-batch-circle")!, { pointerId: 4 });
    expect(Number(pill().style.getPropertyValue("--swipe-progress"))).toBe(1);
    fireEvent.pointerUp(pill(), { pointerId: 4, clientX: 100, clientY: 2 });
    expect(opened()).toBe(true);
    // Keyboard activation of the focusable pill (Enter or Space fire a click with detail 0) opens a batch too.
    const firstPill = screen.getByRole("button", { name: "Open First jar" });
    firstPill.focus();
    expect(document.activeElement).toBe(firstPill);
    fireEvent.click(firstPill, { detail: 0 });
    expect(firstPill.getAttribute("aria-pressed")).toBe("true");
    expect(opened()).toBe(false);
  });

  it("returns from a calendar batch to its original month and from a check to Checks", async () => {
    pinTodayMidMonth();
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ name: "Taste", intervalDays: 2 }] };
    const batch = { ...createBatch(profile, { id: "jar", name: "Return jar", startDate: today, today }), finishDate: addDaysForTest(today, 40) };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    const month = screen.getByRole("grid").getAttribute("aria-label");
    fireEvent.click(screen.getByRole("button", { name: `Open Return jar for ${batch.finishDate}` }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Open Return jar" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to Calendar" }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).toBe(month);
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    const trigger = screen.getByRole("button", { name: "Open Return jar for Taste" });
    trigger.focus();
    fireEvent.click(trigger);
    const back = screen.getByRole("button", { name: "Back to Checks" });
    back.focus();
    fireEvent.click(back);
    await act(async () => { await new Promise(requestAnimationFrame); });
    expect(screen.getByRole("heading", { name: "Your batch checks" })).toBeTruthy();
    expect(document.activeElement).toBe(trigger);
  });

  it("restores focus to the originating day after opening a day-picker choice", async () => {
    pinTodayMidMonth();
    const today = localDateForTest();
    const finishDate = addDaysForTest(today, 2);
    const profile = createProfileState().profiles[0];
    const batches = ["First", "Second"].map((name) => ({ ...createBatch(profile, { id: name, name, startDate: today, today }), finishDate }));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState(batches)));
    render(<App />);
    for (const calendar of [true, false]) {
      fireEvent.click(screen.getByRole("button", { name: calendar ? "Calendar" : "Checks" }));
      const trigger = screen.getByRole("button", { name: `Choose a batch for ${finishDate}` });
      trigger.focus();
      fireEvent.click(trigger);
      if (calendar) fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Preview First" }));
      const choice = within(screen.getByRole("dialog")).getByRole("button", { name: "Open First" });
      choice.focus();
      fireEvent.click(choice);
      fireEvent.click(screen.getByRole("button", { name: calendar ? "Back to Calendar" : "Back to Checks" }));
      await act(async () => { await new Promise(requestAnimationFrame); });
      expect(document.activeElement).toBe(trigger);
    }
  });

  it("keeps batch tools in the menu card and drills into one tool at a time, so the detail ends at Add observation", () => {
    reduceMotion();
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], inputs: [{ name: "Tea", unit: "l" as const }], calculations: [{ name: "Sugar", unit: "g" as const, input: "Tea", amount: 5, per: 1, instruction: "Dissolve it in your {input} of tea.", reason: "5 g for each litre of tea" }], checks: [{ name: "Taste", intervalDays: 2 }] };
    const batch = createBatch(profile, { id: "jar", startDate: today });
    batch.timeline.push({ id: "note", kind: "note", date: today, text: "Real note" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    const menuToggle = detail.getByRole("button", { name: "Batch menu" });
    expect(menuToggle.tagName).toBe("BUTTON"); // native keyboard activation, no custom key handling
    expect(menuToggle.getAttribute("aria-expanded")).toBe("false");
    expect(menuToggle.closest(".design-detail-top")).toBeTruthy();
    expect(menuToggle.getAttribute("aria-controls")).toBe("batch-menu");
    for (const name of ["Take photo", "Delete batch", `Edit note from ${today}`, "Log activity", "Add check"]) {
      expect(detail.queryByRole("button", { name })).toBeNull();
    }
    expect(detail.queryByLabelText("Finish date")).toBeNull();
    expect(document.querySelector(".meas-grid, .batch-management, .wb-panel:not(.activity-logger)")).toBeNull();
    expect(detail.getByText("Real note")).toBeTruthy();
    expect(detail.getByRole("heading", { name: /Batch timeline/ }).tagName).toBe("H3");
    expect(detail.getByText("Note", { selector: ".timeline-entry strong" })).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Real note" }));
    expect(detail.getByRole("button", { name: `Edit note from ${today}` })).toBeTruthy();
    menuToggle.focus();
    fireEvent.click(menuToggle); // native keyboard activation dispatches click too
    const menu = within(detail.getByRole("group", { name: `${batch.name} menu` }));
    expect(detail.queryByLabelText("Finish date")).toBeNull();
    // The batch's Guidance tab runs its checks, so the menu has no check editor.
    expect(menu.queryByRole("button", { name: /^Recurring checks/ })).toBeNull();
    const views = [["Batch dates", "Finish date"]] as const;
    for (const [row, field] of views) {
      fireEvent.click(menu.getByRole("button", { name: new RegExp(`^${row}`) }));
      expect(menuToggle.getAttribute("aria-expanded")).toBe("true");
      expect(menu.getByRole("heading", { name: row })).toBeTruthy();
      expect(menu.getByLabelText(field)).toBeTruthy();
      expect(document.activeElement).toBe(menu.getByRole("button", { name: "Back to batch menu" }));
      expect(menu.queryByRole("button", { name: "Delete batch" })).toBeNull();
      fireEvent.keyDown(document, { key: "Escape" }); // Escape leaves the tool for the list first
      expect(menuToggle.getAttribute("aria-expanded")).toBe("true");
      expect(document.activeElement).toBe(menu.getByRole("button", { name: new RegExp(`^${row}`) }));
    }
    fireEvent.click(menu.getByRole("button", { name: /^Key measurements/ }));
    expect(document.querySelector("#batch-menu .meas-grid")).toBeTruthy();
    fireEvent.click(menu.getByRole("button", { name: "Back to batch menu" }));
    expect(menu.getByRole("button", { name: "Delete batch" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menuToggle.getAttribute("aria-expanded")).toBe("false");
    expect(detail.queryByLabelText("Taste interval days")).toBeNull();
  });

  it("opens the batch menu from the plus toggle and closes it with Escape, the toggle or a press outside", () => {
    const batch = { ...createBatch(createProfileState().profiles[0], { id: "jar", name: "Menu jar", startDate: localDateForTest() }), finishDate: "2026-12-24" };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    const toggle = detail.getByRole("button", { name: "Batch menu" });
    const card = document.getElementById("batch-menu")!;
    expect(card.hidden).toBe(true);
    expect(detail.queryByRole("switch", { name: "Notifications for Menu jar" })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(card.hidden).toBe(false);
    const group = within(detail.getByRole("group", { name: "Menu jar menu" }));
    expect(document.activeElement).toBe(group.getByRole("switch", { name: "Notifications for Menu jar" }));
    expect(group.getByRole("button", { name: /^Batch dates/ }).textContent).toContain("Finish 24 Dec");
    expect(group.queryByRole("button", { name: /^Recurring checks/ })).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(card.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(card.hidden).toBe(true);
    fireEvent.click(toggle);
    fireEvent.pointerDown(document.body);
    expect(card.hidden).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("mutes notifications, reveals dates, discards changes and deletes the batch from the batch menu", () => {
    reduceMotion();
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Menu jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    const toggle = detail.getByRole("button", { name: "Batch menu" });
    const stored = () => JSON.parse(localStorage.getItem("fermentstation.batches")!).batches as { id: string; notificationsMuted?: boolean }[];
    fireEvent.click(toggle);
    const notifications = detail.getByRole("switch", { name: "Notifications for Menu jar" });
    expect(notifications.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(notifications);
    expect(notifications.getAttribute("aria-checked")).toBe("false");
    expect(stored()[0].notificationsMuted).toBe(true);
    expect(detail.queryByText(/Batch notifications/)).toBeNull(); // the switch shows its own state; no extra message
    expect(toggle.getAttribute("aria-expanded")).toBe("true"); // a switch leaves the menu open
    fireEvent.click(detail.getByRole("button", { name: /^Batch dates/ }));
    expect(toggle.getAttribute("aria-expanded")).toBe("true"); // the card turns into the tool
    expect(detail.getByLabelText("Finish date")).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Back to batch menu" }));
    fireEvent.click(detail.getByRole("button", { name: /^Discard changes/ }));
    expect(detail.getByText("Unsaved tool changes discarded. Saved values kept.")).toBeTruthy();
    fireEvent.click(within(detail.getByRole("group", { name: "Menu jar menu" })).getByRole("button", { name: "Delete batch" }));
    expect(window.confirm).toHaveBeenLastCalledWith("Move Menu jar to Recently deleted? It can be restored for seven days.");
    expect(document.querySelector(".app-shell")?.classList.contains("has-open-batch")).toBe(false);
  });

  it("keeps the dialog-only logger's draft nodes while the modal leaves the scroller unchanged", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const detail = screen.getByRole("complementary", { name: "Selected batch" });
    const form = document.querySelector<HTMLFormElement>("#batch-activity-form")!;
    const dialog = form.closest("dialog")!;
    expect(dialog.closest("[hidden]")).toBeTruthy();
    expect(within(detail).queryByRole("button", { name: "Log activity" })).toBeNull();
    detail.scrollTop = 123;
    expect(openPhotoLogger()).toBe(dialog);
    expect(dialog.closest("[hidden]")).toBeNull();
    expect(detail.scrollTop).toBe(123);
    const textarea = form.querySelector("textarea")!;
    const date = form.querySelector<HTMLInputElement>('[name="date"]')!;
    const file = form.querySelector<HTMLInputElement>('[name="photo"]')!;
    const selected = new File(["photo"], "draft.jpg", { type: "image/jpeg" });
    fireEvent.change(file, { target: { files: [selected] } });
    fireEvent.change(textarea, { target: { value: "Unsent draft" } });
    fireEvent.change(date, { target: { value: addDaysForTest(localDateForTest(), -2) } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(dialog.closest("[hidden]")).toBeTruthy();
    expect(within(detail).queryByRole("button", { name: "Log activity" })).toBeNull();
    for (const route of ["Checks", "Profiles", "My batches"]) {
      fireEvent.click(screen.getByRole("button", { name: route }));
      for (const width of [344, 884]) {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
        fireEvent(window, new Event("resize"));
        expect(document.querySelector("#batch-activity-form")).toBe(form);
        expect(form.closest("dialog")).toBe(dialog);
        expect(form.querySelector("textarea")).toBe(textarea);
        expect(form.querySelector('[name="date"]')).toBe(date);
        expect(form.querySelector('[name="photo"]')).toBe(file);
        expect(file.files?.[0]).toBe(selected);
      }
    }
    openAdvancedLogger();
    expect(textarea.value).toBe("Unsent draft");
    expect(date.value).toBe(addDaysForTest(localDateForTest(), -2));
    expect(within(detail).getByRole("button", { name: "Log activity" })).toBeTruthy();
  });

  it("shows the kitchen overview, care queue and upcoming strip on Checks", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ name: "Taste", intervalDays: 2 }] };
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: addDaysForTest(today, -2), today });
    const second = createBatch(profile, { id: "second", name: "Second jar", startDate: addDaysForTest(today, -2), today });
    const ready = { ...createBatch(profile, { id: "ready", name: "Ready jar", startDate: today }), status: "ready" as const };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second, ready])));
    render(<App />);
    expect(screen.queryByRole("region", { name: "Kitchen summary" })).toBeNull();
    expect(screen.queryByRole("region", { name: /Upcoming/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open ready batch Ready jar" })).toBeNull();
    const filters = within(screen.getByRole("radiogroup", { name: "Filter batches by status" }));
    fireEvent.click(filters.getByRole("radio", { name: "Attention" }));
    expect(screen.getByRole("button", { name: "Open First jar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open ready batch Ready jar" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    const checks = within(document.querySelector(".design-checks-view")!);
    expect(checks.getByRole("region", { name: "Kitchen summary" }).textContent).toContain("1 ready to enjoy");
    expect(checks.getByRole("button", { name: "Complete Taste for First jar" })).toBeTruthy();
    expect(checks.getByRole("button", { name: "Open ready batch Ready jar" })).toBeTruthy();
    expect(within(checks.getByRole("region", { name: "Upcoming · next 7 days" })).getByRole("button", { name: `Choose a batch for ${today}` })).toBeTruthy();
    fireEvent.click(checks.getByRole("link", { name: "Open calendar" }));
    expect(screen.getByRole("region", { name: "Fermentation calendar" })).toBeTruthy();
  });

  it("reveals restored photos before logger focus and ignores restoration for an unmounted batch", async () => {
    const today = localDateForTest();
    const profile = createProfileState().profiles[0];
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: today });
    const second = createBatch(profile, { id: "second", name: "Second jar", startDate: today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second])));
    const listeners: Array<(photo: camera.CapturedPhoto) => void> = [];
    const dispose = vi.fn();
    const listen = vi.spyOn(camera, "listenForRestoredCameraPhoto").mockImplementation(async (listener) => { listeners.push(listener); return dispose; });
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { frames.push(callback); return frames.length; });
    const photo = { name: "restored.jpg", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,cGhvdG8=" };
    try {
      render(<App />);
      await act(async () => {});
      const firstListener = listeners[0];
      fireEvent.click(screen.getByRole("button", { name: "Open Second jar" }));
      await act(async () => {});
      expect(dispose).toHaveBeenCalledTimes(1);
      const form = document.querySelector<HTMLFormElement>("#batch-activity-form")!;
      const dialog = form.closest("dialog")!;
      const textarea = form.querySelector("textarea")!;
      const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
      act(() => firstListener(photo));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByText("Photo captured. Add a caption or save the activity.")).toBeNull();
      act(() => listeners.at(-1)!(photo));
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(form.closest("[hidden]")).toBeNull();
      // The restored photo opens the observation dialog, which lands focus on its Close button.
      expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close dialog" }));
      expect(within(form).getByLabelText("Photo")).toBeTruthy();
      expect(screen.getByText("Photo captured. Add a caption or save the activity.")).toBeTruthy();
      act(() => listeners.at(-1)!({ ...photo, name: "latest.jpg" }));
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(dialog.closest("[hidden]")).toBeNull();
      expect(document.querySelector("#batch-activity-form")).toBe(form);
      expect(form.querySelector("textarea")).toBe(textarea);
      fireEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
      expect(stored.batches[0].timeline).toEqual([]);
      expect(stored.batches[1].timeline).toEqual([expect.objectContaining({ kind: "photo", name: "latest.jpg" })]);
      expect(screen.queryByRole("dialog")).toBeNull();
    } finally { cleanup(); listen.mockRestore(); raf.mockRestore(); }
  });

  it("promotes the one observation logger and demotes without losing nodes or drafts", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Observation jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const form = document.querySelector<HTMLFormElement>("#batch-activity-form")!;
    const textarea = form.querySelector("textarea")!;
    const date = form.querySelector<HTMLInputElement>('[name="date"]')!;
    const file = form.querySelector<HTMLInputElement>('[name="photo"]')!;
    const dialog = form.closest("dialog")!;
    expect(dialog).toBeTruthy();
    expect(dialog.open).toBe(true);
    const before = localStorage.getItem("fermentstation.batches");
    const trigger = screen.getByRole("button", { name: "Add observation" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getAllByRole("dialog")).toEqual([dialog]);
    expect(nativeClose.mock.invocationCallOrder[0]).toBeLessThan(nativeShowModal.mock.invocationCallOrder[0]);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(within(dialog).getByLabelText("Observation")).toBe(textarea);
    expect(textarea.maxLength).toBe(500);
    expect(textarea.placeholder).toBe("What do you notice about this batch?");
    const temperature = within(dialog).getByLabelText("Temperature reading (°C)") as HTMLInputElement;
    expect([temperature.value, temperature.min, temperature.max, temperature.step]).toEqual(["", "-20", "100", "0.1"]);
    expect(dialog.textContent).toContain("Add a note, a reading, or both.");
    expect(date.closest("label")!.hidden).toBe(true);
    fireEvent.change(textarea, { target: { value: "Keep this observation" } });
    fireEvent.change(temperature, { target: { value: "0" } });
    fireEvent.click(dialog);
    expect(screen.getByRole("dialog")).toBe(dialog);
    for (const dismiss of ["Cancel", "Close dialog", "Escape"]) {
      if (dismiss === "Escape") fireEvent(dialog, new Event("cancel", { cancelable: true }));
      else fireEvent.click(within(dialog).getByRole("button", { name: dismiss }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(dialog.open).toBe(true); // nonmodal inline, not a fake modal
      expect(document.activeElement).toBe(trigger);
      for (const route of dismiss === "Cancel" ? ["Checks", "Profiles", "My batches"] : []) {
        fireEvent.click(screen.getByRole("button", { name: route }));
        for (const width of [344, 884]) {
          Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
          fireEvent(window, new Event("resize"));
          expect(document.querySelectorAll("#batch-activity-form")).toHaveLength(1);
          expect(document.querySelector("#batch-activity-form")).toBe(form);
          expect(form.closest("dialog")).toBe(dialog);
          expect(form.querySelector("textarea")).toBe(textarea);
          expect(form.querySelector('[name="date"]')).toBe(date);
          expect(form.querySelector('[name="photo"]')).toBe(file);
        }
      }
      fireEvent.click(trigger);
      fireEvent(dialog, new Event("close")); // queued inline close must not close the reopened modal
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(textarea.value).toBe("Keep this observation");
      expect(temperature.value).toBe("0");
    }
    expect(localStorage.getItem("fermentstation.batches")).toBe(before);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(dialog.open).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    { note: "Note only", temperature: "", kinds: ["note"] },
    { note: "", temperature: "21.5", kinds: ["temperature"] },
    { note: "", temperature: "0", kinds: ["temperature"] },
    { note: "  Both together  ", temperature: "18", kinds: ["note", "temperature"] },
  ])("records a basic observation atomically ($note/$temperature)", ({ note, temperature, kinds }) => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ name: "Taste", intervalDays: 1 }] };
    const batch = createBatch(profile, { id: "jar", startDate: addDaysForTest(today, -3), today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Add observation" }));
    const dialog = screen.getByRole("dialog", { name: "Add observation" });
    fireEvent.change(within(dialog).getByLabelText("Observation"), { target: { value: note } });
    fireEvent.change(within(dialog).getByLabelText("Temperature reading (°C)"), { target: { value: temperature } });
    fireEvent.click(screen.getByRole("button", { name: "Complete check: Taste for this batch" }));
    const save = vi.spyOn(Storage.prototype, "setItem");
    try {
      fireEvent.click(within(dialog).getByRole("button", { name: "Add observation" }));
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
      const entries = stored.timeline.filter(({ kind }: { kind: string }) => kind !== "check");
      expect(entries.map(({ kind }: { kind: string }) => kind)).toEqual(kinds);
      expect(new Set(entries.map(({ id }: { id: string }) => id)).size).toBe(entries.length);
      expect(entries.every(({ date }: { date: string }) => date === today)).toBe(true);
      if (note) expect(entries[0].text).toBe(note.trim());
      if (temperature !== "") expect(entries.find(({ kind }: { kind: string }) => kind === "temperature").value).toBe(Number(temperature));
      expect(stored.timeline.filter(({ kind }: { kind: string }) => kind === "check")).toHaveLength(1);
      expect(stored.checks[0].lastCompletedDate).toBe(today);
      expect(save.mock.calls.filter(([key]) => key === "fermentstation.batches")).toHaveLength(1);
      expect(screen.queryByRole("dialog")).toBeNull();
    } finally { save.mockRestore(); }
  });

  it("validates empty and out-of-range observations without writes and clears errors on input", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Add observation" }));
    const dialog = screen.getByRole("dialog");
    const textarea = within(dialog).getByLabelText("Observation") as HTMLTextAreaElement;
    const temperature = within(dialog).getByLabelText("Temperature reading (°C)") as HTMLInputElement;
    const submit = within(dialog).getByRole("button", { name: "Add observation" });
    const before = localStorage.getItem("fermentstation.batches");
    fireEvent.click(submit);
    expect(textarea.validationMessage).toBe("Add a note or a temperature reading.");
    fireEvent.input(temperature, { target: { value: "0" } });
    expect(textarea.validationMessage).toBe("");
    for (const value of ["-20.1", "100.1", "1.25"]) {
      fireEvent.input(temperature, { target: { value } });
      expect(temperature.checkValidity()).toBe(false);
      fireEvent.click(submit);
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(localStorage.getItem("fermentstation.batches")).toBe(before);
    }
    fireEvent.input(textarea, { target: { value: "A valid note" } });
    fireEvent.input(temperature, { target: { value: "" } });
    fireEvent.click(submit);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stores a basic Fahrenheit observation in Celsius and announces success for 3500ms", () => {
    vi.useFakeTimers();
    try {
      const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
      localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
      localStorage.setItem("fermentstation.shell", JSON.stringify({ ...createShellState(), units: "imperial" }));
      render(<App />);
      const trigger = screen.getByRole("button", { name: "Add observation" });
      fireEvent.click(trigger);
      const dialog = screen.getByRole("dialog", { name: "Add observation" });
      const temperature = within(dialog).getByLabelText("Temperature reading (°F)") as HTMLInputElement;
      expect([temperature.value, temperature.min, temperature.max, temperature.step]).toEqual(["", "-4", "212", "0.1"]);
      const submit = within(dialog).getByRole("button", { name: "Add observation" });
      fireEvent.click(submit);
      expect(screen.queryByRole("status")).toBeNull();
      fireEvent.input(temperature, { target: { value: "68" } });
      fireEvent.change(within(dialog).getByLabelText("Observation"), { target: { value: "A cool room" } });
      fireEvent.click(submit);
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
      expect(stored.timeline).toEqual([
        expect.objectContaining({ kind: "note", text: "A cool room" }),
        expect.objectContaining({ kind: "temperature", value: 20 }),
      ]);
      expect(screen.getByText("Temperature 68°F")).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(screen.getByRole("status").textContent).toBe("Observation added");
      act(() => vi.advanceTimersByTime(3499));
      expect(screen.getByRole("status").textContent).toBe("Observation added");
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("does not carry basic-only validation into the advanced logger after dismissal", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Add observation" }));
    const dialog = screen.getByRole("dialog");
    const textarea = within(dialog).getByLabelText("Observation") as HTMLTextAreaElement;
    fireEvent.click(within(dialog).getByRole("button", { name: "Add observation" }));
    expect(textarea.validationMessage).toBe("Add a note or a temperature reading.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    openAdvancedLogger();
    const logger = within(textarea.closest("form")!);
    fireEvent.click(logger.getByRole("button", { name: "Status change" }));
    expect(textarea.validationMessage).toBe("");
    fireEvent.change(logger.getByLabelText("Activity status"), { target: { value: "ready" } });
    fireEvent.click(logger.getByRole("button", { name: "Log activity" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].status).toBe("ready");
  });

  it.each([
    { kind: "note", text: "Original note" } as const,
    { kind: "ph", value: 4.2 } as const,
    { kind: "temperature", value: 18 } as const,
  ])("resets discarded $kind edits without replacing the new-entry form", (entry) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 12));
    try {
      const today = localDateForTest();
      const past = addDaysForTest(today, -7);
      const original = { ...entry, id: "old", date: past };
      const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: past, today });
      batch.timeline.push(original);
      localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
      render(<App />);
      const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
      const form = document.querySelector<HTMLFormElement>("#batch-activity-form")!;
      const logger = within(form);
      const textarea = logger.getByLabelText("Activity context") as HTMLTextAreaElement;
      const date = logger.getByLabelText("Activity date") as HTMLInputElement;
      const file = form.querySelector('[name="photo"]');
      expandJournal();
      fireEvent.click(detail.getByRole("button", { name: `Edit ${entry.kind === "ph" ? "pH" : entry.kind} from ${past}` }));
      expect(date.value).toBe(past);
      const edited = entry.kind === "note" ? textarea : form.querySelector<HTMLInputElement>(`[data-value="${entry.kind}"]`)!;
      expect(edited.value).toBe(entry.kind === "note" ? entry.text : String(entry.value));
      fireEvent.input(edited, { target: { value: entry.kind === "note" ? "Canceled changes" : "5.5" } });
      // The dialog's Cancel keeps a draft; Discard draft is the way to drop an edit.
      fireEvent.click(logger.getByRole("button", { name: "Discard draft" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.querySelector("#batch-activity-form")).toBe(form);
      expect(logger.getByLabelText("Activity context")).toBe(textarea);
      expect(logger.getByLabelText("Activity date")).toBe(date);
      expect(form.querySelector('[name="photo"]')).toBe(file);
      expect(date.value).toBe(today);
      expect(textarea.value).toBe("");
      expect(Array.from(form.querySelectorAll<HTMLInputElement>("[data-value]")).map((input) => input.value)).toEqual(["", ""]);
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([original]);
      openAdvancedLogger();
      fireEvent.click(logger.getByRole("button", { name: "Note" }));
      fireEvent.input(textarea, { target: { value: "Fresh observation" } });
      fireEvent.click(logger.getByRole("button", { name: "Log activity" }));
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toEqual([
        original,
        expect.objectContaining({ id: expect.any(String), kind: "note", date: today, text: "Fresh observation" }),
      ]);
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("retains advanced photo and long edit drafts across modal dismissal", () => {
    const today = localDateForTest();
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: today });
    batch.timeline.push({ id: "long", kind: "note", date: today, text: "x".repeat(650) });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    let dialog = openPhotoLogger();
    const file = within(dialog).getByLabelText("Photo") as HTMLInputElement;
    const selected = new File(["bytes"], "draft.jpg", { type: "image/jpeg" });
    fireEvent.change(file, { target: { files: [selected] } });
    fireEvent.change(within(dialog).getByLabelText("Caption"), { target: { value: "Photo draft" } });
    const draftDate = addDaysForTest(today, -2);
    const date = within(dialog).getByLabelText("Activity date") as HTMLInputElement;
    fireEvent.change(date, { target: { value: draftDate } });
    const before = localStorage.getItem("fermentstation.batches");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("button", { name: "Add observation" }));
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Photo")).toBe(file);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(file.files?.[0]).toBe(selected);
    expect((screen.getByLabelText("Caption") as HTMLInputElement).value).toBe("Photo draft");
    expect(screen.getByLabelText("Activity date")).toBe(date);
    expect(date.value).toBe(draftDate);
    const form = file.closest("form");
    for (const route of ["Checks", "Profiles", "My batches"]) {
      fireEvent.click(screen.getByRole("button", { name: route }));
      for (const width of [344, 884]) {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
        fireEvent(window, new Event("resize"));
        expect(document.querySelector('[name="photo"]')).toBe(file);
        expect(file.closest("form")).toBe(form);
        expect(form!.querySelector('[name="date"]')).toBe(date);
        expect(file.files?.[0]).toBe(selected);
      }
    }
    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: `Edit note from ${today}` }));
    dialog = screen.getByRole("dialog");
    const textarea = within(dialog).getByLabelText("Activity context") as HTMLTextAreaElement;
    expect(textarea.value).toHaveLength(650);
    expect(textarea.hasAttribute("maxlength")).toBe(false);
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.getByLabelText("Activity context")).toBe(textarea);
    expect(textarea.value).toHaveLength(650);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(textarea.form!.querySelector('[type="submit"]')!.getAttribute("aria-label")).toBe("Save activity");
    expect(localStorage.getItem("fermentstation.batches")).toBe(before);
  });

  it("opens one compact Start dialog without changing the workspace and cancels fresh drafts", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Selected jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const header = document.querySelector(".design-topbar");
    const detail = screen.getByRole("complementary", { name: "Selected batch" });
    for (const route of ["My batches", "Checks", "Profiles"]) {
      fireEvent.click(screen.getByRole("button", { name: route }));
      const destination = localStorage.getItem("fermentstation.shell");
      const stored = localStorage.getItem("fermentstation.batches");
      const trigger = screen.getByRole("button", { name: "Start a batch" });
      trigger.focus();
      detail.scrollTop = 123;
      fireEvent.click(trigger);
      const dialog = screen.getByRole("dialog", { name: "Start a batch" });
      expect(dialog.tagName).toBe("DIALOG");
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close dialog" }));
      expect(Array.from(dialog.querySelectorAll("input, select")).slice(0, 3).map((field) => field.getAttribute("name"))).toEqual(["name", "profileId", "startDate"]);
      fireEvent.change(within(dialog).getByLabelText("Batch name"), { target: { value: "Canceled draft" } });
      fireEvent.click(dialog); // The backdrop/shell is not a dismiss action.
      expect(screen.getByRole("dialog")).toBe(dialog);
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(localStorage.getItem("fermentstation.shell")).toBe(destination);
      expect(localStorage.getItem("fermentstation.batches")).toBe(stored);
      expect(document.querySelector(".design-topbar")).toBe(header);
      expect(screen.getByRole("complementary", { name: "Selected batch" })).toBe(detail);
      expect(detail.scrollTop).toBe(123);
      fireEvent.click(trigger);
      expect((screen.getByLabelText("Batch name") as HTMLInputElement).value).toBe("");
      expect(fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }))).toBe(false);
      expect(screen.queryByRole("dialog")).toBeNull();
    }
  });

  it("hands a real profile to the same Start shell and works out its amounts live", () => {
    const state = createProfileState();
    state.profiles[2] = { ...state.profiles[2], expectedDurationDays: 7, checks: [{ name: "Brine", intervalDays: 1 }] };
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(screen.getByRole("button", { name: "View Kimchi guidance" }));
    const dialog = screen.getByRole("dialog", { name: "Kimchi" });
    expect(dialog.textContent).toContain("7 days");
    expect(dialog.textContent).toContain("Vegetable weight (kg)");
    expect(dialog.textContent).toContain("Salt: 2% of the vegetable weight, e.g. 20 g for 1 kg");
    expect(dialog.textContent).toContain("Brine · every 1 day");
    expect(nativeShowModal).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "Start a batch" }));
    expect(screen.getByRole("dialog", { name: "Start a batch" })).toBe(dialog);
    expect(nativeClose).toHaveBeenCalledTimes(1);
    expect(nativeShowModal).toHaveBeenCalledTimes(2);
    expect(nativeClose.mock.invocationCallOrder[0]).toBeLessThan(nativeShowModal.mock.invocationCallOrder[1]);
    expect((screen.getByLabelText("Fermentation profile") as HTMLSelectElement).value).toBe(state.profiles[2].id);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close dialog" }));
    const measured = within(dialog).getByRole("group", { name: "What you measured" });
    expect(dialog.textContent).toContain("Enter the vegetable weight to see how much salt to use.");
    fireEvent.change(within(measured).getByLabelText("Vegetable weight (kg)"), { target: { value: "2.5" } });
    expect(within(dialog).getByText("50 g salt: mix it into your 2.5 kg of chopped vegetables (2% of the vegetable weight).")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Start a batch" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(nativeClose).toHaveBeenCalledTimes(2);
    expect(stored).toMatchObject({ name: "Kimchi", inputValues: { "Vegetable weight": 2.5 }, calculationValues: { Salt: { suggested: 50 } }, profileSnapshot: { id: state.profiles[2].id } });
    expect(screen.getByRole("status").textContent).toBe("Batch started · Kimchi");
  });

  it("reads Dates, Inputs and guidance from the selected batch snapshot even after profile deletion", () => {
    const profile = { ...createProfileState().profiles[0], steps: undefined, guidance: ["Snapshot guidance."], inputs: [{ name: "Tea", unit: "l" as const }], calculations: [], expectedDurationDays: 7 };
    const batch = createBatch(profile, { id: "jar", name: "Snapshot jar", startDate: localDateForTest(), inputValues: { Tea: 3 } });
    localStorage.setItem("fermentstation.profiles", JSON.stringify({ profiles: [] }));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open Snapshot jar" }));
    const stored = localStorage.getItem("fermentstation.batches");
    fireEvent.click(screen.getByRole("button", { name: "View batch dates" }));
    let dialog = screen.getByRole("dialog", { name: "Batch dates" });
    expect(dialog.querySelector("input")).toBeNull();
    expect(Array.from(dialog.querySelectorAll("dt")).map((e) => e.textContent)).toEqual(["Start date", "Finish date", "Batch status"]);
    expect(dialog.querySelectorAll("dd")[2].textContent).toBe("Active");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    const recipe = screen.getByRole("region", { name: "Recipe" });
    expect(within(recipe).getByLabelText("Tea (l)")).toBeTruthy();
    expect(recipe.textContent).toContain("Snapshot guidance.");
    expect(within(recipe).queryByRole("button", { name: "See all" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Open .+ profile$/ }));
    dialog = screen.getByRole("dialog", { name: profile.name });
    expect(dialog.textContent).toContain("Snapshot guidance.");
    expect(dialog.textContent).toContain("7 days");
    fireEvent.click(within(dialog).getByRole("button", { name: "Start a batch" }));
    expect((screen.getByLabelText("Fermentation profile") as HTMLSelectElement).value).toBe(profile.id);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(localStorage.getItem("fermentstation.batches")).toBe(stored);
    fireEvent.click(screen.getByRole("button", { name: "Batch menu" }));
    const menu = within(document.getElementById("batch-menu")!);
    expect(menu.getByRole("button", { name: /^Batch dates/ })).toBeTruthy();
    expect(menu.getByRole("button", { name: /^Recurring checks/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit batch inputs and calculations" })).toBeNull();
  });

  it("opens truthful station information and keeps Settings and installed credits reachable", () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "Open station information" })[0]);
    const dialog = screen.getByRole("dialog", { name: "Your fermentation station" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.textContent).not.toMatch(/reset on reload|prototype|browser tab/);
    expect(dialog.textContent).toContain("saved on this device");
    fireEvent.click(within(dialog).getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Credits and licenses" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "SIL Open Font License 1.1" })).toBeTruthy();
  });

  it("validates Start dates without writes and discards a canceled input draft", () => {
    const state = createProfileState();
    // A custom profile: starter profiles always load their measurement from code.
    state.profiles[0] = { ...state.profiles[0], id: "custom-tea", inputs: [{ name: "Tea", unit: "l" }], calculations: [] };
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.change(screen.getByLabelText("Tea (l)"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    const dialog = screen.getByRole("dialog");
    const date = within(dialog).getByLabelText("Start date") as HTMLInputElement;
    expect(date.max).toBe(localDateForTest());
    expect(date.required).toBe(true);
    const before = localStorage.getItem("fermentstation.batches");
    for (const value of ["", addDaysForTest(localDateForTest(), 1)]) {
      fireEvent.change(date, { target: { value } });
      act(() => { expect(date.checkValidity()).toBe(false); });
      fireEvent.click(newBatchSubmit());
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(localStorage.getItem("fermentstation.batches")).toBe(before);
      expect(screen.queryByRole("status")).toBeNull();
    }
    fireEvent.change(date, { target: { value: localDateForTest() } });
    fireEvent.change(within(dialog).getByLabelText("Batch name"), { target: { value: "   " } });
    const tea = screen.getByLabelText("Tea (l)") as HTMLInputElement;
    expect(tea.value).toBe("");
    fireEvent.change(tea, { target: { value: "2" } });
    fireEvent.click(newBatchSubmit());
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0]).toMatchObject({ name: "Kombucha F1", inputValues: { Tea: 2 } });
  });

  it("opens batch tools in the menu card and journal edits in the dialog without scrolling the detail", () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    batch.timeline.push({ id: "note", kind: "note", date: localDateForTest(), text: "Edit this real entry" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open Kombucha F1" }));
    const detail = screen.getByRole("complementary", { name: "Selected batch" });
    const scroll = vi.fn();
    Object.defineProperty(detail, "scrollTo", { configurable: true, value: scroll });
    detail.scrollTop = 120;
    const menu = openMenuView("Batch dates");
    expect(within(menu).getByLabelText("Finish date")).toBeTruthy();
    expect(document.activeElement).toBe(within(menu).getByRole("button", { name: "Back to batch menu" }));
    expandJournal();
    fireEvent.click(within(detail).getByRole("button", { name: `Edit note from ${localDateForTest()}` }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Activity context")).toHaveProperty("value", "Edit this real entry");
    expect(scroll).not.toHaveBeenCalled();
    expect(detail.scrollTop).toBe(120);
    expect(document.querySelector(".app-shell")!.scrollTop).toBe(0);
  });

  it("announces an actual completion for 3500ms without duplicating its timeline entry", () => {
    vi.useFakeTimers();
    try {
      const today = localDateForTest();
      const profile = { ...createProfileState().profiles[0], checks: [{ name: "Taste", intervalDays: 2 }] };
      const batch = createBatch(profile, { id: "jar", startDate: today });
      localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: "Checks" }));
      fireEvent.click(screen.getByRole("button", { name: "Complete Taste for Kombucha F1" }));
      expect(screen.getByRole("status").textContent).toMatch(/^Check completed · next due /);
      fireEvent.click(screen.getByRole("button", { name: "Completed Taste for Kombucha F1" }));
      expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline.filter(({ kind }: { kind: string }) => kind === "check")).toHaveLength(1);
      act(() => vi.advanceTimersByTime(3499));
      expect(screen.getByRole("status")).toBeTruthy();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("opens real Checks from navigation and bell without replacing Calendar or persisting a new destination", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ id: "taste", name: "Taste", intervalDays: 2 }] };
    const active = createBatch(profile, { id: "active", name: "Active jar", startDate: addDaysForTest(today, -4), today });
    const future = createBatch(profile, { id: "future", name: "Future jar", startDate: today, today });
    const paused = { ...createBatch(profile, { id: "paused", name: "Paused jar", startDate: today, today }), status: "ready" as const };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([active, future, paused])));
    render(<App />);
    expect(screen.queryByRole("button", { name: "Complete Taste for Future jar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    expect(screen.getByRole("heading", { name: "Your batch checks" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Calendar" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("fermentstation.shell")!).destination).toBe("batches");
    expect(screen.getByRole("button", { name: "Complete Taste for Future jar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Complete Taste for Paused jar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Complete Taste for Active jar" }));
    expect((screen.getByRole("button", { name: "Completed Taste for Active jar" }) as HTMLButtonElement).disabled).toBe(true);
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(stored.checks[0]).toMatchObject({ lastCompletedDate: today, nextDueDate: addDaysForTest(today, 2) });
    expect(stored.timeline).toContainEqual(expect.objectContaining({ kind: "check", checkName: "Taste", date: today }));
    expect(screen.getByRole("status").textContent).toBe(`Check completed · next due ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(`${addDaysForTest(today, 2)}T12:00:00`))}`);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    expect(screen.queryByRole("button", { name: "Complete Taste for Active jar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "View batch checks" }));
    expect(screen.getByRole("heading", { name: "Your batch checks" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Completed Taste for Active jar" })).toBeTruthy();
  });

  it("prioritizes overdue checks and explains upcoming, completed and both paused statuses without changing records", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], expectedDurationDays: 90, checks: [{ name: "Taste", intervalDays: 2 }] };
    const future = createBatch(profile, { id: "future", name: "Future jar", startDate: today, today });
    const overdue = createBatch(profile, { id: "overdue", name: "Overdue jar", startDate: addDaysForTest(today, -5), today });
    const due = createBatch(profile, { id: "due", name: "Due jar", startDate: addDaysForTest(today, -2), today });
    const uncompleted = createBatch(profile, { id: "done", name: "Done jar", startDate: today, today });
    const done = completeBatchCheck(uncompleted, uncompleted.checks[0].id, today, "completion");
    const ready = { ...createBatch(profile, { id: "ready", name: "Ready jar", startDate: today, today }), status: "ready" as const };
    const fridge = { ...createBatch(profile, { id: "fridge", name: "Fridge jar", startDate: today, today }), status: "to-fridge" as const };
    const state = createBatchState([future, done, due, overdue, ready, fridge]);
    localStorage.setItem("fermentstation.batches", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    const checks = within(screen.getByRole("region", { name: "Batch checks" }));
    expect(within(checks.getByRole("region", { name: /Action queue/ })).getAllByRole("button", { name: /^Open .+ for Taste$/ }).map((button) => button.getAttribute("aria-label"))).toEqual([
      "Open Overdue jar for Taste", "Open Due jar for Taste",
    ]);
    expect(within(checks.getByRole("region", { name: "Upcoming checks" })).getAllByRole("button", { name: /^Open .+ for Taste$/ }).map((button) => button.getAttribute("aria-label"))).toEqual([
      "Open Future jar for Taste", "Open Done jar for Taste",
    ]);
    expect(checks.getByText(/Overdue jar · Overdue/)).toBeTruthy();
    expect(checks.getByText("Due jar · Today")).toBeTruthy();
    expect(checks.getByText("Completed today")).toBeTruthy();
    expect(checks.getByRole("button", { name: "Open paused batch Ready jar" }).textContent).toContain("Ready · paused");
    expect(checks.getByRole("button", { name: "Open paused batch Fridge jar" }).textContent).toContain("To fridge · paused");
    expect(checks.queryByRole("button", { name: "Complete Taste for Ready jar" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!)).toEqual(state);
    const complete = checks.getByRole("button", { name: "Complete Taste for Overdue jar" });
    complete.focus();
    fireEvent.click(complete);
    expect(document.activeElement).toBe(checks.getByRole("button", { name: "Open Overdue jar for Taste" }));
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
    const updated = stored.batches.find(({ id }: { id: string }) => id === "overdue");
    expect(updated.checks[0]).toMatchObject({ lastCompletedDate: today, nextDueDate: addDaysForTest(today, 2) });
    expect(updated.timeline).toEqual([expect.objectContaining({ kind: "check", checkName: "Taste", date: today })]);
    expect(stored.batches.filter(({ id }: { id: string }) => id !== "overdue")).toEqual(state.batches.filter(({ id }) => id !== "overdue"));
  });

  it("supports keyboard calendar days, native picker cancellation and selected-day context on return", async () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], expectedDurationDays: 90, checks: [{ name: "Batch-local taste", intervalDays: 1 }] };
    const active = createBatch(profile, { id: "care", name: "Care jar", startDate: addDaysForTest(today, -1), today });
    const finishing = { ...createBatch(profile, { id: "finish", name: "Finish jar", startDate: today, today }), finishDate: today };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([active, finishing])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    const calendar = within(screen.getByRole("region", { name: "Fermentation calendar" }));
    expect(calendar.queryByText("Photo · one batch")).toBeNull();
    expect(calendar.queryByText("Dots · multiple batches")).toBeNull();
    expect(calendar.queryByText("To fridge", { exact: true })).toBeNull();
    expect(calendar.queryByRole("heading", { name: "Upcoming dates" })).toBeNull();
    const grid = screen.getByRole("grid");
    const month = grid.getAttribute("aria-label");
    const trigger = calendar.getByRole("button", { name: `Choose a batch for ${today}` });
    expect(document.getElementById(trigger.getAttribute("aria-describedby")!)?.textContent).toContain("Care jar: Batch-local taste");
    expect(document.getElementById(trigger.getAttribute("aria-describedby")!)?.textContent).toContain("Finish jar: Finish date");
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Home" });
    const weekday = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
    expect(document.activeElement?.closest("[data-date]")?.getAttribute("data-date")).toBe(`${today.slice(0, 8)}${String(Math.max(1, Number(today.slice(-2)) - weekday)).padStart(2, "0")}`);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    trigger.focus();
    fireEvent.click(trigger);
    const picker = screen.getByRole("dialog", { name: `Choose a batch for ${today}` }) as HTMLDialogElement;
    expect(picker.open).toBe(true);
    expect(document.activeElement).toBe(within(picker).getByRole("button", { name: "Close" }));
    expect(within(picker).getByRole("button", { name: "Preview Care jar" }).textContent).toContain("Batch-local taste");
    fireEvent(picker, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    const main = document.getElementById("main-content")!;
    main.scrollTop = 240;
    const restoreFocus = vi.spyOn(trigger, "focus");
    nativeClose.mockClear();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Preview Care jar" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Open Care jar" }));
    // jsdom has no modal inertness: also verify the close-before-focus ordering.
    expect(nativeClose.mock.invocationCallOrder[0]).toBeLessThan(restoreFocus.mock.invocationCallOrder[0]);
    restoreFocus.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Back to Calendar" }));
    await act(async () => { await new Promise(requestAnimationFrame); });
    expect(screen.getByRole("grid").getAttribute("aria-label")).toBe(month);
    expect(trigger.closest('[role="gridcell"]')?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(trigger);
    expect(main.scrollTop).toBe(240);
    fireEvent.click(calendar.getByRole("button", { name: "Previous month" }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).not.toBe(month);
    expect(screen.getByRole("grid").querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    fireEvent.click(calendar.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).toBe(month);
    expect(trigger.tabIndex).toBe(0);
  });

  it("shows one profile photo per batch, dots for crowded days, and previews before the shared swipe opens a batch", () => {
    pinTodayMidMonth();
    vi.setSystemTime(new Date(2026, 7, 8, 12)); // August needs six rows; the 31st must remain reachable.
    const today = localDateForTest();
    const tomorrow = addDaysForTest(today, 1);
    const profile = { ...createProfileState().profiles.find(({ name }) => name === "Kimchi")!, checks: [{ name: "Taste", intervalDays: 1 }, { name: "Inspect", intervalDays: 1 }] };
    const single = { ...createBatch(profile, { id: "single", name: "Solo kimchi", startDate: today, today }), finishDate: "2026-08-31" };
    const crowded = Array.from({ length: 6 }, (_, index) => ({ ...createBatch(profile, { id: `crowd-${index}`, name: `Jar ${index + 1}`, startDate: addDaysForTest(today, -1), today }), finishDate: "2026-09-30" }));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([single, ...crowded])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    const grid = screen.getByRole("grid");
    expect(within(grid).getAllByRole("row")).toHaveLength(7); // weekday header + six weeks
    expect(within(grid).getByRole("button", { name: "Open Solo kimchi for 2026-08-31" })).toBeTruthy();
    const solo = within(grid).getByRole("button", { name: `Open Solo kimchi for ${tomorrow}` });
    expect(solo.querySelectorAll("img")).toHaveLength(1); // two checks are still one batch
    expect(solo.querySelector("img")?.getAttribute("src")).toContain("/new-design/kimchi.webp");
    expect(solo.querySelector(".cue-calendar-dots")).toBeNull();
    fireEvent.click(solo);
    let dialog = screen.getByRole("dialog", { name: "Solo kimchi" });
    // A close event queued by StrictMode cleanup must not dismiss an already reopened native dialog.
    fireEvent(dialog, new Event("close"));
    expect(screen.getByRole("dialog", { name: "Solo kimchi" })).toBe(dialog);
    expect(within(dialog).getByText("Check: Taste")).toBeTruthy();
    expect(within(dialog).getByText("Check: Inspect")).toBeTruthy();
    expect(within(dialog).getByText("31 Aug 2026")).toBeTruthy();
    const swipe = within(dialog).getByRole("button", { name: "Open Solo kimchi" });
    expect(swipe.classList.contains("design-batch-swipe")).toBe(true);
    fireEvent.pointerDown(swipe, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(swipe, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.click(swipe, { detail: 1 }); // tapping the pill never navigates
    expect(screen.getByRole("dialog", { name: "Solo kimchi" })).toBe(dialog);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(solo);

    const many = within(grid).getByRole("button", { name: `Choose a batch for ${today}` });
    expect(many.querySelector("img")).toBeNull();
    expect(many.querySelectorAll(".cue-calendar-dots i")).toHaveLength(4);
    expect(within(many).getByText("+2")).toBeTruthy();
    fireEvent.click(many);
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("button", { name: /^Preview Jar/ })).toHaveLength(6);
    fireEvent.click(within(dialog).getByRole("button", { name: "Preview Jar 6" }));
    expect(screen.getByRole("dialog", { name: "Jar 6" })).toBe(dialog);
    expect(within(dialog).getByText("Check: Taste")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "← All 6 batches" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Preview Jar 2" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Open Jar 2" })); // keyboard / assistive activation
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("heading", { name: "Jar 2" })).toBeTruthy();
  });

  it("orders the calendar carousel by finish date, opens a card and returns focus to it", async () => {
    pinTodayMidMonth();
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles.find(({ name }) => name === "Kimchi")!, checks: [] };
    const batch = (id: string, name: string, finishDate?: string) => ({
      ...createBatch(profile, { id, name, startDate: today, today }), finishDate,
    });
    const first = batch("first", "First jar", addDaysForTest(today, 1));
    first.timeline.push({ id: "photo", date: today, kind: "photo", name: "jar.png", mimeType: "image/png", dataUrl: "data:image/png;base64,cGhvdG8=", caption: "My own jar" });
    const later = batch("later", "Later jar", addDaysForTest(today, 7));
    const undated = batch("undated", "Undated jar");
    const tie = batch("tie", "Another jar", later.finishDate);
    const trash = batch("deleted", "Deleted jar", today);
    localStorage.setItem("fermentstation.batches", JSON.stringify({ ...createBatchState([undated, later, first, tie]), trash: [{ ...trash, deletedAt: Date.now() }] }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    const carouselElement = screen.getByRole("region", { name: "Batches by finish date" });
    const carousel = within(carouselElement);
    expect([...carouselElement.querySelectorAll("[data-batch-id]")].map((slide) => slide.getAttribute("data-batch-id")))
      .toEqual(["first", "tie", "later", "undated"]);
    const firstCard = carousel.getByRole("button", { name: "Open First jar" });
    expect(firstCard.querySelector("img")?.getAttribute("data-source")).toBe("user");
    expect(firstCard.querySelector("img")?.getAttribute("src")).toBe(first.timeline[0].kind === "photo" ? first.timeline[0].dataUrl : "");
    fireEvent.keyDown(firstCard, { key: "ArrowRight" });
    const tieCard = carousel.getByRole("button", { name: "Open Another jar" });
    expect(tieCard.querySelector("img")?.getAttribute("src")).toContain("/new-design/kimchi.webp");
    tieCard.focus();
    fireEvent.keyDown(tieCard, { key: "End" });
    const undatedCard = carousel.getByRole("button", { name: "Open Undated jar" });
    await waitFor(() => expect(document.activeElement).toBe(undatedCard));
    expect(undatedCard.textContent).toContain("No finish date");
    fireEvent.keyDown(undatedCard, { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(firstCard));
    const main = document.getElementById("main-content")!;
    main.scrollTop = 320;
    fireEvent.click(firstCard);
    expect(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("heading", { name: "First jar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to Calendar" }));
    await act(async () => { await new Promise(requestAnimationFrame); });
    expect(document.activeElement).toBe(firstCard);
    expect(main.scrollTop).toBe(320);
  });

  it.each([1, 2])("keeps a %i-batch calendar carousel usable", (count) => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [] };
    const batches = Array.from({ length: count }, (_, index) =>
      createBatch(profile, { id: `carousel-${index}`, name: `Carousel jar ${index + 1}`, startDate: today, today }));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState(batches)));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    const carousel = within(screen.getByRole("region", { name: "Batches by finish date" }));
    expect(carousel.getByRole("button", { name: "Open Carousel jar 1" })).toBeTruthy();
    expect(carousel.queryByRole("button", { name: "Next batch" })).toBeNull();
    expect(carousel.queryByRole("button", { name: "Previous batch" })).toBeNull();
    if (count > 1) {
      fireEvent.keyDown(carousel.getByRole("button", { name: "Open Carousel jar 1" }), { key: "ArrowRight" });
      expect(carousel.getByRole("button", { name: "Open Carousel jar 2" })).toBeTruthy();
      fireEvent.keyDown(carousel.getByRole("button", { name: "Open Carousel jar 2" }), { key: "ArrowRight" });
      expect(carousel.getByRole("button", { name: "Open Carousel jar 1" })).toBeTruthy();
    }
  });

  it("explains empty checks and keeps an empty calendar clean without nonexistent actions", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    const checks = within(screen.getByRole("region", { name: "Batch checks" }));
    expect(checks.getByText("No checks scheduled for your active batches.")).toBeTruthy();
    expect(checks.queryByRole("heading", { name: "Paused checks" })).toBeNull();
    expect(checks.queryByRole("button", { name: /^Complete / })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.queryByText("No finish dates or checks scheduled.")).toBeNull();
    expect(screen.queryByText("No overdue checks.")).toBeNull();
    expect(screen.queryByRole("region", { name: "Batches by finish date" })).toBeNull();
    expect(within(screen.getByRole("grid")).queryByRole("button")).toBeNull();
    expect(screen.getByRole("grid").querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it.each(["Checks", "Profiles", "My batches", "Calendar", "Settings"])("keeps the selected detail and exact logger nodes across %s and responsive postures", (route) => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", name: "Selected jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open Selected jar" }));
    openAdvancedLogger();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    const draft = screen.getByLabelText("Activity context") as HTMLTextAreaElement;
    const form = draft.closest("form");
    const dialog = form!.closest("dialog");
    const date = form!.querySelector('[name="date"]');
    const file = form!.querySelector('[name="photo"]');
    const ancestors: Element[] = [];
    for (let parent = draft.parentElement; parent; parent = parent.parentElement) ancestors.push(parent);
    const header = document.querySelector(".design-topbar");
    const detail = screen.getByRole("complementary", { name: "Selected batch" });
    fireEvent.change(draft, { target: { value: "Keep the same draft" } });
    detail.scrollTop = 420;
    fireEvent.click(screen.getByRole("button", { name: route }));
    expect(document.querySelector(".design-topbar")).toBe(header);
    expect(document.querySelector("#batch-activity-form")).toBe(form);
    expect(document.querySelector("[aria-label='Activity context']")).toBe(draft);
    expect(draft.value).toBe("Keep the same draft");
    expect(detail.scrollTop).toBe(420);
    expect(document.querySelector(".app-shell")?.classList.contains("has-open-batch")).toBe(false);
    for (const width of [320, 390, 640, 768, 884, 900, 901, 1024, 1440]) {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
      fireEvent(window, new Event("resize"));
      expect(document.querySelector("#batch-activity-form")).toBe(form);
      expect(form!.closest("dialog")).toBe(dialog);
      expect(form!.querySelector('[name="date"]')).toBe(date);
      expect(form!.querySelector('[name="photo"]')).toBe(file);
      const currentAncestors: Element[] = [];
      for (let parent = draft.parentElement; parent; parent = parent.parentElement) currentAncestors.push(parent);
      expect(currentAncestors).toEqual(ancestors);
    }
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    fireEvent.click(screen.getByRole("button", { name: "Open Selected jar" }));
    expect(screen.getByLabelText("Activity context")).toBe(draft);
    // Calendar and Settings hide the detail, which closes the dialog; reopening it keeps the draft.
    if (!screen.queryByRole("dialog")) fireEvent.click(within(detail).getByRole("button", { name: "Add observation" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Log activity" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline).toContainEqual(expect.objectContaining({ kind: "note", text: "Keep the same draft" }));
  });

  it("completes the next due check directly from detail without opening tools or requiring an observation", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ id: "taste", name: "Taste", intervalDays: 2 }] };
    const batch = createBatch(profile, { id: "jar", name: "Daily jar", startDate: addDaysForTest(today, -4), today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open Daily jar" }));
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    expect(document.getElementById("batch-menu")!.hidden).toBe(true);
    const next = within(detail.getByRole("region", { name: "Next batch check" }));
    expect(next.getByText("Taste")).toBeTruthy();
    const complete = next.getByRole("button", { name: "Complete check: Taste for this batch" });
    const observation = detail.getByRole("button", { name: "Add observation" });
    const focus = vi.spyOn(observation, "focus");
    complete.focus();
    fireEvent.click(complete);
    expect(document.activeElement).toBe(observation);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.getElementById("batch-menu")!.hidden).toBe(true);
    expect(next.queryByRole("button", { name: "Complete check: Taste for this batch" })).toBeNull();
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(stored.checks[0]).toMatchObject({ lastCompletedDate: today, nextDueDate: addDaysForTest(today, 2) });
    expect(stored.timeline).toEqual([expect.objectContaining({ kind: "check", checkName: "Taste", date: today })]);
  });

  it("reflects edited cadence and pauses and resumes checks with batch status", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ id: "taste", name: "Taste", intervalDays: 2 }] };
    const batch = createBatch(profile, { id: "jar", name: "House jar", startDate: today, today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open House jar" }));
    setGuidanceCheckInterval("Taste", 3);
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    const checks = within(screen.getByRole("region", { name: "Batch checks" }));
    expect(checks.getByText(`House jar · Due ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(`${addDaysForTest(today, 3)}T12:00:00`))}`)).toBeTruthy();
    fireEvent.click(checks.getByRole("button", { name: "Open House jar for Taste" }));
    logStatus("ready");
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    expect(screen.queryByRole("button", { name: "Complete Taste for House jar" })).toBeNull();
    expect(screen.getByText("No checks scheduled for your active batches.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    fireEvent.click(screen.getByRole("button", { name: "Open House jar" }));
    logStatus("active");
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    expect(screen.getByRole("button", { name: "Complete Taste for House jar" })).toBeTruthy();
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(stored.checks[0]).toMatchObject({ intervalDays: 3, nextDueDate: addDaysForTest(today, 3) });
    expect(stored.checksPausedAt).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("region", { name: "Fermentation workspace" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Selected batch" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
  });

  it("protects profile edits from cancel, navigation and browser unload until explicitly discarded", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const name = screen.getByLabelText("Name");
    fireEvent.change(name, { target: { value: "Unsaved culture" } });
    name.focus();
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Name")).toBe(name);
    fireEvent.click(screen.getByRole("button", { name: "Checks" }));
    expect(screen.getByLabelText("Name")).toBe(name);
    expect(document.activeElement).toBe(name);
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Kombucha F1");
  });

  it("protects start-batch work on close, Escape and navigation and clears the guard after saving", () => {
    render(<App />);
    const trigger = screen.getByRole("button", { name: "Start a batch" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Start a batch" });
    const name = within(dialog).getByLabelText("Batch name");
    fireEvent.change(name, { target: { value: "Weekend jar" } });
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("dialog", { name: "Start a batch" })).toBe(dialog);
    expect((name as HTMLInputElement).value).toBe("Weekend jar");
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    vi.mocked(window.confirm).mockClear();
    fireEvent.click(within(dialog).getByRole("button", { name: "Start a batch" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("heading", { name: "Weekend jar" })).toBeTruthy();
    expect(window.confirm).not.toHaveBeenCalled();
    const cleanUnload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);
  });

  it("switches the start profile when the select fires input before change, as browsers do", () => {
    const state = createProfileState();
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    const select = screen.getByLabelText("Fermentation profile") as HTMLSelectElement;
    fireEvent.input(select, { target: { value: state.profiles[1].id } });
    fireEvent.change(select);
    expect(select.value).toBe(state.profiles[1].id);
  });

  it("retains start inputs when switching profiles and discards them only after confirmation", () => {
    const state = createProfileState();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.change(screen.getByLabelText("Water volume (l)"), { target: { value: "3.5" } });
    fireEvent.change(screen.getByLabelText("Fermentation profile"), { target: { value: state.profiles[1].id } });
    fireEvent.change(screen.getByLabelText("Fermentation profile"), { target: { value: state.profiles[0].id } });
    expect((screen.getByLabelText("Water volume (l)") as HTMLInputElement).value).toBe("3.5");
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect((screen.getByLabelText("Water volume (l)") as HTMLInputElement).value).toBe("3.5");
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    expect((screen.getByLabelText("Water volume (l)") as HTMLInputElement).value).toBe("");
  });

  it("keeps a batch's method, checks and observations after editing and deleting its source profile", () => {
    reduceMotion();
    const state = createProfileState();
    state.profiles[0] = { ...state.profiles[0], steps: undefined, checks: [{ name: "Taste", intervalDays: 2 }], guidance: ["Original method."], expectedDurationDays: 7 };
    const batch = createBatch(state.profiles[0], { id: "snapshot", name: "Snapshot jar", startDate: localDateForTest() });
    batch.timeline.push({ id: "note", kind: "note", date: localDateForTest(), text: "Original observation" });
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    editProfileStep(1, "Changed method.");
    showProfileSection("Checks");
    fireEvent.click(screen.getByRole("button", { name: "Edit Taste" }));
    fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: "5" } });
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(profileManagementButton("Delete Kombucha F1"));
    expect(screen.getByRole("button", { name: "Save profile" })).toBeTruthy();
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(profileManagementButton("Delete Kombucha F1"));
    expect(screen.queryByRole("button", { name: "View Kombucha F1 guidance" })).toBeNull();
    expect(screen.getByText("Kombucha F1 profile deleted. Existing batches are unchanged.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    expect(detail.getByText("Original observation")).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Open Kombucha F1 profile" }));
    const overview = within(screen.getByRole("dialog", { name: "Kombucha F1" }));
    expect(overview.getByText("Original method.")).toBeTruthy();
    expect(overview.getByText("Taste · every 2 days")).toBeTruthy();
    expect(overview.getByText("Water volume (l)")).toBeTruthy();
    expect(overview.getByText("Sugar: 70 g for each litre of water, e.g. 70 g for 1 l")).toBeTruthy();
  });

  it("opens ingredient preparation from the recipe card and returns focus on close", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    const ingredient = screen.getByRole("button", { name: "Sugar: 70 g — preparation details" });
    ingredient.focus();
    fireEvent.click(ingredient);
    const dialog = screen.getByRole("dialog", { name: "Sugar" });
    expect(within(dialog).getByText("Dissolve it in your 1 l of hot water.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(ingredient);
    expect(profileManagementButton("Edit Kombucha F1")).toBeTruthy();
  });

  it("shows profile photographs and offers a recoverable jar fallback without inventing profile facts", () => {
    const state = createProfileState();
    state.profiles = [state.profiles[0], { ...state.profiles[0], id: "custom", name: "House culture" }];
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    const card = screen.getByRole("button", { name: "View Kombucha F1 guidance" }).closest("article")!;
    expect(within(card).queryByText("Duration not set")).toBeNull();
    expect(within(card).queryByText("Temperature not set")).toBeNull();
    expect(within(card).getByRole("button", { name: "Sugar: 70 g — preparation details" })).toBeTruthy();
    fireEvent.error(within(card).getByAltText("Kombucha F1 photograph"));
    expect(within(card).getByRole("img", { name: "Photograph unavailable" })).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Retry photograph" }));
    expect(within(card).getByAltText("Kombucha F1 photograph")).toBeTruthy();
    const custom = screen.getByRole("button", { name: "View House culture guidance" }).closest("article")!;
    expect(within(custom).queryByRole("img")).toBeNull();
    expect(custom.textContent).not.toMatch(/Day \d|Finish |Ready|°C/);
  });

  it("keeps every stored profile with directly reachable create, edit and delete actions", () => {
    reduceMotion();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    expect(screen.getByRole("heading", { name: "Fermentation profiles" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^View .* guidance$/ })).toHaveLength(createProfileState().profiles.length);
    expect(screen.getByRole("button", { name: "Add profile" }).closest("details")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit Kombucha F1" }).closest("article")).toBeTruthy();
    fireEvent.click(profileManagementButton("Add profile"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "House culture" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByRole("button", { name: "View House culture guidance" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^(?:Duplicate|Delete) / })).toBeNull();
    fireEvent.click(profileManagementButton("Edit House culture"));
    fireEvent.click(profileManagementButton("Delete House culture"));
    expect(screen.queryByRole("button", { name: "View House culture guidance" })).toBeNull();
  });

  it("duplicates a starter profile with its amounts and gives new profiles none", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kimchi"));
    fireEvent.click(profileManagementButton("Duplicate Kimchi"));
    expect(screen.getByText("Kimchi copy profile added.")).toBeTruthy();
    const kimchi = createProfileState().profiles.find(({ id }) => id === "starter-kimchi")!;
    const copy = JSON.parse(localStorage.getItem("fermentstation.profiles")!).profiles.find(({ name }: { name: string }) => name === "Kimchi copy");
    expect(copy.id).not.toBe(kimchi.id);
    expect(copy).toMatchObject({ inputs: kimchi.inputs, calculations: kimchi.calculations });
    fireEvent.click(profileManagementButton("Edit Kimchi copy"));
    showProfileSection("Amounts");
    for (const { name } of kimchi.calculations) expect(screen.getByRole("button", { name: `Edit ${name}` })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(profileManagementButton("Add profile"));
    expect(screen.queryByRole("button", { name: /^(?:Duplicate|Delete) / })).toBeNull();
    showProfileSection("Amounts");
    expect(screen.getByText("The jar is empty.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add ingredient" })).toBeTruthy();
  });

  it("shows the profile cards and opens profile guidance", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));

    expect(screen.getByRole("heading", { name: "Fermentation profiles" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Kombucha F1 guidance" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Milk kefir guidance" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View Kombucha F1 guidance" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Brew sweet tea: Steep the tea in hot water, remove it and stir in the sugar until dissolved.");
    expect(within(dialog).getByRole("heading", { name: "Profile checks" })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["name", "optimal range"])("preserves unrelated conditions, inputs and amounts when editing a profile's %s", (field) => {
    const state = createProfileState();
    state.profiles[0] = { ...state.profiles[0], phZones: [{ label: "danger", min: 0, max: 2 }, { label: "optimal", min: 3, max: 4.2 }, { label: "safe", min: 5, max: 7 }] };
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "House tea" } });
    if (field === "optimal range") {
      fireEvent.change(openProfileCondition("pH").getByLabelText("pH maximum"), { target: { value: "4.5" } });
      closeProfileSheet();
    }
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    fireEvent.click(screen.getByRole("button", { name: "View House tea guidance" }));
    const overview = within(screen.getByRole("dialog", { name: "House tea" }));
    expect(overview.getByText("danger: 0–2")).toBeTruthy();
    expect(overview.getByText(field === "optimal range" ? "optimal: 3–4.5" : "optimal: 3–4.2")).toBeTruthy();
    expect(overview.getByText("safe: 5–7")).toBeTruthy();
    expect(overview.getByText("Water volume (l)")).toBeTruthy();
    expect(overview.getByText("Tea: 5 g for each litre of water, e.g. 5 g for 1 l")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("fermentstation.profiles")!).profiles[0].calculations).toEqual(createProfileState().profiles[0].calculations);
  });

  it("explains an empty profile list and keeps profile creation available", () => {
    localStorage.setItem("fermentstation.profiles", JSON.stringify({ profiles: [] }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    expect(screen.getByRole("heading", { name: "No fermentation profiles yet" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^View .* guidance$/ })).toBeNull();
    fireEvent.click(profileManagementButton("Add profile"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "House method" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.queryByRole("heading", { name: "No fermentation profiles yet" })).toBeNull();
    expect(screen.getByRole("button", { name: "View House method guidance" })).toBeTruthy();
  });

  it("supports an empty profile check list and stable check editing", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));

    showProfileSection("Checks");
    for (const check of createProfileState().profiles[0].checks) {
      fireEvent.click(screen.getByRole("button", { name: `Edit ${check.name}` }));
      fireEvent.click(profileSheet().getByRole("button", { name: "Delete" }));
    }
    expect(screen.getByText("No checks yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add check" }));
    fireEvent.change(profileSheet().getByLabelText("Check name"), { target: { value: "Taste" } });
    fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: "2" } });
    closeProfileSheet();
    expect(screen.getByRole("switch", { name: "Taste on" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Edit Taste" }));
    expect((profileSheet().getByLabelText("Check interval") as HTMLInputElement).value).toBe("2");
    fireEvent.click(profileSheet().getByRole("button", { name: "Delete" }));
    expect(screen.getByText("No checks yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.profiles")!).profiles[0].checks).toEqual([]);
  });

  it("keeps a profile temperature range ordered while its sliders move", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const sheet = openProfileCondition("Temperature");
    fireEvent.change(sheet.getByLabelText("Temperature maximum"), { target: { value: "20" } });
    fireEvent.change(sheet.getByLabelText("Temperature minimum"), { target: { value: "25" } });
    expect((sheet.getByLabelText("Temperature maximum") as HTMLInputElement).value).toBe("25");
    fireEvent.change(sheet.getByLabelText("Temperature maximum"), { target: { value: "22" } });
    expect((sheet.getByLabelText("Temperature minimum") as HTMLInputElement).value).toBe("22");
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.profiles")!).profiles[0]).toMatchObject({ temperatureMinC: 22, temperatureMaxC: 22 });
  });

  it("links native Start validation to its field without changing validation or writes", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    const date = screen.getByLabelText("Start date");
    fireEvent.change(date, { target: { value: "" } });
    const before = localStorage.getItem("fermentstation.batches");
    fireEvent.click(newBatchSubmit());
    expect(date.getAttribute("aria-invalid")).toBe("true");
    const message = document.getElementById(date.getAttribute("aria-describedby")!);
    expect(message?.textContent?.length).toBeGreaterThan(0);
    expect(date.closest("label")!.contains(message)).toBe(true);
    expect(localStorage.getItem("fermentstation.batches")).toBe(before);
  });

  it("links a missing profile name to its field without writes", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const before = localStorage.getItem("fermentstation.profiles");
    const name = screen.getByLabelText("Name");
    fireEvent.change(name, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(name.getAttribute("aria-invalid")).toBe("true");
    const message = document.getElementById(name.getAttribute("aria-describedby")!);
    expect(message?.textContent?.length).toBeGreaterThan(0);
    expect(name.parentElement!.contains(message)).toBe(true);
    expect(localStorage.getItem("fermentstation.profiles")).toBe(before);
  });

  it("shows the Checks tab with an alert when a profile save rejects duplicate checks", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const before = localStorage.getItem("fermentstation.profiles");
    showProfileSection("Checks");
    fireEvent.click(screen.getByRole("button", { name: "Add check" }));
    fireEvent.change(profileSheet().getByLabelText("Check name"), { target: { value: "Taste test" } });
    closeProfileSheet();
    showProfileSection("Guidance");
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByRole("alert").textContent).toContain("Check names must be present and unique.");
    expect(profileSectionShown("Checks")).toBe(true);
    expect(localStorage.getItem("fermentstation.profiles")).toBe(before);
  });

  it("keeps editable temperature and guidance reachable from the recipe card", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));

    expect(screen.getByLabelText("Name").closest("h1")).toBeTruthy();
    editProfileStep(1, "Keep it warm and shaded.");
    const temperature = openProfileCondition("Temperature");
    fireEvent.change(temperature.getByLabelText("Temperature minimum"), { target: { value: "18" } });
    fireEvent.change(temperature.getByLabelText("Temperature maximum"), { target: { value: "22" } });
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    const card = screen.getByRole("button", { name: "View Kombucha F1 guidance" }).closest("article");
    expect(card?.textContent).not.toContain("Sweet tea · SCOBY");
    fireEvent.click(screen.getByRole("button", { name: "View Kombucha F1 guidance" }));
    const guidance = within(screen.getByRole("dialog", { name: "Kombucha F1" }));
    expect(guidance.getByText(/^Keep it warm and shaded: Steep the tea/)).toBeTruthy();
    expect(guidance.getByText("18–22 °C")).toBeTruthy();
  });

  it("starts new profile guidance empty and adds numbered steps", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Add profile"));

    expect(screen.getByText("No steps yet.")).toBeTruthy();
    expect(screen.queryByText("Instructions")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add step" }));
    fireEvent.change(profileSheet().getByLabelText("Step name"), { target: { value: "Start below 25°C." } });
    closeProfileSheet();
    expect(screen.getByRole("button", { name: "Edit step 1: Start below 25°C." })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "New profile" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    fireEvent.click(screen.getByRole("button", { name: "View New profile guidance" }));
    expect(screen.getByRole("dialog").textContent).toContain("Start below 25°C.");
  });

  it("starts, snapshots, monitors, and filters a batch", () => {
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    const topbar = within(document.querySelector(".design-topbar")!);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));

    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    const startDialog = within(screen.getByRole("dialog", { name: "Start a batch" }));
    fireEvent.change(startDialog.getByLabelText(/start date/i), {
      target: { value: localDateForTest() },
    });
    fireEvent.change(startDialog.getByLabelText(/batch name/i), {
      target: { value: "Kitchen kombucha" },
    });
    fireEvent.click(newBatchSubmit());
    const logger = within(openAdvancedLogger());

    expect(detail.getByRole("heading", { name: "Kitchen kombucha" })).toBeTruthy();
    expect(detail.getByText("Active", { selector: ".status" })).toBeTruthy();
    expect(logger.getByRole("button", { name: "Status change" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Measurement" })).toBeNull();
    fireEvent.click(logger.getByRole("button", { name: "Cancel" }));
    fireEvent.click(detail.getByRole("button", { name: "Batch menu" }));
    const notifications = detail.getByRole("switch", { name: "Notifications for Kitchen kombucha" });
    expect(notifications.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(notifications);
    expect(notifications.getAttribute("aria-checked")).toBe("false");
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].notificationsMuted).toBe(true);

    fireEvent.click(navigation.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const editor = within(document.querySelector(".profile-editor-page")!);
    fireEvent.change(editor.getByLabelText("Name"), { target: { value: "Renamed profile" } });
    fireEvent.click(editor.getByRole("button", { name: "Save profile" }));
    fireEvent.click(navigation.getByRole("button", { name: "My batches" }));
    let dashboard = within(document.querySelector(".design-dashboard")!);
    fireEvent.click(dashboard.getByRole("button", { name: "Open Kitchen kombucha" }));

    expect(detail.getByText("Profile snapshot:").parentElement?.textContent).toContain(
      "Kombucha F1",
    );

    logStatus("ready");
    expect(detail.getByText("Ready", { selector: ".status" })).toBeTruthy();

    fireEvent.click(navigation.getByRole("button", { name: "My batches" }));
    dashboard = within(document.querySelector(".design-dashboard")!);
    const filters = within(dashboard.getByRole("radiogroup", { name: "Filter batches by status" }));
    fireEvent.click(filters.getByRole("radio", { name: "Active" }));
    expect(dashboard.getByText("No batches match this status.")).toBeTruthy();
    fireEvent.click(filters.getByRole("radio", { name: "Ready" }));
    expect(within(dashboard.getByRole("region", { name: "Batch overview" })).getByText("Kitchen kombucha")).toBeTruthy();
  });

  it("records, edits, trashes, and restores batch activity and batches", () => {
    reduceMotion();
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    const topbar = within(document.querySelector(".design-topbar")!);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());
    openAdvancedLogger();
    const logger = within(document.getElementById("batch-activity-form")!);
    fireEvent.click(logger.getByRole("button", { name: "Note" }));
    fireEvent.change(logger.getByLabelText("Activity date"), {
      target: { value: "2026-08-02" },
    });
    fireEvent.change(logger.getByLabelText("Activity context"), {
      target: { value: "Tasted tart" },
    });
    fireEvent.click(logger.getByRole("button", { name: "Log activity" }));
    expect(detail.getByText("Tasted tart")).toBeTruthy();
    expect(detail.getByRole("region", { name: /timeline$/i }).querySelector("form")).toBeNull();

    expandJournal();
    fireEvent.click(detail.getByRole("button", { name: "Edit note from 2026-08-02" }));
    fireEvent.change(logger.getByLabelText("Activity context"), {
      target: { value: "Tasted pleasantly tart" },
    });
    fireEvent.click(logger.getByRole("button", { name: "Save activity" }));
    expect(detail.getByText("Tasted pleasantly tart")).toBeTruthy();

    fireEvent.click(detail.getByRole("button", { name: "Delete note from 2026-08-02" }));
    fireEvent.click(detail.getByRole("button", { name: "Restore note from 2026-08-02" }));
    expect(detail.getByText("Tasted pleasantly tart")).toBeTruthy();

    logStatus("ready");
    expect(detail.getByText("Status: Ready")).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Batch menu" }));
    fireEvent.click(detail.getByRole("button", { name: "Delete batch" }));
    expect(document.querySelector(".app-shell")?.classList.contains("has-open-batch")).toBe(false);
    expect(screen.queryByText("Recently deleted batches")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const settings = within(screen.getByRole("region", { name: "Settings" }));
    fireEvent.click(settings.getByRole("button", { name: "Open recently deleted batches" }));
    fireEvent.click(settings.getByRole("button", { name: "Restore Kombucha F1" }));
    fireEvent.click(navigation.getByRole("button", { name: "My batches" }));
    const dashboard = within(document.querySelector(".design-dashboard")!);
    fireEvent.click(dashboard.getByRole("button", { name: "Open Kombucha F1" }));
    expect(detail.getByText("Tasted pleasantly tart")).toBeTruthy();
  });

  it("uses profile calculations, recalculates them live from the Guidance, and sets finish dates", () => {
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    const topbar = within(document.querySelector(".design-topbar")!);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    fireEvent.click(navigation.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Sauerkraut"));
    showProfileSection("Amounts");
    const editor = within(document.getElementById("profile-editor-form")!);
    expect(editor.getByRole("button", { name: "Edit Salt" })).toBeTruthy();
    expect(editor.getByRole("button", { name: "Measured by Cabbage weight in kg" })).toBeTruthy();
    fireEvent.change(openProfileCondition("Duration").getByLabelText("Expected duration"), { target: { value: "7" } });
    closeProfileSheet();
    fireEvent.click(editor.getByRole("button", { name: "Save profile" }));
    const sauerkraut = createProfileState().profiles.find(({ id }) => id === "starter-sauerkraut")!;
    expect(JSON.parse(localStorage.getItem("fermentstation.profiles")!).profiles.find(({ id }: { id: string }) => id === sauerkraut.id))
      .toMatchObject({ expectedDurationDays: 7, inputs: sauerkraut.inputs, calculations: sauerkraut.calculations });

    fireEvent.click(navigation.getByRole("button", { name: "My batches" }));
    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    const startDialog = within(screen.getByRole("dialog", { name: "Start a batch" }));
    fireEvent.change(startDialog.getByLabelText("Fermentation profile"), { target: { value: sauerkraut.id } });
    fireEvent.change(startDialog.getByLabelText("Cabbage weight (kg)"), { target: { value: "1.25" } });
    expect(startDialog.getByText("25 g salt: mix it into your 1.25 kg of shredded cabbage (2% of the cabbage weight).")).toBeTruthy();
    fireEvent.click(newBatchSubmit());
    const guidance = showGuidanceSection("Amounts");
    expect(guidance.getByRole("button", { name: "Edit Salt: 25 g" })).toBeTruthy();

    fireEvent.change(guidance.getByLabelText("Cabbage weight (kg)"), { target: { value: "2.5" } });
    expect(guidance.getByRole("button", { name: "Edit Salt: 50 g" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].calculationValues.Salt).toEqual({ suggested: 50 });
    expect(detail.queryByLabelText("Override Salt")).toBeNull();

    openMenuView("Batch dates");
    fireEvent.change(detail.getByLabelText("Finish date"), { target: { value: "2026-08-08" } });
    expect(detail.getByText("Ready", { selector: ".status" })).toBeTruthy();
  });

  it("persists the settings page preferences", () => {
    const view = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "°F / qt" }));
    const notifications = within(screen.getByRole("group", { name: "Notifications" }));
    for (const [label, mode] of [["All", "all"], ["Checks", "checks"], ["Ready", "ready"], ["Off", "off"]]) {
      fireEvent.click(notifications.getByRole("button", { name: label }));
      expect(JSON.parse(localStorage.getItem("fermentstation.shell")!)).toMatchObject({
        units: "imperial",
        notificationMode: mode,
        suggestions: true,
      });
    }

    view.unmount();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("button", { name: "°F / qt" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(screen.getByRole("group", { name: "Notifications" })).getByRole("button", { name: "Off" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("surfaces recurring checks on Today and Calendar", () => {
    pinTodayMidMonth();
    // Start from a profile without the starter's own checks so only the added one is scheduled.
    const state = createProfileState();
    state.profiles[0] = { ...state.profiles[0], checks: [] };
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    const topbar = within(document.querySelector(".design-topbar")!);
    fireEvent.click(navigation.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    fireEvent.change(openProfileCondition("Duration").getByLabelText("Expected duration"), { target: { value: "14" } });
    closeProfileSheet();
    showProfileSection("Checks");
    fireEvent.click(screen.getByRole("button", { name: "Add check" }));
    fireEvent.change(profileSheet().getByLabelText("Check name"), { target: { value: "Taste" } });
    fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: "2" } });
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    fireEvent.click(navigation.getByRole("button", { name: "My batches" }));
    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    const today = localDateForTest();
    const startDate = addDaysForTest(today, -8);
    fireEvent.change(screen.getByLabelText(/start date/i), {
      target: { value: startDate },
    });
    fireEvent.click(newBatchSubmit());

    expect(storedCheck("Taste").nextDueDate).toBe(addDaysForTest(startDate, 2));
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    fireEvent.click(detail.getByRole("button", { name: /Back to batches/i }));
    fireEvent.click(navigation.getByRole("button", { name: "Checks" }));
    expect(screen.getByRole("heading", { name: /Action queue/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Kombucha F1 for Taste" }));
    fireEvent.click(detail.getByRole("button", { name: "Complete check: Taste for this batch" }));
    expect(screen.getByText("Completed check: Taste")).toBeTruthy();
    expect(storedCheck("Taste").nextDueDate).toBe(addDaysForTest(today, 2));

    setGuidanceCheckInterval("Taste", 3);
    expect(storedCheck("Taste").nextDueDate).toBe(addDaysForTest(today, 3));
    const expectedNextDate = addDaysForTest(today, 3);

    fireEvent.click(topbar.getByRole("button", { name: "Open calendar" }));
    const calendar = within(screen.getByRole("region", { name: "Fermentation calendar" }));
    const scheduledDay = calendar.getByRole("button", { name: `Open Kombucha F1 for ${expectedNextDate}` });
    expect(document.getElementById(scheduledDay.getAttribute("aria-describedby")!)?.textContent).toContain("Kombucha F1: Taste");
    fireEvent.click(scheduledDay);
    const preview = within(screen.getByRole("dialog"));
    expect(preview.getByText("Check: Taste")).toBeTruthy();
    expect(preview.getByText(new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${expectedNextDate}T12:00:00`))).getAttribute("datetime")).toBe(expectedNextDate);
    fireEvent.click(preview.getByRole("button", { name: "Open Kombucha F1" }));
    expect(detail.getByRole("heading", { name: "Kombucha F1" })).toBeTruthy();

    fireEvent.click(topbar.getByRole("button", { name: "Open calendar" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Batches by finish date" })).getByRole("button", { name: "Open Kombucha F1" }));
    expect(detail.getByRole("heading", { name: "Kombucha F1" })).toBeTruthy();
  });

  it("chooses a batch when an upcoming day has multiple batches", () => {
    pinTodayMidMonth();
    const finishDate = addDaysForTest(localDateForTest(), 2);
    render(<App />);
    const navigation = within(screen.getByRole("navigation", { name: "Primary navigation" }));
    const topbar = within(document.querySelector(".design-topbar")!);
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));

    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    fireEvent.change(screen.getByLabelText(/batch name/i), { target: { value: "First jar" } });
    fireEvent.click(newBatchSubmit());
    openMenuView("Batch dates");
    fireEvent.change(screen.getByLabelText("Finish date"), { target: { value: finishDate } });
    fireEvent.click(detail.getByRole("button", { name: /Back to batches/i }));

    fireEvent.click(topbar.getByRole("button", { name: "Start a batch" }));
    fireEvent.change(screen.getByLabelText(/batch name/i), { target: { value: "Second jar" } });
    fireEvent.click(newBatchSubmit());
    openMenuView("Batch dates");
    fireEvent.change(screen.getByLabelText("Finish date"), { target: { value: finishDate } });
    fireEvent.click(detail.getByRole("button", { name: /Back to batches/i }));
    fireEvent.click(navigation.getByRole("button", { name: "Checks" }));
    const upcoming = within(screen.getByRole("region", { name: /^Upcoming ·/ }));

    fireEvent.click(upcoming.getByRole("button", { name: `Choose a batch for ${finishDate}` }));
    const chooser = screen.getByRole("dialog", { name: `Choose a batch for ${finishDate}` });
    expect(chooser.textContent).toContain("First jar");
    expect(chooser.textContent).toContain("Second jar");
    expect(within(chooser).getByRole("button", { name: "Close" })).toBeTruthy();

    fireEvent.click(chooser);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(upcoming.getByRole("button", { name: `Choose a batch for ${finishDate}` }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(upcoming.getByRole("button", { name: `Choose a batch for ${finishDate}` }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Open Second jar" }));
    expect(detail.getByRole("heading", { name: "Second jar" })).toBeTruthy();

    fireEvent.click(topbar.getByRole("button", { name: "Open calendar" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Fermentation calendar" })).getByRole("button", { name: `Choose a batch for ${finishDate}` }));
    const calendarChooser = screen.getByRole("dialog", { name: `Choose a batch for ${finishDate}` });
    expect(calendarChooser.textContent).toContain("First jar");
    fireEvent.click(within(calendarChooser).getByRole("button", { name: "Preview First jar" }));
    fireEvent.click(within(calendarChooser).getByRole("button", { name: "Open First jar" }));
    expect(detail.getByRole("heading", { name: "First jar" })).toBeTruthy();
  });

  it("validates Guidance measurements inline and saves only usable numbers", () => {
    const profile = { ...createProfileState().profiles[0], inputs: [{ name: "Water", unit: "l" as const }], calculations: [{ name: "Sugar", unit: "g" as const, input: "Water", amount: 5, per: 1, instruction: "Dissolve it in your {input} of water.", reason: "5 g for each litre of water" }] };
    const batch = createBatch(profile, { id: "jar", startDate: localDateForTest(), inputValues: { Water: 2 } });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: `Open ${batch.name}` }));
    const guidance = showGuidanceSection("Amounts");
    const input = guidance.getByLabelText("Water (l)") as HTMLInputElement;
    const stored = () => JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    fireEvent.change(input, { target: { value: "-1" } });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(input.getAttribute("aria-describedby")!)?.textContent).toBe("Enter a number of 0 or more.");
    expect(stored().inputValues.Water).toBe(2);
    expect(guidance.getByRole("button", { name: "Edit Sugar: 10 g" })).toBeTruthy();
    fireEvent.blur(input);
    expect(input.value).toBe("2");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    fireEvent.change(input, { target: { value: "3" } });
    expect(stored().inputValues.Water).toBe(3);
    expect(guidance.getByRole("button", { name: "Edit Sugar: 15 g" })).toBeTruthy();
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
  });

  it("adds, renames, and removes a batch-local check", () => {
    // Start from a profile without the starter's own checks so the batch-local one stands alone.
    const state = createProfileState();
    state.profiles[0] = { ...state.profiles[0], checks: [] };
    localStorage.setItem("fermentstation.profiles", JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());
    const guidance = showGuidanceSection("Checks");
    expect(guidance.getByText("Copy of Kombucha F1 profile")).toBeTruthy();
    fireEvent.click(guidance.getByRole("button", { name: "Add check" }));
    fireEvent.change(profileSheet().getByLabelText("Check name"), { target: { value: "Burp" } });
    expect(screen.getAllByText("Saved to this batch only").length).toBeGreaterThan(0);
    expect(guidance.getByText("Edited for this batch")).toBeTruthy();

    fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: "0" } });
    expect(guidance.getByRole("alert").textContent).toContain("positive whole number");
    fireEvent.change(profileSheet().getByLabelText("Check interval"), { target: { value: "2" } });
    expect(guidance.queryByRole("alert")).toBeNull();
    closeProfileSheet();
    const burp = storedCheck("Burp");
    expect(burp).toMatchObject({ intervalDays: 2, nextDueDate: addDaysForTest(localDateForTest(), 2) });

    fireEvent.click(guidance.getByRole("button", { name: "Edit Burp" }));
    fireEvent.change(profileSheet().getByLabelText("Check name"), { target: { value: "Gas release" } });
    closeProfileSheet();
    expect(storedCheck("Gas release")).toMatchObject({ id: burp.id, intervalDays: 2 });
    fireEvent.click(guidance.getByRole("button", { name: "Edit Gas release" }));
    fireEvent.click(profileSheet().getByRole("button", { name: "Delete" }));
    expect(guidance.getByText("No checks yet.")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].checks).toEqual([]);
  });

  it("keeps unset inputs, snapshots and observations intact while the Guidance measurements change", () => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], inputs: [{ name: "Flour", unit: "g" as const }], calculations: [{ name: "Water", unit: "g" as const, input: "Flour", amount: 0.5, per: 1, instruction: "Stir it into your {input} of flour.", reason: "Half the flour weight" }] };
    const batch = createBatch(profile, { id: "jar", startDate: today, inputValues: { Flour: 100 } });
    batch.timeline.push({ id: "note", kind: "note", date: today, text: "Saved preparation" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: `Open ${batch.name}` }));
    const guidance = showGuidanceSection("Amounts");
    const input = guidance.getByLabelText("Flour (g)") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "" } });
    expect(guidance.getByRole("button", { name: "Edit Water: not worked out yet" })).toBeTruthy();
    let stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(stored.inputValues).toEqual({});
    expect(stored.calculationValues.Water).toEqual({ suggested: null });
    expect(stored.profileSnapshot).toEqual(batch.profileSnapshot);
    expect(stored.timeline).toEqual(batch.timeline);
    fireEvent.change(input, { target: { value: "200" } });
    expect(guidance.getByRole("button", { name: "Edit Water: 100 g" })).toBeTruthy();
    stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
    expect(stored.calculationValues.Water).toEqual({ suggested: 100 });
    expect(stored.timeline).toEqual(batch.timeline);
  });

  it("explains paused controls, scopes check errors and keeps draft creation recoverable", () => {
    const today = localDateForTest();
    // A batch started before steps keeps the batch menu's check editor.
    const profile = { ...createProfileState().profiles[0], steps: undefined, checks: [{ name: "Taste", intervalDays: 2 }, { name: "Burp", intervalDays: 3 }] };
    const batch = createBatch(profile, { id: "jar", startDate: today });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    const tools = within(openMenuView("Recurring checks"));
    const name = tools.getByDisplayValue("Burp");
    fireEvent.change(name, { target: { value: " taste " } });
    fireEvent.click(within(name.closest(".component-check")!).getByRole("button", { name: "Save name" }));
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(tools.getByRole("alert").id).toBe(name.getAttribute("aria-describedby"));
    expect(tools.getByDisplayValue("Taste").hasAttribute("aria-invalid")).toBe(false);
    fireEvent.click(tools.getByRole("button", { name: "Back to batch menu" }));
    fireEvent.click(tools.getByRole("button", { name: /^Discard changes/ }));
    openMenuView("Recurring checks");
    expect(tools.getByDisplayValue("Burp")).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Add check" }));
    const newCheck = within(document.querySelector(".component-new-check")!);
    fireEvent.change(newCheck.getByLabelText("Check name"), { target: { value: "Unsaved check" } });
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(tools.getByRole("button", { name: "Cancel" }));
    expect(newCheck.getByLabelText("Check name")).toHaveProperty("value", "Unsaved check");
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(tools.getByRole("button", { name: "Cancel" }));
    expect(document.activeElement).toBe(tools.getByRole("button", { name: "Add check" }));
    fireEvent.click(tools.getByRole("button", { name: "Add check" }));
    expect(within(document.querySelector(".component-new-check")!).getByLabelText("Check name")).toHaveProperty("value", "");
    openMenuView("Batch dates");
    fireEvent.change(tools.getByLabelText("Finish date"), { target: { value: today } });
    openMenuView("Recurring checks");
    fireEvent.click(tools.getByRole("button", { name: "Cancel" }));
    expect(document.activeElement).toBe(tools.getByRole("article", { name: "Kombucha F1 checks" }));
    expect(tools.getByRole("button", { name: "Add check" })).toHaveProperty("disabled", true);
    expect(tools.getByLabelText("Taste interval days")).toHaveProperty("disabled", true);
    expect(tools.getByText(/Checks paused\. Adding checks/)).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Remove Burp" }));
    expect(document.activeElement).toBe(tools.getByRole("article", { name: "Kombucha F1 checks" }));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].checks).toHaveLength(1);
  });

  it("shows notification state and confirms recoverable batch deletion", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Batch menu" }));
    const tools = within(document.getElementById("batch-menu")!);
    const notifications = tools.getByRole("switch", { name: "Notifications for Kombucha F1" });
    fireEvent.click(notifications);
    expect(notifications.getAttribute("aria-checked")).toBe("false");
    expect(notifications.textContent).toContain("Muted");
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(tools.getByRole("button", { name: "Delete batch" }));
    expect(window.confirm).toHaveBeenLastCalledWith(expect.stringContaining("restored for seven days"));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches).toHaveLength(1);
    vi.mocked(window.confirm).mockReturnValue(true);
    // With motion allowed, the button shows its dashed "Deleting…" state, then "Deleted", and only then deletes.
    const deleteButton = tools.getByRole("button", { name: "Delete batch" });
    fireEvent.click(deleteButton);
    expect(deleteButton.getAttribute("data-state")).toBe("loading");
    expect(deleteButton.getAttribute("aria-disabled")).toBe("true");
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches).toHaveLength(1);
    fireEvent.click(deleteButton);
    expect(window.confirm).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(deleteButton.getAttribute("data-state")).toBe("success"), { timeout: 2000 });
    expect(deleteButton.textContent).toContain("Deleted");
    await waitFor(() => expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches).toHaveLength(0), { timeout: 2000 });
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
    const savedBatch = JSON.parse(JSON.stringify({ ...batch, notificationsMuted: true }));
    expect(stored.trash[0]).toMatchObject(savedBatch);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Open recently deleted batches" }));
    fireEvent.click(screen.getByRole("button", { name: /Restore Kombucha F1/ }));
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0]).toEqual(savedBatch);
  });

  it("records editable pH readings with warnings and profile zones", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const ph = openProfileCondition("pH");
    fireEvent.change(ph.getByLabelText("pH minimum"), { target: { value: "3.2" } });
    fireEvent.change(ph.getByLabelText("pH maximum"), { target: { value: "3.6" } });
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());

    openAdvancedLogger();
    fireEvent.change(screen.getByLabelText("Activity type"), { target: { value: "ph" } });
    fireEvent.change(screen.getByLabelText("pH value"), { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByText("Outside the usual pH range of 0-14")).toBeTruthy();
    const keyMeasurements = openMenuView("Key measurements");
    const phMeasurement = within(keyMeasurements).getByText("pH").closest(".meas")!;
    expect(phMeasurement.className).toContain("meas-alert");
    expect(phMeasurement.querySelector<HTMLElement>(".measurement-zone i")!.style.left).toBe("100%");

    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Edit pH/ }));
    fireEvent.change(screen.getByLabelText("pH value"), { target: { value: "2.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(phMeasurement.className).toContain("meas-alert");
    expect(phMeasurement.querySelector<HTMLElement>(".measurement-zone i")!.style.left).toBe("0%");

    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Edit pH/ }));
    fireEvent.change(screen.getByLabelText("Activity date"), { target: { value: "2026-08-02" } });
    fireEvent.change(screen.getByLabelText("pH value"), { target: { value: "3.45" } });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(screen.getByText("optimal")).toBeTruthy();
    expect(phMeasurement.textContent).toContain("3.45 · optimal");
    expect(phMeasurement.textContent).toContain("Latest read 2026-08-02");
    expect(phMeasurement.className).not.toContain("meas-alert");
    expect(Number(phMeasurement.querySelector<HTMLElement>(".measurement-zone i")!.style.left.replace("%", ""))).toBeCloseTo(62.5);
  });

  it("logs temperature in the selected unit and stores Celsius", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const temperature = openProfileCondition("Temperature");
    fireEvent.change(temperature.getByLabelText("Temperature minimum"), { target: { value: "18" } });
    fireEvent.change(temperature.getByLabelText("Temperature maximum"), { target: { value: "22" } });
    closeProfileSheet();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "°F / qt" }));
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());

    openAdvancedLogger();
    fireEvent.change(screen.getByLabelText("Activity type"), { target: { value: "temperature" } });
    expect(screen.getByLabelText("Temperature (°F)")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Temperature (°F)"), { target: { value: "68" } });
    fireEvent.click(screen.getByRole("button", { name: "Log activity" }));

    expect(screen.getByText("Temperature 68°F")).toBeTruthy();
    const keyMeasurements = openMenuView("Key measurements");
    const temperatureMeasurement = within(keyMeasurements).getByText("Temperature").closest(".meas")!;
    expect(temperatureMeasurement.textContent).toContain("68 °F");
    expect(temperatureMeasurement.textContent).toContain(`Latest read ${localDateForTest()}`);
    expect(temperatureMeasurement.textContent).toContain("range 64.4–71.6°F");
    expect(temperatureMeasurement.className).not.toContain("meas-cool");
    expect(temperatureMeasurement.className).not.toContain("meas-alert");

    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Edit temperature/ }));
    fireEvent.change(screen.getByLabelText("Temperature (°F)"), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(temperatureMeasurement.className).toContain("meas-cool");

    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Edit temperature/ }));
    fireEvent.change(screen.getByLabelText("Temperature (°F)"), { target: { value: "80" } });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(temperatureMeasurement.className).toContain("meas-alert");
    expect(JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0].timeline)
      .toContainEqual(expect.objectContaining({ kind: "temperature", value: expect.closeTo((80 - 32) * 5 / 9) }));
  });

  it("attaches, displays, edits, deletes, and restores a local photo", async () => {
    reduceMotion();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());
    openPhotoLogger();
    expect(screen.getByLabelText("Photo")).toBeTruthy();
    const file = new File(["original photo bytes"], "jar.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Jar day one" } });
    fireEvent.submit(screen.getByRole("button", { name: "Log activity" }).closest("form")!);

    const image = await screen.findByRole("img", { name: "Jar day one" });
    expect(image.getAttribute("src")).toContain("data:image/jpeg;base64,");
    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Edit photo/ }));
    fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Jar day two" } });
    fireEvent.submit(screen.getByRole("button", { name: "Save activity" }).closest("form")!);
    expect(await screen.findByRole("img", { name: "Jar day two" })).toBeTruthy();

    expandJournal();
    fireEvent.click(screen.getByRole("button", { name: /Delete photo/ }));
    fireEvent.click(screen.getByRole("button", { name: /Restore photo/ }));
    expect(await screen.findByRole("img", { name: "Jar day two" })).toBeTruthy();
  });

  it.each([
    { edit: false, switchBatch: false },
    { edit: false, switchBatch: true },
    { edit: true, switchBatch: false },
    { edit: true, switchBatch: true },
  ])("keeps concurrent checks when a deferred photo resolves (edit=$edit, switch=$switchBatch)", async ({ edit, switchBatch }) => {
    const today = localDateForTest();
    const profile = { ...createProfileState().profiles[0], checks: [{ id: "taste", name: "Taste", intervalDays: 2 }] };
    const first = createBatch(profile, { id: "first", name: "First jar", startDate: addDaysForTest(today, -4), today });
    const second = createBatch(profile, { id: "second", name: "Second jar", startDate: today, today });
    if (edit) first.timeline.push({ id: "photo", kind: "photo", date: today, name: "old.jpg", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,b2xk", caption: "Old photo" });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second])));
    let reader: FileReader | undefined;
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { reader = this; });
    try {
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: "Open First jar" }));
      if (edit) {
        expandJournal();
        fireEvent.click(screen.getByRole("button", { name: `Edit photo from ${today}` }));
      } else openPhotoLogger();
      fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [new File(["new bytes"], "new.jpg", { type: "image/jpeg" })] } });
      fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "New photo" } });
      fireEvent.submit(screen.getByRole("button", { name: edit ? "Save activity" : "Log activity" }).closest("form")!);
      expect(reader).toBeDefined();

      fireEvent.click(screen.getByRole("button", { name: "Complete check: Taste for this batch" }));
      setGuidanceCheckInterval("Taste", 3);
      const completed = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
      expect(completed.checks[0]).toMatchObject({ lastCompletedDate: today, nextDueDate: addDaysForTest(today, 3), intervalDays: 3 });
      let draft: HTMLTextAreaElement | undefined;
      if (switchBatch) {
        fireEvent.click(screen.getByRole("button", { name: "Open Second jar" }));
        openAdvancedLogger();
        fireEvent.click(screen.getByRole("button", { name: "Note" }));
        draft = screen.getByLabelText("Activity context") as HTMLTextAreaElement;
        fireEvent.change(draft, { target: { value: "Second jar unsaved draft" } });
        draft.focus();
      }

      await act(async () => {
        Object.defineProperty(reader!, "result", { value: "data:image/jpeg;base64,bmV3" });
        reader!.dispatchEvent(new Event("load"));
      });

      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
      expect(stored.batches[0].checks).toEqual(completed.checks);
      expect(stored.batches[0].timeline.filter(({ kind }: { kind: string }) => kind === "check")).toEqual(completed.timeline.filter(({ kind }: { kind: string }) => kind === "check"));
      expect(stored.batches[0].timeline.filter(({ kind }: { kind: string }) => kind === "photo")).toEqual([
        expect.objectContaining({ ...(edit ? { id: "photo" } : {}), name: "new.jpg", caption: "New photo", dataUrl: "data:image/jpeg;base64,bmV3" }),
      ]);
      expect(stored.batches[1]).toEqual(second);
      if (draft) {
        expect(screen.getByLabelText("Activity context")).toBe(draft);
        expect(draft.value).toBe("Second jar unsaved draft");
        expect(document.activeElement).toBe(draft);
      }
      expect(within(screen.getByRole("complementary", { name: "Selected batch" })).getByRole("heading", { name: switchBatch ? "Second jar" : "First jar" })).toBeTruthy();
    } finally {
      read.mockRestore();
    }
  });

  it("does not reset or focus a newer same-batch draft when an older modal photo finishes", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    let reader: FileReader | undefined;
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { reader = this; });
    try {
      render(<App />);
      const dialog = openPhotoLogger();
      const file = screen.getByLabelText("Photo") as HTMLInputElement;
      fireEvent.change(file, { target: { files: [new File(["old"], "old.jpg", { type: "image/jpeg" })] } });
      fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Submitted caption" } });
      fireEvent.submit(file.closest("form")!);
      expect(reader).toBeDefined();
      const selected = new File(["new draft"], "new-draft.jpg", { type: "image/jpeg" });
      fireEvent.change(file, { target: { files: [selected] } });
      const caption = within(dialog).getByLabelText("Caption") as HTMLInputElement;
      fireEvent.change(caption, { target: { value: "Newer caption draft" } });
      caption.focus();
      await act(async () => {
        Object.defineProperty(reader!, "result", { value: "data:image/jpeg;base64,b2xk" });
        reader!.dispatchEvent(new Event("load"));
      });
      expect(screen.getByRole("dialog")).toBe(dialog);
      expect(file.files?.[0]).toBe(selected);
      expect(caption.value).toBe("Newer caption draft");
      expect(document.activeElement).toBe(caption);
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
      expect(stored.timeline).toEqual([expect.objectContaining({ kind: "photo", name: "old.jpg", caption: "Submitted caption" })]);
    } finally { read.mockRestore(); }
  });

  it("preserves an intervening status update and newer draft when a deferred photo finishes", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    let reader: FileReader | undefined;
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { reader = this; });
    try {
      render(<App />);
      openPhotoLogger();
      const form = document.querySelector<HTMLFormElement>("#batch-activity-form")!;
      const logger = within(form);
      fireEvent.change(logger.getByLabelText("Photo"), { target: { files: [new File(["bytes"], "pending.jpg", { type: "image/jpeg" })] } });
      fireEvent.submit(form);
      expect(reader).toBeDefined();
      fireEvent.click(logger.getByRole("button", { name: "Status change" }));
      fireEvent.change(logger.getByLabelText("Activity status"), { target: { value: "ready" } });
      fireEvent.click(logger.getByRole("button", { name: "Log activity" }));
      openAdvancedLogger();
      fireEvent.click(logger.getByRole("button", { name: "Note" }));
      const draft = logger.getByLabelText("Activity context") as HTMLTextAreaElement;
      fireEvent.change(draft, { target: { value: "Keep this newer draft" } });
      draft.focus();
      await act(async () => {
        Object.defineProperty(reader!, "result", { value: "data:image/jpeg;base64,cGhvdG8=" });
        reader!.dispatchEvent(new Event("load"));
      });
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!).batches[0];
      expect(stored.status).toBe("ready");
      expect(stored.timeline).toEqual([
        expect.objectContaining({ kind: "status", status: "ready" }),
        expect.objectContaining({ kind: "photo", name: "pending.jpg" }),
      ]);
      expect(logger.getByLabelText("Activity context")).toBe(draft);
      expect(draft.value).toBe("Keep this newer draft");
      expect(document.activeElement).toBe(draft);
    } finally { read.mockRestore(); }
  });

  it("keeps both pending photos when file reads finish before React renders", async () => {
    const batch = createBatch(createProfileState().profiles[0], { id: "jar", startDate: localDateForTest() });
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([batch])));
    const readers: FileReader[] = [];
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader) { readers.push(this); });
    try {
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: `Open ${batch.name}` }));
      openPhotoLogger();
      for (const name of ["first.jpg", "second.jpg"]) {
        fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [new File([name], name, { type: "image/jpeg" })] } });
        fireEvent.submit(screen.getByRole("button", { name: "Log activity" }).closest("form")!);
      }
      expect(readers).toHaveLength(2);
      await act(async () => {
        for (const reader of readers) {
          Object.defineProperty(reader, "result", { value: "data:image/jpeg;base64,cGhvdG8=" });
          reader.dispatchEvent(new Event("load"));
        }
      });
      const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
      expect(stored.batches[0].timeline.map(({ name }: { name: string }) => name)).toEqual(["first.jpg", "second.jpg"]);
    } finally {
      read.mockRestore();
    }
  });

  it("preserves destination and unsaved draft across Fold6 postures", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "My batches" }));
    fireEvent.click(screen.getByRole("button", { name: "Start a batch" }));
    fireEvent.click(newBatchSubmit());
    openAdvancedLogger();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByLabelText("Activity context"), {
      target: { value: "Unsaved cover-screen observation" },
    });

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 344 });
    fireEvent(window, new Event("resize"));
    expect(screen.getByRole("button", { name: "My batches" }).getAttribute("aria-current")).toBe("page");
    expect((screen.getByLabelText("Activity context") as HTMLInputElement).value)
      .toBe("Unsaved cover-screen observation");

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 884 });
    fireEvent(window, new Event("resize"));
    expect(screen.getByRole("button", { name: "My batches" }).getAttribute("aria-current")).toBe("page");
    expect((screen.getByLabelText("Activity context") as HTMLInputElement).value)
      .toBe("Unsaved cover-screen observation");
    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
  });

  it("searches profile names and sorts finish dates without retargeting a selected draft", () => {
    const profile = createProfileState().profiles[0];
    const today = localDateForTest();
    const first = { ...createBatch(profile, { id: "first", name: "First jar", startDate: today }), finishDate: addDaysForTest(today, 5) };
    const second = { ...createBatch(profile, { id: "second", name: "Second jar", startDate: today }), finishDate: addDaysForTest(today, 2) };
    localStorage.setItem("fermentstation.batches", JSON.stringify(createBatchState([first, second])));
    render(<App />);
    const overview = within(screen.getByRole("region", { name: "Batch overview" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search batches" }), { target: { value: "KOMBUCHA" } });
    expect(overview.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Open First jar", "Open Second jar"]);
    fireEvent.click(screen.getByRole("button", { name: "Sort batches by finish date" }));
    expect(overview.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Open Second jar", "Open First jar"]);
    fireEvent.click(screen.getByRole("button", { name: "Open First jar" }));
    openAdvancedLogger();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    const draft = screen.getByLabelText("Activity context");
    const logger = draft.closest("form");
    fireEvent.change(draft, { target: { value: "Keep this on the first jar" } });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search batches" }), { target: { value: "nothing matches" } });
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Filter batches by status" })).getByRole("radio", { name: "Ready" }));
    fireEvent.click(screen.getByRole("button", { name: "Sort batches by finish date" }));
    for (const width of [344, 884, 344]) {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
      fireEvent(window, new Event("resize"));
      expect(screen.getByLabelText("Activity context")).toBe(draft);
      expect(document.querySelectorAll("#batch-activity-form")).toHaveLength(1);
      expect(draft.closest("form")).toBe(logger);
    }
    const detail = within(screen.getByRole("complementary", { name: "Selected batch" }));
    expect(detail.getByRole("heading", { name: "First jar" })).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Log activity" }));
    const stored = JSON.parse(localStorage.getItem("fermentstation.batches")!);
    expect(stored.batches[0].timeline).toContainEqual(expect.objectContaining({ kind: "note", text: "Keep this on the first jar" }));
    expect(stored.batches[1].timeline).toEqual([]);
  });

  it("makes the bundled font licenses reachable in Settings without stand-in photograph credits", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const settings = within(screen.getByRole("region", { name: "Settings" }));
    expect(settings.getByRole("link", { name: "SIL Open Font License 1.1" }).getAttribute("href")).toContain("new-design/OFL.txt");
    expect(settings.queryByText("Stand-in photographs")).toBeNull();
    expect(settings.queryByText(/Kimchi, sauerkraut, sourdough and milk kefir/)).toBeNull();
  });

  it("starts a batch from other destinations through the same creation form", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const start = screen.getByRole("button", { name: "Start a batch" });
    expect(start.closest("nav")).toBeNull();
    expect(screen.getByRole("banner").contains(start)).toBe(true);
    expect(screen.queryByText("Reached from the overflow menu")).toBeNull();
    fireEvent.click(start);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(newBatchSubmit()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exposes explicit local ZIP exchange without live database sync", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    expect(screen.getByRole("heading", { name: "Data storage" })).toBeTruthy();
    expect(screen.getByText("Shared folder: Not selected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export ZIP archive" })).toBeTruthy();
    expect(screen.getByLabelText("Import ZIP archive")).toBeTruthy();
    expect(screen.getByText(/Live databases and app-private directories are never synchronized/))
      .toBeTruthy();
  });

  it("returns from the profile editor with its labelled back button and restores focus", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Profiles" }));
    fireEvent.click(profileManagementButton("Edit Kombucha F1"));
    const mobileLogo = document.querySelector<HTMLImageElement>(".profile-mobile-bar .brand-mark img")!;
    expect(mobileLogo.getAttribute("src")).toBe(document.querySelector(".brand .brand-mark img")!.getAttribute("src"));
    expect(mobileLogo.getAttribute("src")).toContain("station-logo.svg");
    fireEvent.click(screen.getByRole("button", { name: "Back to profiles" }));
    expect(screen.getByRole("heading", { name: "Fermentation profiles" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit Kombucha F1" }));
  });
});
