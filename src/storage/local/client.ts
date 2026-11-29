import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.env.LOCAL_STORAGE_PATH ?? path.join(process.cwd(), "storage", "local");

export async function putLocalObject(key: string, bytes: Uint8Array): Promise<void> {
  const destination = path.join(/*turbopackIgnore: true*/ root, key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

export async function getLocalObject(key: string): Promise<Uint8Array> {
  return readFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ root, key));
}

export async function listLocalObjects(prefix: string): Promise<string[]> {
  const start = path.join(/*turbopackIgnore: true*/ root, prefix);
  const keys: string[] = [];
  async function walk(directory: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(/*turbopackIgnore: true*/ directory, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const absolute = path.join(/*turbopackIgnore: true*/ directory, entry.name);
      if (entry.isDirectory()) await walk(absolute);
      else if (entry.isFile()) keys.push(path.relative(/*turbopackIgnore: true*/ root, absolute).split(path.sep).join("/"));
    }
  }
  await walk(start);
  return keys.sort();
}
