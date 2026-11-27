import type { FieldMapping, SocrataColumn } from "@/types/incident";

export interface CachedCfs {
  id: string;
  dataset: string;
  start: number;
  end: number;
  updatedAt: number;
  columns: SocrataColumn[];
  mapping: FieldMapping;
  rows: Record<string, unknown>[];
}

const pending = new Map<string, Promise<CachedCfs>>();

export function loadCachedCfs(
  dataset: string, start: number, end: number, force: boolean,
  fetchRows: () => Promise<Pick<CachedCfs, "columns" | "mapping" | "rows">>,
): Promise<CachedCfs> {
  const id = JSON.stringify([dataset, start, end]);
  const key = `${id}:${force}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const task = (async () => {
    const cached = force ? undefined : await readCfsCache(dataset, start, end);
    if (cached) return cached;
    const result = await fetchRows();
    const entry = { ...result, id, dataset, start, end, updatedAt: Date.now() };
    await writeCfsCache(entry);
    return entry;
  })().finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

export function isFreshCoverage(entry: CachedCfs, dataset: string, start: number, end: number, now = new Date()) {
  const saved = new Date(entry.updatedAt);
  return entry.dataset === dataset && entry.start <= start && entry.end >= end &&
    entry.updatedAt <= now.getTime() &&
    saved.getFullYear() === now.getFullYear() && saved.getMonth() === now.getMonth() && saved.getDate() === now.getDate();
}

function openCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("mcpd-cfs-cache", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("ranges", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("CFS cache is blocked by another browser tab"));
  });
}

export async function readCfsCache(dataset: string, start: number, end: number): Promise<CachedCfs | undefined> {
  let db: IDBDatabase | undefined;
  try {
    db = await openCache();
    const entries = await new Promise<CachedCfs[]>((resolve, reject) => {
      const request = db!.transaction("ranges", "readonly").objectStore("ranges").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return entries.filter((entry) => isFreshCoverage(entry, dataset, start, end))
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  } catch (error) {
    console.warn("Saved CFS data unavailable; using the public API", error);
    return undefined;
  } finally {
    db?.close();
  }
}

export async function writeCfsCache(entry: CachedCfs): Promise<void> {
  let db: IDBDatabase | undefined;
  try {
    db = await openCache();
    await new Promise<void>((resolve, reject) => {
      const transaction = db!.transaction("ranges", "readwrite");
      const store = transaction.objectStore("ranges");
      // Replace covered ranges and bound storage for arbitrary custom-date searches.
      const request = store.getAll();
      request.onsuccess = () => {
        const others = (request.result as CachedCfs[]).filter((saved) => {
          const covered = saved.dataset === entry.dataset && saved.start >= entry.start && saved.end <= entry.end;
          if (saved.id === entry.id || covered) {
            store.delete(saved.id);
            return false;
          }
          return true;
        }).sort((a, b) => b.updatedAt - a.updatedAt);
        others.slice(3).forEach((saved) => store.delete(saved.id));
        store.put(entry);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    console.warn("Could not save CFS data; this session can continue normally", error);
  } finally {
    db?.close();
  }
}
