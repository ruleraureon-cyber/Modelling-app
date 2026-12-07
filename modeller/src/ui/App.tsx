import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { detectWebGL } from "@/engine/core/capabilities";
import { pickQualityTier, qualityOverride, readDeviceProfile, type QualityTier } from "@/engine/core/quality";
import { emptyDoc, initialState, newId, reducer, selectedNode, type Action } from "@/model/document";
import { fileBaseName, parseProject, PROJECT_EXTENSION, serializeProject } from "@/model/serialize";
import { SHAPE_KINDS, type TransformMode } from "@/model/types";
import { SHAPE_LABELS } from "@/model/shapes";
import { deleteProject, lastProjectId, listProjects, loadProject, saveProject, type ProjectMeta } from "@/model/storage";
import { pickFile, saveFile, SaveDeclined } from "@/platform/files";
import type { ViewportApi } from "@/three/Viewport";
import { Inspector } from "./Inspector";
import { ObjectList } from "./ObjectList";
import { Sheet } from "./Sheet";

const Viewport = lazy(() => import("@/three/Viewport"));

/** Wide screens (tablet landscape, desktop) show side panels instead of sheets. */
function useWide() {
  const query = "(min-width: 900px)";
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}
type SheetName = "add" | "objects" | "edit" | "projects" | "export" | "rename" | null;

/** Preview build (shared link): files can't be saved from it, so say so instead of failing. */
const PREVIEW = import.meta.env.VITE_PREVIEW === "1";

function startup() {
  const id = lastProjectId();
  const doc = id ? loadProject(id) : null;
  return { projectId: doc && id ? id : newId(), state: initialState(doc ?? emptyDoc()) };
}

