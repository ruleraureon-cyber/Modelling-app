/**
 * Optimised GLB loading. One shared GLTFLoader, wired to:
 *  - DRACOLoader (geometry compression), decoder served from /draco/ (copied
 *    from three's package by scripts/copy-decoders.mjs on install)
 *  - MeshoptDecoder (EXT_meshopt_compression, quantisation)
 * Compress models with `npm run optimise:glb -- in.glb out.glb`.
 */
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export const DRACO_DECODER_PATH = "/draco/";

let shared: GLTFLoader | null = null;
let draco: DRACOLoader | null = null;

export function createOptimisedGLTFLoader(options: { dracoPath?: string | false } = {}): GLTFLoader {
  const loader = new GLTFLoader();
  if (options.dracoPath !== false) {
    const d = new DRACOLoader();
    d.setDecoderPath(options.dracoPath ?? DRACO_DECODER_PATH);
    d.setDecoderConfig({ type: "wasm" });
    loader.setDRACOLoader(d);
    draco = d;
  }
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

export function getGLTFLoader(): GLTFLoader {
  if (!shared) shared = createOptimisedGLTFLoader();
  return shared;
}

const cache = new Map<string, Promise<GLTF>>();

/** Load (and cache) a GLB. Dispose the returned scene with disposeObject when done. */
export function loadGLB(url: string): Promise<GLTF> {
  let p = cache.get(url);
  if (!p) {
    p = getGLTFLoader().loadAsync(url);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Parse an in-memory GLB (used by tests and for uploaded files). */
export function parseGLB(buffer: ArrayBuffer, loader: GLTFLoader = createOptimisedGLTFLoader({ dracoPath: false })): Promise<GLTF> {
  return loader.parseAsync(buffer, "");
}

/** Free decoder workers (call when no more models will be loaded). */
export function releaseDecoders(): void {
  draco?.dispose();
  cache.clear();
}
