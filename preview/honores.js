/* Film Ledger · Basher Final. Profile history, private to each library. */
(() => {
  'use strict';
  const stamp=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():'';
  const earlier=(a,b)=>!a?b:!b?a:a<b?a:b;
  const validKey=k=>/^(movie|tv):[1-9]\d{0,12}$/.test(k);
  const awardKey=k=>/^(?:[1-9]|[123]\d|40|[A-Z]{2})$/.test(k);
  const titleIds=['imperator','archive','exile','secrets','orbis'];
  function clean(raw){
    const b={events:[],picks:{},dates:{},featured:[],title:'',since:'',chosenAt:''};
    if(!raw||typeof raw!=='object')return b;
    b.since=stamp(raw.since);
    b.chosenAt=stamp(raw.chosenAt);
    b.title=titleIds.includes(raw.title)?raw.title:'';
    if(Array.isArray(raw.featured))b.featured=[...new Set(raw.featured.map(String).filter(awardKey))].slice(0,5);
    for(const [k,v] of Object.entries(raw.picks||{}))if(validKey(k)&&stamp(v))b.picks[k]=v;
    for(const [id,row] of Object.entries(raw.dates||{})){
      if(!awardKey(id)||!Array.isArray(row))continue;
      const dates=[];
      for(const v of row.slice(0,Number(id)>=33?1:3)){
        const at=stamp(v);if(!at)break;dates.push(at);
      }
      if(dates.length)b.dates[id]=dates;
    }
    if(Array.isArray(raw.events)){
      const seen=new Set(),last=new Map();
      let lastRewatch=-Infinity,lastItem='';
      for(const v of [...raw.events].sort((a,b)=>String(a?.at).localeCompare(String(b?.at)))){
        if(!v||v.imported||v.bulk||v.backfill||v.backdated||typeof v.key!=='string'||!validKey(v.key)||!stamp(v.at)||typeof v.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v.day))continue;
        const ep=v.key.startsWith('tv:')?v.episode:'';
        if(v.key.startsWith('tv:')&&(typeof ep!=='string'||!/^\d{1,5}\.[1-9]\d{0,4}$/.test(ep)))continue;
        const item=v.key+'/'+ep, id=item+'/'+(v.rewatch?'r'+v.day:'first'+(ep?v.day:''));
        if(seen.has(id))continue;
        const at=stamp(v.at),ms=Date.parse(at);
        if(v.rewatch){
          if((item!==lastItem&&ms-lastRewatch<600000)||last.get(item)===v.day)continue;
          lastItem=item;lastRewatch=ms;last.set(item,v.day);
        }
        seen.add(id);
        b.events.push({key:v.key,...(ep?{episode:ep}:{}),at,day:v.day,rewatch:v.rewatch===true,surprise:v.surprise===true,...(typeof v.completed==='boolean'?{completed:v.completed}:{})});
      }
    }
    return b;
  }
  function merge(base,ours,theirs){
    if(!ours&&!theirs)return undefined;
    const a=clean(ours), b=clean(theirs),old=clean(base);
    const merged=a.chosenAt>b.chosenAt?a:b;
    const identity=e=>e.key+'/'+(e.episode||'')+'/'+e.at;
    const local=new Set(a.events.map(identity)), remote=new Set(b.events.map(identity));
    const before=new Set(old.events.map(identity));
    const events=[...b.events,...a.events].filter(e=>!before.has(identity(e))||local.has(identity(e))&&remote.has(identity(e)));
    const dates={};
    for(const id of new Set([...Object.keys(a.dates),...Object.keys(b.dates)])){
      const x=a.dates[id]||[],y=b.dates[id]||[];
      dates[id]=Array.from({length:Math.max(x.length,y.length)},(_,i)=>earlier(x[i],y[i]));
    }
    const picks={...b.picks};
    for(const k of new Set([...Object.keys(a.picks),...Object.keys(old.picks)])){
      if(a.picks[k]===old.picks[k])continue;
      if(a.picks[k])picks[k]=a.picks[k];else if(picks[k]===old.picks[k])delete picks[k];
    }
    return clean({...merged,picks,events,dates,since:earlier(a.since,b.since)});
  }

  // Compact public catalogue facts. No viewing activity or account details in this cache.
  const index=new Map(),cacheName='film-ledger-credits-v1';
  let db,dbReady=false,factsRevision=0;
  function loadIndex(){
    return new Promise(resolve=>{
      let req;
      try{req=indexedDB.open(cacheName,1);}catch{resolve();return;}
      req.onupgradeneeded=()=>req.result.createObjectStore('facts');
      req.onblocked=req.onerror=()=>resolve();
      req.onsuccess=()=>{
        db=req.result;
        db.onversionchange=()=>{db.close();db=null;};
        const q=db.transaction('facts').objectStore('facts').openCursor();
        q.onsuccess=()=>{
          const c=q.result;
          if(!c)return resolve();
          if(!index.has(c.key))index.set(c.key,c.value);
          c.continue();
        };
        q.onerror=()=>resolve();
      };
    });
  }
  function store(key,value){
    factsRevision++;index.set(key,value);
    try{db?.transaction('facts','readwrite').objectStore('facts').put(value,key);}catch{}
  }
  function remember(key,d){
    if(!validKey(key)||!d||!d.id&&!d.tmdbId)return;
    const prev=index.get(key)||{},m={...prev};
    if(Number.isFinite(d.vote_count))m.voteCount=d.vote_count;
    const origin=[d.origin_country,d.countries,d.production_countries?.map?.(c=>c.iso_3166_1)].flat().filter(x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x));
    if(origin.length)m.countries=[...new Set(origin)];
    const tags=d.keywords?.keywords||d.keywords||d.tags;
    if(Array.isArray(tags))m.tags=tags.map(t=>t?.name||t).filter(t=>typeof t==='string').slice(0,50);
    if(d.runtime>0)m.runtime=d.runtime;
    if(d.credits?.cast?.length)m.cast=d.credits.cast.slice(0,40).map(({name,character,order})=>({name,order,...(/archive footage/i.test(character)?{character}:{} )}));
    if(d.directors?.length)m.directors=d.directors.map(name=>({name}));
    else if(d.credits?.crew?.length)m.directors=d.credits.crew.filter(p=>p.job==='Director').map(({name})=>({name}));
    if(d.belongs_to_collection?.id)m.collectionId=d.belongs_to_collection.id;
    if(d.show_type)m.type=d.show_type;
    if(d.status)m.status=d.status;
    if(Array.isArray(d.seasons))m.seasons=d.seasons.map(({season_number,episode_count})=>({season_number,episode_count}));
    if(d.credits||d.detailsLoaded)m.checked=Date.now();
    if(Object.keys(m).length)store(key,m);
  }
  function mount(api){
    const {state,el,showModal:openModal,closeModal,commit,toast,renderProfile,isLean,openStatTitles,openDetails,titleCountries,cloud,cachedTMDB,normalizeResults,transition,findItem,surprise,now}=api;
    function showModal(...args){
      openModal(...args);
      document.getElementById('modal-body').scrollTop=0;
    }
    const awards=globalThis.LedgerAwards, orbis=globalThis.LedgerOrbis;
    let group='Cinema',lastGeneration=-1,report,dirty=false,timer,joining=-1,job,sequence=0;
    // Category changes and profile redraws reuse the same report. Any library
    // commit, metadata update, calendar change or account transition invalidates it.
    let evaluated;
    const book=()=>state.data.honores||(state.data.honores=clean());
    const slots=()=>state.account?.plan==='premium'?5:3;
    function hydrateJoin(){
      const generation=state.generation;
      if(transition()||!state.account||joining===generation||!navigator.onLine||typeof cloud.session!=='function')return;
      joining=generation;
      Promise.resolve().then(()=>cloud.session()).then(s=>{
        if(generation!==state.generation)return;
        if(s?.user?.id!==state.account?.id){joining=-1;return;}
        const date=stamp(s.user.created_at);
        if(date&&date!==book().since){book().since=date;dirty=true;schedule();}
      }).catch(()=>{joining=-1;});
    }
    function getMeta(t){
      const m=index.get(t.key)||{};
      if(m.countries?.length||t.type!=='movie')return m;
      const origin=titleCountries(t).filter(s=>/^[A-Z]{2}$/.test(s));
      return origin.length?{...m,countries:origin}:m;
    }
    function persist(){
      if(!dirty||transition())return;
      dirty=false;
      commit({render:false,honorOnly:true});
    }
    function evaluate(){
      if(lastGeneration!==state.generation){
        lastGeneration=state.generation;dirty=false;group=state.media==='tv'?'Series':'Cinema';report=null;job=null;sequence++;
      }
      const b=book(),date=now(),day=new Date().toDateString();
      if(report&&evaluated?.data===state.data&&evaluated.day===day&&evaluated.facts===factsRevision&&
          evaluated.dates===b.dates&&evaluated.since===b.since&&!dirty&&!transition())return report;
      const accountReady=!state.account||state.cloudStatus!=='error'||state.cloudVersion!==null;
      if(!b.since&&accountReady&&!transition()&&(state.account||state.data.items.length||state.page==='profile')){
        b.since=date;dirty=true;
      }
      if(accountReady)hydrateJoin();
      const earned=Object.fromEntries(Object.entries(b.dates).map(([id,row])=>[id,row.length]));
      const meta=Object.fromEntries(state.data.items.map(t=>[t.key,getMeta(t)]));
      report=awards.evaluate(state.data,{meta,earned,events:b.events,joinedAt:b.since||date,now:new Date()});
      if(!transition()){
        const log=(id,n)=>{
          if(!n)return;
          const row=b.dates[id]||(b.dates[id]=[]);
          while(row.length<n){row.push(date);dirty=true;}
        };
        for(const a of report.awards)log(a.id,a.tier);
        for(const [code,n] of Object.entries(report.countries))if(orbis.codes.includes(code))log(code,orbis.level(code,n));
        if(dirty)persist();
        evaluated={data:state.data,day,facts:factsRevision,dates:b.dates,since:b.since};
      }
      return report;
    }
    function schedule(){
      evaluated=null;clearTimeout(timer);
      timer=setTimeout(()=>{
        if(transition()||evaluated?.data===state.data&&evaluated.facts===factsRevision)return;
        if(state.page==='profile'&&state.profileTab==='honores'&&group==='Orbis'&&document.querySelector('.ho-root .orbis-detail, .ho-root input:focus'))evaluate();
        else if(state.page==='profile')renderProfile();
        else if(state.data.items.length||state.data.honores)evaluate();
      },280);
    }
    loadIndex().then(()=>{dbReady=true;schedule();});
    function choose(change){
      if(transition()){toast('Wait for your library to finish loading.');return;}
      Object.assign(book(),change,{chosenAt:now()});commit();
    }
    const pretty=date=>new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    const mk=(text,action,cls='',attrs={})=>el('button',{type:'button',class:'ho-action '+cls,onclick:action,...attrs},text);
    const small=(...parts)=>el('p',{class:'ho-small'},parts);
    const heading=text=>el('h3',{class:'ho-heading'},text);
    const row=(...parts)=>el('div',{class:'ho-row'},parts);
    const note=(...parts)=>el('div',{class:'ho-note'},parts);
    const tierNames=['Locked','Bronze','Silver','Gold'];
    const name=id=>report.byId[id]?.name||orbis.title(id);
    const level=id=>book().dates[id]?.length||0;
    const medal=(id,n=level(id),locked=false)=>{
      const shape=el('span',{class:'ho-art'+(locked?' ho-locked':''),'aria-hidden':'true'});
      if(orbis.codes.includes(String(id)))shape.append(orbis.icon(id,n||1));
      else if(+id===33)shape.append(el('img',{src:'honors/imperator.webp',alt:''}));
      else if(+id>=34){
        const idx=locked?7:+id-34;
        const col=(idx%4+.5)*106.5-50,y=(Math.floor(idx/4)+.5)*106.5-50;
        shape.append(el('span',{class:'ho-secret',style:{'background-position':col/326*100+'% '+y/113*100+'%'}}));
      }else shape.append(globalThis.LedgerArt(+id,n||1));
      return shape;
    };
    function titleInfo(){
      return [
        ['imperator','Imperator',level(33)>0,'Earn all 103 required achievements.'],
        ['archive','The Living Archive',report.films>=5000,'Watch and rate 5,000 different films.'],
        ['exile','The Exiled',level(37)>0,'Earn The Exile in Arcana.'],
        ['secrets','Keeper of Secrets',report.arcana===7,'Unlock all seven secrets in Arcana.'],
        ['orbis','Orbis Dominus',orbis.codes.filter(code=>level(code)).length>=100,'Earn 100 country medals in Orbis.']
      ];
    }
    const glint=([id,label])=>el('span',{class:'ho-title ho-'+id+(isLean()?' ho-still':'')},el('span',{},label));
    function titles(){
      showModal('Distinguished titles',el('div',{class:'ho-dialog'},titleInfo().map(info=>{
        const [id,label,open,goal]=info;
        return mk([glint(info),small(open?book().title===id?'Selected':'Select title':goal)],()=>{choose({title:id});closeModal();},'ho-choice',{'aria-pressed':String(book().title===id),disabled:!open});
      }),book().title?mk('Hide title',()=>{choose({title:''});closeModal();}):null));
    }
    function showcase(){
      const list=book().featured.filter(level).slice(0,slots());
      if(isLean()||!list.length)return null;
      return el('section',{class:'ho-show'},el('div',{class:'ho-show-head'},heading('Medal showcase'),mk('Edit',()=>editor())),
        row(list.map(id=>mk(medal(id),()=>details(id),'ho-badge',{'aria-label':name(id)}))));
    }
    function profile(){
      evaluate();
      const info=titleInfo().find(([id,,open])=>open&&book().title===id);
      return {title:info?mk(glint(info),titles,'ho-title-button',{'aria-label':'Distinguished titles · '+info[1]}):null,case:showcase()};
    }
    function editor(){
      let selected=book().featured.filter(level).slice(0,slots());
      const available=Object.keys(book().dates).filter(k=>level(k)&&(report.byId[k]||orbis.codes.includes(k)));
      const paint=()=>{
        const root=el('div',{class:'ho-dialog'},small('Choose up to '+slots()+' medals. Tap them in display order.'),
          el('div',{class:'ho-edit-count','aria-live':'polite'},selected.length+' of '+slots()+' selected'),
          row(mk('Clear',()=>{selected=[];paint();}),mk('Save',()=>{choose({featured:selected});closeModal();},'ho-accent')),
          el('div',{class:'ho-grid'},available.map(id=>{
            const pos=selected.indexOf(id);
            return mk([medal(id),el('span',{},(pos>=0?(pos+1)+' · ':'')+name(id))],()=>{
              if(pos>=0)selected.splice(pos,1);
              else if(selected.length>=slots()){root.querySelector('.ho-edit-count').textContent='Remove a medal to make room.';return;}
              else selected.push(id);
              const y=document.getElementById('modal-body').scrollTop;
              paint();document.getElementById('modal-body').scrollTop=y;
            },'ho-tile',{'aria-pressed':String(pos>=0),'data-focus-key':'show-'+id});
          })),available.length?null:small('Your first earned medal will appear here.'));
        showModal('Medal showcase',root);
      };
      paint();
    }
    function feature(id,tier){
      const key=String(id);
      if(!tier||!level(key))return null;
      const current=book().featured.filter(level).slice(0,slots()),shown=current.includes(key);
      return mk(shown?'Remove from showcase':'Show on profile',()=>{
        if(!shown&&current.length>=slots()){editor();return;}
        choose({featured:shown?current.filter(n=>n!==key):current.concat(key)});closeModal();
      },'ho-accent');
    }
    function history(){
      const rows=Object.entries(book().dates).flatMap(([id,dates])=>dates.map((date,i)=>({id,date,n:i+1}))).filter(r=>report.byId[r.id]||orbis.codes.includes(r.id));
      rows.sort((a,b)=>b.date.localeCompare(a.date)||(+b.id===33)-(+a.id===33)||b.n-a.n);
      showModal('Achievement history',el('div',{class:'ho-dialog'},rows.length?rows.map(({id,date,n})=>
        mk([medal(id,n),el('span',{},name(id),small(+id>=33?'Unlocked':tierNames[n])),el('time',{},pretty(date))],()=>details(id),'ho-history')):small('Your medal unlocks and dates will appear here.')));
    }

    function details(id,reveal=false){
      if(orbis.codes.includes(String(id))){
        const n=level(id),count=report.countries[id]||0;
        showModal(name(id),el('div',{class:'ho-dialog'},medal(id,n,!n),
          small(n?tierNames[n]+' · '+pretty(book().dates[id][n-1]):'Orbis'),
          el('p',{},count+' rated '+(count===1?'film':'films')+' from '+orbis.name(id)),
          tierRows(id,orbis.thresholds(id).map(c=>c+(c===1?' film':' films'))),
          row(feature(id,n),mk('Find films',()=>suggest(6,id))),count?mk('View films',()=>viewCountry(id)):null));
        return;
      }
      const a=report.byId[id];
      if(!a)return;
      const secret=a.category==='Arcana'&&!a.tier;
      const unknown=secret&&!reveal;
      const picture=medal(id,a.tier||1,secret);
      const unlocked=a.tier===a.goals.length;
      const graphic=el('div',{class:'ho-focus'+(+id===33?' ho-final':'')},picture);
      const canFind=!([28,32,33].includes(+id));
      let next=null;
      if(canFind){
        const label=+id===27?'Surprise me':(+id===11||+id===12)?'Choose a film':(+id>=13&&+id<=24||+id===38||+id===39)?'Explore series':'Find films';
        next=mk(label,()=>suggest(+id),'ho-accent');
      }
      const change=!(secret||+id>=33)?el('div',{class:'ho-tiers','aria-label':'Preview a medal tier'},
        tierNames.slice(1).map((text,i)=>mk(text,e=>{
          graphic.replaceChildren(medal(id,i+1));
          for(const b of e.currentTarget.parentNode.children)b.setAttribute('aria-pressed',String(b===e.currentTarget));
        },'ho-tab',{'aria-pressed':String(i+1===(a.tier||1))}))):null;
      showModal(unknown?'Secret medal':a.name,
        el('div',{class:'ho-dialog'},graphic,change,
          unknown?heading('Hint'):null,el('p',{},unknown?a.hint:a.description),
          unknown?mk('Show exact goal',()=>details(id,true)):null,
          !unlocked&&!unknown?[small(a.progress+ (+id<=32?' to '+tierNames[a.tier+1]:'')),bar(a)]:null,
          +id<=32?tierRows(id,a.goals):a.tier?small('Unlocked '+pretty(book().dates[id][0])):null,
          +id===33?requirements():null,
          row(feature(id,a.tier),next),
          +id===33||+id===37?mk('Distinguished titles',titles):null));
    }
    function requirements(){
      return el('div',{class:'ho-steps'},['Cinema','Series','Discovery','Imperial','Arcana'].map(category=>{
        const group=report.awards.filter(a=>a.category===category&&a.id!==33);
        const left=group.find(a=>a.tier<a.targets.length);
        return mk([el('span',{},category),el('span',{},group.reduce((acc,a)=>acc+a.tier,0)+' / '+group.reduce((acc,a)=>acc+a.targets.length,0)+(left?' ›':''))],
          ()=>left&&details(left.id),'ho-pair',{disabled:!left});
      }));
    }
    function tierRows(id,goals){
      return el('div',{class:'ho-steps'},goals.map((text,i)=>{
        const d=book().dates[id]?.[i];
        return el('div',{class:'ho-pair'+(d?' ho-earned':'')},el('span',{},tierNames[i+1]),
          el('span',{},text,d?small('Unlocked '+pretty(d)):null));
      }));
    }
    function bar(a){
      return el('span',{class:'ho-bar','aria-hidden':'true'},el('i',{style:{width:a.percent+'%'}}));
    }
    function viewCountry(code){
      openStatTitles(orbis.name(code),state.data.items.filter(t=>t.type==='movie'&&t.rating!=null&&t.status==='watched'&&(getMeta(t).countries||t.countries||[])[0]===code));
    }
    const candidates=()=>state.data.items.filter(t=>t.type==='movie'?t.rating!=null&&t.status==='watched':t.television?.tracking||t.status==='watched');
    // Older imports used the release format ("streaming", "theatrical")
    // as the origin. A cached credit check alone doesn't fix that record.
    const needsOrigin=t=>t.type==='movie'&&!/^[A-Z]{2}$/.test(t.countries?.[0]||'');
    function missing(){
      return candidates().filter(t=>{
        const m=index.get(t.key);
        return needsOrigin(t)||!m?.checked||!!m.collectionId&&!m.collectionParts||t.type==='tv'&&Date.now()-m.checked>86400000*14;
      });
    }
    function creditInfo(){
      if(!dbReady)return null;
      const pending=missing(),count=pending.length;
      if(job?.busy)return note(small('Checking credits · '+job.done+' / '+job.total),mk('Stop',()=>{job.cancel=true;}));
      if(!count&&!job?.status)return null;
      const origins=pending.filter(needsOrigin).length;
      if(group==='Orbis'&&!origins&&!job?.status)return null;
      if(group==='Orbis'&&origins)return note(
        small(origins===1?'One film needs a country saved.':origins+' films need a country saved.'),
        mk('Check credits',()=>void checkCredits(),'ho-accent'));
      return note(small(job?.status||'Check '+count+' '+(count===1?'title':'titles')+' for missing credits, collections and country details.'),
        count?mk('Check credits',()=>void checkCredits()):null);
    }
    // Back-catalogue details load only on request. New titles use the normal detail request.
    async function checkCredits(){
      if(job?.busy||transition())return;
      if(!navigator.onLine){toast('Connect to check credits.');return;}
      const list=missing(),gen=state.generation;
      const task=job={busy:true,total:list.length,done:0};
      const sameLibrary=()=>gen===state.generation&&job===task&&!transition();
      const active=()=>sameLibrary()&&!task.cancel&&state.page==='profile'&&state.profileTab==='honores';
      const collections=new Map();
      // Resolve against the current snapshot after each asynchronous batch.
      // Never replace a movie, a rating or edits made on another device.
      const repairs=new Map();
      function saveOrigins(){
        if(!sameLibrary()||!repairs.size)return;
        for(const t of state.data.items){
          const codes=repairs.get(t.key);
          if(codes&&needsOrigin(t)&&t.status==='watched'&&t.rating!=null){
            t.countries=codes;
            dirty=true;
            evaluated=null;
          }
        }
        repairs.clear();
        persist();
      }
      let errors=0;
      renderProfile();
      for(const t of list){
        if(!active())break;
        try{
          let meta=index.get(t.key);
          if(!meta?.checked||t.type==='tv'||(needsOrigin(t)&&!getMeta(t).countries?.length)){
            const d=await api.entry(t);
            if(!active())break;
            remember(t.key,d);meta=index.get(t.key);
          }
          if(needsOrigin(t)){
            const codes=getMeta(t).countries?.filter(c=>/^[A-Z]{2}$/.test(c));
            if(codes?.length)repairs.set(t.key,[...new Set(codes)]);
          }
          if(meta?.collectionId&&!meta.collectionParts){
            const id=meta.collectionId;
            if(!collections.has(id)){
              const data=await cachedTMDB('/collection/'+id);
              if(!active())break;
              collections.set(id,parts(data));
            }
            store(t.key,{...meta,collectionParts:collections.get(id)});
          }
          errors=0;
        }catch{if(++errors>=3)break;}
        task.done++;
        if(task.done%25===0)saveOrigins();
        if(task.done%10===0&&active())renderProfile();
        await new Promise(r=>setTimeout(r,330));
      }
      if(!sameLibrary()){if(job===task)job=null;return;}
      saveOrigins();
      task.busy=false;
      const n=missing().length;
      task.status=n?'Checked '+task.done+' titles · '+n+' left to check.':'Your credits are up to date.';
      if(state.page==='profile')renderProfile();else schedule();
    }
    const parts=data=>(data?.parts||[]).filter(p=>p.release_date&&p.release_date<=now().slice(0,10)&&!p.adult).map(p=>Number(p.id||p.tmdbId)).filter(n=>n>0);
    function collection(key,data){
      const meta=index.get(key);
      if(meta&&data?.parts){store(key,{...meta,collectionParts:parts(data)});schedule();}
    }
    function pickLink(t){
      return mk([t.posterPath?el('img',{alt:'',loading:'lazy',src:'https://image.tmdb.org/t/p/w185'+t.posterPath}):null,
        el('span',{},t.title,small([t.year,t.genres?.slice(0,2).join(' · '),t.runtime?t.runtime+' min':''].filter(Boolean).join(' · ')) )],()=>{
          state.runtimeCache.set(t.key,t);void openDetails(t.key);
        },'ho-pick');
    }
    function suggest(id,country='',turn=0){
      if(id===27){closeModal();surprise();return;}
      const tv=(id>=13&&id<=24)||id===38||id===39;
      const media=tv?'tv':'movie';
      const label=country?orbis.name(country):id>=34&&!level(id)?'Arcana':name(id);
      const root=el('div',{class:'ho-dialog'},api.loading('Finding a new pick…'));
      showModal(label,root);
      const ticket=++sequence,gen=state.generation;
      const valid=()=>sequence===ticket&&gen===state.generation&&root.isConnected&&document.getElementById('modal').open;
      const cat=awards.catalog;
      const search=async([query,y])=>{
        const result=await cachedTMDB('/search/movie',{query,include_adult:false,page:1});
        const titles=normalizeResults(result,'movie');
        return titles.find(t=>t.year===y&&t.title.toLowerCase()===query.toLowerCase());
      };
      const pool=state.data.items.filter(t=>t.type===media);
      const watched=pool.filter(t=>t.status==='watched'&&t.rating!=null);
      const counted=arr=>{const m=new Map();for(const key of arr)m.set(key,(m.get(key)||0)+1);return m;};
      const cycle=arr=>arr[turn%arr.length];
      const pick=async()=>{
        if([11,12].includes(id))return watched;
        if([23,24,39].includes(id))return pool.filter(t=>t.status==='watched'||t.television?.tracking);
        if(id===10){
          const parts=[...new Set(watched.flatMap(t=>getMeta(t).collectionParts||[]))].filter(n=>!findItem('movie:'+n));
          if(parts.length){
            const d=await cachedTMDB('/movie/'+cycle(parts),{append_to_response:'credits'});
            return [api.normalizeTitle(d,'movie')].filter(Boolean);
          }
        }
        const list={25:cat.obscura,26:cat.remakes.flat(),34:cat.silent,36:[['Crash',1996],['Crash',2004],['Crash',1971],['Frozen',2010],['Frozen',2013],['Frozen',2005]],40:cat.surreal}[id];
        if(list){
          const choices=list.filter(([title,year])=>!watched.some(t=>t.title===title&&t.year===year));
          const options=choices.length?choices:list;
          const n=turn*3;
          return (await Promise.all(Array.from({length:Math.min(3,options.length)},(_,i)=>search(options[(n+i)%options.length]).catch(()=>null)))).filter(Boolean);
        }
        const params={include_adult:false,page:turn%15+1,sort_by:'popularity.desc'};
        if(country)params.with_origin_country=country;
        else if(id===6){
          const codes=orbis.codes.filter(c=>!report.countries[c]&&orbis.thresholds(c)[0]>=3);
          if(codes.length){params.with_origin_country=cycle(codes);params.page=1;}
        }
        if(id===5){
          const m=counted(watched.map(t=>Math.floor(t.year/10)*10)),decades=Array.from({length:12},(_,i)=>1910+i*10).sort((a,b)=>(m.get(a)||0)-(m.get(b)||0));
          const d=cycle(decades);
          params['primary_release_date.gte']=d+'-01-01';params['primary_release_date.lte']=(d+9)+'-12-31';params.page=1+Math.floor(turn/12);
        }
        if(id===7){
          const m=counted(watched.flatMap(t=>t.genreIds||[]));
          params.with_genres=String(cycle([28,12,16,35,80,99,18,10751,14,36,27,10402,9648,10749,878,53,10752,37].sort((a,b)=>(m.get(a)||0)-(m.get(b)||0))));
          params.page=1;
        }
        if(id===8||id===9){
          const names=counted(watched.flatMap(t=>{
            const m=getMeta(t);
            return id===8?[m.directors?.[0]?.name||t.directors?.[0]].filter(Boolean):m.cast?.map(x=>x.name)||t.actors||[];
          }));
          const n=cycle([...names].sort((a,b)=>b[1]-a[1]).map(p=>p[0]));
          if(n){
            const data=await api.person(n,id===8?'Directing':'Acting');
            const fresh=data.filter(t=>findItem(t.key)?.status!=='watched');
            if(fresh.length)return fresh;
          }
        }
        if(id===35)params['with_runtime.gte']=240;
        if(id===37)params['vote_count.lte']=999;
        if(id===38||id===21||id===20)params['first_air_date.lte']='2010-12-31';
        const data=await api.discover(media,params);
        return normalizeResults(data,media);
      };
      pick().then(results=>{
        if(!valid())return;
        const seen=new Set();
        const fresh=results.filter(t=>t&&!seen.has(t.key)&&seen.add(t.key)&&([11,12,23,24,39].includes(id)||findItem(t.key)?.status!=='watched'));
        if([11,12,23,24,39].includes(id)&&fresh.length)fresh.push(...fresh.splice(0,turn*4%fresh.length));
        root.replaceChildren(small(country?'Films from '+label:report.byId[id].hint||report.byId[id].description),
          ...(fresh.length?fresh.slice(0,6).map(pickLink):[small('No matching titles here. Try another selection.')]),
          row(mk('Another choice',()=>suggest(id,country,turn+1),'ho-accent'),mk('Inquire',()=>{closeModal();api.inquire(media);})));
      }).catch(()=>{if(valid())root.replaceChildren(small('Couldn’t load suggestions. Check your connection and try again.'),mk('Retry',()=>suggest(id,country,turn)));});
    }
    function render(){
      const tabs=['Cinema','Series','Discovery','Arcana','Imperial','Orbis'];
      const root=el('div',{class:'ho-root'+(isLean()?' ho-lean':'')},
        el('div',{class:'ho-tabs',role:'group','aria-label':'Honores categories'},tabs.map(k=>
          mk(k,()=>{group=k;renderProfile();},'ho-tab',{'aria-pressed':String(k===group),'data-focus-key':'ho-group-'+k}))),
        row(mk('Showcase',editor),mk('Titles',titles),mk('History',history)));
      const pending=creditInfo();
      if(group==='Orbis'){
        const world=orbis.render({counts:report.countries,find:code=>suggest(6,code),view:viewCountry,lean:isLean(),featureButton:feature,dates:book().dates});
        if(pending)root.append(pending);
        root.append(world);
      }else{
        const members=report.awards.filter(a=>a.category===group&&a.id!==33);
        const achieved=members.reduce((n,a)=>n+a.tier,0),possible=members.reduce((n,a)=>n+a.goals.length,0);
        const imperial=group==='Imperial';
        if(imperial){
          root.append(mk([medal(33,1,!level(33)),heading('Imperator'),
            small(level(33)?'All 103 required achievements earned':report.total+' of 103 required achievements'),
            bar(report.byId[33])],()=>details(33),'ho-apex'));
        }else root.append(small(achieved+' of '+possible+(group==='Arcana'?' secrets unlocked':' tiers earned')));
        root.append(el('div',{class:'ho-grid'},members.map(a=>{
          const secret=group==='Arcana'&&!a.tier;
          const max=a.tier===a.goals.length;
          return mk([medal(a.id,a.tier||1,!a.tier),el('span',{},secret?'Secret':a.name),
            small(secret?'Hint ›':max?a.tier===3?'Gold':'Unlocked':a.progress),!secret&&!max?bar(a):null],
            ()=>details(a.id),'ho-tile'+(a.tier?' ho-earned':''),{'aria-label':secret?'Secret '+(a.id-33)+' · Hint':a.name+' · '+(a.tier?(a.id>33?'Unlocked':tierNames[a.tier]):'Locked')});
        })));
      }
      if(pending&&group!=='Orbis')root.append(pending);
      root.append(mk('How medals work',()=>showModal('How medals work',el('div',{class:'ho-dialog'},
        heading('Your archive'),small('Rate a film to add it to Watched. Every score counts, including 0%. Previously rated films count once. Your episodes and series ratings stay separate.'),
        heading('Your history'),small('Unlock dates start when Film Ledger first recognizes a goal. Bulk updates and imports don’t add active days or rewatch credit.'),
        heading('An encore'),small('Log a rewatch after you finish. Each film or episode can earn one rewatch per day. Wait ten minutes between different rewatches.'),
        heading('Imperator'),small('Earn 96 tiers and all seven secrets. Orbis country medals are a separate collection.'))),'ho-about'));
      return root;
    }
    return {book,profile,render,schedule,collection,titles,clearCache(){factsRevision++;index.clear();try{db?.transaction('facts','readwrite').objectStore('facts').clear();}catch{}}};
  }
  globalThis.FilmHonores={clean,merge,mount,remember};
})();

