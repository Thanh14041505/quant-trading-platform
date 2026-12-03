// Node-only transport adapter for running the actual browser worker in a stress audit.
import {parentPort} from 'node:worker_threads';
globalThis.self={postMessage:value=>parentPort.postMessage(value),onmessage:null};
await import('../src/analysis.worker.ts');
parentPort.on('message',data=>globalThis.self.onmessage({data}));
