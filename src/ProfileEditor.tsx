import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  formatAmount,
  guidanceFromSteps,
  metricUnits,
  profileSteps,
  type FermentationProfile,
  type GuidanceStep,
  type MetricUnit,
  type ProfileCalculation,
  type ProfileCheck,
  type ProfileInput,
  type ProfileNote,
} from "./domain/profiles";

// The profile editor body below the tabs (prototype C2, user 2026-12-09): a step timeline, a stack of
// condition cards, check switches, an ingredient jar and note cards. Every item opens in a bottom sheet;
// edits apply to the draft straight away and only reach the profile when the form is saved.

export type ProfileSection = "guidance" | "conditions" | "checks" | "amounts" | "about";

export interface EditorCheck {
  id: string;
  name: string;
  intervalDays: number;
  emoji: string;
  enabled: boolean;
}

export interface EditorDraft {
  steps: GuidanceStep[];
  notes: ProfileNote[];
  checks: EditorCheck[];
  inputs: ProfileInput[];
  calculations: ProfileCalculation[];
  temperature?: [number, number];
  ph?: [number, number];
  days?: number;
}

type ItemKind = "step" | "note" | "check" | "ingredient";
export type Condition = "temperature" | "ph" | "duration";

/**
 * What a batch adds when the editor shows its own guidance (G3, user 2026-12-09): the latest reading beside each
 * condition, the amounts its measured inputs work out, and the fields to enter those inputs.
 */
export interface BatchEditorContext {
  readings: Partial<Record<Condition, { text: string; off?: boolean }>>;
  amounts: Record<string, string | null>;
  measurements: ReactNode;
}
type SheetState =
  | { kind: ItemKind; index: number; created: boolean }
  | { kind: "measure"; index: number }
  | { kind: "condition"; which: Condition };

const emojiPalette = [
  "📝", "💡", "🔔", "🥄", "🫖", "❄️", "🧫", "🧺",
  "👅", "🍋", "🧂", "🥬", "🫙", "🌡️", "🧪", "👀",
  "⏳", "🍬", "💧", "🍃", "📸", "🫧", "⚠️", "🔁",
  "✂️", "🔥", "🧄", "🍵", "🌾", "🧃", "🫗", "🍯",
];
const intervalChoices = [1, 2, 3, 7, 14];
const layerColours = ["var(--colour-action)", "var(--colour-action-alt)", "var(--colour-accent)", "var(--colour-surface)", "var(--colour-avatar-peach)"];
const defaults = { temperature: [18, 24] as [number, number], ph: [3.5, 4.5] as [number, number], days: 7 };

export function phRangeFor(profile: FermentationProfile): { min: number | ""; max: number | "" } {
  const zones = profile.phZones.filter(({ label }) => label === "optimal");
  const selected = zones.length > 0 ? zones : profile.phZones;
  return selected.length > 0
    ? { min: Math.min(...selected.map(({ min }) => min)), max: Math.max(...selected.map(({ max }) => max)) }
    : { min: "", max: "" };
}

export function draftFromProfile(profile: FermentationProfile, createId: () => string): EditorDraft {
  const ph = phRangeFor(profile);
  return {
    steps: profileSteps(profile).map((step) => ({ ...step })),
    notes: (profile.notes ?? []).map((note) => ({ ...note })),
    checks: profile.checks.map((check) => ({
      id: check.id ?? createId(), name: check.name, intervalDays: check.intervalDays,
      emoji: check.emoji ?? "🔔", enabled: check.enabled !== false,
    })),
    inputs: profile.inputs.map((input) => ({ ...input })),
    calculations: profile.calculations.map((calculation) => ({ ...calculation })),
    temperature: profile.temperatureMinC !== undefined && profile.temperatureMaxC !== undefined
      ? [profile.temperatureMinC, profile.temperatureMaxC] : undefined,
    ph: ph.min !== "" && ph.max !== "" ? [ph.min, ph.max] : undefined,
    days: profile.expectedDurationDays,
  };
}

