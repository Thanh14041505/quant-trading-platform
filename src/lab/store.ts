import type { Block, Run } from './matrix';
export interface Saved {
  run: Run;
  done: number;
  errors: Record<string, string>;
}
let connection: Promise<IDBDatabase> | undefined;
function open() {
  return (connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('tplus-backtest', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('runs');
      req.result.createObjectStore('blocks');
      req.result.createObjectStore('cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
async function request<T>(name: string, op: (s: IDBObjectStore) => IDBRequest) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, 'readonly');
    const req = op(tx.objectStore(name));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export const listRuns = () => request<Saved[]>('runs', (s) => s.getAll()).then((a) => a.reverse());
export const getBlock = (id: string, symbol: string) =>
  request<Block | undefined>('blocks', (s) => s.get([id, symbol]));
export async function cached(symbol: string, signature: string) {
  const id = await request<string | undefined>('cache', (s) => s.get(symbol));
  const block = id && (await getBlock(id, symbol));
  if (block && block.signature === signature) return block;
}
export async function save(state: Saved, symbol?: string, block?: Block) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['runs', 'blocks', 'cache'], 'readwrite');
    if (symbol && block) {
      tx.objectStore('blocks').put(block, [state.run.id, symbol]);
      tx.objectStore('cache').put(state.run.id, symbol);
    }
    tx.objectStore('runs').put(state, state.run.id);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export async function forget(run: Run) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['runs', 'blocks'], 'readwrite');
    for (const symbol of run.symbols) tx.objectStore('blocks').delete([run.id, symbol]);
    tx.objectStore('runs').delete(run.id);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
