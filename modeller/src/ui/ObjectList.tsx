import type { Action } from "@/model/document";
import { SHAPE_LABELS } from "@/model/shapes";
import type { SceneNode } from "@/model/types";

export function ObjectList({ nodes, selectedId, dispatch, onPicked }: { nodes: readonly SceneNode[]; selectedId: string | null; dispatch(a: Action): void; onPicked?(): void }) {
  if (!nodes.length) return <p className="muted">No objects yet. Tap “Add” to create one.</p>;
  return (
    <ul className="objects" aria-label="Objects">
      {nodes.map((n) => (
        <li key={n.id} className="objects__item" data-selected={n.id === selectedId || undefined}>
          <button
            type="button"
            className="objects__name"
            aria-pressed={n.id === selectedId}
            onClick={() => {
              dispatch({ type: "select", id: n.id });
              onPicked?.();
            }}
          >
            <span>{n.name}</span>
            <span className="muted small">{SHAPE_LABELS[n.kind]}</span>
          </button>
          <button type="button" className="btn btn-ghost small" aria-label={`${n.visible ? "Hide" : "Show"} ${n.name}`} onClick={() => dispatch({ type: "update", id: n.id, patch: { visible: !n.visible } })}>
            {n.visible ? "Hide" : "Show"}
          </button>
        </li>
      ))}
    </ul>
  );
}