/** The profile fields the draft owns, ready to merge with the saved name and id. */
export function profileFromDraft(draft: EditorDraft, editing: FermentationProfile) {
  const steps = draft.steps
    .map((step) => ({ ...step, title: step.title.trim(), detail: step.detail?.trim() || undefined }))
    .filter((step) => step.title || step.detail);
  const original = phRangeFor(editing);
  const phUnchanged = draft.ph
    ? draft.ph[0] === original.min && draft.ph[1] === original.max
    : original.min === "" && original.max === "";
  const checks: ProfileCheck[] = draft.checks.map(({ id, name, intervalDays, emoji, enabled }) => ({ id, name: name.trim(), intervalDays, emoji, enabled }));
  return {
    steps,
    guidance: guidanceFromSteps(steps),
    notes: draft.notes
      .map((note) => ({ ...note, title: note.title.trim(), text: note.text.trim() }))
      .filter((note) => note.title || note.text),
    temperatureMinC: draft.temperature?.[0],
    temperatureMaxC: draft.temperature?.[1],
    phZones: phUnchanged
      ? editing.phZones
      : [...editing.phZones.filter(({ label }) => label !== "optimal"), ...(draft.ph ? [{ label: "optimal" as const, min: draft.ph[0], max: draft.ph[1] }] : [])],
    expectedDurationDays: draft.days,
    inputs: draft.inputs.filter((input) => draft.calculations.some((calculation) => calculation.input === input.name)),
    calculations: draft.calculations.map((calculation) => ({ ...calculation, name: calculation.name.trim(), instruction: calculation.instruction.trim() })),
    checks,
  };
}

function ratioReason(calculation: ProfileCalculation, input: ProfileInput | undefined): string {
  return `${formatAmount(calculation.amount)} ${calculation.unit} for every ${formatAmount(calculation.per)} ${input?.unit ?? ""} of ${(input?.name ?? calculation.input).toLowerCase()}`.replace(/\s+/g, " ");
}

function removeAt<T>(list: T[], index: number): T[] {
  return list.filter((_, itemIndex) => itemIndex !== index);
}

function replaceAt<T>(list: T[], index: number, item: T): T[] {
  return list.map((current, itemIndex) => itemIndex === index ? item : current);
}

