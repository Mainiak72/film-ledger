// Per-account offline cache. Only the local schema is chunked. Cloud and backup
// snapshots retain the v2 format; no tokens or email addresses are stored here.
(() => {
  'use strict';
  const CHUNK=128, sessions=new Map();
  const blocked=()=>new Error('Device library is unavailable. Close other Film Ledger tabs and retry.');
  const corrupt=()=>Object.assign(new Error('Could not read your saved device library. No changes were made.'),{code:'LOCAL_CORRUPT'});
  const stale=()=>Object.assign(new Error('This library changed in another tab. Save a backup before reopening.'),{code:'LOCAL_CONFLICT'});
  let opening;
  function connect(){
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open('film-ledger-accounts',1);
      let stopped=false;
      request.onupgradeneeded=()=>{
        request.result.createObjectStore('headers');
        request.result.createObjectStore('chunks');
        request.result.createObjectStore('releases');
      };
      request.onerror=request.onblocked=()=>{stopped=true;reject(blocked());};
      request.onsuccess=()=>{
        const db=request.result;
        if(stopped){db.close();return;}
        db.onversionchange=()=>{db.close();opening=null;};
        db.onclose=()=>{opening=null;};
        resolve(db);
      };
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function transaction(id,mode,run){
    const db=await connect();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['headers','chunks'],mode);
      const headers=tx.objectStore('headers');
      const request=headers.get(id);
      let result,problem;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(problem||tx.error||blocked());
      request.onsuccess=()=>{
        try{result=run(request.result,headers,tx.objectStore('chunks'));}
        catch(error){problem=error;tx.abort();}
      };
    });
  }
  // Retain a single copy of matching rows in the editing and confirmed library.
  // Capture strings before awaiting IndexedDB so later in-place edits cannot
  // leak into the wrong revision or a previous account's transaction.
  function encode(items,previous,changedKeys){
    const count=Math.ceil(items.length/CHUNK),rows=new Array(count);
    let changed;
    if(previous?.items===items&&Array.isArray(changedKeys)){
      changed=new Set();
      if(changedKeys.length){
        const keys=new Set(changedKeys);
        for(let i=0;i<items.length;i++)if(keys.has(items[i].key))changed.add(Math.floor(i/CHUNK));
      }
    }
    for(let i=0;i<count;i++){
      rows[i]=changed&&!changed.has(i)&&previous.rows[i]!==undefined?
        previous.rows[i]:JSON.stringify(items.slice(i*CHUNK,(i+1)*CHUNK));
    }
    return {rows,items};
  }
  function prepare(cache,previous,changedKeys){
    const {snapshot:{items,...snapshot},base:{items:baseItems,...base},...flags}=cache;
    const live=encode(items,previous?.live,changedKeys);
    // A confirmed, clean snapshot has no local deltas. The app replaces the
    // confirmed base as a whole and edits only the live list in place.
    const original=cache.dirty||baseItems.length!==items.length?encode(baseItems,previous?.original,[]):{items:baseItems,rows:live.rows};
    const blocks=new Map();
    live.rows.forEach((row,i)=>blocks.set(i,row));
    original.rows.forEach((row,i)=>{if(row!==live.rows[i])blocks.set(-1-i,row);});
    const meta=JSON.stringify({...flags,snapshot,base,count:items.length,baseCount:original.items.length,keys:[...blocks.keys()]});
    return {live,original,meta,blocks};
  }
  function restore(header,entries){
    if(header.format!==1)throw corrupt();
    const {count,baseCount,keys,...cache}=JSON.parse(header.meta);
    const blocks=new Map(entries.map(e=>[e.index,e.body]));
    if(!Array.isArray(keys)||keys.length!==blocks.size||!keys.every(k=>blocks.has(k)))throw corrupt();
    function unpack(size,base){
      if(!Number.isSafeInteger(size)||size<0||size>blocks.size*CHUNK)throw corrupt();
      const rows=[],items=[];
      for(let i=0;i*CHUNK<size;i++){
        const row=(base&&blocks.get(-1-i))||blocks.get(i);
        if(typeof row!=='string')throw corrupt();
        const titles=JSON.parse(row);
        if(!Array.isArray(titles)||titles.length!==Math.min(CHUNK,size-i*CHUNK))throw corrupt();
        rows.push(row);items.push(...titles);
      }
      return {rows,items};
    }
    const live=unpack(count,false),original=unpack(baseCount,true);
    cache.snapshot.items=live.items;cache.base.items=original.items;
    return {cache,record:{live,original,blocks,meta:header.meta}};
  }
  const range=id=>IDBKeyRange.bound([id,-Number.MAX_SAFE_INTEGER],[id,Number.MAX_SAFE_INTEGER]);
  async function read(id,normalize){
    await sessions.get(id)?.tail;
    const result=await transaction(id,'readonly',(header,_,chunks)=>header?{header,request:chunks.getAll(range(id))}:null);
    let restored;
    try{restored=result?restore(result.header,result.request.result):null;}
    catch{throw corrupt();}
    if(restored&&restored.cache.account?.id!==id)throw corrupt();
    const saved=restored?.record;
    // Associate normalized arrays with their chunks. The first small edit
    // after reopening should be just as cheap as every subsequent edit.
    if(saved&&normalize){
      const cache=restored.cache;
      try{
        cache.snapshot=normalize(cache.snapshot);
        saved.live.items=cache.snapshot.items;
        cache.base=normalize(cache.base);
        saved.original.items=cache.base.items;
      }catch{throw corrupt();}
    }
    sessions.set(id,{token:result?.header.token,saved,latest:saved,tail:Promise.resolve()});
    return restored?.cache||null;
  }
  function save(cache,changedKeys){
    const id=cache.account.id,session=sessions.get(id);
    if(!session)return Promise.reject(blocked());
    const next=prepare(cache,session.latest,changedKeys);
    session.latest=next;
    const save=session.tail.then(async()=>{
      // If the first transaction was refused, all already queued edits must
      // use the same fallback. Mixing two stores can hide unsynced edits.
      if(session.initialError)throw session.initialError;
      const prior=session.saved;
      const token=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
      const modified=[...next.blocks].filter(([i,body])=>prior?.blocks.get(i)!==body);
      const removed=[...(prior?.blocks.keys()||[])].filter(i=>!next.blocks.has(i));
      if(next.meta===prior?.meta&&!modified.length&&!removed.length){session.saved=next;return;}
      await transaction(id,'readwrite',(header,headers,chunks)=>{
        if(header?.token!==session.token)throw stale();
        for(const i of removed)chunks.delete([id,i]);
        for(const [index,body] of modified)chunks.put({index,body},[id,index]);
        headers.put({format:1,token,meta:next.meta},id);
      });
      session.saved=next;session.token=token;
    });
    session.tail=save.catch(error=>{if(!session.saved)session.initialError=error;});
    return save;
  }
  async function remove(id){
    const session=sessions.get(id);
    sessions.delete(id);
    await session?.tail;
    await transaction(id,'readwrite',(header,headers,chunks)=>{
      if(header?.token!==session?.token)throw stale();
      headers.delete(id);chunks.delete(range(id));
    });
  }
  // Release dates are shared, public metadata. Keeping this store separate
  // lets clearing the discovery cache leave unsynced library edits intact.
  async function releaseTransaction(mode,run){
    const db=await connect();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('releases',mode);
      tx.onabort=()=>reject(tx.error||blocked());
      const request=run(tx.objectStore('releases'));
      tx.oncomplete=()=>resolve(request?.result);
    });
  }
  function readReleases(region){
    return releaseTransaction('readonly',store=>store.getAll(range(region)));
  }
  function writeReleases(region,entries){
    return releaseTransaction('readwrite',store=>{
      for(const entry of entries){
        const key=[region,entry.id],prior=store.get(key);
        prior.onsuccess=()=>{if(!prior.result||entry.checked>prior.result.checked)store.put(entry,key);};
      }
    });
  }
  function clearReleases(){
    return releaseTransaction('readwrite',store=>store.clear());
  }
  globalThis.FilmLocalCache=Object.freeze({read,save,remove,readReleases,writeReleases,clearReleases});
})();
