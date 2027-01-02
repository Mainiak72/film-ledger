/* Film Ledger · Basher Final. Profile history, private to each library. */
(() => {
  'use strict';
  const stamp=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():'';
  const earlier=(a,b)=>!a?b:!b?a:a<b?a:b;
  const validKey=k=>/^(movie|tv):[1-9]\d{0,12}$/.test(k);
  const awardKey=k=>/^(?:[1-9]|[1-5]\d|6[0-8]|[A-Z]{2})$/.test(k);
  const premiumIds=new Set([33,59,60,61,62,63,64]);
  // Devious is derived from the signed-in library. Store only an explicit
  // showcase/title preference, never an unlock record or a qualifying film.
  // Safe to inspect on a showcase. Hints, goals and history belong to the owner.
  const hiddenAwards=new Map([
    [34,{key:'arcana-34',tone:'#a4c9ed',clue:'Quiet on set',teaser:'The piano did all the talking.'}],
    [35,{key:'arcana-35',tone:'#f0af6a',clue:'Intermission',teaser:'Good thing the theater had an intermission.'}],
    [36,{key:'arcana-36',tone:'#c6a5ef',clue:'Double take',teaser:'A familiar name on a very different poster.'}],
    [37,{key:'exile',tone:'#ed8494',clue:'Deep cuts',teaser:'An empty theater. A film worth staying for.'}],
    [38,{key:'arcana-38',tone:'#ee745f',clue:'Endurance',teaser:'By the finale, the cast felt like family.'}],
    [39,{key:'arcana-39',tone:'#7ed6ae',clue:'Encore',teaser:'The last credits roll. The opening theme plays again.'}],
    [40,{key:'arcana-40',tone:'#87cbdf',clue:'Strange worlds',teaser:'Dreams need no subtitles.'}],
    [65,{key:'rarity-65',tone:'#ec869a',teaser:'Love at first fright.'}],
    [66,{key:'rarity-66',tone:'#85c8cf',teaser:'A different century, a familiar flicker.'}],
    [67,{key:'rarity-67',tone:'#c6c9df',teaser:'Check the clock when the credits roll.'}],
    [68,{key:'rarity-68',tone:'#cd82d1',teaser:'Some riddles hide inside others.'}],
    [69,{key:'devious',tone:'#f25b73',teaser:'Every masquerade has a secret.'}]
  ]);
  const singleMedal=id=>premiumIds.has(+id)||(+id>=65&&+id<=69);
  const premiumTitles=new Set(['imperator','genera-59','atlas','sibyl','orpheus','mercury','minerva']);
  const titleIds=['archive',...Array.from(hiddenAwards.values(),a=>a.key),'secrets','orbis',...premiumTitles,...Array.from({length:18},(_,i)=>'genera-'+(41+i))];
  function clean(raw){
    const b={events:[],picks:{},dates:{},featured:[],title:'',since:'',chosenAt:''};
    if(!raw||typeof raw!=='object')return b;
    b.since=stamp(raw.since);
    b.chosenAt=stamp(raw.chosenAt);
    b.title=titleIds.includes(raw.title)?raw.title:'';
    if(Array.isArray(raw.featured))b.featured=[...new Set(raw.featured.map(String).filter(id=>id==='69'||awardKey(id)))].slice(0,5);
    for(const [k,v] of Object.entries(raw.picks||{}))if(validKey(k)&&stamp(v))b.picks[k]=v;
    for(const [id,row] of Object.entries(raw.dates||{})){
      if(!awardKey(id)||!Array.isArray(row))continue;
      const dates=[];
      const limit=singleMedal(id)?1:(globalThis.LedgerAwards?.definitions?.[+id-1]?.targets.length??5);
      for(const v of row.slice(0,limit)){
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
    if(key.startsWith('movie:')){
      const genres=globalThis.LedgerAwards.genreIds(d);
      if(genres.length)m.genreIds=genres;
      // A fresh detail response can have no genre listing. Distinguish it
      // from older cached credits that never requested or stored genres.
      else if(d.credits||d.detailsLoaded)m.genreCheckedAt=Date.now();
    }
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
    let group='Imperial',genreScope='All',lastGeneration=-1,report,dirty=false,timer,joining=-1,job,sequence=0;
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
        lastGeneration=state.generation;dirty=false;genreScope='All';group='Imperial';report=null;sequence++;
      }
      const b=book(),date=now(),day=new Date().toDateString();
      if(report&&evaluated?.data===state.data&&evaluated.account===state.account&&evaluated.day===day&&evaluated.facts===factsRevision&&
          evaluated.dates===b.dates&&evaluated.since===b.since&&!dirty&&!transition())return report;
      const accountReady=!state.account||state.cloudStatus!=='error'||state.cloudVersion!==null;
      if(!b.since&&accountReady&&!transition()&&(state.account||state.data.items.length||state.page==='profile')){
        b.since=date;dirty=true;
      }
      if(accountReady)hydrateJoin();
      const earned=Object.fromEntries(Object.entries(b.dates).map(([id,row])=>[id,row.length]));
      const meta=Object.fromEntries(state.data.items.map(t=>[t.key,getMeta(t)]));
      report=awards.evaluate(state.data,{meta,earned,forSuggestions:true,events:b.events,joinedAt:b.since||date,now:new Date()});
      // Keep Orbis and Genera out of the core achievement total.
      report.byId[60]=orbis.atlasProgress(report.countries,earned);
      report.rarities=awards.rarities(state.data,{meta,account:state.account});
      for(const a of report.rarities)report.byId[a.id]=a;
      if(!transition()){
        const log=(id,n)=>{
          if(!n)return;
          const row=b.dates[id]||(b.dates[id]=[]);
          while(row.length<n){row.push(date);dirty=true;}
        };
        for(const a of report.awards)log(a.id,a.tier);
        for(const [code,n] of Object.entries(report.countries))if(orbis.codes.includes(code))log(code,orbis.level(code,n));
        log(60,report.byId[60].tier);
        for(const a of report.completions)log(a.id,a.tier);
        for(const a of report.rarities)if(!a.private)log(a.id,1);
        if(dirty)persist();
        evaluated={data:state.data,account:state.account,day,facts:factsRevision,dates:b.dates,since:b.since};
      }
      return report;
    }
    function schedule(){
      evaluated=null;clearTimeout(timer);queueCredits();
      timer=setTimeout(()=>{
        if(transition()||evaluated?.data===state.data&&evaluated.facts===factsRevision)return;
        if(state.page==='profile'&&state.profileTab==='honores'&&group==='Orbis'&&document.querySelector('.ho-root .orbis-detail, .ho-root input:focus'))evaluate();
        else if(state.page==='profile')renderProfile();
        else if(state.data.items.length||state.data.honores)evaluate();
      },280);
    }
    function choose(change){
      if(transition()){toast('Wait for your library to finish loading.');return;}
      Object.assign(book(),change,{chosenAt:now()});commit({honorOnly:true});
    }
    const pretty=date=>new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    const mk=(text,action,cls='',attrs={})=>el('button',{type:'button',class:'ho-action '+cls,onclick:action,...attrs},text);
    const small=(...parts)=>el('p',{class:'ho-small'},parts);
    const heading=text=>el('h3',{class:'ho-heading'},text);
    const row=(...parts)=>el('div',{class:'ho-row'},parts);
    const note=(...parts)=>el('div',{class:'ho-note'},parts);
    const tierNames=['Locked','Bronze','Silver','Gold','Crimson','Tyrian','Black Onyx','Marble'];
    const finish=n=>n>3?' ho-glimmer-'+n:'';
    const name=id=>report.byId[id]?.name||orbis.title(id);
    const level=id=>+id===69?(report?.byId[id]?.tier||0):
      +id>=61&&!report?.byId[id]?.tier?0:book().dates[id]?.length||0;
    // The sprite uses warm ink for the emblem and neutral ink for its wreath.
    // Isolate the emblem with the red/blue difference so the tier stays legible.
    function enamel(id){
      const key='ho-enamel-'+id;
      if(!document.getElementById(key)){
        const ns='http://www.w3.org/2000/svg';
        const filter=document.createElementNS(ns,'filter'),matrix=document.createElementNS(ns,'feColorMatrix');
        filter.id=key;
        filter.setAttribute('color-interpolation-filters','sRGB');
        const rgb=hiddenAwards.get(+id).tone.slice(1).match(/../g).map(hex=>parseInt(hex,16)/255);
        matrix.setAttribute('values',rgb.map(c=>'0 0 0 0 '+c).join(' ')+' 2.55 0 -2.55 0 -.11');
        filter.append(matrix);
        document.getElementById('ho-rim-shine').parentNode.append(filter);
      }
      return 'url("#'+key+'")';
    }
    const medal=(id,n=level(id),locked=false)=>{
      const shape=el('span',{class:'ho-art'+finish(n)+(locked?' ho-locked':'')+(isLean()?' ho-still':''),'aria-hidden':'true'});
      if(premiumIds.has(+id))shape.classList.add('ho-premium');
      if([33,59,60].includes(+id))shape.classList.add('ho-cutout');
      if(+id>=65&&+id<=69)shape.append(globalThis.LedgerArt(+id));
      else if(+id>=61 && +id<=64){
        const index=+id-61;
        shape.append(el('span',{class:'ho-sculpture',style:{
          'background-position':(index%2*100)+'% '+(index>1?100:0)+'%'}}));
      }
      else if(orbis.codes.includes(String(id)))shape.append(orbis.icon(id,n||1));
      else if(+id===60){
        shape.classList.add('ho-atlas-art');
        shape.append(el('img',{src:'honors/atlas.webp',alt:''}));
      }
      else if(+id===33)shape.append(el('img',{src:'honors/imperator.webp',alt:''}));
      else if(+id>=34&&+id<=40){
        const idx=+id-34;
        const col=(idx%4+.5)*106.5-50,y=(Math.floor(idx/4)+.5)*106.5-50;
        const position=col/326*100+'% '+y/113*100+'%';
        shape.append(el('span',{class:'ho-secret'+(locked?'':' ho-tier-'+n),style:{'background-position':position}}),
          el('span',{class:'ho-enamel',style:{'background-position':position,filter:enamel(id)}}));
        if(!locked&&n>3){
          const ns='http://www.w3.org/2000/svg';
          const svg=document.createElementNS(ns,'svg'),rim=document.createElementNS(ns,'use');
          svg.setAttribute('viewBox','0 0 96 96');
          svg.setAttribute('class','ho-glint');
          rim.setAttribute('class','ho-rim');
          rim.setAttribute('href','#ho-rim-shine');
          svg.append(rim);
          shape.append(svg);
        }
      }else shape.append(globalThis.LedgerArt(+id,n||1));
      return shape;
    };
    // Unknown secrets never create a named locked tile or expose their rule.
    function hiddenTitle(a){
      const key=hiddenAwards.get(a?.id)?.key;
      if(!key||a.tier<(a.goldTier||1))return null;
      return [key,a.id===37?'The Exiled':a.name,true,'',a];
    }
    function titleInfo(){
      const gold=a=>a.tier>=(a.goldTier??a.targets.length);
      const arcana=report.awards.filter(a=>a.category==='Arcana');
      const {goldCountries,tier:atlasTier,target}=report.byId[60];
      return [
        ['imperator','Imperator',!!report.byId[33].tier,'Earn all '+report.byId[33].target+' required achievements.'],
        ['archive','The Living Archive',gold(report.byId[4])&&report.films>=5000,'Reach Consul Gold and rate 5,000 different films.'],
        ...[...arcana,...report.rarities].map(hiddenTitle).filter(Boolean),
        ['secrets','Keeper of Secrets',arcana.every(gold),'Reach Gold on all seven Arcana medals.'],
        ['atlas','Atlas',!!atlasTier,'Earn country medals in '+target+' countries, including a Gold in each of the six continents.'],
        ['orbis','Orbis Dominus',goldCountries>=100,'Earn 100 Gold country medals in Orbis.'],
        ...report.completions.map(a=>[a.name.toLowerCase(),a.name,!!a.tier,a.description]),
        ...report.awards.filter(a=>a.category==='Genera').map(a=>[
          'genera-'+a.id,a.title,gold(a),a.genre?'Reach Gold in '+a.genre+'.':a.description,a
        ])
      ];
    }
    const alphabetical=new Intl.Collator('en',{sensitivity:'base'}).compare;
    const sortTitle=label=>label.replace(/^(?:The|An|A) /i,'');
    function glint([id,label,,,a],still=false,previewTier){
      // A preview is local to the dialog. An equipped title always follows the earned medal.
      const rank=(a?.genreId||a?.category==='Arcana')?(previewTier??Math.max(a.goldTier,a.tier)):0;
      const tone=hiddenAwards.get(a?.id)?.tone||(!rank&&a?.color);
      return el('span',{class:'ho-title ho-'+id+(rank?' ho-rank-'+rank+finish(rank):'')+(isLean()||still?' ho-still':''),
        style:tone?{'--ho-tone':tone}:undefined},el('span',{},label));
    }
    function tabs(labels,active,change,description,cls){
      return el('div',{class:cls,role:'group','aria-label':description},labels.map(k=>
        mk(k,()=>change(k),'ho-tab',{'aria-pressed':String(k===active),'data-focus-key':cls+'-'+k})));
    }
    // Detail sheets temporarily replace the editor or picker in the same dialog.
    // Reuse the original nodes so drafts, country searches and scroll all survive.
    function returnToPanel(title,panel,focus){
      const body=document.getElementById('modal-body'),top=body.scrollTop;
      return ()=>{
        showModal(title,panel);
        focus()?.focus({preventScroll:true});
        body.scrollTop=top;
      };
    }
    function unlockedOn(id,n){
      const date=book().dates[id]?.[n-1];
      return date?small('Unlocked '+pretty(date)):null;
    }
    function titleMedal([id,,,,a]){
      if(a)return a;
      if(id==='imperator')return report.byId[33];
      if(id==='atlas')return report.byId[60];
      return report.completions.find(c=>c.name.toLowerCase()===id);
    }
    function genreGoal(a,rank){
      const films=a.genreId===37?'Westerns':a.genre.toLowerCase()+' films';
      return a.targets[rank-1]+' '+films;
    }
    function medalRule(a){
      if(a?.id===60)return 'You earned medals in '+a.target+' countries, including Gold on each inhabited continent.';
      if(a?.id===59)return 'You earned Gold in all '+a.target+' genres.';
      if(a?.id>=61&&a.id<=64)return 'You earned Gold on all '+a.target+' '+a.category+' medals.';
      return a?.description;
    }
    function hiddenTitleAction(a){
      const info=hiddenTitle(a);
      if(!info)return null;
      const [id]=info;
      return book().title===id?mk('Change title',()=>titles('Hidden')):
        mk('Wear title',()=>{choose({title:id});closeModal();},'ho-accent');
    }
    function titleDetails(info,back){
      const [id,,open,goal]=info;
      if(!open)return;
      const a=titleMedal(info),active=book().title===id;
      const rank=a?.goldTier||1;
      // Arcana and Genera unlock at Gold. Higher tiers change the glimmer.
      const arcana=a?.category==='Arcana';
      const glow=(a?.genreId||arcana)&&a.tier>rank;
      const rule=a?.genreId?'You earned Gold by watching and rating '+genreGoal(a,rank)+'.':
        arcana?'Gold · '+a.goals[rank-1]+'. '+a.description:
        a?medalRule(a):goal;
      showModal('Distinguished title',el('div',{class:'ho-dialog ho-earned-detail'},
        a?el('div',{class:'ho-focus'},medal(a.id,a.tier)):null,glint(info),
        heading('How you earned it'),el('p',{},rule),
        a?unlockedOn(a.id,rank):null,
        glow?note(heading(tierNames[a.tier]+' glimmer'),small(arcana?a.goals[a.tier-1]:genreGoal(a,a.tier)),
          unlockedOn(a.id,a.tier)):null,
        row(back?mk('Back to titles',back):mk('Change title',()=>titles(),'ho-accent'),
          active?mk('Hide title',()=>{choose({title:''});closeModal();}):
            mk('Wear title',()=>{choose({title:id});closeModal();},'ho-accent'))));
    }
    function titles(scope='All'){
      if(typeof scope!=='string')scope='All';
      const options=titleInfo().sort((a,b)=>alphabetical(sortTitle(a[1]),sortTitle(b[1])));
      const selected=options.some(([id,,open])=>open&&book().title===id);
      const category=([id,,,,a])=>hiddenAwards.has(a?.id)?'Hidden':a?'Genera':(id==='orbis'||id==='atlas')?'Orbis':
        report.completions.some(m=>m.name.toLowerCase()===id)?'Premium':'Imperial';
      const choices=options.filter(info=>scope==='All'||(scope==='Premium'?premiumTitles.has(info[0]):scope===category(info)));
      const unlocked=choices.filter(info=>info[2]),locked=choices.filter(info=>!info[2]);
      const current=unlocked.findIndex(([id])=>id===book().title);
      if(current>0)unlocked.unshift(...unlocked.splice(current,1));

      function choice(info){
        const [id,,open,goal,a]=info;
        const active=open&&book().title===id;
        let icon,caption;
        if(premiumTitles.has(id)){
          const award=titleMedal(info);
          icon=medal(award.id,1,!open);
          caption=open?award.category:goal;
        }else if(hiddenAwards.has(a?.id)){
          icon=medal(a.id,a.tier);
          caption=a.category==='Arcana'?'Arcana · '+tierNames[a.tier]:'Rarities';
        }else if(a){
          icon=medal(a.id,open?a.tier:a.goldTier,!open);
          caption=a.genre+' · '+(open?tierNames[a.tier]:a.value+' of '+a.targets[a.goldTier-1]+' to Gold');
        }else{
          caption=open?'':goal;
        }
        const indicator=el('span',{class:open?'ho-indicator':'ho-padlock','aria-hidden':'true'},open?(active?'✓':'›'):null);
        return mk([icon,el('span',{class:'ho-choice-label'},glint(info,!active),caption?small(caption):null,
          active?el('span',{class:'ho-current'},'On profile'):null),indicator],
          open?event=>{
            const button=event.currentTarget;
            titleDetails(info,returnToPanel('Distinguished titles',panel,()=>button));
          }:null,'ho-choice '+(icon?'ho-'+id:'ho-classic'),
          {'aria-pressed':open?String(active):null,disabled:!open});
      }
      function section(open){
        const items=open?unlocked:locked;
        if(!items.length)return null;
        const label=open?'Unlocked':'Locked';
        const count=items.length+(open&&locked.length?' of '+choices.length:'');
        return el('section',{class:'ho-title-group','aria-label':label+' titles'},
          el('h3',{class:'ho-heading'},label+' · '+count),items.map(choice));
      }
      const groups=['All','Premium','Genera','Imperial','Orbis'];
      if(options.some(info=>category(info)==='Hidden'))groups.push('Hidden');
      const panel=el('div',{class:'ho-dialog ho-titles'},
        tabs(groups,scope,titles,'Title categories','ho-scopes'),
        section(true),section(false),
        selected?mk('Hide title',()=>{choose({title:''});closeModal();}):null);
      showModal('Distinguished titles',panel);
    }
    // Only the current library's Persona and its private editor use this sheet.
    // Keep secret criteria out of the featured IDs and public-facing labels.
    function showcaseDetails(id,back,remove){
      const a=report.byId[id],rank=level(id);
      if(!rank)return;
      let rule=medalRule(a);
      if(a?.genreId)rule='You watched and rated '+genreGoal(a,rank)+'.';
      if(orbis.codes.includes(String(id))){
        const count=orbis.singleFilm(id)?1:orbis.thresholds(id,rank)[rank-1];
        rule='You watched and rated '+count+(count===1?' film':' films')+' from '+orbis.name(id)+'.';
      }
      const threshold=a?.genreId?null:a?.goals?.[rank-1];
      showModal(name(id),el('div',{class:'ho-dialog ho-earned-detail'},
        el('div',{class:'ho-focus'},medal(id,rank)),
        singleMedal(id)?heading('How you earned it'):heading(tierNames[rank]+(threshold?' · '+threshold:'')),
        el('p',{},rule),unlockedOn(id,rank),
        back?row(mk('Back to showcase',back,'ho-accent'),mk('Remove',remove)):
          row(mk('View medal',()=>details(id),'ho-accent'),mk('Edit showcase',()=>editor()))));
    }
    // Use display data only. Never attach the owner's detail handlers or goals.
    function visitorPreview(selected,back){
      const worn=titleInfo().find(([key,,open])=>open&&key===book().title);
      const display=selected.filter(level).slice(0,slots()).map(id=>({id:+id||id,label:name(id),rank:level(id)}));
      function inspect({id,label,rank},button){
        const secret=hiddenAwards.get(id);
        const again=returnToPanel('Visitor preview',panel,()=>button);
        showModal(label,el('div',{class:'ho-dialog ho-inspect'},
          el('div',{class:'ho-focus'},medal(id,rank)),
          secret?el('p',{},secret.teaser):null,
          mk('Back to preview',again,'ho-accent')));
      }
      const title=worn?glint(worn):null;
      const source=worn?.[4];
      const hidden=hiddenAwards.has(source?.id);
      const wornMedal=hidden?{id:source.id,label:worn[1],rank:source.tier}:null;
      const card=el('section',{class:'ho-visitor'},
        heading(state.account?.username||'Explore'),
        hidden?mk(title,e=>inspect(wornMedal,e.currentTarget),'ho-visitor-title',{'aria-label':'Inspect '+worn[1]}):title,
        display.length?el('div',{class:'ho-row'},display.map(item=>
          mk([medal(item.id,item.rank),el('span',{},item.label)],e=>inspect(item,e.currentTarget),
            'ho-visitor-medal',{'aria-label':'Inspect '+item.label}))):null);
      const panel=el('div',{class:'ho-dialog'},card,
        small(hidden||display.some(item=>hiddenAwards.has(item.id))?'Tap a hidden award for a clue. Your unlock details stay private.':
          'Only your chosen title and medals appear with your name.'),
        mk('Back to showcase',back,'ho-accent'));
      showModal('Visitor preview',panel);
    }
    function showcase(){
      const list=book().featured.filter(level).slice(0,slots());
      if(isLean()||!list.length)return null;
      return el('section',{class:'ho-show'},el('div',{class:'ho-show-head'},heading('Medal showcase'),mk('Edit',()=>editor())),
        row(list.map(id=>mk(medal(id),()=>showcaseDetails(id),'ho-badge',{'aria-label':name(id)+(singleMedal(id)?'':' · '+tierNames[level(id)])}))));
    }
    function profile(){
      evaluate();
      const options=titleInfo();
      const triple=['imperator','genera-59','atlas'].every(key=>options.some(([id,,open])=>id===key&&open));
      const info=options.find(([id,,open])=>open&&book().title===id);
      const n=info?.[4]?.tier;
      return {triple,title:info?mk(glint(info),()=>titleDetails(info),'ho-title-button',{'aria-label':'How you earned '+info[1]+(n>3?' · '+tierNames[n]+' glimmer':'')}):null,case:showcase()};
    }
    function editor(){
      const selected=book().featured.filter(level).slice(0,slots());
      const buckets=new Map();
      // Keep IDs only until a category is opened. In particular, an earned
      // country should not instantiate a map SVG on every visit to the picker.
      const candidates=Object.keys(book().dates);
      if(level(69))candidates.push('69');
      for(const id of candidates){
        if(!level(id))continue;
        const award=report.byId[id];
        const section=premiumIds.has(+id)?'Premium':orbis.codes.includes(id)?'Orbis':award?.category;
        if(!section)continue;
        if(!buckets.has(section))buckets.set(section,[]);
        buckets.get(section).push(id);
      }
      const sections=['Premium','Imperial','Genera','Cinema','Series','Discovery','Arcana','Rarities','Orbis']
        .filter(section=>buckets.has(section));
      let section=sections[0],page=0,tiles=[];
      const count=el('span',{class:'ho-edit-count','aria-live':'polite'});
      const preview=el('div',{class:'ho-selected',role:'group','aria-label':'Medals in display order'});
      const grid=el('div',{class:'ho-grid'}),pager=row();
      const field=el('input',{type:'search',placeholder:'Search countries…','aria-label':'Search countries',
        oninput:()=>{page=0;draw();}});
      const filters=tabs(sections,section,next=>{
        if(section===next)return;
        section=next;page=0;
        for(const button of filters.children)button.setAttribute('aria-pressed',String(button.textContent===next));
        draw();
      },'Medal categories','ho-scopes');
      const caption=id=>section==='Orbis'?orbis.name(id):name(id);
      function toggle(id){
        const pos=selected.indexOf(id);
        if(pos>=0)selected.splice(pos,1);
        else if(selected.length>=slots()){count.textContent='Remove a medal first.';return;}
        else selected.push(id);
        update();
      }
      // Reorder only the draft. The same Save action commits taps and swaps.
      let drag=null,skipClick=false;
      function swap(from,to,keyboard=false){
        if(from===to||to<0||to>=selected.length)return;
        [selected[from],selected[to]]=[selected[to],selected[from]];
        update(keyboard?to:-1);
        if(keyboard)count.textContent=name(selected[to])+' · Slot '+(to+1);
      }
      preview.addEventListener('keydown',event=>{
        skipClick=false;
        if(drag||event.altKey||event.metaKey||event.ctrlKey)return;
        const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
        if(!step)return;
        event.preventDefault();
        const from=selectedIndex();
        if(from>=0)swap(from,from+step,true);
      });
      preview.addEventListener('click',event=>{
        // Some touch browsers dispatch a click after the pointer is released.
        if(skipClick){
          skipClick=false;event.preventDefault();event.stopPropagation();
        }
      },true);
      preview.addEventListener('dragstart',event=>event.preventDefault());
      preview.addEventListener('pointerdown',event=>{
        if(event.button!==0||event.isPrimary===false||drag)return;
        skipClick=false;
        const badge=event.target.closest('.ho-badge');
        if(!badge||selected.length<2)return;
        const buttons=Array.from(preview.children),from=buttons.indexOf(badge);
        const centers=buttons.map(b=>b.offsetLeft+b.offsetWidth/2);
        drag={id:event.pointerId,x:event.clientX,y:event.clientY,badge,buttons,centers,from,to:from};
        if(event.isTrusted)badge.setPointerCapture(event.pointerId);
      });
      function slide(event){
        if(!drag||event.pointerId!==drag.id)return;
        const {x,y,badge,buttons,centers,from}=drag;
        const dx=event.clientX-x,dy=event.clientY-y;
        if(!drag.moving){
          if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
          skipClick=true;
          if(Math.abs(dy)>Math.abs(dx)){drag=null;return;}
          drag.moving=true;badge.classList.add('ho-dragging');
        }
        const dest=Math.min(centers.at(-1),Math.max(centers[0],centers[from]+dx));
        let to=from;
        if(Math.abs(dy)<badge.offsetHeight+12){
          centers.forEach((center,i)=>{if(Math.abs(center-dest)<Math.abs(centers[to]-dest))to=i;});
        }
        badge.style.setProperty('--ho-shift',(dest-centers[from])+'px');
        if(to===drag.to)return;
        if(drag.to!==from)buttons[drag.to].style.removeProperty('--ho-shift');
        if(to!==from)buttons[to].style.setProperty('--ho-shift',(centers[from]-centers[to])+'px');
        drag.to=to;
      }
      function finish(event){
        if(!drag||event.pointerId!==drag.id)return;
        if(event.type==='pointerup')slide(event);
        if(!drag)return;
        const {buttons,from,to,moving,badge}=drag;
        drag=null;
        if(!moving)return;
        badge.classList.remove('ho-dragging');
        for(const button of buttons)button.style.removeProperty('--ho-shift');
        if(event.type==='pointerup'&&preview.contains(badge))swap(from,to);
      }
      preview.addEventListener('pointermove',slide);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])preview.addEventListener(type,finish);
      function update(focusIndex=preview.contains(document.activeElement)?selectedIndex():-1){
        drag=null;
        count.textContent=selected.length+' of '+slots()+' selected';
        preview.replaceChildren(...selected.map((id,i)=>mk(medal(id),()=>{
          const back=returnToPanel('Medal showcase',panel,()=>preview.children[i]||preview.lastElementChild||clear);
          showcaseDetails(id,back,()=>{toggle(id);back();});
        },'ho-badge',{'aria-label':name(id)+' · Slot '+(i+1)+' · How earned','aria-keyshortcuts':'ArrowLeft ArrowRight',
           'title':'Tap for details. Drag or use the arrow keys to swap places.'})));
        if(focusIndex>=0)(preview.children[Math.min(focusIndex,selected.length-1)]||clear).focus({preventScroll:true});
        for(const {id,button,label} of tiles){
          const pos=selected.indexOf(id);
          label.textContent=(pos>=0?(pos+1)+' · ':'')+caption(id);
          button.setAttribute('aria-pressed',String(pos>=0));
        }
      }
      function selectedIndex(){return Array.from(preview.children).indexOf(document.activeElement);}
      const clear=mk('Clear',()=>{selected.length=0;update();});
      const size=12;
      const prev=mk('‹ Previous',()=>{page--;draw();},'ho-page');
      const next=mk('Next ›',()=>{page++;draw();},'ho-page');
      const status=el('span',{class:'ho-small','aria-live':'polite'});
      const sorted=new Map();
      function draw(){
        field.hidden=section!=='Orbis';
        if(!sorted.has(section))sorted.set(section,(buckets.get(section)||[]).slice().sort((a,b)=>alphabetical(caption(a),caption(b))));
        const query=field.hidden?'':field.value.trim().toLowerCase();
        const ids=sorted.get(section).filter(id=>!query||(caption(id)+' '+id+' '+name(id)).toLowerCase().includes(query));
        const pages=Math.ceil(ids.length/size);
        page=Math.min(page,Math.max(0,pages-1));
        if(pages>1){
          prev.disabled=page===0;next.disabled=page===pages-1;
          status.textContent=(page+1)+' of '+pages;
          if(!pager.childElementCount)pager.append(prev,status,next);
        }else pager.replaceChildren();
        // Keep the active grid and the scroll position intact on selection.
        tiles=ids.slice(page*size,(page+1)*size).map(id=>{
          const label=el('span',{});
          const button=mk([medal(id),label],()=>toggle(id),'ho-tile',{'data-focus-key':'show-'+id});
          return {id,button,label};
        });
        grid.replaceChildren(...(tiles.length?tiles.map(t=>t.button):[small(query?'No matching countries.':'Your first earned medal will appear here.')]));
        update();
      }
      const controls=el('div',{class:'ho-editor-controls'},
        el('div',{class:'ho-editor-actions'},clear,count,mk('Save',()=>{choose({featured:[...selected]});closeModal();},'ho-accent')),
        preview);
      const inspect=mk('Preview',()=>visitorPreview(selected,
        returnToPanel('Medal showcase',panel,()=>inspect)),'ho-accent');
      const panel=el('div',{class:'ho-dialog ho-editor'},controls,
        row(small('Drag to swap. Tap for details.'),inspect),filters,field,pager,grid);
      draw();
      showModal('Medal showcase',panel);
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
      const rows=Object.entries(book().dates).flatMap(([id,dates])=>dates.map((date,i)=>({id,date,n:i+1}))
        .filter(r=>!orbis.singleFilm(id)||r.n>=3||r.date!==dates[2])).filter(r=>level(r.id)&&(report.byId[r.id]||orbis.codes.includes(r.id)));
      rows.sort((a,b)=>b.date.localeCompare(a.date)||(+b.id===33)-(+a.id===33)||b.n-a.n);
      showModal('Achievement history',el('div',{class:'ho-dialog'},rows.length?rows.map(({id,date,n})=>
        mk([medal(id,n),el('span',{},name(id),small(singleMedal(id)?'Unlocked':tierNames[n])),el('time',{},pretty(date))],()=>details(id),'ho-history')):small('Your medal unlocks and dates will appear here.')));
    }

    function awardLabel(category){
      return el('p',{class:'ho-premium-label'},'Premium award · '+category);
    }
    function renderCompletion(root,a){
      const {tier,id}=a;
      root.append(mk([medal(id,1,!tier),el('div',{},heading(a.name),
        small(tier?'Unlocked '+pretty(book().dates[id][0]):a.progress),tier?null:bar(a))],
        ()=>details(id),'ho-apex'+(tier&&!isLean()?'':' ho-compact'),{'data-award-id':id}));
    }
    function completionDetails(a){
      const key=a.name.toLowerCase(), info=titleInfo().find(([id])=>id===key);
      const members=report.awards.filter(m=>m.category===a.category);
      const unlocked=!!a.tier;
      showModal(a.name,el('div',{class:'ho-dialog'},awardLabel(a.category),
        el('div',{class:'ho-focus'},medal(a.id,1)),glint(info),
        unlocked?small('Unlocked '+pretty(book().dates[a.id][0])):[el('p',{},a.description),small(a.progress),bar(a)],
        unlocked?row(feature(a.id,a.tier),book().title===key?mk('Distinguished titles',()=>titles('Premium')):
          mk('Wear title',()=>{choose({title:key});closeModal();},'ho-accent')):null,
        el('div',{class:'ho-steps ho-checklist'},members.map(m=>{
          const hidden=m.category==='Arcana'&&!m.tier;
          return mk([el('span',{},hidden?'Secret '+(m.id-33):m.name),
            el('span',{},hidden?'Hint ›':tierNames[m.tier]+' ›')],()=>details(m.id),
            'ho-pair'+(m.tier>=m.goldTier?' ho-complete':''));
        }))));
    }
    function renderGenera(root){
      const apex=report.byId[59];
      const members=report.awards.filter(a=>a.genreId).sort((a,b)=>alphabetical(a.genre,b.genre));
      root.append(mk([medal(apex.id,1,!apex.tier),el('div',{},heading(apex.name),
        small(apex.tier?'Gold in all '+apex.target+' genres':report.goldGenres+' of '+apex.target+' genres at Gold'),
        !apex.tier?bar(apex):null)],()=>details(apex.id),'ho-apex'+(apex.tier&&!isLean()?'':' ho-compact'),{'data-award-id':apex.id}),
        tabs(['All','Earned','In progress'],genreScope,k=>{genreScope=k;renderProfile();},'Filter genres','ho-scopes'));
      const visible=members.filter(a=>genreScope==='All'||(genreScope==='Earned'?a.tier>0:a.value>0&&a.tier<a.goldTier));
      if(!visible.length){
        root.append(small(genreScope==='Earned'?'Watch and rate two films in a genre to earn Bronze.':
          apex.tier?'You’ve earned Gold in every genre.':'Genres you’ve started will appear here.'));
        return;
      }
      root.append(el('div',{class:'ho-grid ho-genre-grid'},visible.map(a=>{
        const max=a.tier>=a.goldTier;
        return mk([medal(a.id,a.tier||1,!a.tier),el('span',{},a.genre),small(a.name),
          small(max?tierNames[a.tier]:a.progress),!max?bar(a):null],()=>details(a.id),
          'ho-tile ho-genre'+finish(a.tier)+(a.tier?' ho-earned':''),{'data-genre-id':a.genreId,'data-award-id':a.id,
          'aria-label':a.genre+' · '+a.name+' · '+tierNames[a.tier]+(max?'':' · '+a.progress)});
      })));
    }
    function genreDetails(a,graphic){
      const info=titleInfo().find(([id])=>id==='genera-'+a.id);
      const [id,,open]=info,capstone=!a.genreId;
      const films=capstone?[]:state.data.items.filter(t=>t.type==='movie'&&t.status==='watched'&&
        t.rating!=null&&awards.genreIds(t,getMeta(t)).includes(a.genreId));
      const gold=a.targets[(a.goldTier??1)-1],left=gold-a.value;
      const western=a.genreId===37;
      const next=western?(left===1?'Western':'Westerns'):(left===1?'film':'films')+' in '+a.genre;
      const message=el('div',{'aria-live':'polite'});
      function preview(rank){
        const caption=capstone?(open?'Title unlocked':'Earn Gold in all '+gold+' genres'):
          !open?'Watch and rate '+left+' more '+next+' to wear this title':
          rank!==a.tier?tierNames[rank]+' preview · '+tierNames[a.tier]+' earned':
          tierNames[rank]+' glimmer unlocked';
        message.replaceChildren(small(caption),glint(info,false,rank));
      }
      preview(a.tier||1);
      const change=tierPicker(a,graphic,preview);
      showModal(a.name,el('div',{class:'ho-dialog ho-genre-detail'},capstone?awardLabel(a.category):null,graphic,change,message,
        !open?[small(a.value+' of '+gold+(capstone?' genres at Gold':' to Gold')),
          bar({percent:a.value/gold*100})]:null,
        capstone?(open?small('Unlocked '+pretty(book().dates[a.id][0])):null):tierRows(a.id,a.goals),
        row(feature(a.id,a.tier),open?book().title===id?mk('Distinguished titles',()=>titles('Genera')):
          mk('Wear title',()=>{choose({title:id});closeModal();},'ho-accent'):null),
        !capstone?row(films.length?mk('View films ('+films.length+')',()=>openStatTitles(a.genre,films)):null,
          mk(western?'Find Westerns':'Find films',()=>suggest(a.id),'ho-accent')):
          mk('View all medals',()=>{genreScope='All';group='Genera';state.profileTab='honores';closeModal();renderProfile();})));
    }
    function viewMap(){
      group='Orbis';
      state.profileTab='honores';
      closeModal();
      renderProfile();
      requestAnimationFrame(()=>document.querySelector('.ho-root .orbis-summary')?.scrollIntoView({block:'start'}));
    }
    const countryProgress=(n,target)=>n>target?n+' countries':n+' of '+target+' countries';
    function renderAtlas(root){
      const {tier,gold,countries,target,regions}=report.byId[60];
      root.append(mk([medal(60,1,!tier),el('div',{},heading('Atlas'),
        small(gold+' of '+regions.length+' continents at Gold · '+countryProgress(countries,target)))],
        ()=>details(60),'ho-apex'+(tier&&!isLean()?'':' ho-compact'),{'data-award-id':'60'}),
        mk('View world map ↗',viewMap,'ho-accent ho-map-link'));
    }
    function atlasDetails(){
      const {tier,gold,countries,target,regions}=report.byId[60];
      const info=titleInfo().find(([id])=>id==='atlas');
      const wear=book().title==='atlas';
      showModal('Atlas',el('div',{class:'ho-dialog'},awardLabel('Orbis'),
        el('div',{class:'ho-focus'},medal(60,1,!tier)),
        tier?[glint(info),small('Unlocked '+pretty(book().dates[60][0]))]:null,
        el('p',{},'Earn a medal in '+target+' countries and at least one Gold country medal on each inhabited continent.'),
        small(countryProgress(countries,target)+' · '+gold+' of '+regions.length+' continents at Gold'),
        el('div',{class:'ho-steps'},regions.map(r=>
          mk([el('span',{},r.name),el('span',{class:'orbis-t'+r.rank},tierNames[r.rank]+' ›')],
            ()=>regionMedals(r),'ho-pair'))),
        row(feature(60,tier),tier?wear?mk('Distinguished titles',()=>titles('Orbis')):
          mk('Wear title',()=>{choose({title:'atlas'});closeModal();},'ho-accent'):null),
        mk('View world map ↗',viewMap,'ho-accent')));
    }
    function regionMedals(region){
      const codes=region.codes.slice().sort((a,b)=>level(b)-level(a)||alphabetical(orbis.name(a),orbis.name(b)));
      showModal(region.name,el('div',{class:'ho-dialog'},
        mk('‹ Atlas',atlasDetails,'ho-accent'),small('Earn Gold in any one of these countries.'),
        el('div',{class:'ho-steps'},codes.map(code=>{
          const rank=level(code),count=report.countries[code]||0;
          return mk([el('span',{},orbis.name(code)),el('span',{class:'orbis-t'+rank},
            rank>=3?tierNames[rank]+' ›':count+' / '+(orbis.singleFilm(code)?1:orbis.thresholds(code)[2])+' ›')],()=>details(code,region),'ho-pair');
        }))));
    }
    function details(id,region=null){
      if(+id>=65&&+id<=69){
        const bonus=report.byId[id];
        if(!bonus)return;
        showModal(bonus.name,el('div',{class:'ho-dialog'},
          el('div',{class:'ho-focus'},medal(id,1)),el('p',{},bonus.description),
          unlockedOn(id,1),glint(hiddenTitle(bonus)),
          small('Your profile shows the award without the unlock rule.'),
          row(feature(id,1),hiddenTitleAction(bonus))));
        return;
      }
      if(+id===60)return atlasDetails();
      if(+id>=61&&+id<=64)return completionDetails(report.byId[id]);
      if(orbis.codes.includes(String(id))){
        const n=level(id),count=report.countries[id]||0;
        showModal(name(id),el('div',{class:'ho-dialog'},region?mk('‹ '+region.name,()=>regionMedals(region),'ho-accent'):null,medal(id,n,!n),
          small(n?tierNames[n]+' · '+pretty(book().dates[id][n-1]):'Orbis'),
          el('p',{},count+' rated '+(count===1?'film':'films')+' from '+orbis.name(id)),
          orbis.singleFilm(id)?small('One rated film earns Gold.'):tierRows(id,orbis.thresholds(id,n).map(c=>c+(c===1?' film':' films'))),
          row(feature(id,n),mk('Find films',()=>suggest(6,id))),count?mk('View films',()=>viewCountry(id)):null));
        return;
      }
      const a=report.byId[id];
      if(!a)return;
      const unknown=a.category==='Arcana'&&!a.tier;
      const picture=medal(id,a.tier||1,unknown);
      const tiered=!unknown&&a.goals.length>1;
      const unlocked=a.tier===a.goals.length;
      const graphic=el('div',{class:'ho-focus'+(+id===33?' ho-final':'')},picture);
      const canFind=!([28,32,33].includes(+id));
      let next=null;
      if(canFind){
        const label=+id===27?'Surprise me':(+id===11||+id===12)?'Choose a film':(+id>=13&&+id<=24||+id===38||+id===39)?'Explore series':'Find films';
        next=mk(label,()=>suggest(+id),'ho-accent');
      }
      if(a.category==='Genera')return genreDetails(a,graphic);
      const change=tiered?tierPicker(a,graphic):null;
      showModal(unknown?'Secret medal':a.name,
        el('div',{class:'ho-dialog'},+id===33?awardLabel(a.category):null,graphic,change,
          unknown?heading('Hint'):null,el('p',{},unknown?a.hint:a.description),
          unknown&&a.value>0?[small(a.progress+' to Bronze'),bar(a)]:null,
          !unlocked&&!unknown?[small(a.progress+(tiered?' to '+tierNames[a.tier+1]:'')),bar(a)]:null,
          tiered?tierRows(id,a.goals):a.tier?small('Unlocked '+pretty(book().dates[id][0])):null,
          +id===33?requirements():null,
          row(feature(id,a.tier),next),
          +id===33?mk('Distinguished titles',titles):hiddenTitleAction(a)));
    }
    function requirements(){
      return el('div',{class:'ho-steps'},['Arcana','Cinema','Discovery','Imperial','Series'].map(category=>{
        const group=report.awards.filter(a=>a.category===category&&a.id!==33);
        const left=group.find(a=>a.tier<a.goldTier);
        return mk([el('span',{},category),el('span',{},group.reduce((acc,a)=>acc+Math.min(a.tier,a.goldTier),0)+' / '+group.reduce((acc,a)=>acc+a.goldTier,0)+(left?' ›':''))],
          ()=>left&&details(left.id),'ho-pair',{disabled:!left});
      }));
    }
    function tierPicker(a,graphic,onPreview){
      const count=a.goals.length;
      if(count<2)return null;
      return el('div',{class:'ho-tiers'+(count>3?' ho-extra-tiers':'')+(count>5?' ho-many-tiers':''),
        role:'group','aria-label':'Preview a medal tier'},
        tierNames.slice(1,1+count).map((text,i)=>mk(text,e=>{
          graphic.replaceChildren(medal(a.id,i+1));
          onPreview?.(i+1);
          for(const b of e.currentTarget.parentNode.children)b.setAttribute('aria-pressed',String(b===e.currentTarget));
        },'ho-tab',{'aria-pressed':String(i+1===(a.tier||1))})));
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
    // Use the same queue for a manual check and automatic backfill. Only public
    // catalogue facts are cached. The current library owns its dates and ratings.
    const eligible=t=>t.type==='movie'?t.rating!=null&&t.status==='watched':t.television?.tracking||t.status==='watched';
    const needsOrigin=t=>t.type==='movie'&&!/^[A-Z]{2}$/.test(t.countries?.[0]||'');
    const needsEntry=(t,m)=>!m.checked||(t.type==='tv'?Date.now()-m.checked>14*86400000:
      !Number.isInteger(m.voteCount)||needsOrigin(t)&&!m.countries?.length||
      (!m.genreCheckedAt||Date.now()-m.genreCheckedAt>=86400000)&&!awards.genreIds(t,m).length);
    function pending(t){
      if(!eligible(t))return false;
      const m=getMeta(t);
      return needsOrigin(t)||needsEntry(t,m)||!!m.collectionId&&!m.collectionParts;
    }
    let wake, wakeAt=0, pausedAt=-1, backoff=0, failures=0;
    const configured=()=>cloud.configured?.()!==false;
    const awake=()=>!document.hidden&&navigator.onLine&&configured()&&pausedAt!==state.generation;
    const available=()=>!transition()&&!state.syncing&&api.canCheckCredits?.()!==false&&
      !(state.account&&['offline','error'].includes(state.cloudStatus));
    const due=t=>index.get(t.key)?.retryAfter||0;
    function queueCredits(delay=1800){
      if(!dbReady||job||!state.data.items.length||!awake())return;
      const when=Math.max(Date.now()+delay,backoff);
      if(wake&&wakeAt<=when)return;
      clearTimeout(wake);
      wakeAt=when;
      wake=setTimeout(()=>{wake=null;void checkCredits();},when-Date.now());
    }
    function resume(){
      clearTimeout(wake);wake=null;
      if(!job&&inHonores()&&!document.hidden)refreshMedals();
      queueCredits();
    }
    window.addEventListener?.('online',resume);
    window.addEventListener?.('offline',resume);
    window.addEventListener?.('pageshow',resume);
    document.addEventListener?.('visibilitychange',resume);
    loadIndex().then(()=>{dbReady=true;schedule();});

    const inHonores=()=>state.page==='profile'&&state.profileTab==='honores';
    function refreshMedals(){
      if(inHonores()&&!document.hidden&&!transition()&&!document.querySelector('.ho-root .orbis-detail, .ho-root input:focus'))renderProfile();
    }
    function creditInfo(){
      if(!dbReady||!configured())return null;
      if(job?.gen===state.generation)return note(
        el('p',{class:'ho-small ho-credit-count'},'Checking credits · '+job.done+' / '+job.total),
        mk('Stop',()=>{pausedAt=state.generation;}));
      const left=state.data.items.filter(pending);
      if(!left.length)return null;
      if(!navigator.onLine)return note(small('Credit checks resume when you’re online.'));
      const text=pausedAt===state.generation?'Credit checks paused.':
        left.every(t=>due(t)>Date.now())?'Some details are unavailable. We’ll retry automatically.':
        'Credits update automatically · '+left.length+' left';
      return note(small(text),mk('Check credits',()=>{
        pausedAt=-1;
        void checkCredits(true);
      },'ho-accent'));
    }
    async function checkCredits(manual=false){
      if(job||!awake())return;
      if(!manual&&backoff>Date.now()){queueCredits();return;}
      if(transition()||state.syncing){queueCredits(5000);return;}
      const list=state.data.items.filter(pending);
      if(!list.length)return;
      if(!available()){queueCredits(5000);return;}
      const ready=manual?list:list.filter(t=>due(t)<=Date.now());
      if(!ready.length){
        queueCredits(Math.max(1800,list.reduce((next,t)=>Math.min(next,due(t)),Infinity)-Date.now()));
        return;
      }
      if(lastGeneration!==state.generation)evaluate();
      const task=job={gen:state.generation,total:ready.length,done:0};
      const sameLibrary=()=>job===task&&task.gen===state.generation&&!transition()&&!task.cleared;
      const collections=new Map(), repairs=new Map();
      // Re-read the active snapshot, including edits merged while a request
      // was in flight. Never restore a removed movie or replace its rating.
      function saveBatch(){
        if(!sameLibrary())return;
        for(const t of state.data.items){
          const codes=repairs.get(t.key);
          if(codes&&needsOrigin(t)&&eligible(t)){
            t.countries=codes;
            dirty=true;
          }
        }
        repairs.clear();
        evaluate();
      }
      refreshMedals();
      try{
        for(const {key} of ready){
          if(!sameLibrary()||!awake()||!available())break;
          const t=findItem(key);
          if(!t||!pending(t))continue;
          try{
            let m=getMeta(t);
            if(needsEntry(t,m)){
              const data=await api.entry(t);
              if(!sameLibrary())break;
              remember(key,data);
              api.releaseFromCredits?.(t,data);
              m=getMeta(t);
            }
            if(needsOrigin(t)&&m.countries?.length)repairs.set(key,[...m.countries]);
            if(m.collectionId&&!m.collectionParts){
              const id=m.collectionId;
              if(!collections.has(id)){
                if(!awake()||!available())break;
                const data=await cachedTMDB('/collection/'+id);
                if(!sameLibrary())break;
                if(!Array.isArray(data?.parts))throw Error('Collection unavailable');
                collections.set(id,parts(data));
              }
              store(key,{...index.get(key),collectionParts:collections.get(id)});
            }
            // A successful reply can still lack an origin, genre or vote count.
            // Avoid requesting that title again on every rating or app launch.
            if(needsEntry(t,m))store(key,{...index.get(key),retryAfter:Date.now()+86400000});
            failures=0;
          }catch(error){
            if(!sameLibrary())break;
            const limited=/429|too many requests/i.test(error?.message);
            const delay=Math.min(900000,60000*2**Math.min(4,failures++));
            store(key,{...index.get(key),retryAfter:Date.now()+delay});
            if(limited||failures>=3){backoff=Date.now()+delay;break;}
          }
          task.done++;
          if(task.done%25===0){saveBatch();refreshMedals();}
          else if(inHonores()){
            const count=document.querySelector('.ho-credit-count');
            if(count)count.textContent='Checking credits · '+task.done+' / '+task.total;
          }
          if(task.done<task.total)await new Promise(r=>setTimeout(r,550));
        }
      }finally{
        const current=sameLibrary();
        if(current)saveBatch();
        job=null;
        if(current){refreshMedals();api.creditsFinished?.();}
        // Include new ratings, retries and library switches that arrived mid-run.
        queueCredits();
      }
    }
    const parts=data=>(data?.parts||[]).filter(p=>p.release_date&&p.release_date<=now().slice(0,10)&&!p.adult).map(p=>Number(p.id||p.tmdbId)).filter(n=>n>0);
    function collection(key,data){
      const meta=index.get(key);
      if(meta&&data?.parts){store(key,{...meta,collectionParts:parts(data)});schedule();}
    }
    // Derive preferences on the device, scoped to this dialog and the active library.
    // Shrink small samples toward neutral so one rating cannot dominate the page.
    function affinity(watched){
      const stats=new Map(),average=watched.reduce((sum,t)=>sum+t.rating,0)/(watched.length||1);
      function signals(t){
        const m=getMeta(t),tags=awards.genreIds(t,m).map(n=>['genre:'+n,1]);
        if(t.year)tags.push(['decade:'+Math.floor(t.year/10),.45]);
        if(t.language)tags.push(['language:'+t.language,.35]);
        if(m.countries?.[0])tags.push(['origin:'+m.countries[0],.3]);
        const director=m.directors?.[0]?.name||t.directors?.[0];
        if(director)tags.push(['director:'+director,1.2]);
        for(const actor of (m.cast||t.actors||[]).slice(0,5))tags.push(['actor:'+(actor.name||actor),.4]);
        return tags;
      }
      for(const t of watched){
        for(const [tag] of signals(t)){
          const row=stats.get(tag)||{value:0,n:0};
          row.value+=t.rating-.7*average-1.8;
          row.n++;stats.set(tag,row);
        }
      }
      return t=>signals(t).reduce((sum,[tag,w])=>{
        const row=stats.get(tag);
        return row?sum+w*row.value/(row.n+2):sum;
      },0);
    }
    function pickLink(t,valid){
      const key=t.key;
      const cache=()=>{if(!state.runtimeCache.get(key)?.detailsLoaded)state.runtimeCache.set(key,t);};
      const info=[t.year,t.genres?.slice(0,2).join(' · '),t.runtime?t.runtime+' min':''];
      const link=mk(el('span',{},t.title,small(info.filter(Boolean).join(' · '))),()=>{
        if(!valid())return;
        cache();void openDetails(key);
      },'ho-pick',{'aria-label':'Details for '+t.title+(t.year?' ('+t.year+')':'')});
      const saved=findItem(key);
      const status=item=>el('span',{class:'ho-pick-status',role:'status'},'✓ '+api.statuses[item.status]);
      const action=saved?status(saved):mk('Add to watchlist',()=>{
        if(!valid()||!action.isConnected)return;
        const focused=document.activeElement===action;
        if(!findItem(key)){cache();api.addResult(key);}
        const item=findItem(key);
        if(!item||!valid())return;
        // Preserve the tap area, even when the label wraps at large text sizes.
        const next=status(item);
        next.style.minHeight=action.offsetHeight+'px';
        action.replaceWith(next);
        if(focused)link.focus({preventScroll:true});
      },'ho-pick-save ho-accent',{'aria-label':'Add '+t.title+' to watchlist'});
      const poster=t.posterPath?el('img',{alt:'',loading:'lazy',src:'https://image.tmdb.org/t/p/w185'+t.posterPath}):null;
      return el('div',{class:'ho-pick-row'},poster,el('div',{class:'ho-pick-info'},link,action));
    }
    function suggest(id,country='',turn=0){
      if(id===27){closeModal();surprise();return;}
      const tv=(id>=13&&id<=24)||id===38||id===39;
      const media=tv?'tv':'movie';
      const label=country?orbis.name(country):id>=34&&id<=40&&!level(id)?'Arcana':name(id);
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
      const today=now().slice(0,10),rewatch=[11,12,23,24,39].includes(id);
      const prior=new Map(pool.map(t=>[t.key,t])),taste=affinity(watched);
      const target=report.byId[id],tier=Math.min(target?.tier||0,4);
      const tags=t=>awards.genreIds(t,getMeta(t));
      const origin=t=>getMeta(t).countries?.[0];
      const director=t=>getMeta(t).directors?.[0]?.name||t.directors?.[0];
      const directors=new Set(watched.map(director).filter(Boolean));
      const represented=new Set(id===40?watched.filter(t=>awards.classify(t,getMeta(t)).surreal).map(origin).filter(Boolean):[]);
      const voteCounts=new Map(),partners=new Set();
      const params={include_adult:false,page:turn%15+1,sort_by:'popularity.desc'};
      let personName='',empty='No matching titles here. Try another selection.';
      const chooseGap=(keys,values,minimum)=>{
        const m=counted(values),n=k=>m.get(k)||0;
        const gaps=keys.filter(k=>n(k)<minimum).sort((a,b)=>n(b)-n(a));
        return cycle(gaps.length?gaps:keys);
      };
      const pick=async()=>{
        if([11,12].includes(id))return watched;
        if([23,24,39].includes(id))return pool.filter(t=>t.status==='watched'||t.television?.tracking);
        if(id===10){
          const completed=new Set(watched.map(t=>t.tmdbId));
          const sets=watched.map(t=>getMeta(t).collectionParts||[]).filter(parts=>parts.length>=3);
          const gaps=sets.map(parts=>parts.filter(n=>!completed.has(n))).sort((a,b)=>a.length-b.length);
          const parts=[...new Set(gaps.flat())];
          if(!parts.length){empty='No unfinished collections found. Start a collection with at least three released films.';return [];}
          const n=cycle(parts),saved=prior.get('movie:'+n);
          if(saved)return [saved];
          const d=await cachedTMDB('/movie/'+n,{append_to_response:'credits'});
          return d?.adult||Number(d?.id)!==n?[]:[api.normalizeTitle(d,'movie')].filter(Boolean);
        }
        if(id===36){
          // A fixed trio cannot take a viewer to four or five namesakes.
          const counts=counted(watched.map(t=>t.title.toLowerCase()));
          const repeats=[...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]).map(([title])=>title);
          const query=cycle([...new Set([...repeats.slice(0,3),'alone','home','the return','the gift'])]);
          const result=await cachedTMDB('/search/movie',{query,include_adult:false,page:1});
          return normalizeResults(result,'movie').filter(t=>t.title.toLowerCase()===query);
        }
        const list={25:cat.obscura,26:cat.remakes.flat(),34:cat.silent,40:cat.surreal}[id];
        if(list){
          const has=([title,year])=>watched.some(t=>t.title.toLowerCase()===title.toLowerCase()&&t.year===year);
          if(id===26)for(const [a,b] of cat.remakes){
            if(has(a)!==has(b))partners.add(has(a)?b:a);
          }
          const choices=list.filter(t=>!has(t)).sort((a,b)=>Number(partners.has(b))-Number(partners.has(a)));
          if(!choices.length)return [];
          const queries=Array.from({length:Math.min(3,choices.length)},(_,i)=>choices[(turn*3+i)%choices.length]);
          const picks=await Promise.allSettled(queries.map(search));
          if(picks.every(r=>r.status==='rejected'))throw picks[0].reason;
          return picks.map(r=>r.value).filter(Boolean);
        }
        if(target?.genreId)params.with_genres=String(target.genreId);
        if(country)params.with_origin_country=country;
        else if(id===6){
          const codes=orbis.codes.filter(c=>!report.countries[c]&&orbis.thresholds(c)[0]>=3);
          if(codes.length){params.with_origin_country=cycle(codes);params.page=1;}
        }
        if(id===5){
          const d=chooseGap(Array.from({length:12},(_,i)=>1910+i*10),watched.map(t=>Math.floor(t.year/10)*10),[3,5,10,15,25][tier]);
          params['primary_release_date.gte']=d+'-01-01';params['primary_release_date.lte']=(d+9)+'-12-31';params.page=1+Math.floor(turn/12);
        }
        if(id===7){
          const genres=awards.definitions.filter(d=>d.genreId).map(d=>d.genreId);
          params.with_genres=String(chooseGap(genres,watched.flatMap(tags),[10,15,25,35,50][tier]));
          params.page=1;
        }
        if(id===8||id===9||id===31){
          const names=counted(watched.flatMap(t=>id===8?[director(t)].filter(Boolean):
            getMeta(t).cast?.map(x=>x.name)||t.actors||[]));
          const n=cycle(id===31?report.geminiActors:[...names].sort((a,b)=>b[1]-a[1]).map(p=>p[0]));
          if(n){
            personName=n.toLowerCase();
            return api.person(n,id===8?'Directing':'Acting');
          }
          if(id===31){empty='Finish another series to find films with new lead actors.';return [];}
        }
        if(id===35)params['with_runtime.gte']=240;
        if(id===37)params['vote_count.lte']=999;
        if(id===38||id===21||id===20)params['first_air_date.lte']='2010-12-31';
        const data=await api.discover(media,params);
        for(const r of data.results||data)if(r&&Number.isInteger(r.vote_count))voteCounts.set(Number(r.id),r.vote_count);
        return normalizeResults(data,media);
      };
      // Validate against the same fields used for medals. Look up missing details
      // only for shortlisted candidates and stop as soon as six are ready.
      const needsOrigin=id===6||id===40;
      const confirm=async t=>{
        let votes=voteCounts.get(t.tmdbId)??getMeta(t).voteCount;
        const needDetails=needsOrigin&&!origin(t)||id===1&&!director(t)||id===35&&!t.runtime||
          id===37&&votes==null||personName||params.with_genres&&!tags(t).length;
        if(needDetails){
          const details=await api.entry(t);
          if(!details||details.adult)return null;
          const detailed=api.normalizeTitle(details,media);
          if(!detailed||detailed.key!==t.key)return null;
          t=detailed;
          votes=details.vote_count??votes;
          if(personName){
            if(id===8){
              if(t.directors?.[0]?.toLowerCase()!==personName)return null;
            }else if(!details.credits?.cast?.slice(0,40).some((c,i)=>(id!==31||(c.order??i)<5)&&
                c.name?.toLowerCase()===personName&&!/archiv(?:e|al) (?:footage|audio|voice|material|recording)/i.test(c.character||'')))return null;
          }
          if(t.releaseDate>today||t.year>+today.slice(0,4))return null;
        }
        if(params.with_genres&&!tags(t).includes(Number(params.with_genres)))return null;
        if(id===1&&(!director(t)||directors.has(director(t))))return null;
        if(needsOrigin&&!origin(t)||params.with_origin_country&&origin(t)!==params.with_origin_country)return null;
        if(id===6&&!country&&report.countries[origin(t)]||id===40&&represented.has(origin(t)))return null;
        if(id===35&&!(t.runtime>=240)||id===37&&!(Number.isInteger(votes)&&votes>=0&&votes<1000))return null;
        return t;
      };
      pick().then(async results=>{
        if(!valid())return;
        const seen=new Set();
        const fresh=results.filter(t=>t&&t.type===media&&!seen.has(t.key)&&seen.add(t.key)&&
          (rewatch||prior.get(t.key)?.status!=='watched'&&(!t.releaseDate||t.releaseDate<=today)&&(!t.year||t.year<=+today.slice(0,4)))&&
          (id!==5||t.year>=+params['primary_release_date.gte'].slice(0,4)&&t.year<=+params['primary_release_date.lte'].slice(0,4)));
        let picks=[];
        if(rewatch){
          if(fresh.length)fresh.push(...fresh.splice(0,turn*4%fresh.length));
          picks=fresh.slice(0,6);
        }else{
          const weight=t=>taste(t)+(prior.get(t.key)?.status==='watchlist'?1:0)+
            (partners.size&&[...partners].some(([title,y])=>title.toLowerCase()===t.title.toLowerCase()&&y===t.year)?100:0);
          const sorted=fresh.map(t=>({t,score:weight(t)})).sort((a,b)=>b.score-a.score).map(r=>r.t);
          let failures=0;
          for(let i=0;i<Math.min(sorted.length,12)&&picks.length<6&&valid();i+=3){
            const batch=await Promise.allSettled(sorted.slice(i,i+3).map(confirm));
            if(!valid())return;
            for(const r of batch){
              if(r.status==='rejected')failures++;
              else if(r.value)picks.push(r.value);
            }
          }
          if(!picks.length&&failures)throw Error('Unavailable title details');
          picks.sort((a,b)=>weight(b)-weight(a));
        }
        root.replaceChildren(small(country?'Films from '+label:report.byId[id].hint||report.byId[id].description),
          ...(picks.length?picks.slice(0,6).map(t=>pickLink(t,valid)):[small(empty)]),
          row(mk('Another choice',()=>suggest(id,country,turn+1),'ho-accent'),mk('Inquire',()=>{closeModal();api.inquire(media);})));
      }).catch(()=>{if(valid())root.replaceChildren(small('Couldn’t load suggestions. Check your connection and try again.'),mk('Retry',()=>suggest(id,country,turn)));});
    }
    function render(){
      const tabs=['Cinema','Imperial','Series','Arcana','Discovery','Genera','Orbis'];
      const root=el('div',{class:'ho-root'+(isLean()?' ho-lean':'')},
        el('div',{class:'ho-tabs',role:'group','aria-label':'Honores categories'},tabs.map(k=>
          mk(k,()=>{group=k;renderProfile();},'ho-tab',{'aria-pressed':String(k===group),'data-focus-key':'ho-group-'+k}))),
        row(mk('History',history),mk('Showcase',editor),mk('Titles',titles)));
      const pending=creditInfo();
      if(group==='Genera')renderGenera(root);
      else if(group==='Orbis'){
        renderAtlas(root);
        const world=orbis.render({counts:report.countries,find:code=>suggest(6,code),view:viewCountry,lean:isLean(),featureButton:feature,dates:book().dates});
        if(pending)root.append(pending);
        root.append(world);
      }else{
        const members=report.awards.filter(a=>a.category===group&&a.id!==33);
        const imperial=group==='Imperial';
        if(imperial){
          const apex=report.byId[33];
          root.append(mk([medal(33,1,!apex.tier),heading('Imperator'),
            small(apex.tier?'Unlocked '+pretty(book().dates[33][0]):report.total+' of '+apex.target+' required achievements'),
            apex.tier?null:bar(apex)],()=>details(33),'ho-apex',{'data-award-id':33}));
        }else renderCompletion(root,report.completions.find(a=>a.category===group));
        root.append(el('div',{class:'ho-grid'},members.map(a=>{
          const secret=group==='Arcana'&&!a.tier;
          const max=a.tier===a.goals.length;
          return mk([medal(a.id,a.tier||1,!a.tier),el('span',{},secret?hiddenAwards.get(a.id).clue:a.name),
            small(secret?'Hint ›':max?tierNames[a.tier]:(group==='Arcana'?tierNames[a.tier]+' · ':'')+a.progress),!secret&&!max?bar(a):null],
            ()=>details(a.id),'ho-tile'+finish(a.tier)+(a.tier?' ho-earned':''),{'data-award-id':a.id,'aria-label':secret?hiddenAwards.get(a.id).clue+' · Secret medal hint':a.name+' · '+tierNames[a.tier]+(max?'':' · '+a.progress)});
        })));
      }
      if(group==='Arcana'&&report.rarities.length){
        root.append(heading('Rarities'),small('Bonus discoveries · Separate from Imperator'),
          el('div',{class:'ho-grid'},report.rarities.map(a=>
            mk([medal(a.id,1),el('span',{},a.name)],
              ()=>details(a.id),'ho-tile ho-earned',{'data-award-id':a.id}))));
      }
      if(pending&&group!=='Orbis')root.append(pending);
      root.append(mk('How medals work',()=>showModal('How medals work',el('div',{class:'ho-dialog'},
        heading('Your archive'),small('Rate a film to add it to Watched. Every score counts, including 0%. Previously rated films count once. Your episodes and series ratings stay separate.'),
        heading('Your history'),small('Unlock dates start when Film Ledger first recognizes a goal. Bulk updates and imports don’t add active days or rewatch credit.'),
        heading('An encore'),small('Log a rewatch after you finish. Each film or episode can earn one rewatch per day. Wait ten minutes between different rewatches.'),
        heading('Premium awards'),small('Each of the seven tabs has a completion medal and a title. Earn Gold on every medal in Arcana, Cinema, Discovery or Series to complete that tab. Tap the medal at the top to see what’s left.'),
        heading('Arcana'),small('Unlock each secret at Bronze, then keep going for Silver and Gold. Each tier has its own unlock date. Showcase any earned tier. Gold unlocks the title. Rarities grant a title as soon as you earn them. Visitors see no unlock details.'),
        heading('Genera'),small('Each watched and rated film in your archive counts once for every genre it belongs to. Bronze takes 2 films, Silver takes 5 and Gold takes 15. Gold unlocks a title. Earn all 18 Gold medals for Caesar.'),
        heading('Atlas'),small('Earn 30 country medals, with at least one Gold medal on each of the six inhabited continents.'),
        heading('The Imperial Three'),small('Earn Imperator, Caesar and Atlas to add a glimmer to your profile name. Lean mode and reduced motion keep it still.'),
        heading('Imperator'),small('Reach Gold on all '+report.awards.filter(a=>a.category!=='Genera'&&a.id!==33).length+' core medals. Genera and Orbis are separate collections.'))),'ho-about'));
      return root;
    }
    // Let an active credits pass supply release dates before the release worker
    // requests the same movie separately. Failed credits do not block releases.
    const checkingMovie=t=>job?.gen===state.generation&&eligible(t)&&due(t)<=Date.now()&&needsEntry(t,getMeta(t));
    return {book,profile,render,schedule,collection,titles,checkingMovie,clearCache(){if(job)job.cleared=true;pausedAt=state.generation;clearTimeout(wake);wake=null;factsRevision++;index.clear();try{db?.transaction('facts','readwrite').objectStore('facts').clear();}catch{}}};
  }
  globalThis.FilmHonores={clean,merge,mount,remember};
})();