function moveAt<T>(list: T[], index: number, by: number): T[] {
  const target = index + by;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function removeItem(draft: EditorDraft, kind: ItemKind, index: number): EditorDraft {
  if (kind === "step") return { ...draft, steps: removeAt(draft.steps, index) };
  if (kind === "note") return { ...draft, notes: removeAt(draft.notes, index) };
  if (kind === "check") return { ...draft, checks: removeAt(draft.checks, index) };
  return { ...draft, calculations: removeAt(draft.calculations, index) };
}

function isBlank(draft: EditorDraft, kind: ItemKind, index: number): boolean {
  if (kind === "step") { const step = draft.steps[index]; return !!step && !step.title.trim() && !step.detail?.trim(); }
  if (kind === "note") { const note = draft.notes[index]; return !!note && !note.title.trim() && !note.text.trim(); }
  if (kind === "check") { const check = draft.checks[index]; return !!check && !check.name.trim(); }
  const calculation = draft.calculations[index];
  return !!calculation && !calculation.name.trim();
}

function everyDays(days: number): string {
  return days === 1 ? "every day" : `every ${days || "?"} days`;
}

function toBase(amount: number, unit: MetricUnit): number {
  return unit === "kg" || unit === "l" ? amount * 1000 : amount;
}

function roundTo(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}

interface SectionsProps {
  section: ProfileSection;
  draft: EditorDraft;
  onChange(next: EditorDraft): void;
  /** Set when the draft is one batch's guidance rather than a profile. */
  batch?: BatchEditorContext;
}

export function ProfileEditorSections({ section, draft, onChange, batch }: SectionsProps) {
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [front, setFront] = useState(0);
  const [openNote, setOpenNote] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (sheet || !restoreFocus.current) return;
    restoreFocus.current = false;
    const target = opener.current?.isConnected ? opener.current : paneRef.current?.querySelector<HTMLElement>(".pe-add");
    target?.focus({ preventScroll: true });
  }, [sheet]);

  useEffect(() => { setSheet(null); }, [section]);

  function open(next: SheetState) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSheet(next);
  }

  function close() {
    if (sheet && "created" in sheet && sheet.created && isBlank(draft, sheet.kind, sheet.index)) onChange(removeItem(draft, sheet.kind, sheet.index));
    restoreFocus.current = true;
    setSheet(null);
  }

  function removeOpen() {
    if (!sheet || !("created" in sheet)) return;
    onChange(removeItem(draft, sheet.kind, sheet.index));
    restoreFocus.current = true;
    setSheet(null);
  }

  function moveOpen(by: number) {
    if (!sheet || !("created" in sheet)) return;
    const { kind, index } = sheet;
    const target = index + by;
    const length = kind === "step" ? draft.steps.length : draft.notes.length;
    if (target < 0 || target >= length) return;
    if (kind === "step") onChange({ ...draft, steps: moveAt(draft.steps, index, by) });
    else if (kind === "note") onChange({ ...draft, notes: moveAt(draft.notes, index, by) });
    else return;
    setSheet({ ...sheet, index: target });
  }

  function add(kind: ItemKind) {
    if (kind === "step") {
      onChange({ ...draft, steps: [...draft.steps, { emoji: "📝", title: "", detail: "" }] });
      open({ kind, index: draft.steps.length, created: true });
    } else if (kind === "note") {
      onChange({ ...draft, notes: [...draft.notes, { emoji: "💡", title: "", text: "" }] });
      open({ kind, index: draft.notes.length, created: true });
    } else if (kind === "check") {
      onChange({ ...draft, checks: [...draft.checks, { id: `check-${Date.now().toString(36)}-${draft.checks.length}`, name: "", intervalDays: 7, emoji: "🔔", enabled: true }] });
      open({ kind, index: draft.checks.length, created: true });
    } else {
      const usedInput = draft.inputs.find((input) => draft.calculations.some((calculation) => calculation.input === input.name)) ?? draft.inputs[0];
      const input = usedInput ?? { name: "Batch volume", unit: "l" as MetricUnit };
      const calculation: ProfileCalculation = { name: "", emoji: "🥄", unit: "g", input: input.name, amount: 10, per: 1, instruction: "Add it to your {input}.", reason: "" };
      calculation.reason = ratioReason(calculation, input);
      onChange({ ...draft, inputs: usedInput ? draft.inputs : [...draft.inputs, input], calculations: [...draft.calculations, calculation] });
      open({ kind, index: draft.calculations.length, created: true });
    }
  }

  function setStep(index: number, patch: Partial<GuidanceStep>) {
    onChange({ ...draft, steps: replaceAt(draft.steps, index, { ...draft.steps[index], ...patch }) });
  }

  function setNote(index: number, patch: Partial<ProfileNote>) {
    onChange({ ...draft, notes: replaceAt(draft.notes, index, { ...draft.notes[index], ...patch }) });
  }

  function setCheck(index: number, patch: Partial<EditorCheck>) {
    onChange({ ...draft, checks: replaceAt(draft.checks, index, { ...draft.checks[index], ...patch }) });
  }

  function setCalculation(index: number, patch: Partial<ProfileCalculation>) {
    const next = { ...draft.calculations[index], ...patch };
    const ratioChanged = ["amount", "unit", "per", "input"].some((key) => key in patch);
    if (ratioChanged) next.reason = ratioReason(next, draft.inputs.find(({ name }) => name === next.input));
    onChange({ ...draft, calculations: replaceAt(draft.calculations, index, next) });
  }

  function setInput(index: number, patch: Partial<ProfileInput>) {
    const previous = draft.inputs[index];
    const input = { ...previous, ...patch };
    const inputs = replaceAt(draft.inputs, index, input);
    const calculations = draft.calculations.map((calculation) => {
      if (calculation.input !== previous.name) return calculation;
      const next = { ...calculation, input: input.name };
      return { ...next, reason: ratioReason(next, input) };
    });
    onChange({ ...draft, inputs, calculations });
  }

  const usedInputs = draft.inputs.filter((input) => draft.calculations.some((calculation) => calculation.input === input.name));

  let pane: ReactNode;
  if (section === "guidance") {
    pane = (
      <>
        <PaneHead title="Guidance" count={draft.steps.length} unit="step" />
        {draft.steps.length === 0 && <p className="pe-empty">No steps yet.</p>}
        {draft.steps.length > 0 && <ol className="pe-timeline">
          {draft.steps.map((step, index) => (
            <li key={index}>
              <button aria-label={`Edit step ${index + 1}: ${step.title || "untitled"}`} className="pe-step" onClick={() => open({ kind: "step", index, created: false })} type="button">
                <span aria-hidden="true" className="pe-dot">{step.emoji}</span>
                <span className="pe-step-body"><b>{step.title || "Untitled step"}</b>{step.detail && <small>{step.detail}</small>}</span>
                <span aria-hidden="true" className="pe-pen">✎</span>
              </button>
            </li>
          ))}
        </ol>}
        <button className="pe-add" onClick={() => add("step")} type="button"><span aria-hidden="true">＋</span> Add step</button>
      </>
    );
  } else if (section === "conditions") {
    const cards: { which: Condition; emoji: string; label: string; value: string | null; tone: string }[] = [
      { which: "temperature", emoji: "🌡️", label: "Temperature", tone: "yellow", value: draft.temperature ? `${formatAmount(draft.temperature[0])}–${formatAmount(draft.temperature[1])} °C` : null },
      { which: "ph", emoji: "🧪", label: "pH", tone: "lilac", value: draft.ph ? `${formatAmount(draft.ph[0])}–${formatAmount(draft.ph[1])}` : null },
      { which: "duration", emoji: "⏳", label: "Duration", tone: "lime", value: draft.days ? `${draft.days} ${draft.days === 1 ? "day" : "days"}` : null },
    ];
    pane = (
      <>
        <PaneHead title="Conditions" />
        <div className="pe-stack">
          {cards.map((card, index) => {
            const position = (index - front + cards.length) % cards.length;
            const reading = batch?.readings[card.which];
            return (
              <button
                aria-hidden={position !== 0}
                aria-label={`Edit ${card.label}: ${card.value ?? "not set"}${reading ? `. Latest ${reading.text}${reading.off ? ", off target" : ""}` : ""}`}
                className="pe-card"
                data-off={reading?.off || undefined}
                data-position={position}
                data-tone={card.tone}
                key={card.which}
                onClick={() => open({ kind: "condition", which: card.which })}
                tabIndex={position === 0 ? 0 : -1}
                type="button"
              >
                <span aria-hidden="true" className="pe-card-icon">{card.emoji}</span>
                <span className="pe-card-label">{card.label}</span>
                <span className="pe-card-value">{batch && card.value ? <small>Target </small> : null}{card.value ?? "Not set"}</span>
                {batch && <span className="pe-card-reading">{reading ? <>{reading.off && <i aria-hidden="true">!</i>}Latest <b>{reading.text}</b></> : "No reading yet"}</span>}
                <span className="pe-card-hint">{card.value ? "Tap to change" : "Tap to add"}</span>
              </button>
            );
          })}
        </div>
        <div className="pe-stack-nav">
          <button aria-label="Previous condition" className="pe-round" onClick={() => setFront((front + cards.length - 1) % cards.length)} type="button">‹</button>
          <span className="pe-dots" aria-hidden="true">{cards.map((card, index) => <i data-on={index === front} key={card.which} />)}</span>
          <button aria-label="Next condition" className="pe-round" onClick={() => setFront((front + 1) % cards.length)} type="button">›</button>
        </div>
      </>
    );
  } else if (section === "checks") {
    pane = (
      <>
        <PaneHead title="Checks" count={draft.checks.filter(({ enabled }) => enabled).length} unit="check" suffix="on" />
        {draft.checks.length === 0 && <p className="pe-empty">No checks yet.</p>}
        {draft.checks.length > 0 && <ul className="pe-toggles">
          {draft.checks.map((check, index) => (
            <li className="pe-toggle" data-on={check.enabled} key={check.id}>
              <button aria-label={`Edit ${check.name || "check"}`} className="pe-toggle-main" onClick={() => open({ kind: "check", index, created: false })} type="button">
                <span aria-hidden="true" className="pe-em">{check.emoji}</span>
                <span className="pe-step-body"><b>{check.name || "Untitled check"}</b><small>{check.enabled ? everyDays(check.intervalDays) : "Off"}</small></span>
                <span aria-hidden="true" className="pe-pen">✎</span>
              </button>
              <Switch checked={check.enabled} label={`${check.name || "Check"} on`} onToggle={() => setCheck(index, { enabled: !check.enabled })} />
            </li>
          ))}
        </ul>}
        <button className="pe-add" onClick={() => add("check")} type="button"><span aria-hidden="true">＋</span> Add check</button>
      </>
    );
  } else if (section === "amounts") {
    const weights = draft.calculations.map((calculation) => Math.sqrt(Math.max(toBase(calculation.amount || 0, calculation.unit), 0)));
    const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
    pane = (
      <>
        <PaneHead title="Amounts" count={draft.calculations.length} unit="ingredient" />
        <div className="pe-jar-wrap">
          <div aria-hidden="true" className="pe-jar">
            {draft.calculations.map((calculation, index) => (
              <span className="pe-layer" key={index} style={{ "--layer": layerColours[index % layerColours.length], height: `${Math.max(14, (weights[index] / total) * 86)}%` } as CSSProperties}>{calculation.emoji ?? "🥄"}</span>
            ))}
          </div>
          {draft.calculations.length === 0 && <p className="pe-empty">The jar is empty.</p>}
        </div>
        {draft.calculations.length > 0 && <ul aria-live={batch ? "polite" : undefined} className="pe-legend">
          {draft.calculations.map((calculation, index) => {
            const input = draft.inputs.find(({ name }) => name === calculation.input);
            return (
              <li key={index}>
                <button aria-label={`Edit ${calculation.name || "ingredient"}${batch ? `: ${batch.amounts[calculation.name] ?? "not worked out yet"}` : ""}`} className="pe-lg" onClick={() => open({ kind: "ingredient", index, created: false })} type="button">
                  <i aria-hidden="true" style={{ "--layer": layerColours[index % layerColours.length] } as CSSProperties}>{calculation.emoji ?? "🥄"}</i>
                  <span><b>{calculation.name || "Untitled"}</b><small>{formatAmount(calculation.amount)} {calculation.unit} / {calculation.per === 1 ? "" : `${formatAmount(calculation.per)} `}{input?.unit ?? "?"}</small></span>
                  {batch && <strong className="pe-batch-amount">{batch.amounts[calculation.name] ?? "—"}</strong>}
                </button>
              </li>
            );
          })}
        </ul>}
        <button className="pe-add" onClick={() => add("ingredient")} type="button"><span aria-hidden="true">＋</span> Add ingredient</button>
        {batch && batch.measurements}
        {!batch && usedInputs.length > 0 && <div className="pe-measures">
          {usedInputs.map((input) => {
            const index = draft.inputs.indexOf(input);
            return (
              <button aria-label={`Measured by ${input.name} in ${input.unit}`} className="pe-measure" key={index} onClick={() => open({ kind: "measure", index })} type="button">
                <span aria-hidden="true">⚖️</span><span>Measured by <b>{input.name || "Untitled"}</b></span><span className="pe-unit-chip">{input.unit}</span>
              </button>
            );
          })}
        </div>}
      </>
    );
  } else {
    pane = (
      <>
        <PaneHead title="About" count={draft.notes.length} unit="note" />
        {draft.notes.length === 0 && <p className="pe-empty">No notes yet.</p>}
        {draft.notes.length > 0 && <ul className="pe-notes">
          {draft.notes.map((note, index) => {
            const expanded = openNote === index;
            return (
              <li className="pe-acc" data-open={expanded} key={index}>
                <button aria-controls={`pe-note-${index}`} aria-expanded={expanded} className="pe-acc-head" onClick={() => setOpenNote(expanded ? null : index)} type="button">
                  <span aria-hidden="true" className="pe-em">{note.emoji}</span><b>{note.title || "Untitled note"}</b><i aria-hidden="true">+</i>
                </button>
                {expanded && <div className="pe-acc-body" id={`pe-note-${index}`}>
                  <p>{note.text}</p>
                  <button aria-label={`Edit note ${note.title || index + 1}`} className="pe-link" onClick={() => open({ kind: "note", index, created: false })} type="button">✎ Edit</button>
                </div>}
              </li>
            );
          })}
        </ul>}
        <button className="pe-add" onClick={() => add("note")} type="button"><span aria-hidden="true">＋</span> Add note</button>
        {!batch && <p className="pe-footnote"><span aria-hidden="true">🔒</span> Saving never changes batches you already started.</p>}
      </>
    );
  }

  return (
    <>
      <section className="profile-editor-section bowed pe-pane" data-section={section} key={section} ref={paneRef}>{pane}</section>
      {sheet && createPortal(<EditorSheet
        forBatch={!!batch}
        draft={draft}
        sheet={sheet}
        onClose={close}
        onRemove={removeOpen}
        onMove={moveOpen}
        onChange={onChange}
        setStep={setStep}
        setNote={setNote}
        setCheck={setCheck}
        setCalculation={setCalculation}
        setInput={setInput}
      />, document.body)}
    </>
  );
}

