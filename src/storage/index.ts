import { putLocalObject, getLocalObject, listLocalObjects } from "./local/client";
import { putR2Object, getR2Object, listR2Objects } from "./r2/client";
import { putStorageWorkerObject, getStorageWorkerObject, listStorageWorkerObjects } from "./worker/client";

export async function putStorageObject(key: string, bytes: Uint8Array): Promise<void> {
  if (process.env.STORAGE_DRIVER === "worker") return putStorageWorkerObject(key, bytes);
  if (process.env.STORAGE_DRIVER === "r2") return putR2Object(key, bytes);
  return putLocalObject(key, bytes);
}

export async function getStorageObject(key: string): Promise<Uint8Array> {
  if (process.env.STORAGE_DRIVER === "worker") return getStorageWorkerObject(key);
  if (process.env.STORAGE_DRIVER === "r2") return getR2Object(key);
  return getLocalObject(key);
}

export async function listStorageObjects(prefix: string): Promise<string[]> {
  if (process.env.STORAGE_DRIVER === "worker") return listStorageWorkerObjects(prefix);
  if (process.env.STORAGE_DRIVER === "r2") return listR2Objects(prefix);
  return listLocalObjects(prefix);
}
