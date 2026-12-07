import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { crc32, zipFiles } from "@/platform/zip";

describe("zip writer", () => {
  it("computes standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("produces an archive a standard unzip tool extracts byte-for-byte", () => {
    const data = new Uint8Array(5000).map((_, i) => (i * 7) % 256);
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    writeFileSync(join(dir, "a.zip"), zipFiles([{ name: "model.glb", data }]));
    execFileSync("python3", ["-I", "-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;z.extractall(sys.argv[2])", join(dir, "a.zip"), join(dir, "out")]);
    expect(new Uint8Array(readFileSync(join(dir, "out", "model.glb")))).toEqual(data);
  });
});
