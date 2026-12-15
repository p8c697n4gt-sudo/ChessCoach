import {expired} from './core.js';
const request=req=>new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)});
let dbPromise;
export function openDb(){return dbPromise??=new Promise((res,rej)=>{const r=indexedDB.open('chesscoach-v1',1);r.onupgradeneeded=()=>{for(const n of ['reviews','summaries','settings'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function tx(stores,mode,fn){const d=await openDb(),t=d.transaction(stores,mode);const done=new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||Error('Storage transaction aborted'))});const value=await fn(t);await done;return value;}
export const all=store=>tx([store],'readonly',t=>request(t.objectStore(store).getAll()));
export const put=(store,x)=>tx([store],'readwrite',t=>request(t.objectStore(store).put(x)));
export const remove=(store,id)=>tx([store],'readwrite',t=>request(t.objectStore(store).delete(id)));
export async function saveReview(review,summary){await tx(['reviews','summaries'],'readwrite',t=>{t.objectStore('reviews').put(review);t.objectStore('summaries').put(summary)})}
export async function cleanup(retention,now=Date.now()){const reviews=await all('reviews');const ids=reviews.filter(r=>expired(r,retention,now)).map(r=>r.id);if(ids.length)await tx(['reviews'],'readwrite',t=>{for(const id of ids)t.objectStore('reviews').delete(id)});return ids.length;}
