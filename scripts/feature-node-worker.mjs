// Transport adapter only; executes the actual browser worker modules.
import {parentPort,workerData} from 'node:worker_threads';
const entries={changes:'../src/workspace/changes.worker.ts',portfolio:'../src/portfolio/worker.ts',replay:'../src/replay/worker.ts',ranking:'../src/ranking/worker.ts'};
if(!entries[workerData])throw Error('Unknown worker');
globalThis.self={postMessage:value=>parentPort.postMessage(value),onmessage:null};
await import(entries[workerData]);parentPort.on('message',data=>globalThis.self.onmessage({data}));
