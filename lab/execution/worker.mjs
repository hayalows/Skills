// Test only. Two independent workers must meet before either can produce
// its own result. No timing ratio or optimistic speedup assumption.
import {parentPort,workerData,threadId} from 'node:worker_threads'
import {writeFile} from 'node:fs/promises'
const {barrier,values,file}=workerData
const state=new Int32Array(barrier)
if (Atomics.add(state,0,1)===0 && Atomics.wait(state,0,1,5000)==='timed-out')
  throw Error('second worker did not arrive')
Atomics.notify(state,0)
await writeFile(file,String(values.reduce((sum,n)=>sum+n,0)),{flag:'wx'})
parentPort.postMessage(threadId)