function PaneHead({ title, count, unit, suffix }: { title: string; count?: number; unit?: string; suffix?: string }) {
  return (
    <div className="pe-head">
      <h2>{title}</h2>
      {count !== undefined && unit && <span className="pe-count">{count} {count === 1 ? unit : `${unit}s`}{suffix ? ` ${suffix}` : ""}</span>}
    </div>
  );
}

function Switch({ checked, label, onToggle }: { checked: boolean; label: string; onToggle(): void }) {
  return <button aria-checked={checked} aria-label={label} className="pe-switch" onClick={onToggle} role="switch" type="button"><i /></button>;
}

function EmojiGrid({ value, onPick }: { value: string; onPick(emoji: string): void }) {
  const options = emojiPalette.includes(value) ? emojiPalette : [value, ...emojiPalette];
  return (
    <div aria-label="Icon" className="pe-emoji-grid" role="group">
      {options.map((emoji) => <button aria-label={`Icon ${emoji}`} aria-pressed={emoji === value} key={emoji} onClick={() => onPick(emoji)} type="button">{emoji}</button>)}
    </div>
  );
}

function Segment<T extends string | number>({ label, options, value, onPick, format }: { label: string; options: T[]; value: T; onPick(value: T): void; format?(value: T): string }) {
  return (
    <div aria-label={label} className="pe-seg" role="group">
      {options.map((option) => <button aria-pressed={option === value} key={String(option)} onClick={() => onPick(option)} type="button">{format ? format(option) : String(option)}</button>)}
    </div>
  );
}

