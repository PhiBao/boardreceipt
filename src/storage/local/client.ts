import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.env.LOCAL_STORAGE_PATH ?? path.join(process.cwd(), "storage", "local");

export async function putLocalObject(key: string, bytes: Uint8Array): Promise<void> {
  const destination = path.join(root, key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

export async function getLocalObject(key: string): Promise<Uint8Array> {
  return readFile(path.join(root, key));
}
