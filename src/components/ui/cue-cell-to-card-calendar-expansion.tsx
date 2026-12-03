import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { statusLabel, type Batch, type CalendarEvent } from "../../domain/batches";
import "./cue-cell-to-card-calendar-expansion.css";

type CalendarCell = { date?: string; events: CalendarEvent[] };
interface CalendarProps {
  cells: CalendarCell[];
  batches: Batch[];
  today: string;
  monthLabel: string;
  focusDate: string;
  onFocusDate(date: string): void;
  onOpen(id: string): void;
  renderPhoto(batch: Batch): ReactNode;
  renderAction(batch: Batch, open: () => void): ReactNode;
}

const colors = ["action-alt", "action", "accent", "surface", "event-sky", "event-lilac"];
const formatDate = (date: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));

/** Cue Foundations · Cell-to-Card Calendar Expansion (cue175).
 * Dark-only adaptation with the station's real months, batch photos and swipe action.
 */
export default function CellToCardCalendar({ cells, batches, today, monthLabel, focusDate, onFocusDate, onOpen, renderPhoto, renderAction }: CalendarProps) {
  const id = useId();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [opened, setOpened] = useState<{ date: string; trigger: HTMLButtonElement } | null>(null);
  const batchColor = (batch: Batch) => `var(--colour-${colors[batches.indexOf(batch) % colors.length]})`;
  const dayBatches = (events: CalendarEvent[]) => [...new Set(events.map(({ batchId }) => batchId))]
    .map((batchId) => batches.find(({ id }) => id === batchId)).filter((batch): batch is Batch => !!batch);
  const openEvents = cells.find(({ date }) => date === opened?.date)?.events ?? [];

  return <>
    <div className="cue-calendar" role="grid" aria-label={monthLabel} onKeyDown={(event) => {
      const cell = (event.target as HTMLElement).closest<HTMLElement>("[data-date]");
      if (!cell) return;
      const index = cells.findIndex(({ date }) => date === cell.dataset.date);
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -(index % 7), End: 6 - index % 7 }[event.key];
      if (offset === undefined) return;
      event.preventDefault();
      const first = cells.findIndex(({ date }) => !!date);
      const next = cells[Math.max(first, Math.min(cells.length - 1, index + offset))].date!;
      onFocusDate(next);
      const target = event.currentTarget.querySelector<HTMLElement>(`[data-date="${next}"]`);
      (target?.querySelector("button") ?? target)?.focus({ preventScroll: true });
    }}>
      <div className="cue-calendar-weekdays" role="row">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => <span role="columnheader" key={day}
          data-today={cells.findIndex(({ date }) => date === today) % 7 === index || undefined}>{day}</span>)}
      </div>
      {Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => <div className="cue-calendar-week" role="row" key={week}>
        {cells.slice(week * 7, week * 7 + 7).map((cell, index) => {
          if (!cell.date) return <div aria-label="Outside this month" role="gridcell" key={index} />;
          const date = cell.date;
          const scheduled = dayBatches(cell.events);
          const many = scheduled.length > 1;
          const contents = <>
            <span className="cue-calendar-visual" aria-hidden="true">
              {scheduled.length === 1 && renderPhoto(scheduled[0])}
              {many && <span className="cue-calendar-dots">
                {scheduled.slice(0, 4).map((batch) => <i key={batch.id} style={{ background: batchColor(batch) }} />)}
                {scheduled.length > 4 && <span className="cue-calendar-more">+{scheduled.length - 4}</span>}
              </span>}
            </span>
            <span className="cue-calendar-number">{Number(date.slice(-2))}</span>
          </>;
          return <div className={`cue-calendar-day${scheduled.length ? " has-events" : ""}${scheduled.length === 1 ? " has-photo" : ""}`}
            style={{ "--cue-delay": `${(week * 7 + index) * 0.015}s` } as CSSProperties}
            aria-label={scheduled.length ? undefined : date} aria-current={date === today ? "date" : undefined}
            aria-selected={date === selectedDate} data-date={date} role="gridcell" key={date}
            onFocus={() => onFocusDate(date)} tabIndex={!scheduled.length && date === focusDate ? 0 : -1}>
            {scheduled.length ? <button className="cue-calendar-trigger" type="button"
              aria-label={many ? `Choose a batch for ${date}` : `Open ${scheduled[0].name} for ${date}`}
              aria-current={date === today ? "date" : undefined} aria-haspopup="dialog"
              aria-expanded={opened?.date === date} aria-controls={opened?.date === date ? `${id}-card` : undefined}
              aria-describedby={`${id}-${date}`} tabIndex={date === focusDate ? 0 : -1}
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                setSelectedDate(date);
                setOpened({ date, trigger: event.currentTarget });
              }}>{contents}</button> : contents}
            {!!scheduled.length && <span className="sr-only" id={`${id}-${date}`}>{cell.events.map((event) => `${event.batchName}: ${event.label}`).join(". ")}</span>}
          </div>;
        })}
      </div>)}
    </div>
    {opened && <BatchCalendarCard id={`${id}-card`} date={opened.date} trigger={opened.trigger}
      batches={dayBatches(openEvents)} events={openEvents} color={batchColor} renderPhoto={renderPhoto} renderAction={renderAction}
      onClose={() => setOpened(null)} onOpen={onOpen} />}
  </>;
}

