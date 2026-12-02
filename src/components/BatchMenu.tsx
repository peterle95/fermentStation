// Batch menu, variant A ("Dropdown") of prototypes/batch-menu, chosen by the user 2026-12-02. It replaces the batch
// detail's "…" button: a circle whose plus spins 225° into a cross (the StaggeredMenu toggle's motion, in CSS) and
// a white card under it. The card is a disclosure of plain buttons rather than an ARIA menu, because it holds a switch.
// Escape and the toggle close it and return focus to the toggle; a press outside closes it and leaves focus alone.
import { useEffect, useRef, useState } from "react";
import { DeleteButton } from "./DeleteButton";
import "./BatchMenu.css";

export interface BatchMenuProps {
  batchName: string;
  muted: boolean;
  finishLabel: string;
  checkCount: number;
  toolsOpen: boolean;
  onToggleNotifications: () => void;
  onDates: () => void;
  onChecks: () => void;
  onToggleTools: () => void;
  /** Receives the element focus should return to once the menu has closed. */
  onDiscard: (returnFocus: HTMLElement) => void;
  onDelete: () => void;
}

export function BatchMenu({ batchName, muted, finishLabel, checkCount, toolsOpen, onToggleNotifications, onDates, onChecks, onToggleTools, onDiscard, onDelete }: BatchMenuProps) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.querySelector("button")?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!cardRef.current?.contains(target) && !toggleRef.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  /** Closes the menu, then runs an action that moves focus somewhere of its own (an editor, the tools). */
  function run(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <div className="batch-menu-anchor">
      <button aria-controls="batch-menu" aria-expanded={open} aria-label="Batch menu" className="utility-circle utility-circle-dark batch-menu-toggle" onClick={() => setOpen((value) => !value)} ref={toggleRef} type="button">
        <span aria-hidden="true" className="batch-menu-icon"><i /><i /></span>
      </button>
      <div aria-label={`${batchName} menu`} className="batch-menu" hidden={!open} id="batch-menu" ref={cardRef} role="group">
        <button aria-checked={!muted} aria-label={`Notifications for ${batchName}`} className="batch-menu-row" onClick={onToggleNotifications} role="switch" type="button">
          <span className="batch-menu-label">Notifications<small aria-hidden="true">{muted ? "Muted" : "On"}</small></span>
          <span aria-hidden="true" className="toggle-switch" />
        </button>
        <button className="batch-menu-row" onClick={() => run(onDates)} type="button"><span className="batch-menu-label">Batch dates<small>{finishLabel}</small></span></button>
        <button className="batch-menu-row" onClick={() => run(onChecks)} type="button"><span className="batch-menu-label">Recurring checks<small>{checkCount} scheduled</small></span></button>
        <button aria-controls="batch-management" aria-expanded={toolsOpen} className="batch-menu-row" onClick={() => run(onToggleTools)} type="button"><span className="batch-menu-label">All batch tools<small>{toolsOpen ? "Shown below" : "Logger, photos and ranges"}</small></span></button>
        <hr />
        <button className="batch-menu-row" onClick={() => run(() => onDiscard(toggleRef.current!))} type="button"><span className="batch-menu-label">Discard changes<small>Back to the saved batch</small></span></button>
        <DeleteButton className="batch-menu-row batch-menu-danger" confirm={() => window.confirm(`Move ${batchName} to Recently deleted? It can be restored for seven days.`)} onDelete={onDelete}>Delete batch</DeleteButton>
      </div>
    </div>
  );
}
