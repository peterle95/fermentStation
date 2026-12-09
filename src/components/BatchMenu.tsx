// Batch menu, variant A ("Dropdown") of prototypes/batch-menu, chosen by the user 2026-12-02. It replaces the batch
// detail's "…" button: a circle whose plus spins 225° into a cross (the StaggeredMenu toggle's motion, in CSS) and
// a white card under it. The card is a disclosure of plain buttons rather than an ARIA menu, because it holds a switch.
// Escape and the toggle close it and return focus to the toggle; a press outside closes it and leaves focus alone.
//
// Drill in (variant A of prototypes/batch-menu-actions, chosen 2026-12-02): a row with a chevron turns the card into
// that one tool, with a back button to the list, so the batch detail always ends at "+ Add observation". The card
// eases between the two heights; Escape inside a tool goes back to the list first.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DeleteButton } from "./DeleteButton";
import "./BatchMenu.css";

export type BatchMenuView = "dates" | "checks" | "measurements";

const titles: Record<BatchMenuView, string> = { dates: "Batch dates", checks: "Recurring checks", measurements: "Key measurements" };

export interface BatchMenuProps {
  batchName: string;
  muted: boolean;
  /** The second line of each drill-in row, e.g. "Finish 12 Dec". */
  summaries: Partial<Record<BatchMenuView, string>>;
  /** The tool each row opens; a view left out has no row. The caller keeps their state, so leaving a tool keeps its drafts. */
  views: Partial<Record<BatchMenuView, ReactNode>>;
  /** The latest tool result ("Finish date saved."), announced inside the card. */
  feedback: string;
  onToggleNotifications: () => void;
  onDiscard: () => void;
  onDelete: () => void;
}

export function BatchMenu({ batchName, muted, summaries, views, feedback, onToggleNotifications, onDiscard, onDelete }: BatchMenuProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<BatchMenuView | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  /** The card's height just before a view change, so the layout effect can ease from it. */
  const fromHeight = useRef(0);
  /** The tool the list was left for, so going back lands on its row. */
  const lastView = useRef<BatchMenuView | null>(null);

  function close() {
    setOpen(false);
    setView(null);
  }

  function show(next: BatchMenuView | null) {
    fromHeight.current = cardRef.current?.offsetHeight ?? 0;
    if (next) lastView.current = next;
    setView(next);
  }

  useEffect(() => {
    if (!open) return;
    cardRef.current?.querySelector("button")?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!cardRef.current?.contains(target) && !toggleRef.current?.contains(target)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (view) return show(null);
      close();
      toggleRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open, view]);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const from = fromHeight.current;
    fromHeight.current = 0;
    if (!card || !open) return;
    const target = view ? card.querySelector<HTMLElement>(".batch-menu-back") : card.querySelector<HTMLElement>(`[data-view="${lastView.current}"]`);
    target?.focus({ preventScroll: true });
    // CSS cannot transition between two auto heights, so the swap is eased with the Web Animations API.
    const to = card.offsetHeight;
    if (!from || !to || from === to || typeof card.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    card.animate([{ height: `${from}px`, overflow: "hidden" }, { height: `${to}px`, overflow: "hidden" }], { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  }, [view]);

  return (
    <div className="batch-menu-anchor">
      <button aria-controls="batch-menu" aria-expanded={open} aria-label="Batch menu" className="utility-circle utility-circle-dark batch-menu-toggle" onClick={() => (open ? close() : setOpen(true))} ref={toggleRef} type="button">
        <span aria-hidden="true" className="batch-menu-icon"><i /><i /></span>
      </button>
      <div aria-label={`${batchName} menu`} className="batch-menu" data-view={view ?? undefined} hidden={!open} id="batch-menu" ref={cardRef} role="group">
        {view ? (
          <div className="batch-menu-tool" key={view}>
            <div className="batch-menu-tool-head">
              <button aria-label="Back to batch menu" className="batch-menu-back" onClick={() => show(null)} type="button"><span aria-hidden="true">←</span> Menu</button>
              <h3>{titles[view]}</h3>
            </div>
            <div className="batch-menu-tool-body">{views[view]}</div>
          </div>
        ) : (
          <div className="batch-menu-list">
            <button aria-checked={!muted} aria-label={`Notifications for ${batchName}`} className="batch-menu-row" onClick={onToggleNotifications} role="switch" type="button">
              <span className="batch-menu-label">Notifications<small aria-hidden="true">{muted ? "Muted" : "On"}</small></span>
              <span aria-hidden="true" className="toggle-switch" />
            </button>
            {(Object.keys(titles) as BatchMenuView[]).filter((name) => views[name] !== undefined).map((name) => (
              <button className="batch-menu-row" data-view={name} key={name} onClick={() => show(name)} type="button">
                <span className="batch-menu-label">{titles[name]}<small>{summaries[name]}</small></span>
                <span aria-hidden="true" className="batch-menu-chevron">›</span>
              </button>
            ))}
            <hr />
            <button className="batch-menu-row" onClick={onDiscard} type="button"><span className="batch-menu-label">Discard changes<small>Back to the saved batch</small></span></button>
            <DeleteButton className="batch-menu-row batch-menu-danger" confirm={() => window.confirm(`Move ${batchName} to Recently deleted? It can be restored for seven days.`)} onDelete={onDelete}>Delete batch</DeleteButton>
          </div>
        )}
        <p className="batch-menu-feedback" role="status">{feedback}</p>
      </div>
    </div>
  );
}
