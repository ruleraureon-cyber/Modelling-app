/**
 * Procedural texture data (pure functions, deterministic, unit-tested).
 * Generated on the client so no texture downloads are needed for the basics:
 * brushed-metal streaks, fabric weave, and subtle surface imperfections.
 */
import { clamp, mulberry32 } from "../core/math";

/** Greyscale height field -> tangent-space normal map (RGBA, 8-bit). */
export function heightToNormal(height: Float32Array, size: number, strength = 2): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      out[i] = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Horizontal streaks for brushed metal (height field in 0..1). Tileable. */
export function brushedHeight(size: number, seed = 1): Float32Array {
  const rand = mulberry32(seed);
  const rows = new Float32Array(size);
  for (let y = 0; y < size; y++) rows[y] = rand();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Mostly per-row value with a little per-pixel grain.
      out[y * size + x] = clamp(rows[y] * 0.85 + rand() * 0.15);
    }
  }
  return out;
}

/** Plain-weave fabric height field. `threads` = threads across the tile. */
export function weaveHeight(size: number, threads = 16): Float32Array {
  const out = new Float32Array(size * size);
  const cell = size / threads;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const u = (x % cell) / cell;
      const v = (y % cell) / cell;
      const over = (cx + cy) % 2 === 0;
      // Warp threads bulge along v, weft along u; the "over" thread is higher.
      const warp = Math.sin(Math.PI * u);
      const weft = Math.sin(Math.PI * v);
      out[y * size + x] = over ? 0.5 + 0.5 * warp * Math.sin(Math.PI * v) : 0.5 + 0.5 * weft * Math.sin(Math.PI * u) * 0.8;
    }
  }
  return out;
}

/** Roughness variation (smudges / imperfections) as 8-bit greyscale RGBA. */
export function roughnessData(size: number, base: number, variance: number, seed = 7): Uint8Array {
  const rand = mulberry32(seed);
  // Value noise: coarse random grid, bilinearly upsampled = soft blotches.
  const g = 8;
  const grid = Array.from({ length: g * g }, () => rand());
  const at = (x: number, y: number) => grid[(y % g) * g + (x % g)];
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * g;
      const fy = (y / size) * g;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const n =
        at(x0, y0) * (1 - tx) * (1 - ty) + at(x0 + 1, y0) * tx * (1 - ty) + at(x0, y0 + 1) * (1 - tx) * ty + at(x0 + 1, y0 + 1) * tx * ty;
      const v = clamp(base + (n - 0.5) * 2 * variance + (rand() - 0.5) * variance * 0.3);
      const i = (y * size + x) * 4;
      // Roughness is read from the G channel in three.js.
      out[i] = out[i + 1] = out[i + 2] = Math.round(v * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
