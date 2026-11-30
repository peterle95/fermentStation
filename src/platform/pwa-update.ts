// Browser-only update flow. Kept out of pwa.ts because vite.config.ts imports that file under the
// Node tsconfig (no DOM lib).

/** How long the app must sit in the background before switching back counts as reopening it. */
export const REOPEN_AFTER_MS = 30 * 60 * 1000;

/**
 * Checks for a new version when the app opens: once at launch, and again when it returns to the
 * foreground after at least REOPEN_AFTER_MS away (phones resume PWAs far more often than they cold-start them).
 * No periodic checks, so a new version never lands in the middle of a session.
 */
export function checkForUpdatesOnOpen(
  registration: Pick<ServiceWorkerRegistration, "update">,
  doc: Pick<Document, "hidden" | "addEventListener"> = document,
  now: () => number = Date.now,
): void {
  const check = () => void registration.update().catch(() => undefined);
  let hiddenAt: number | null = null;
  check();
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden) {
      hiddenAt = now();
    } else if (hiddenAt !== null && now() - hiddenAt >= REOPEN_AFTER_MS) {
      hiddenAt = null;
      check();
    } else {
      hiddenAt = null;
    }
  });
}

/**
 * True when an open form would warn before leaving the page. Every editor guards unsaved work with a
 * beforeunload listener that calls preventDefault, so a cancelable synthetic event asks all of them at once.
 */
export function hasUnsavedChanges(target: Pick<Window, "dispatchEvent"> = window): boolean {
  const probe = new Event("beforeunload", { cancelable: true });
  target.dispatchEvent(probe);
  return probe.defaultPrevented;
}

/**
 * A new version has taken over. Reload into it straight away unless that would lose unsaved work;
 * then offer it through UpdatePrompt so the reload waits for the user.
 */
export function reloadIntoNewVersion(reload: () => void = () => window.location.reload(), unsaved: () => boolean = hasUnsavedChanges): void {
  if (unsaved()) {
    pwaUpdate.offer(async () => reload());
  } else {
    reload();
  }
}

/**
 * Pending-reload state shared by the service-worker registration (main.tsx) and UpdatePrompt.
 * offer() is called when a new version is active but unsaved work held back the reload; apply() reloads.
 */
let applyWaitingUpdate: (() => Promise<void>) | null = null;
const updateListeners = new Set<() => void>();

export const pwaUpdate = {
  subscribe(listener: () => void): () => void {
    updateListeners.add(listener);
    return () => updateListeners.delete(listener);
  },
  isAvailable: (): boolean => applyWaitingUpdate !== null,
  offer(apply: () => Promise<void>): void {
    applyWaitingUpdate = apply;
    updateListeners.forEach((listener) => listener());
  },
  apply: (): Promise<void> => applyWaitingUpdate?.() ?? Promise.resolve(),
};