/** A number field that keeps what is typed (such as "1.") and reports only finite values. */
function NumberField({ label, value, min, step, onValue }: { label: string; value: number; min: number; step?: string; onValue(value: number): void }) {
  const [text, setText] = useState(Number.isFinite(value) && value ? String(value) : "");
  useEffect(() => {
    if (Number.isFinite(value) && Number(text) !== value) setText(String(value));
  }, [value]);
  return (
    <input
      aria-label={label}
      className="pe-num"
      inputMode="decimal"
      min={min}
      onChange={(event) => { setText(event.target.value); onValue(event.target.value.trim() === "" ? Number.NaN : Number(event.target.value)); }}
      step={step ?? "any"}
      type="number"
      value={text}
    />
  );
}

interface SheetProps {
  forBatch: boolean;
  draft: EditorDraft;
  sheet: SheetState;
  onClose(): void;
  onRemove(): void;
  onMove(by: number): void;
  onChange(next: EditorDraft): void;
  setStep(index: number, patch: Partial<GuidanceStep>): void;
  setNote(index: number, patch: Partial<ProfileNote>): void;
  setCheck(index: number, patch: Partial<EditorCheck>): void;
  setCalculation(index: number, patch: Partial<ProfileCalculation>): void;
  setInput(index: number, patch: Partial<ProfileInput>): void;
}