interface CardProps {
  id: string;
  date: string;
  trigger: HTMLButtonElement;
  batches: Batch[];
  events: CalendarEvent[];
  color(batch: Batch): string;
  renderPhoto: CalendarProps["renderPhoto"];
  renderAction: CalendarProps["renderAction"];
  onClose(): void;
  onOpen(id: string): void;
}

function BatchCalendarCard({ id, date, trigger, batches, events, color, renderPhoto, renderAction, onClose, onOpen }: CardProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const closingRef = useRef(false);
  const outsidePress = useRef(false);
  const [selectedId, setSelectedId] = useState(batches.length === 1 ? batches[0].id : null);
  const batch = batches.find(({ id }) => id === selectedId);

  function cellTransform(dialog: HTMLDialogElement) {
    const from = trigger.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / (to.width || 1)}, ${from.height / (to.height || 1)})`;
  }
  const canAnimate = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches && !!dialogRef.current?.animate;

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    if (canAnimate()) animationRef.current = dialog.animate(
      [{ transform: cellTransform(dialog), opacity: 0.4 }, { transform: "none", opacity: 1 }],
      { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    return () => {
      animationRef.current?.cancel();
      if (dialog.open) dialog.close();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  function dismiss() {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    closingRef.current = true;
    const { transform, opacity } = getComputedStyle(dialog);
    animationRef.current?.cancel();
    if (!canAnimate()) { dialog.close(); onClose(); return; }
    const animation = dialog.animate(
      [{ transform, opacity }, { transform: cellTransform(dialog), opacity: 0 }],
      { duration: 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    );
    animationRef.current = animation;
    void animation.finished.then(() => {
      if (dialog.isConnected) { dialog.close(); onClose(); }
    }, () => {});
  }

  function choose(id: string | null) {
    setSelectedId(id);
    headingRef.current?.focus({ preventScroll: true });
  }

  function isOutside(event: React.PointerEvent<HTMLDialogElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  }

  return <dialog id={id} ref={dialogRef} className="cue-calendar-card" aria-labelledby={batch ? `${id}-title` : undefined}
    aria-label={batch ? undefined : `Choose a batch for ${date}`}
    onCancel={(event) => { event.preventDefault(); dismiss(); }}
    // StrictMode's setup/cleanup queues a native close event before reopening the same dialog.
    onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
    onPointerDown={(event) => { outsidePress.current = event.target === event.currentTarget && isOutside(event); }}
    onPointerUp={(event) => { if (outsidePress.current && isOutside(event)) dismiss(); outsidePress.current = false; }}>
    <header className="cue-calendar-card-head">
      <div>
        <p className="eyebrow"><time dateTime={date}>{formatDate(date)}</time></p>
        <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1}>{batch?.name ?? "Choose a batch"}</h2>
      </div>
      <button autoFocus aria-label="Close" className="utility-circle utility-circle-dark" type="button" onClick={dismiss}>×</button>
    </header>
    {batch ? <>
      {batches.length > 1 && <button className="cue-calendar-back" type="button" onClick={() => choose(null)}>← All {batches.length} batches</button>}
      <div className="cue-calendar-summary">
        <div className="cue-calendar-photo">{renderPhoto(batch)}</div>
        <div><p>{batch.profileSnapshot.name}</p><span className={`status status-${batch.status}`}>{statusLabel(batch.status)}</span></div>
      </div>
      <ul className="cue-calendar-events">{events.filter(({ batchId }) => batchId === batch.id).map((event, index) =>
        <li key={`${event.kind}-${index}`}>{event.kind === "finish" ? "Finish date" : `Check: ${event.label}`}</li>)}</ul>
      <dl className="cue-calendar-dates">
        <div><dt>Started</dt><dd><time dateTime={batch.startDate}>{formatDate(batch.startDate)}</time></dd></div>
        <div><dt>Finish</dt><dd>{batch.finishDate ? <time dateTime={batch.finishDate}>{formatDate(batch.finishDate)}</time> : "Not set"}</dd></div>
      </dl>
      <div className="cue-calendar-action" key={batch.id}>{renderAction(batch, () => {
        animationRef.current?.cancel();
        dialogRef.current?.close();
        trigger.focus({ preventScroll: true });
        onClose();
        onOpen(batch.id);
      })}</div>
    </> : <div className="cue-calendar-choices">
      {batches.map((item) => <button type="button" key={item.id} onClick={() => choose(item.id)} aria-label={`Preview ${item.name}`}>
        <i aria-hidden="true" style={{ background: color(item) }} />
        <span><strong>{item.name}</strong><small>{events.filter(({ batchId }) => batchId === item.id).map(({ label }) => label).join(" · ")}</small></span>
        <span aria-hidden="true">→</span>
      </button>)}
      {!batches.length && <p>No batches scheduled for this date.</p>}
    </div>}
  </dialog>;
}