export function App() {
  const [boot] = useState(startup);
  const [state, dispatch] = useReducer(reducer, boot.state);
  const [projectId, setProjectId] = useState(boot.projectId);
  const [mode, setMode] = useState<TransformMode>("translate");
  const [snap, setSnap] = useState(false);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [toast, setToast] = useState("");
  const [projects, setProjects] = useState<ProjectMeta[]>(() => listProjects());
  const [webgl] = useState(() => detectWebGL());
  const tier: QualityTier = useMemo(() => qualityOverride() ?? (webgl.supported ? pickQualityTier(readDeviceProfile(webgl)) : "low"), [webgl]);
  const api = useRef<ViewportApi | null>(null);
  const wide = useWide();
  const node = selectedNode(state);
  const { doc } = state;

  const say = useCallback((msg: string) => {
    setToast(msg);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Autosave to the device shortly after every change.
  const lastSaved = useRef<string>("");
  useEffect(() => {
    const t = setTimeout(() => {
      if (!doc.nodes.length && !listProjects().some((p) => p.id === projectId)) return;
      const r = saveProject(projectId, doc);
      if (!r.ok && lastSaved.current !== r.error) {
        lastSaved.current = r.error;
        say(r.error);
      }
      setProjects(listProjects());
    }, 500);
    return () => clearTimeout(t);
  }, [doc, projectId, say]);

  // Test/QA hook (read-only).
  useEffect(() => {
    (window as unknown as { __modeller: unknown }).__modeller = { state, projectId, tier };
  }, [state, projectId, tier]);

  const add = (kind: (typeof SHAPE_KINDS)[number]) => {
    dispatch({ type: "add", kind, id: newId() });
    setSheet(null);
  };
  const duplicate = useCallback((id: string) => dispatch({ type: "duplicate", id, newId: newId() }), []);

  // Keyboard shortcuts (tablets with keyboards, desktop testing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=dialog]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const act = (a: Action) => {
        e.preventDefault();
        dispatch(a);
      };
      if (mod && e.key.toLowerCase() === "z") return act({ type: e.shiftKey ? "redo" : "undo" });
      if (mod && e.key.toLowerCase() === "y") return act({ type: "redo" });
      if (mod && e.key.toLowerCase() === "d" && state.selectedId) {
        e.preventDefault();
        return duplicate(state.selectedId);
      }
      if (mod) return;
      if ((e.key === "Delete" || e.key === "Backspace") && state.selectedId) return act({ type: "remove", id: state.selectedId });
      if (e.key === "Escape") return act({ type: "select", id: null });
      const modes: Record<string, TransformMode> = { w: "translate", e: "rotate", r: "scale" };
      if (modes[e.key.toLowerCase()]) setMode(modes[e.key.toLowerCase()]);
      if (e.key.toLowerCase() === "s") setSnap((s) => !s);
      if (e.key.toLowerCase() === "f") api.current?.frameAll();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state.selectedId, duplicate]);

  const newProject = () => {
    dispatch({ type: "load", doc: emptyDoc() });
    setProjectId(newId());
    setSheet(null);
    say("New project started.");
  };
  const openSaved = (id: string) => {
    const d = loadProject(id);
    if (!d) return say("That project couldn’t be opened. It may be damaged.");
    dispatch({ type: "load", doc: d });
    setProjectId(id);
    setSheet(null);
  };
  const openFile = async () => {
    const file = await pickFile(`${PROJECT_EXTENSION},.json,application/json`);
    if (!file) return;
    const r = parseProject(await file.text());
    if (!r.ok) return say(r.error);
    dispatch({ type: "load", doc: r.doc });
    setProjectId(newId());
    setSheet(null);
    say(r.warnings.length ? `Opened with ${r.warnings.length} problem(s): ${r.warnings[0]}` : `Opened “${r.doc.name}”.`);
  };
  const exportAs = async (format: "glb" | "stl" | "project") => {
    try {
      const base = fileBaseName(doc.name);
      let how: string;
      if (format === "project") {
        how = await saveFile(base + PROJECT_EXTENSION, new Blob([serializeProject(doc)], { type: "application/json" }));
      } else {
        const root = api.current?.modelRoot;
        if (!root) return say("The 3D view isn’t ready, so the model can’t be exported yet.");
        if (!doc.nodes.some((n) => n.visible)) return say("There’s nothing visible to export.");
        const { exportGLB, exportSTL } = await import("@/three/export");
        const blob = format === "glb" ? await exportGLB(root) : exportSTL(root);
        how = await saveFile(`${base}.${format}`, blob);
      }
      setSheet(null);
      say(`Exported ${format === "project" ? "project file" : format.toUpperCase()}${how === "zipped" ? " (inside a .zip: unzip it to get the file)" : ""}.`);
    } catch (e) {
      if (e instanceof SaveDeclined) return say("Export cancelled.");
      if ((e as Error)?.name === "AbortError" || /cancel/i.test(String((e as Error)?.message))) return;
      say("Export failed. Please try again.");
    }
  };
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const modes: Array<[TransformMode, string]> = [
    ["translate", "Move"],
    ["rotate", "Rotate"],
    ["scale", "Scale"],
  ];

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="topbar__title" onClick={() => setSheet("rename")} aria-label={`Project: ${doc.name}. Rename`}>
          {doc.name}
        </button>
        <div className="row">
          <button type="button" className="btn" onClick={() => setSheet("projects")}>
            Projects
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setSheet("export")}>
            Export
          </button>
        </div>
      </header>

      {wide && (
        <aside className="side side--left" aria-label="Objects panel">
          <h2 className="side__title">Objects</h2>
          <ObjectList nodes={doc.nodes} selectedId={state.selectedId} dispatch={dispatch} />
        </aside>
      )}

      <main className="viewport" aria-label="Modelling area">
        {webgl.supported ? (
          <Suspense fallback={<p className="viewport__msg">Loading 3D view…</p>}>
            <Viewport
              nodes={doc.nodes}
              selectedId={state.selectedId}
              mode={mode}
              snap={snap}
              tier={tier}
              onSelect={(id) => dispatch({ type: "select", id })}
              onTransform={(id, patch) => dispatch({ type: "update", id, patch })}
              apiRef={api}
            />
          </Suspense>
        ) : (
          <p className="viewport__msg" role="status">
            This device can’t show 3D graphics (WebGL is unavailable), so the 3D view is off. You can still create and edit objects with the panels, and save or open project files.
          </p>
        )}
        {!doc.nodes.length && webgl.supported && <p className="viewport__hint">Tap “Add” to create your first shape.</p>}
      </main>

      {wide && (
        <aside className="side side--right" aria-label="Properties panel">
          <h2 className="side__title">Properties</h2>
          <Inspector node={node} dispatch={dispatch} onDuplicate={duplicate} />
        </aside>
      )}

      <nav className="toolbar" aria-label="Tools">
        <button type="button" className="btn btn-primary" onClick={() => setSheet("add")}>
          Add
        </button>
        <div className="segmented" role="group" aria-label="Gizmo mode">
          {modes.map(([m, label]) => (
            <button key={m} type="button" className="btn btn-toggle" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-toggle" aria-pressed={snap} onClick={() => setSnap(!snap)}>
          Snap
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: "undo" })} disabled={!state.past.length}>
          Undo
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: "redo" })} disabled={!state.future.length}>
          Redo
        </button>
        {!wide && (
          <>
            <button type="button" className="btn" onClick={() => setSheet("objects")}>
              Objects
            </button>
            <button type="button" className="btn" onClick={() => setSheet("edit")} disabled={!node}>
              Edit
            </button>
          </>
        )}
        <button type="button" className="btn" onClick={() => api.current?.frameAll()}>
          Fit
        </button>
      </nav>

      <Sheet title="Add a shape" open={sheet === "add"} onClose={() => setSheet(null)}>
        <div className="grid-buttons">
          {SHAPE_KINDS.map((k) => (
            <button key={k} type="button" className="btn btn-tile" onClick={() => add(k)}>
              {SHAPE_LABELS[k]}
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet title="Objects" open={sheet === "objects" && !wide} onClose={() => setSheet(null)}>
        <ObjectList nodes={doc.nodes} selectedId={state.selectedId} dispatch={dispatch} onPicked={() => setSheet(null)} />
      </Sheet>
      <Sheet title={node ? `Edit ${node.name}` : "Edit"} open={sheet === "edit" && !wide} onClose={() => setSheet(null)}>
        <Inspector node={node} dispatch={dispatch} onDuplicate={duplicate} />
      </Sheet>
      <Sheet title="Projects" open={sheet === "projects"} onClose={() => setSheet(null)}>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={newProject}>
            New project
          </button>
          <button type="button" className="btn" onClick={openFile}>
            Open project file…
          </button>
        </div>
        <p className="muted small">Projects save automatically on this device.</p>
        <ul className="objects">
          {projects.map((p) => (
            <li key={p.id} className="objects__item" data-selected={p.id === projectId || undefined}>
              <button type="button" className="objects__name" onClick={() => openSaved(p.id)} aria-current={p.id === projectId ? "true" : undefined}>
                <span>{p.name}</span>
                <span className="muted small">
                  {p.objects} object{p.objects === 1 ? "" : "s"} · {new Date(p.updatedAt).toLocaleString()}
                </span>
              </button>
              {confirmDelete === p.id ? (
                <span className="row">
                  <button
                    type="button"
                    className="btn btn-danger small"
                    onClick={() => {
                      deleteProject(p.id);
                      setProjects(listProjects());
                      setConfirmDelete(null);
                      if (p.id === projectId) newProject();
                    }}
                  >
                    Delete
                  </button>
                  <button type="button" className="btn btn-ghost small" onClick={() => setConfirmDelete(null)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button type="button" className="btn btn-ghost small" aria-label={`Delete ${p.name}`} onClick={() => setConfirmDelete(p.id)}>
                  Delete…
                </button>
              )}
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet title="Rename project" open={sheet === "rename"} onClose={() => setSheet(null)}>
        <form
          className="inspector"
          onSubmit={(e) => {
            e.preventDefault();
            const name = new FormData(e.currentTarget).get("name");
            if (typeof name === "string") dispatch({ type: "rename-project", name });
            setSheet(null);
          }}
        >
          <label className="field">
            <span>Project name</span>
            <input id="project-name" name="name" defaultValue={doc.name} maxLength={80} required />
          </label>
          <div className="row">
            <button type="submit" className="btn btn-primary">
              Save name
            </button>
          </div>
        </form>
      </Sheet>
      <Sheet title="Export" open={sheet === "export"} onClose={() => setSheet(null)}>
        {PREVIEW && <p className="muted small">In this preview, GLB and STL files download inside a .zip: unzip to get the file. The installed app saves them directly.</p>}
        <div className="grid-buttons">
          <button type="button" className="btn btn-tile" onClick={() => exportAs("glb")}>
            GLB<span className="small muted">3D apps, games, web, AR</span>
          </button>
          <button type="button" className="btn btn-tile" onClick={() => exportAs("stl")}>
            STL<span className="small muted">3D printing</span>
          </button>
          <button type="button" className="btn btn-tile" onClick={() => exportAs("project")}>
            Project file<span className="small muted">Back up or move to another device</span>
          </button>
        </div>
      </Sheet>

      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