function EditorSheet(props: SheetProps) {
  const { draft, sheet, onClose, onRemove, onMove, onChange } = props;
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);

  // Focus the sheet itself, not a field, so phones do not pop the keyboard up before the user chooses.
  useEffect(() => { dialog.current?.focus({ preventScroll: true }); }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); return; }
    // Enter in a sheet field must not submit the profile form behind it.
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); return; }
    if (event.key !== "Tab" || !dialog.current) return;
    const focusable = [...dialog.current.querySelectorAll<HTMLElement>("button, input, textarea, [tabindex='0']")].filter((element) => !element.hasAttribute("disabled"));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  let title = "";
  let body: ReactNode = null;
  let extra: ReactNode = null;

  if (sheet.kind === "step") {
    const step = draft.steps[sheet.index];
    if (!step) return null;
    title = sheet.created ? "New step" : `Step ${sheet.index + 1}`;
    body = (
      <>
        <EmojiGrid value={step.emoji} onPick={(emoji) => props.setStep(sheet.index, { emoji })} />
        <label className="pe-field"><span className="pe-flabel">Name</span><input aria-label="Step name" className="pe-in" onChange={(event) => props.setStep(sheet.index, { title: event.target.value })} placeholder="e.g. Brew the tea" value={step.title} /></label>
        <label className="pe-field"><span className="pe-flabel">Details</span><textarea aria-label="Step details" className="pe-ta" onChange={(event) => props.setStep(sheet.index, { detail: event.target.value })} placeholder="Optional" rows={3} value={step.detail ?? ""} /></label>
      </>
    );
    extra = <MoveButtons index={sheet.index} length={draft.steps.length} noun="step" onMove={onMove} />;
  } else if (sheet.kind === "note") {
    const note = draft.notes[sheet.index];
    if (!note) return null;
    title = sheet.created ? "New note" : "Note";
    body = (
      <>
        <EmojiGrid value={note.emoji} onPick={(emoji) => props.setNote(sheet.index, { emoji })} />
        <label className="pe-field"><span className="pe-flabel">Title</span><input aria-label="Note title" className="pe-in" onChange={(event) => props.setNote(sheet.index, { title: event.target.value })} placeholder="e.g. When to discard" value={note.title} /></label>
        <label className="pe-field"><span className="pe-flabel">Text</span><textarea aria-label="Note text" className="pe-ta" onChange={(event) => props.setNote(sheet.index, { text: event.target.value })} rows={4} value={note.text} /></label>
      </>
    );
    extra = <MoveButtons index={sheet.index} length={draft.notes.length} noun="note" onMove={onMove} />;
  } else if (sheet.kind === "check") {
    const check = draft.checks[sheet.index];
    if (!check) return null;
    title = sheet.created ? "New check" : "Check";
    body = (
      <>
        <EmojiGrid value={check.emoji} onPick={(emoji) => props.setCheck(sheet.index, { emoji })} />
        <label className="pe-field"><span className="pe-flabel">Name</span><input aria-label="Check name" className="pe-in" onChange={(event) => props.setCheck(sheet.index, { name: event.target.value })} placeholder="e.g. Taste and smell" value={check.name} /></label>
        <div className="pe-field">
          <span className="pe-flabel">How often</span>
          <div className="pe-row">
            <Segment format={(days) => `${days}d`} label="Check every" onPick={(intervalDays) => props.setCheck(sheet.index, { intervalDays })} options={intervalChoices} value={check.intervalDays} />
            <NumberField label="Check interval" min={1} onValue={(intervalDays) => props.setCheck(sheet.index, { intervalDays })} step="1" value={check.intervalDays} />
          </div>
        </div>
        <div className="pe-field pe-row pe-between"><span>{check.enabled ? `On, ${everyDays(check.intervalDays)}` : props.forBatch ? "Off for this batch" : "Off for new batches"}</span><Switch checked={check.enabled} label="Check on" onToggle={() => props.setCheck(sheet.index, { enabled: !check.enabled })} /></div>
      </>
    );
  } else if (sheet.kind === "ingredient") {
    const calculation = draft.calculations[sheet.index];
    if (!calculation) return null;
    const input = draft.inputs.find(({ name }) => name === calculation.input);
    title = sheet.created ? "New ingredient" : calculation.name || "Ingredient";
    body = (
      <>
        <EmojiGrid value={calculation.emoji ?? "🥄"} onPick={(emoji) => props.setCalculation(sheet.index, { emoji })} />
        <label className="pe-field"><span className="pe-flabel">Name</span><input aria-label="Ingredient name" className="pe-in" onChange={(event) => props.setCalculation(sheet.index, { name: event.target.value })} placeholder="e.g. Salt" value={calculation.name} /></label>
        <div className="pe-field">
          <span className="pe-flabel">Amount</span>
          <div className="pe-row">
            <NumberField label="Amount" min={0} onValue={(amount) => props.setCalculation(sheet.index, { amount })} value={calculation.amount} />
            <Segment label="Amount unit" onPick={(unit) => props.setCalculation(sheet.index, { unit })} options={metricUnits} value={calculation.unit} />
          </div>
          <span className="pe-caption">for every {formatAmount(calculation.per)} {input?.unit ?? ""} of {(input?.name ?? calculation.input).toLowerCase()}</span>
        </div>
        {draft.inputs.length > 1 && <div className="pe-field"><span className="pe-flabel">Based on</span><Segment label="Based on" onPick={(name) => props.setCalculation(sheet.index, { input: name })} options={draft.inputs.map(({ name }) => name)} value={calculation.input} /></div>}
        <label className="pe-field"><span className="pe-flabel">Instruction</span><textarea aria-label="Instruction" className="pe-ta" onChange={(event) => props.setCalculation(sheet.index, { instruction: event.target.value })} rows={2} value={calculation.instruction} /><span className="pe-caption">{"{input}"} becomes what you measured, such as “1 kg”.</span></label>
      </>
    );
  } else if (sheet.kind === "measure") {
    const input = draft.inputs[sheet.index];
    if (!input) return null;
    title = "Measured by";
    body = (
      <>
        <label className="pe-field"><span className="pe-flabel">What you measure</span><input aria-label="Measured by" className="pe-in" onChange={(event) => props.setInput(sheet.index, { name: event.target.value })} value={input.name} /></label>
        <div className="pe-field"><span className="pe-flabel">Unit</span><Segment label="Measured unit" onPick={(unit) => props.setInput(sheet.index, { unit })} options={metricUnits} value={input.unit} /></div>
      </>
    );
  } else if (sheet.kind === "condition") {
    const which = sheet.which;
    if (which === "temperature") {
      const [low, high] = draft.temperature ?? defaults.temperature;
      title = "Temperature";
      body = (
        <>
          <p className="pe-big" aria-live="polite">{draft.temperature ? `${formatAmount(low)}–${formatAmount(high)} °C` : "Not set"}</p>
          <RangeField label="Temperature minimum" max={50} min={0} step={0.5} suffix="°C" value={low} onValue={(value) => onChange({ ...draft, temperature: [value, Math.max(value, high)] })} />
          <RangeField label="Temperature maximum" max={50} min={0} step={0.5} suffix="°C" value={high} onValue={(value) => onChange({ ...draft, temperature: [Math.min(low, value), value] })} />
        </>
      );
      extra = <button className="pe-pill" disabled={!draft.temperature} onClick={() => { onChange({ ...draft, temperature: undefined }); onClose(); }} type="button">Clear</button>;
    } else if (which === "ph") {
      const [low, high] = draft.ph ?? defaults.ph;
      const min = Math.min(1, Math.floor(low));
      const max = Math.max(8, Math.ceil(high));
      title = "pH";
      body = (
        <>
          <p className="pe-big" aria-live="polite">{draft.ph ? `pH ${formatAmount(low)}–${formatAmount(high)}` : "Not set"}</p>
          <RangeField label="pH minimum" max={max} min={min} step={0.1} value={low} onValue={(value) => onChange({ ...draft, ph: [value, Math.max(value, high)] })} />
          <RangeField label="pH maximum" max={max} min={min} step={0.1} value={high} onValue={(value) => onChange({ ...draft, ph: [Math.min(low, value), value] })} />
          <p className="pe-caption">This sets the optimal zone. Other pH zones are kept.</p>
        </>
      );
      extra = <button className="pe-pill" disabled={!draft.ph} onClick={() => { onChange({ ...draft, ph: undefined }); onClose(); }} type="button">Clear</button>;
    } else {
      const days = draft.days ?? defaults.days;
      title = "Duration";
      body = (
        <>
          <p className="pe-big" aria-live="polite">{draft.days ? `${days} ${days === 1 ? "day" : "days"}` : "Not set"}</p>
          <RangeField label="Expected duration" max={Math.max(60, days)} min={1} step={1} suffix="days" value={days} onValue={(value) => onChange({ ...draft, days: value })} />
        </>
      );
      extra = <button className="pe-pill" disabled={!draft.days} onClick={() => { onChange({ ...draft, days: undefined }); onClose(); }} type="button">Clear</button>;
    }
  }

  const removable = sheet.kind === "step" || sheet.kind === "note" || sheet.kind === "check" || sheet.kind === "ingredient";
  return (
    <div className="pe-sheet-layer" onKeyDown={onKeyDown}>
      <div aria-hidden="true" className="pe-backdrop" onClick={onClose} />
      <div aria-labelledby={titleId} aria-modal="true" className="pe-sheet" ref={dialog} role="dialog" tabIndex={-1}>
        <span aria-hidden="true" className="pe-grab" />
        <h2 className="pe-sheet-title" id={titleId}>{title}</h2>
        <div className="pe-sheet-body">{body}</div>
        <div className="pe-sheet-actions">
          {extra}
          {removable && <button className="pe-pill pe-danger" onClick={onRemove} type="button">Delete</button>}
          <button className="pe-pill pe-done" onClick={onClose} type="button">Done</button>
        </div>
      </div>
    </div>
  );
}

function MoveButtons({ index, length, noun, onMove }: { index: number; length: number; noun: string; onMove(by: number): void }) {
  return (
    <>
      <button aria-label={`Move ${noun} up`} className="pe-pill pe-icon" disabled={index === 0} onClick={() => onMove(-1)} type="button">↑</button>
      <button aria-label={`Move ${noun} down`} className="pe-pill pe-icon" disabled={index >= length - 1} onClick={() => onMove(1)} type="button">↓</button>
    </>
  );
}

function RangeField({ label, min, max, step, value, suffix, onValue }: { label: string; min: number; max: number; step: number; value: number; suffix?: string; onValue(value: number): void }) {
  return (
    <label className="pe-field pe-slider">
      <span className="pe-flabel">{label.replace(/^(Temperature|pH) /, "").replace(/^\w/, (letter) => letter.toUpperCase())} <b>{formatAmount(value)}{suffix ? ` ${suffix}` : ""}</b></span>
      <input aria-label={label} max={max} min={min} onChange={(event) => onValue(roundTo(Number(event.target.value), step))} step={step} type="range" value={value} />
    </label>
  );
}
