// V2 wire format. The local baseline always denotes an acknowledged revision.
// No pending page is ever treated as the editable or authoritative library.
(() => {
  'use strict';
  const SIZE=600, CACHE_WAIT=1500;
  let db,missing=false,skipResume=false;
  const conflict=()=>Object.assign(Error('Library changed during transfer. Please retry sync.'),{code:'LEDGER_CONFLICT'});
  const invalid=()=>Error('Could not verify the cloud library. No local changes were discarded.');
  const ranks=s=>s.honores?{...s.ranks,'honores:v1':s.honores}:s.ranks;
  const wire=s=>({version:2,items:s.items,folders:s.folders,ranks:ranks(s)});
  // This cache only accelerates a restarted download. A blocked browser
  // database must not stall the wire transfer or touch the editable cache.
  async function staging(mode,operate,cleanup=false){
    if(skipResume&&!cleanup)return null;
    let timer,tx,expired=false;
    const limit=new Promise(resolve=>{
      timer=setTimeout(()=>{
        expired=skipResume=true;
        try{tx?.abort();}catch{}
        resolve(null);
      },CACHE_WAIT);
    });
    try{
      if(!db)db=new Promise((resolve,reject)=>{
        const r=indexedDB.open('film-ledger-partial-v1',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('pages');
        r.onerror=r.onblocked=()=>reject();
        r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();db=null;};resolve(r.result);};
      });
      const connection=await Promise.race([db,limit]);
      if(expired)return null;
      return await Promise.race([new Promise((resolve,reject)=>{
        tx=connection.transaction('pages',mode);
        const r=operate(tx.objectStore('pages'));
        tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject();
      }),limit]);
    }catch{return null;} // Resume is optional if device storage is full.
    finally{clearTimeout(timer);}
  }
  const clear=id=>staging('readwrite',s=>s.delete(IDBKeyRange.bound([id],[id,[]])),true);
  function difference(base,next){
    const index=new Map(base.items.map(t=>[t.key,t])),items=[];
    for(const t of next.items){
      const old=index.get(t.key);
      if(!old||!same(old,t))items.push(t);
      index.delete(t.key);
    }
    const delta={items,remove:[...index.keys()],count:next.items.length};
    if(!same(base.folders,next.folders))delta.folders=next.folders;
    if(!same(ranks(base),ranks(next)))delta.ranks=ranks(next);
    return delta;
  }
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    if(keys.length!==Object.keys(b).length)return false;
    for(const k of keys)if(!Object.hasOwn(b,k)||!same(a[k],b[k]))return false;
    return true;
  }
  function apply(base,delta){
    const map=new Map(base.items.map(t=>[t.key,t]));
    for(const key of delta.remove)if(!map.delete(key))throw invalid();
    for(const item of delta.items)map.set(item.key,item);
    if(map.size!==delta.count)throw invalid();
    return {...wire(base),items:[...map.values()],folders:delta.folders??base.folders,ranks:delta.ranks??ranks(base)};
  }
  function client({id,live,token,call,progress,load,save}){
    const guard=()=>{if(!live())throw Error('Account changed.');};
    // Only the read RPCs are safe to repeat. A lost write response requires
    // a fresh revision check before the caller can reconcile another save.
    const transient=e=>e?.apiCode==='57014'||e?.apiCode==='PGRST003'||
      [408,429,502,503,504].includes(e?.httpStatus)||(e?.httpStatus===500&&!e.apiCode)||
      e?.name==='AbortError'||e?.name==='NetworkError'||e instanceof TypeError;
    const request=async(path,body,readOnly=false,stopped)=>{
      for(let attempt=0;;attempt++){
        guard();if(stopped?.())return;
        const access=await token(id);
        guard();if(stopped?.())return;
        try{
          const result=await call(path,body?'POST':'GET',body,access);
          guard();return result;
        }catch(e){
          guard();if(stopped?.())return;
          if(!readOnly||!transient(e)||globalThis.navigator?.onLine===false)throw e;
          if(attempt>=2)throw Error('Cloud transfer interrupted. Tap Sync now to resume.');
          await new Promise(resolve=>setTimeout(resolve,350*3**attempt+Math.random()*150));
        }
      }
    };
    const rpc=(name,body,stopped)=>request('/rest/v1/rpc/film_sync_'+name,body,name==='head'||name==='page',stopped);
    async function head(known){
      if(!missing)try{return await rpc('head',{known});}
      catch(e){if(e.apiCode!=='PGRST202')throw e;missing=true;}
      // Backward-compatible deployment: even without the optional SQL avoid
      // reloading a known, unchanged revision on every session.
      if(known===null)return null;
      const rows=await request('/rest/v1/film_ledger_libraries?select=revision&user_id=eq.'+encodeURIComponent(id));
      return rows?.length===1?rows[0]:null;
    }
    async function pages({revision,count}){
      const slots=Array(Math.ceil(count/SIZE)), pages=slots.length;
      let next=0,received=0,stopped=false;
      const valid=(p,n)=>p?.revision===revision&&Array.isArray(p.items)&&p.items.length===Math.min(SIZE,count-n);
      async function worker(){
        while(!stopped&&next<pages){
          const i=next++,start=i*SIZE,key=[id,revision,SIZE,start];
          let p=await staging('readonly',s=>s.get(key));
          guard();if(stopped)return;
          if(!valid(p,start)){
            p=await rpc('page',{expected:revision,start_at:start,batch_size:SIZE},()=>stopped);
            if(stopped)return;
            if(p?.conflict)throw conflict();
            if(!valid(p,start))throw invalid();
            await staging('readwrite',s=>s.put(p,key));
          }
          guard();if(stopped)return;
          slots[i]=p;received+=p.items.length;progress(received,count);
        }
      }
      try{
        progress(0,count);
        await Promise.all([worker(),worker()]);
        guard();
        if((await head(revision))?.revision!==revision)throw conflict();
        return {...slots[0],items:slots.flatMap(x=>x.items),cloudRevision:revision};
      }finally{stopped=true;if(live())progress(0,0);}
    }
    async function read(known,base){
      for(let tries=0;tries<3;tries++){
        const h=await head(known);
        if(h==null)return load(id);
        if(!Number.isSafeInteger(h.revision)||h.revision<=0||h.revision<known)throw invalid();
        if(known===h.revision&&(missing||h.count===base.items.length))
          return {unchanged:true,cloudRevision:known};
        if(missing)return load(id);
        if(!Number.isSafeInteger(h.count)||h.count<0)throw invalid();
        if(known!==null&&known+1===h.revision&&h.delta?.count===h.count){
          try{return {...apply(base,h.delta),cloudRevision:h.revision};}catch{/* reload validated pages */}
        }
        if(h.count<=SIZE)return load(id);
        try{return await pages(h);}catch(e){
          if(e.code!=='LEDGER_CONFLICT'||tries===2)throw e;
          await clear(id);
        }
      }
    }
    async function write(base,next,expected){
      guard();
      if(missing||expected===null)return save(id,wire(next),expected);
      const delta=difference(base,next);
      if(!delta.items.length&&!delta.remove.length&&!delta.ranks&&!delta.folders)return expected;
      const result=await rpc('patch',{expected,delta});
      if(result?.conflict)throw conflict();
      if(result?.revision!==expected+1)throw invalid();
      return result.revision;
    }
    return {read,write};
  }
  globalThis.FilmSync={client,clear};
})();
