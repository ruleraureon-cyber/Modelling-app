/**
 * WebGL capability detection. Pure enough to unit-test: pass a fake document.
 * The site never assumes WebGL: if this says "unsupported", the static fallback
 * (poster image + all HTML content) is what visitors get.
 */

export interface WebGLSupport {
  supported: boolean;
  webgl2: boolean;
  maxTextureSize: number;
  renderer: string | null;
  /** SwiftShader / llvmpipe etc.: WebGL works but on the CPU, so use the lowest tier. */
  softwareRenderer: boolean;
  reason: string | null;
}

interface MinimalGL {
  getParameter(p: number): unknown;
  getExtension(name: string): unknown;
  MAX_TEXTURE_SIZE: number;
}

interface MinimalCanvas {
  getContext(type: string, attrs?: Record<string, unknown>): unknown;
}

interface MinimalDocument {
  createElement(tag: "canvas"): MinimalCanvas;
}

const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;

export const UNSUPPORTED = (reason: string): WebGLSupport => ({
  supported: false,
  webgl2: false,
  maxTextureSize: 0,
  renderer: null,
  softwareRenderer: false,
  reason,
});

export function detectWebGL(doc: MinimalDocument | undefined = globalThis.document): WebGLSupport {
  if (!doc) return UNSUPPORTED("No document (server render)");
  let canvas: MinimalCanvas;
  try {
    canvas = doc.createElement("canvas");
  } catch {
    return UNSUPPORTED("Canvas is not available");
  }

  let gl: MinimalGL | null = null;
  let webgl2 = false;
  try {
    gl = canvas.getContext("webgl2") as MinimalGL | null;
    webgl2 = !!gl;
    if (!gl) gl = (canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl")) as MinimalGL | null;
  } catch {
    gl = null;
  }
  if (!gl) return UNSUPPORTED("WebGL is disabled or not supported by this browser/device");

  let renderer: string | null = null;
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info") as { UNMASKED_RENDERER_WEBGL: number } | null;
    if (info) renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  } catch {
    renderer = null;
  }
  const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;

  // Free the probe context straight away so it doesn't count against the browser's limit.
  try {
    const lose = gl.getExtension("WEBGL_lose_context") as { loseContext(): void } | null;
    lose?.loseContext();
  } catch {
    /* ignore */
  }

  return {
    supported: true,
    webgl2,
    maxTextureSize,
    renderer,
    softwareRenderer: renderer ? SOFTWARE_RENDERERS.test(renderer) : false,
    reason: null,
  };
}

/** `?webgl=off` forces the static fallback (handy for QA and screenshots). */
export function isWebGLForcedOff(search: string | undefined = globalThis.location?.search): boolean {
  if (!search) return false;
  return new URLSearchParams(search).get("webgl") === "off";
}
