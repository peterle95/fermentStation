// Animated delete button, after the AlignUI "animatedBorder" Button demo pasted by the user 2026-12-02. This project
// has no Tailwind, cva, Radix Slot, framer-motion or torph, so the button is ported to plain CSS (DeleteButton.css)
// and the already-installed `motion` package, with a crossfade standing in for torph's TextMorph.
// FermentStation: the demo fakes a request. Here a click runs `confirm` (e.g. window.confirm) first, then plays the
// dashed-border "deleting" state and the "Deleted" state, and only then calls `onDelete`, so the user sees the
// success state before the item disappears. Under reduced motion `onDelete` runs at once. Colours live in styles.css.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import "./DeleteButton.css";

const LOADING_MS = 800;
const SUCCESS_MS = 700;

type Phase = "idle" | "loading" | "success";

export interface DeleteButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> {
  /** Runs synchronously on click; return false to cancel (e.g. a declined confirm dialog). */
  confirm?: () => boolean;
  /** The real deletion, called once the animation has finished. The latest render's callback is used. */
  onDelete: () => void;
  children?: ReactNode;
  loadingLabel?: ReactNode;
  successLabel?: ReactNode;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function DeleteButton({ confirm, onDelete, children = "Delete", loadingLabel = "Deleting…", successLabel = "Deleted", className, ...props }: DeleteButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [radius, setRadius] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef(onDelete);
  deleteRef.current = onDelete;
  const pending = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // If the button unmounts mid-animation (the user navigated away), the deletion the user asked for still happens.
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    if (pending.current) { pending.current = false; deleteRef.current(); }
  }, []);

  function finish() {
    if (!pending.current) return;
    pending.current = false;
    deleteRef.current();
  }

  function handleClick() {
    if (phase !== "idle" || (confirm && !confirm())) return;
    if (prefersReducedMotion()) { onDelete(); return; }
    pending.current = true;
    setRadius((buttonRef.current?.getBoundingClientRect().height ?? 0) / 2);
    setPhase("loading");
    timers.current = [
      setTimeout(() => setPhase("success"), LOADING_MS),
      setTimeout(() => { setPhase("idle"); finish(); }, LOADING_MS + SUCCESS_MS),
    ];
  }

  const label = phase === "loading" ? loadingLabel : phase === "success" ? successLabel : children;

  return (
    <button
      {...props}
      ref={buttonRef}
      className={["delete-button", className].filter(Boolean).join(" ")}
      data-state={phase}
      aria-busy={phase === "loading" || undefined}
      aria-disabled={phase !== "idle" || undefined}
      onClick={handleClick}
      type="button"
    >
      {phase === "loading" && (
        <svg className="delete-button-border" aria-hidden="true">
          <rect x="1" y="1" rx={Math.max(radius - 1, 0)} />
        </svg>
      )}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={phase === "success" ? "success" : "delete"}
          className="delete-button-icon"
          initial={{ opacity: 0, scale: 0.4, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.4, y: 10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {phase === "success" ? <SuccessIcon /> : <TrashIcon />}
        </motion.span>
      </AnimatePresence>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={phase}
          className="delete-button-label"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

// The demo's AlignUI icons. FermentStation: the clip paths were no-ops (a full 24×24 clip) with shared ids, so they
// are dropped, and fills come from CSS instead of fill="currentColor".
function TrashIcon() {
  return (
    <svg className="delete-button-trash" aria-hidden="true" viewBox="0 0 24 24">
      <path d="M21.0702 5.23C19.4602 5.07 17.8502 4.95 16.2302 4.86V4.85L16.0102 3.55C15.8602 2.63 15.6402 1.25 13.3002 1.25H10.6802C8.35016 1.25 8.13016 2.57 7.97016 3.54L7.76016 4.82C6.83016 4.88 5.90016 4.94 4.97016 5.03L2.93016 5.23C2.51016 5.27 2.21016 5.64 2.25016 6.05C2.29016 6.46 2.65016 6.76 3.07016 6.72L5.11016 6.52C10.3502 6 15.6302 6.2 20.9302 6.73C20.9602 6.73 20.9802 6.73 21.0102 6.73C21.3902 6.73 21.7202 6.44 21.7602 6.05C21.7902 5.64 21.4902 5.27 21.0702 5.23Z" />
      <path opacity="0.4" d="M19.2302 8.14C18.9902 7.89 18.6602 7.75 18.3202 7.75H5.68024C5.34024 7.75 5.00024 7.89 4.77024 8.14C4.54024 8.39 4.41024 8.73 4.43024 9.08L5.05024 19.34C5.16024 20.86 5.30024 22.76 8.79024 22.76H15.2102C18.7002 22.76 18.8402 20.87 18.9502 19.34L19.5702 9.09C19.5902 8.73 19.4602 8.39 19.2302 8.14Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M9.58008 17C9.58008 16.5858 9.91586 16.25 10.3301 16.25H13.6601C14.0743 16.25 14.4101 16.5858 14.4101 17C14.4101 17.4142 14.0743 17.75 13.6601 17.75H10.3301C9.91586 17.75 9.58008 17.4142 9.58008 17Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M8.75 13C8.75 12.5858 9.08579 12.25 9.5 12.25H14.5C14.9142 12.25 15.25 12.5858 15.25 13C15.25 13.4142 14.9142 13.75 14.5 13.75H9.5C9.08579 13.75 8.75 13.4142 8.75 13Z" />
    </svg>
  );
}

function SuccessIcon() {
  return (
    <svg className="delete-button-check" aria-hidden="true" viewBox="0 0 24 24">
      <path opacity="0.4" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" />
      <path d="M10.5799 15.5796C10.3799 15.5796 10.1899 15.4996 10.0499 15.3596L7.21994 12.5296C6.92994 12.2396 6.92994 11.7596 7.21994 11.4696C7.50994 11.1796 7.98994 11.1796 8.27994 11.4696L10.5799 13.7696L15.7199 8.62961C16.0099 8.33961 16.4899 8.33961 16.7799 8.62961C17.0699 8.91961 17.0699 9.39961 16.7799 9.68961L11.1099 15.3596C10.9699 15.4996 10.7799 15.5796 10.5799 15.5796Z" />
    </svg>
  );
}
