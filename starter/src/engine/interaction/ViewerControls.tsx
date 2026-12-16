"use client";
/**
 * Viewer controls: every control does something real, and they only appear
 * when the 3D view is running (no fake controls in the fallback).
 */
import { useId, useState } from "react";
import { useEngine, useEngineState, usePartsVersion } from "../react/context";
import { KEY_HELP, resetView } from "./useViewerInput";

function Toggle({ pressed, onClick, children, disabled }: { pressed: boolean; onClick: () => void; children: string; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-toggle" aria-pressed={pressed} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function ViewerControls() {
  const engine = useEngine();
  usePartsVersion();
  const s = useEngineState((x) => x);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const set = engine.store.set;

  if (s.status !== "ready") return null;
  const parts = engine.exploded.list();
  const selected = parts.find((p) => p.id === s.selectedPart);

  return (
    <div className="viewer-controls">
      <button type="button" className="btn btn-primary viewer-controls__toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        {open ? "Close 3D controls" : "3D controls"}
      </button>
      <div id={panelId} className="viewer-controls__panel" hidden={!open}>
        <div role="group" aria-label="View modes" className="viewer-controls__row">
          <Toggle pressed={s.exploded} onClick={() => set({ exploded: !s.exploded })}>
            Exploded view
          </Toggle>
          <Toggle pressed={s.blueprint} onClick={() => set({ blueprint: !s.blueprint })}>
            Blueprint
          </Toggle>
          <Toggle pressed={s.autoRotate} disabled={s.reducedMotion} onClick={() => set({ autoRotate: !s.autoRotate })}>
            Auto-rotate
          </Toggle>
          <Toggle pressed={s.slowMotion} onClick={() => set({ slowMotion: !s.slowMotion })}>
            Slow motion
          </Toggle>
          <button type="button" className="btn" onClick={() => resetView(engine)}>
            Reset view
          </button>
        </div>
        {parts.length > 0 && (
          <div role="group" aria-label="Inspect a part" className="viewer-controls__parts">
            {parts.map((p) => (
              <Toggle key={p.id} pressed={s.selectedPart === p.id} onClick={() => set({ selectedPart: s.selectedPart === p.id ? null : p.id })}>
                {p.label}
              </Toggle>
            ))}
          </div>
        )}
        <p className="viewer-controls__detail" aria-live="polite">
          {selected ? `${selected.label}: ${selected.description ?? ""}` : "Select a part to inspect it."}
        </p>
        <details className="viewer-controls__keys">
          <summary>Keyboard shortcuts</summary>
          <p>Focus the 3D view (Tab), then:</p>
          <dl>
            {KEY_HELP.map(([k, a]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
        </details>
        <p className="viewer-controls__meta">Quality: {s.tier}{s.reducedMotion ? " · reduced motion" : ""}</p>
      </div>
    </div>
  );
}
