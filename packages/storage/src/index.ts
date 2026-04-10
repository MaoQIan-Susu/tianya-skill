import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";

export interface SavedAsset {
  absolutePath: string;
  relativePath: string;
  sha256: string;
  size: number;
}

export class LocalFileStorage {
  constructor(private readonly rootDir: string) {}

  async ensureReady() {
    await fs.mkdir(this.rootDir, { recursive: true });
  }

  async saveBuffer(folder: string, filename: string, buffer: Buffer): Promise<SavedAsset> {
    const safeName = filename.replace(/[^\w.-]+/g, "_");
    const dir = path.join(this.rootDir, folder);
    await fs.mkdir(dir, { recursive: true });
    const absolutePath = path.join(dir, `${Date.now()}-${safeName}`);
    await fs.writeFile(absolutePath, buffer);
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    return {
      absolutePath,
      relativePath: path.relative(this.rootDir, absolutePath),
      sha256,
      size: buffer.length
    };
  }

  async writeText(folder: string, filename: string, content: string): Promise<SavedAsset> {
    return this.saveBuffer(folder, filename, Buffer.from(content, "utf8"));
  }

  resolve(relativePath: string) {
    return path.join(this.rootDir, relativePath);
  }
}
