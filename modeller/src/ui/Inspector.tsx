import type { Action, NodePatch } from "@/model/document";
import { MATERIAL_PRESETS, NEW_SHAPE_COLORS, PARAM_FIELDS, SHAPE_LABELS } from "@/model/shapes";
import { MATERIAL_KINDS, type SceneNode, type Vec3 } from "@/model/types";
import { NumberField } from "./NumberField";

export const MATERIAL_LABELS: Record<string, string> = {
  plastic: "Plastic",
  metal: "Polished metal",
  brushedMetal: "Brushed metal",
  glass: "Glass",
  ceramic: "Ceramic",
  fabric: "Fabric",
};

function VecFields({ label, value, onCommit, step, min, max }: { label: string; value: Vec3; onCommit(v: Vec3): void; step: number; min?: number; max?: number }) {
  return (
    <fieldset className="vec">
      <legend>{label}</legend>
      {(["X", "Y", "Z"] as const).map((axis, i) => (
        <NumberField
          key={axis}
          label={axis}
          value={value[i]}
          step={step}
          min={min}
          max={max}
          onCommit={(v) => {
            const next = [...value] as Vec3;
            next[i] = v;
            onCommit(next);
          }}
        />
      ))}
    </fieldset>
  );
}

export function Inspector({ node, dispatch, onDuplicate }: { node: SceneNode | null; dispatch(a: Action): void; onDuplicate(id: string): void }) {
  if (!node) return <p className="muted">Select an object to edit it: tap it in the view or pick it from Objects.</p>;
  const update = (patch: NodePatch) => dispatch({ type: "update", id: node.id, patch });
  return (
    <div className="inspector">
      <label className="field">
        <span>Name</span>
        <input key={node.id + node.name} defaultValue={node.name} maxLength={80} onBlur={(e) => update({ name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
      </label>
      <p className="muted small">{SHAPE_LABELS[node.kind]}</p>

      <fieldset className="vec">
        <legend>Size</legend>
        {(PARAM_FIELDS[node.kind] as Array<{ key: string; label: string; min: number; max: number; step: number }>).map((f) => (
          <NumberField
            key={f.key}
            label={f.label}
            value={(node.params as Record<string, number>)[f.key]}
            min={f.min}
            max={f.max}
            step={f.step}
            onCommit={(v) => update({ params: { [f.key]: v } })}
          />
        ))}
      </fieldset>

      <VecFields label="Position" value={node.position} step={0.1} onCommit={(position) => update({ position })} />
      <VecFields label="Rotation (°)" value={node.rotation} step={5} onCommit={(rotation) => update({ rotation })} />
      <VecFields label="Scale" value={node.scale} step={0.1} min={0.001} max={1000} onCommit={(scale) => update({ scale })} />

      <fieldset className="vec">
        <legend>Material</legend>
        <label className="field">
          <span>Finish</span>
          <select
            value={node.material.kind}
            onChange={(e) => {
              const kind = e.target.value as SceneNode["material"]["kind"];
              const prev = MATERIAL_PRESETS[node.material.kind];
              // Keep a colour the user picked; otherwise switch to the new finish's look.
              const custom = node.material.color !== prev.color && !NEW_SHAPE_COLORS.includes(node.material.color);
              update({ material: custom ? { kind, roughness: MATERIAL_PRESETS[kind].roughness } : { kind, ...MATERIAL_PRESETS[kind] } });
            }}
          >
            {MATERIAL_KINDS.map((k) => (
              <option key={k} value={k}>
                {MATERIAL_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--row">
          <span>Colour</span>
          <input type="color" value={node.material.color} onChange={(e) => update({ material: { color: e.target.value } })} />
        </label>
        <label className="field">
          <span>Roughness: {node.material.roughness.toFixed(2)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            defaultValue={node.material.roughness}
            key={node.id + node.material.roughness}
            onPointerUp={(e) => update({ material: { roughness: Number((e.target as HTMLInputElement).value) } })}
            onKeyUp={(e) => update({ material: { roughness: Number((e.target as HTMLInputElement).value) } })}
          />
        </label>
      </fieldset>

      <div className="row">
        <button type="button" className="btn" onClick={() => update({ visible: !node.visible })}>
          {node.visible ? "Hide" : "Show"}
        </button>
        <button type="button" className="btn" onClick={() => onDuplicate(node.id)}>
          Duplicate
        </button>
        <button type="button" className="btn btn-danger" onClick={() => dispatch({ type: "remove", id: node.id })}>
          Delete
        </button>
      </div>
    </div>
  );
}
