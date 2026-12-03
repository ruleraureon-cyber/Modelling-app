/**
 * Exploded-view system.
 *
 * Register logical components ("parts"); the system stores each part's
 * original transform so it can separate them along their own directions,
 * label and highlight them, switch everything to a blueprint look, and
 * reassemble them *exactly* (restore copies the saved transforms back).
 */
import {
  BufferGeometry,
  Color,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { clamp, easeInOutCubic } from "../core/math";

export interface PartSpec {
  id: string;
  label: string;
  /** Short description shown when the part is inspected. */
  description?: string;
  object: Object3D;
  /** Direction of travel in the parent's space (normalised internally). */
  direction: readonly [number, number, number];
  /** Travel distance at full explosion. */
  distance: number;
  /** Parts with lower order move first (staggered). */
  order?: number;
}

interface PartRecord extends PartSpec {
  dir: Vector3;
  original: { position: Vector3; quaternion: Quaternion; scale: Vector3 };
  meshes: Mesh[];
}

export interface ExplodedViewOptions {
  /** Portion of the 0..1 progress used to stagger parts (0 = all together). */
  stagger?: number;
  highlightColor?: string;
  blueprintColor?: string;
}

export class ExplodedView {
  private parts = new Map<string, PartRecord>();
  private originalMaterials = new Map<Mesh, Material | Material[]>();
  private highlightMaterials = new Map<Mesh, Material[]>();
  private edges = new Map<Mesh, LineSegments>();
  // Created lazily (first use, in the browser) so constructing the system is free.
  private mats: { blueprint: MeshBasicMaterial; blueprintHighlight: MeshBasicMaterial; edge: LineBasicMaterial } | null = null;
  private readonly o: Required<ExplodedViewOptions>;

  progress = 0;
  highlighted: string | null = null;
  blueprint = false;

  constructor(options: ExplodedViewOptions = {}) {
    this.o = {
      stagger: options.stagger ?? 0.4,
      highlightColor: options.highlightColor ?? "#ffb547",
      blueprintColor: options.blueprintColor ?? "#7cc4ff",
    };
  }

  private get materials() {
    if (!this.mats) {
      this.mats = {
        blueprint: new MeshBasicMaterial({ color: this.o.blueprintColor, transparent: true, opacity: 0.08, depthWrite: false }),
        blueprintHighlight: new MeshBasicMaterial({ color: this.o.highlightColor, transparent: true, opacity: 0.35, depthWrite: false }),
        edge: new LineBasicMaterial({ color: this.o.blueprintColor, transparent: true, opacity: 0.9 }),
      };
    }
    return this.mats;
  }

  register(spec: PartSpec): void {
    if (this.parts.has(spec.id)) throw new Error(`Part "${spec.id}" is already registered`);
    const meshes: Mesh[] = [];
    spec.object.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o as Mesh);
    });
    for (const m of meshes) this.originalMaterials.set(m, m.material);
    this.parts.set(spec.id, {
      ...spec,
      dir: new Vector3(...spec.direction).normalize(),
      original: {
        position: spec.object.position.clone(),
        quaternion: spec.object.quaternion.clone(),
        scale: spec.object.scale.clone(),
      },
      meshes,
    });
    if (this.blueprint) this.applyMaterials();
  }

  /** Restore a part's transform/materials and forget it. */
  unregister(id: string): void {
    const part = this.parts.get(id);
    if (!part) return;
    part.object.position.copy(part.original.position);
    part.object.quaternion.copy(part.original.quaternion);
    part.object.scale.copy(part.original.scale);
    for (const mesh of part.meshes) {
      mesh.material = this.originalMaterials.get(mesh)!;
      this.originalMaterials.delete(mesh);
      this.highlightMaterials.get(mesh)?.forEach((m) => m.dispose());
      this.highlightMaterials.delete(mesh);
      const lines = this.edges.get(mesh);
      if (lines) {
        lines.parent?.remove(lines);
        lines.geometry.dispose();
        this.edges.delete(mesh);
      }
    }
    this.parts.delete(id);
    if (this.highlighted === id) this.highlighted = null;
  }

  get ids(): string[] {
    return [...this.parts.keys()];
  }

  /** Parts in their explode order (for keyboard cycling and lists). */
  list(): Array<Pick<PartSpec, "id" | "label" | "description" | "object">> {
    return [...this.parts.values()]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map(({ id, label, description, object }) => ({ id, label, description, object }));
  }

  get(id: string): PartRecord | undefined {
    return this.parts.get(id);
  }

  /** Local progress for one part given the global progress (staggered + eased). */
  partProgress(id: string, progress = this.progress): number {
    const part = this.parts.get(id);
    if (!part) return 0;
    const orders = [...this.parts.values()].map((p) => p.order ?? 0);
    const maxOrder = Math.max(...orders);
    const s = maxOrder > 0 ? this.o.stagger : 0;
    const start = maxOrder > 0 ? ((part.order ?? 0) / maxOrder) * s : 0;
    return easeInOutCubic(clamp((progress - start) / (1 - s)));
  }

  /** Separate the parts: 0 = assembled, 1 = fully exploded. */
  setProgress(progress: number): void {
    this.progress = clamp(progress);
    for (const part of this.parts.values()) {
      const k = this.partProgress(part.id);
      part.object.position.copy(part.original.position).addScaledVector(part.dir, part.distance * k);
    }
  }

  /** Reassemble exactly: every transform returns to its stored original. */
  restore(): void {
    this.progress = 0;
    for (const part of this.parts.values()) {
      part.object.position.copy(part.original.position);
      part.object.quaternion.copy(part.original.quaternion);
      part.object.scale.copy(part.original.scale);
    }
  }

  /** World-space anchor for a part's label (its bounding-box centre). */
  anchor(id: string, target = new Vector3()): Vector3 | null {
    const part = this.parts.get(id);
    if (!part) return null;
    part.object.updateWorldMatrix(true, true);
    let found = false;
    const tmp = new Vector3();
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const m of part.meshes) {
      const g = m.geometry as BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!g.boundingBox) continue;
      for (const corner of [g.boundingBox.min, g.boundingBox.max]) {
        tmp.copy(corner).applyMatrix4(m.matrixWorld);
        min.min(tmp);
        max.max(tmp);
        found = true;
      }
    }
    if (!found) return part.object.getWorldPosition(target);
    return target.copy(min).add(max).multiplyScalar(0.5);
  }

  /** Find which registered part an object belongs to (for raycast hits). */
  partOf(object: Object3D | null): string | null {
    let o: Object3D | null = object;
    while (o) {
      for (const part of this.parts.values()) if (part.object === o) return part.id;
      o = o.parent;
    }
    return null;
  }

  highlight(id: string | null): void {
    this.highlighted = id && this.parts.has(id) ? id : null;
    this.applyMaterials();
  }

  setBlueprint(on: boolean): void {
    this.blueprint = on;
    this.applyMaterials();
  }

  /** Recompute every mesh's displayed material from (original, highlight, blueprint). */
  private applyMaterials(): void {
    const highlighted = this.highlighted ? this.parts.get(this.highlighted) : undefined;
    for (const part of this.parts.values()) {
      const isHighlighted = part === highlighted;
      for (const mesh of part.meshes) {
        const original = this.originalMaterials.get(mesh)!;
        if (this.blueprint) {
          mesh.material = isHighlighted ? this.materials.blueprintHighlight : this.materials.blueprint;
        } else if (isHighlighted) {
          mesh.material = this.highlightFor(mesh, original);
        } else {
          mesh.material = original;
        }
        this.setEdges(mesh, this.blueprint);
      }
    }
  }

  private highlightFor(mesh: Mesh, original: Material | Material[]): Material | Material[] {
    let clones = this.highlightMaterials.get(mesh);
    if (!clones) {
      const list = Array.isArray(original) ? original : [original];
      clones = list.map((m) => {
        const c = m.clone() as Material & { emissive?: Color; emissiveIntensity?: number };
        if (c.emissive) {
          c.emissive = new Color(this.o.highlightColor);
          c.emissiveIntensity = 0.35;
        }
        return c;
      });
      this.highlightMaterials.set(mesh, clones);
    }
    return Array.isArray(original) ? clones : clones[0];
  }

  private setEdges(mesh: Mesh, visible: boolean): void {
    let lines = this.edges.get(mesh);
    if (!lines && visible) {
      lines = new LineSegments(new EdgesGeometry(mesh.geometry as BufferGeometry, 25), this.materials.edge);
      lines.name = "blueprint-edges";
      lines.raycast = () => {}; // never intercept clicks
      this.edges.set(mesh, lines);
    }
    if (!lines) return;
    if (visible && lines.parent !== mesh) mesh.add(lines);
    if (!visible && lines.parent) lines.parent.remove(lines);
  }

  /** Blueprint edge objects currently attached (for tests/debug). */
  get edgeCount(): number {
    let n = 0;
    for (const l of this.edges.values()) if (l.parent) n++;
    return n;
  }

  /** Restore originals and free every material/geometry this system created. */
  dispose(): void {
    this.highlighted = null;
    this.blueprint = false;
    this.applyMaterials();
    for (const clones of this.highlightMaterials.values()) clones.forEach((m) => m.dispose());
    this.highlightMaterials.clear();
    for (const l of this.edges.values()) {
      l.parent?.remove(l);
      l.geometry.dispose();
    }
    this.edges.clear();
    if (this.mats) {
      this.mats.blueprint.dispose();
      this.mats.blueprintHighlight.dispose();
      this.mats.edge.dispose();
      this.mats = null;
    }
  }
}
