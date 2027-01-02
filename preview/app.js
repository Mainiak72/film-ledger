// Tyche 4.2 - Cinema details
// Tyche 4.1 - Imperial navigation
(() => {
  'use strict';
  const cloud = globalThis.FilmCloud;
  const $ = id => document.getElementById(id);
  const clone = value => JSON.parse(JSON.stringify(value));
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
  const str = value => typeof value === 'string' ? value : '';
  const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const now = () => new Date().toISOString();
  const KEYS = { explore:'film-ledger-preview-v2-explore', prefs:'film-ledger-preview-v2-preferences', active:'film-ledger-preview-v2-active', cache:'film-ledger-preview-v2-discovery' };
  const accountKey = id => 'film-ledger-preview-v2-account:' + id;
  // Basher 1.3: each media/subtab owns its presentation preference.
  const legacyViews={watchlist:'posters',watching:'list',watched:'posters',search:'posters',rankings:'posters'};
  const viewScopes={watchlist:'watchlist','watching-next':'watching','watching-now':'watching',watched:'watched','rank-top':'rankings','rank-worst':'rankings','rank-decade':'rankings',search:'search',recommended:'search',seasonal:'search',ask:'search'};
  const viewNames={watchlist:'Watchlist','watching-next':'Up Next','watching-now':'Watching Now',watched:'Watched','rank-top':'Top 10','rank-worst':'Worst 10','rank-decade':'By decade',search:'Search results',recommended:'Recommended',seasonal:'Seasonal',ask:'Ask'};
  const defaults = { pose:'imperator', theme:'dark', accent:'Gold', custom:'#d9b976', font:'tyche', size:'medium', mode:'automatic', interfaceVersion:2,
    views:Object.fromEntries(['movie','tv'].flatMap(media=>Object.entries(viewScopes).map(([scope,legacy])=>[media+':'+scope,legacyViews[legacy]]))), sort:'recent', media:'movie',
    sorts:{watchlist:'recent',watching:'recent',watched:'best'},
    explored:false };
  const accents = { Gold:'#d9b976', Silver:'#bfc7ce', 'Tyrian Purple':'#b187ce', Cobalt:'#7d9ff2', Crimson:'#a92536', Jade:'#72c5a8' };
  const statuses = { watchlist:'Watchlist', watching:'Watching', watched:'Watched' };
  const ratingLabels={all:'All watched',unrated:'Needs a rating',rated:'Rated'};
  const ratingOptions=Object.entries(ratingLabels);
  const modes = ['dots','list','posters'];

  const baseSorts=[['recent','Recent'],['oldest','Oldest'],['title','Title'],['year','Newest'],['longest','Longest'],['shortest','Shortest']];
  const sortChoices={watchlist:baseSorts,watching:baseSorts,watched:[...baseSorts,['best','Best'],['least','Least']]};

  const genres = [
    ['Action',28,10759],['Adventure',12,10759],['Animation',16,16],['Comedy',35,35],
    ['Crime',80,80],['Documentary',99,99],['Drama',18,18],['Family',10751,10751],
    ['Fantasy',14,10765],['History',36,null],['Horror',27,null],['Music',10402,null],
    ['Mystery',9648,9648],['Romance',10749,null],['Science Fiction',878,10765],['Thriller',53,null],
    ['War',10752,10768],['Western',37,37],['Anime',16,16],['Reality',null,10764],
    ['Kids',null,10762],['Talk',null,10767],['TV Movie',10770,null],['Soap',null,10766]
  ];
  let storageWarned = false;
  function read(key, fallback) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch { return fallback; }
  }
  function write(key, value) {
    try {
      const raw=JSON.stringify(value);
      try { localStorage.setItem(key,raw); }
      catch(error){
        if(error.name!=='QuotaExceededError')throw error;
        // Public results are expendable. Never evict an account, its edits or a guest archive.
        if(key===KEYS.cache)return false;
        if(!key.startsWith(accountKey(''))&&key!==KEYS.active&&key!==KEYS.prefs)throw error;
        localStorage.removeItem(KEYS.cache);
        try { localStorage.setItem(key,raw); }
        catch(retry){
          if(retry.name!=='QuotaExceededError')throw retry;
          localStorage.removeItem(KEYS.cache+'-releases-v1');
          localStorage.setItem(key,raw);
        }
      }
      return true;
    }
    catch { if (!storageWarned) { storageWarned = true; toast('Device storage is unavailable or full. Export your library before closing.'); } return false; }
  }
  function removeKey(key) { try { localStorage.removeItem(key); return true; } catch { toast('Could not remove data from device storage.'); return false; } }
  const valid = (value, choices, fallback) => choices.includes(value) ? value : fallback;
  function cleanPrefs(input) {
    const raw = isObject(input) ? input : {};
    return {pose:valid(raw.pose,['orator','imperator','patrician','triumph'],'imperator'),theme:valid(raw.theme,['dark','light'],defaults.theme),accent:valid(raw.accent==='Jasmine'?'Crimson':raw.accent,[...Object.keys(accents),'Custom'],'Gold'),
      custom:/^#[0-9a-f]{6}$/i.test(raw.custom||'')?raw.custom:defaults.custom,font:valid(raw.font,['system','cinzel','trajan','editorial','rounded','tyche'],defaults.font),
      size:valid(raw.size,['small','medium','large'],'medium'),interfaceVersion:2,mode:raw.interfaceVersion===2?valid(raw.mode,['automatic','compact','full'],'automatic'):raw.mode==='lean'?'compact':'automatic',
      views:Object.fromEntries(Object.keys(defaults.views).map(k=>[k,valid(raw.views?.[k],modes,valid(raw.views?.[viewScopes[k.split(':')[1]]],modes,defaults.views[k]))])),
      sort:valid(raw.sort,['recent','title','year','runtime'],'recent'),
      media:valid(raw.media,['movie','tv'],'movie'),
      sorts:Object.fromEntries(
        Object.entries(sortChoices).map(([tab,choices]) => [
          tab,
          valid(
            raw.sorts?.[tab],
            choices.map(choice => choice[0]),
            defaults.sorts[tab]
          )
        ])
      ),
      explored:raw.explored===true};
  }
  function stringList(values) { return Array.isArray(values) ? [...new Set(values.filter(v=>typeof v==='string' && v.trim()).map(v=>v.trim()))] : []; }
  function typeOf(raw, fallback) { return valid(raw.media_type || raw.type || raw.media || fallback, ['movie','tv'], null); }
  function titleKey(type, id) { return type + ':' + id; }
  function validArtPath(value){return /^\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(str(value))?value:'';}
  function normalizeTitle(raw, fallback) {
    if (!isObject(raw)) return null;
    const type = typeOf(raw, fallback), id = Number(raw.tmdbId ?? raw.tmdb_id ?? raw.id);
    if (!type || !Number.isSafeInteger(id) || id <= 0) return null;
    const title = str(raw.title || raw.name).trim();
    if (!title) return null;
    const release = titleDate(raw.release_date)||titleDate(raw.first_air_date)||titleDate(raw.releaseDate);
    const year = Number(raw.year) || Number(release.slice(0,4)) || null;
    const genreIds = Array.isArray(raw.genre_ids) ? raw.genre_ids.map(Number) : Array.isArray(raw.genreIds) ? raw.genreIds.map(Number) : Array.isArray(raw.genres) ? raw.genres.map(g=>Number(g?.id)) : [];
    const genreNames = Array.isArray(raw.genres) ? raw.genres.map(g=>typeof g==='string'?g:str(g?.name)).filter(Boolean) : [];
    const names = genreNames.length ? genreNames : genres.filter(g=>genreIds.includes(g[type==='movie'?1:2]) && g[0]!=='Anime').map(g=>g[0]);
    const credits = isObject(raw.credits) ? raw.credits : {};
    const directors = Array.isArray(raw.directors) ? raw.directors : (Array.isArray(credits.crew)?credits.crew:[]).filter(c=>c?.job==='Director').map(c=>str(c.name));
    const actors = Array.isArray(raw.actors) ? raw.actors : (Array.isArray(credits.cast)?credits.cast:[]).slice(0,10).map(c=>str(c?.name));
    const studios = Array.isArray(raw.studios) ? raw.studios : (Array.isArray(raw.production_companies)?raw.production_companies:[]).map(c=>str(c?.name));
    const rawCountries = Array.isArray(raw.countries) ? raw.countries : [
      ...(Array.isArray(raw.origin_country)?raw.origin_country:[]),...(Array.isArray(raw.production_countries)?raw.production_countries.map(c=>c?.iso_3166_1):[])
    ];
    const poster = str(raw.poster_path || raw.posterPath || raw.poster);
    const providers = Array.isArray(raw.providers) ? raw.providers : [];
    return { key:titleKey(type,id),tmdbId:id,type,title,releaseDate:release,year:Number.isInteger(year)&&year>=1870&&year<2200?year:null,
      posterPath:/^\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(poster)?poster:'',
      backdropPath:validArtPath(raw.backdrop_path||raw.backdropPath),overview:str(raw.overview),genreIds:[...new Set(genreIds.filter(Number.isInteger))],genres:stringList(names),
      runtime:(Number.isFinite(Number(raw.runtime || raw.episode_run_time?.[0]))?Math.max(0,Number(raw.runtime || raw.episode_run_time?.[0])):0)||null,
      composers:stringList(Array.isArray(raw.composers)?raw.composers:(Array.isArray(credits.crew)?credits.crew:[]).filter(p=>/composer|original music/i.test(p?.job)).map(p=>str(p?.name))),directors:stringList(directors),actors:stringList(actors),studios:stringList(studios),countries:stringList(rawCountries),
      language:str(raw.original_language || raw.language),providers:stringList(providers),detailsLoaded:raw.detailsLoaded===true };
  }
  function cleanSnapshot(raw) {
    const value=isObject(raw)?raw:{};
    const folders=Array.isArray(value.folders)?value.folders.filter(f=>isObject(f)&&typeof f.id==='string'&&str(f.name).trim()).map(f=>({id:f.id,name:str(f.name).trim().slice(0,60)})):[];
    const folderIds=new Set(folders.map(f=>f.id));
    const items=new Map();
    for (const item of Array.isArray(value.items)?value.items:[]) {
      const title=normalizeTitle(item);
      if (!title) continue;
      const rawRating=number(item.rating);
      const rating=rawRating!==null&&rawRating>=0&&rawRating<=10?Math.round(rawRating*100)/100:null;
      const television=title.type==='tv'&&isObject(item.television)?cleanTelevision(item.television):null;
      const status=rating!==null&&!television?.tracking?'watched':valid(item.status,Object.keys(statuses),'watchlist');
      items.set(title.key,{...title,status,watching:valid(item.watching,['next','now'],'next'),
        rating,...(television?{television}:{}),
        ...(Number.isSafeInteger(item.voteCount)&&item.voteCount>=0?{voteCount:item.voteCount}:{}),
        ...(Number.isSafeInteger(item.collectionId)&&item.collectionId>0?{collectionId:item.collectionId}:{}),
        ...(Array.isArray(item.collectionParts)?{collectionParts:[...new Set(item.collectionParts.filter(id=>Number.isSafeInteger(id)&&id>0))]}:{}),
        ...(Array.isArray(item.keywords)?{keywords:stringList(item.keywords)}:{}),
        ...(typeof item.note==='string'?{note:item.note.slice(0,4000)}:{}),
        ...(typeof item.favorite==='boolean'?{favorite:item.favorite}:{}),
        ...(typeof item.legacySeason==='string'?{legacySeason:item.legacySeason}:{}),
        ...(typeof item.legacySeries==='string'?{legacySeries:item.legacySeries}:{}),
        ...(typeof item.legacyOrder==='number'?{legacyOrder:item.legacyOrder}:{}),
        ...(typeof item.legacyWatchedDate==='string'?{legacyWatchedDate:item.legacyWatchedDate}:{}),
        folderIds:stringList(item.folderIds).filter(id=>folderIds.has(id)),
        statusAt:status!==item.status?(str(item.updatedAt)||str(item.addedAt)||''):(str(item.statusAt)||str(item.addedAt)||''),addedAt:str(item.addedAt)||now(),updatedAt:str(item.updatedAt)||str(item.addedAt)||now()});
    }
    const ranks={};
    if(isObject(value.ranks)) for(const [key,ids] of Object.entries(value.ranks)) if(/^(movie|tv):(top|worst|decade:\d{4})$/.test(key)) ranks[key]=stringList(ids);
    return {version:2,items:[...items.values()],folders:[...new Map(folders.map(f=>[f.id,f])).values()],ranks,
      ...(value.honores||value.ranks?.['honores:v1']?{honores:FilmHonores.clean(value.honores||value.ranks['honores:v1'])}:{})};
  }
  const emptySnapshot=()=>cleanSnapshot(null);
  const state = {
    prefs:cleanPrefs(read(KEYS.prefs,defaults)), explore:cleanSnapshot(read(KEYS.explore,null)), data:emptySnapshot(),
    account:null, base:emptySnapshot(), dirty:false, cloudVersion:null, revision:0, generation:0, syncing:false, cloudStatus:'local', cloudError:'',
    page:'search', tab:'watchlist', watchStage:'next', releaseFilter:'all', ratingFilter:'all', decade:'all', folder:'all', profileTab:'rankings', media:'movie', rankType:'top', rankDecade:null,
    query:'',genres:new Set(),searchDecade:'all',searchRequest:0,search:{status:'idle',items:[]},recommended:{status:'idle',items:[]},seasonal:{status:'idle',items:[]},
    discoveryStarted:false,discoveryRequest:0,runtimeCache:new Map(),chat:[],askBusy:false,askError:'',detailToken:0,detail:null
  };
  state.data=state.explore;
  state.media=state.prefs.media;
  state.searchTab='recommended';
  state.libraryQuery={};
  state.searchNeedsRefresh=false;
  const publicApiKey='sb_publishable_hXjrysPU7Me8JbCWwasTYw_b7QfOQ8Z',askEndpoint='https://dmwxmyoowfdljjbupgni.supabase.co/functions/v1/ask';
  const can=feature=>feature==='ask'?Boolean(state.account?.verified&&state.account.isOwner):cloud.entitlements.allows(state.account,feature);
  let syncTimer, toastTimer, authSubscription, transition=false, authPending=false, modalFocus, modalScroll;
  const pageScroll=new Map();
  let dismissMove=null;
  function toast(message) { dismissMove?.(); $('toast').textContent=String(message); $('toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').hidden=true,4200); }
  // Important account notices are independent of short-lived action toasts.
  let accountNoticeInline=null;
  function dismissAccountNotice(){
    delete $('account-notice').dataset.syncError;
    $('account-notice').hidden=true;$('account-notice-message').textContent='';
    if(accountNoticeInline){
      accountNoticeInline.replaceChildren();accountNoticeInline.classList.remove('basher-auth-status-sticky');
      accountNoticeInline=null;
    }
  }
  function showAccountNotice(message,inlineStatus=null){
    delete $('account-notice').dataset.syncError;
    if(accountNoticeInline&&accountNoticeInline!==inlineStatus){
      accountNoticeInline.replaceChildren();accountNoticeInline.classList.remove('basher-auth-status-sticky');
    }
    accountNoticeInline=inlineStatus;
    $('account-notice-message').textContent=String(message);$('account-notice').hidden=false;
    if(inlineStatus){
      inlineStatus.classList.add('basher-auth-status-sticky');
      inlineStatus.replaceChildren(el('span',{},message),
        el('button',{type:'button',class:'basher-notice-dismiss','aria-label':'Dismiss account message',onclick:dismissAccountNotice},'×'));
    }
  }
  $('account-notice-dismiss').addEventListener('click',dismissAccountNotice);

  // All dynamic content is constructed with text nodes and validated attributes.
  // There is intentionally no innerHTML or HTML interpolation anywhere in app.js.
  function el(tag, attrs={}, ...children) {
    const node=document.createElement(tag);
    for(const [key,value] of Object.entries(attrs)) {
      if(value===undefined||value===null||value===false) continue;
      if(key==='class') node.className=value;
      else if(key==='text') node.textContent=value;
      else if(key==='style'&&isObject(value)) for(const [prop,val] of Object.entries(value)) node.style.setProperty(prop,String(val));
      else if(key.startsWith('on')&&typeof value==='function') node.addEventListener(key.slice(2),value);
      else if(key==='checked'||key==='disabled'||key==='selected'||key==='required') node[key]=Boolean(value);
      else node.setAttribute(key,String(value));
    }
    for(const child of children.flat(Infinity)) {
      if(child===null||child===undefined||child===false) continue;
      node.append(child instanceof Node?child:document.createTextNode(String(child)));
    }
    return node;
  }
  // Disclosure choices are UI-only, never part of a synced snapshot.
  let launchDisclosureGeneration=-1;
  const launchOpen=new Set();
  function launchDisclosure(key,label,contents,{open=false,local=null}={}){
    if(launchDisclosureGeneration!==state.generation){
      launchDisclosureGeneration=state.generation;launchOpen.clear();
    }
    const choices=local||launchOpen,scope=state.media+':'+key;
    const panel=el('details',{class:'launch-disclosure'},
      el('summary',{},label),el('div',{class:'launch-disclosure-body'},contents));
    panel.open=choices.has(scope)||open;
    panel.addEventListener('toggle',()=>{
      if(!panel.isConnected)return;
      if(panel.open)choices.add(scope);else choices.delete(scope);
    });
    return panel;
  }
  // Preserve the visual state of selected buttons across render-driven DOM replacement.
  // New event handlers remain intact; only the underline's starting size and color carry over.
  const motionTimes=new WeakMap();
  function controlSignature(node){
    return node?.dataset.focusKey|| (node?.dataset.action?node.dataset.action+'|'+(node.dataset.value||''):node?.dataset.change?'change:'+node.dataset.change:node?.name?'name:'+node.name:'');
  }
  const motionSelector='button[aria-pressed],button[aria-current],button[data-motion-selection]';
  const selectionState=node=>node.getAttribute('aria-pressed')??(node.getAttribute('aria-current')==='page'?'true':null);
  function selectionMap(root){
    const map=new Map();
    for(const node of root.querySelectorAll(motionSelector)){
      const key=controlSignature(node),selected=selectionState(node);
      if(!key||node.classList.contains('swatch')||node.classList.contains('poster-button'))continue;
      // Only stable, unambiguous controls can be animated.
      if(map.has(key)){map.set(key,null);continue;}
      map.set(key,{node,selected});
    }
    return map;
  }
  function set(id,...nodes) {
    const container=$(id), active=document.activeElement;
    const previous=active&&container.contains(active)?controlSignature(active):'';
    const caret=previous&&typeof active.selectionStart==='number'?[active.selectionStart,active.selectionEnd,active.selectionDirection]:null;
    const content=nodes.flat(Infinity).filter(Boolean);
    // Do not measure detached/hidden screens or animate the initial render.
    const motion=container.firstElementChild&&container.isConnected&&!container.closest('[hidden]')&&!reducedMotion()&&container.querySelector(motionSelector);
    const old=motion?selectionMap(container):null;
    const scrolls=new Map();
    const scrollSelector='.tabs,.segmented,.filters,.sort-chips,.view-symbols,.ty-pages,.ty-cinema-tabs,.iq-roles,.iq-groups';
    const scrollKey=node=>node.id||node.getAttribute('aria-label')||controlSignature(node.querySelector('button'))||node.className;
    if(!container.closest('[hidden]'))for(const node of container.querySelectorAll(scrollSelector))if(node.scrollLeft)scrolls.set(scrollKey(node),node.scrollLeft);
    const detached=motion?document.createDocumentFragment():null;
    if(detached)detached.append(...content);
    const next=detached?selectionMap(detached):null, animated=[];
    if(old&&next)for(const [key,entry] of next){
      const prior=old.get(key);
      if(!prior||!entry||(prior.selected===null&&entry.selected===null))continue;
      if(prior.selected===entry.selected&&!(motionTimes.get(prior.node)>Date.now()))continue;
      const css=getComputedStyle(prior.node);
      if(!css.backgroundImage||css.backgroundImage==='none'||!css.backgroundSize)continue;
      entry.node.style.setProperty('background-size',css.backgroundSize,'important');
      entry.node.style.setProperty('color',css.color,'important');
      animated.push(entry.node);
    }
    container.replaceChildren(...(detached?[detached]:content));
    if(scrolls.size)for(const node of container.querySelectorAll(scrollSelector)){
      const position=scrolls.get(scrollKey(node));if(position!==undefined)node.scrollLeft=position;
    }
    if(animated.length){
      // Establish the prior presentation before releasing it to the normal CSS transition.
      // One style flush for the entire control group; no delayed input or click handling.
      void container.offsetWidth;
      for(const node of animated){
        node.style.removeProperty('background-size');node.style.removeProperty('color');
        motionTimes.set(node,Date.now()+260);
      }
    }
    if(previous){
      const replacement=[...container.querySelectorAll('button,select,input,textarea,[tabindex]')].find(node=>controlSignature(node)===previous&&!node.disabled);
      replacement?.focus({preventScroll:true});
      if(caret&&replacement?.setSelectionRange)try{replacement.setSelectionRange(...caret)}catch{}
    }
  }
  function btn(label,action,opts={}) { return el('button',{type:'button',class:'button '+(opts.variant||'secondary')+(opts.compact?' compact':''),...opts.attrs,'data-action':action},label); }
  function pressed(label,action,value,selected,cls='chip',extra={}) { return el('button',{type:'button',class:cls,'data-action':action,'data-value':value,'aria-pressed':String(Boolean(selected)),...extra},label); }
  function segment(options,action,current) { return el('div',{class:'segmented'},options.map(([value,label])=>pressed(label,action,value,value===current,''))); }
  function empty(title,description,action) { return el('div',{class:'empty'},el('span',{class:'empty-icon','aria-hidden':'true'},'▧'),el('h3',{},title),el('p',{},description),action); }
  function loading(label) { return el('div',{class:'loading',role:'status'},el('span',{class:'basher-loading-reel','aria-hidden':'true'},tycheIcon('reel')),label); }
  function notice(message,kind='',action) { return el('div',{class:'notice '+kind},el('p',{},message),action); }
  function field(label,node,help) { return el('label',{class:'field'},label,node,help?el('span',{},help):null); }
  function safeError(error) { return error instanceof Error?error.message:String(error||'Something went wrong.'); }
  function showModal(title,...content) {
    stopModalList();
    const dialog=$('modal'),root=document.documentElement;
    $('dl-keep-message')?.remove?.();
    dialog.classList.remove('ty-cinema-modal','basher-filter-sheet','basher-action-modal');
    $('modal-title').textContent=title; set('modal-body',...content);
    if(dialog.open)return;
    // Keep a single lock through in-place dialog changes and fast native reopenings.
    const focus=document.activeElement,y=Math.max(0,window.scrollY),gutter=window.innerWidth-root.clientWidth;
    dialog.showModal();
    if(modalScroll)return;
    modalFocus=focus;
    modalScroll={page:state.page,media:state.media,y};
    if(gutter>0)root.style.setProperty('--modal-gutter',gutter+'px');
    root.classList.add('modal-locked');
    document.body.scrollTop=y;
  }
  function closeModal() {
    stopModalList();
    state.detail=null;state.detailToken++;
    const dialog=$('modal'),root=document.documentElement;
    if(dialog.open)dialog.close();
    if(!modalScroll||dialog.open)return;
    // Unlock before the caller navigates. A delayed close event must never
    // restore this offset over the next page or unlock a replacement dialog.
    const location=modalScroll,focus=modalFocus;
    modalScroll=null;modalFocus=null;
    root.classList.remove('modal-locked');
    root.style.removeProperty('--modal-gutter');
    if(focus?.isConnected)focus.focus({preventScroll:true});
    if(location.page===state.page&&location.media===state.media)window.scrollTo(0,location.y);
  }
  $('modal').addEventListener('close',()=>{if(modalScroll&&!$('modal').open)closeModal();});
  function confirmAction(title,description,label,callback) {
    showModal(title,el('p',{},description),el('div',{class:'dialog-actions'},btn('Cancel','close-modal'),el('button',{type:'button',class:'button danger',onclick:()=>void perform(callback)},label)));
  }
  async function perform(fn) { try { await fn(); } catch(error) { toast(safeError(error)); console.error(error); } }
  function appearance() {
    const r=document.documentElement,p=state.prefs;
    r.dataset.theme=p.theme;r.dataset.font=p.font;r.dataset.size=p.size;r.classList.remove('lean');
    updateResponsiveLayout();
    const color=p.accent==='Custom'?p.custom:accents[p.accent];
    const values=color.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    const luminance=.2126*values[0]+.7152*values[1]+.0722*values[2];
    // Choose a readable foreground for custom colors and use a theme-safe focus ring.
    r.style.setProperty('--accent',color);r.style.setProperty('--accent-ink',luminance>.179?'#000000':'#ffffff');
    r.style.setProperty('--accent-visible',p.theme==='light'&&luminance>.35?'#6c5426':p.theme==='dark'&&luminance<.16?'#d3cfb9':color);
    themeBrand(r,color);document.querySelector('meta[name=theme-color]').content=p.theme==='dark'?'#101111':'#f5f3ed';
  }
  const compactViewport=window.matchMedia('(max-width: 700px), (any-pointer: coarse)');
  function updateResponsiveLayout(){
    const mode=state.prefs.mode;
    document.documentElement.dataset.layout=mode;
    document.documentElement.dataset.interface=mode==='compact'?'lean':mode;
    document.documentElement.classList.toggle('basher-compact',mode==='compact'||(mode==='automatic'&&compactViewport.matches));
  }
  if(compactViewport.addEventListener)compactViewport.addEventListener('change',updateResponsiveLayout);
  else compactViewport.addListener?.(updateResponsiveLayout);
  function savePrefs() { write(KEYS.prefs,state.prefs);appearance();renderHeader(); }
  function renderHeader() {
    document.querySelectorAll('#media-switch button')
      .forEach(button => {
        button.setAttribute(
          'aria-pressed',
          String(button.dataset.value===state.media)
        );
      });
    $('account-button').hidden=Boolean(state.account);
    const status=$('sync-status');
    let text=state.account?state.cloudStatus==='syncing'?'Syncing…':state.cloudStatus==='error'?'Sync issue':state.cloudStatus==='offline'?'Offline account':state.cloudStatus==='ready'?'Ready to sync':state.cloudStatus==='pending'?'Pending sync':state.cloudStatus==='synced'?'Synced':'Account':navigator.onLine?'On device':'Offline';
    status.textContent=text;status.dataset.state=state.cloudStatus==='error'?'error':state.account&&!['synced','local'].includes(state.cloudStatus)||!navigator.onLine?'warn':'ok';
    status.title=state.cloudError||text;
  }
  function renderShell() {
    const landing=!state.account&&!state.prefs.explored&&!state.explore.items.length;
    $('landing').hidden=!landing;$('shell').hidden=landing;renderHeader();
    if(!landing){renderPage();queueReleases();if(receivedShare)queueMicrotask(deliverQuickShare);}
  }
  const pages=['library','search','profile','community','settings'];
  function entryPage(){
    // A saved tab fragment is not a launch request. Preserve actual invitations.
    return forumUI.pending()?'community':'search';
  }
  function signInDestination(){
    state.page=entryPage();
    if(location.hash!=='#'+state.page)history.replaceState(null,'','#'+state.page);
  }
  function navigate(page,{focus=true}={}) {
    if(!pages.includes(page))return;
    const changed=state.page!==page;
    if(changed)pageScroll.set(state.media+':'+state.page,window.scrollY||0);
    state.page=page;
    if(changed&&focus)document.documentElement.classList.add('basher-header-motion');
    if(location.hash!=='#'+page) history.replaceState(null,'','#'+page);
    renderPage();
    if(focus)$('main').focus({preventScroll:true});
    // Restore deep reading positions, but keep the Archive tabs fully exposed on shallow returns.
    const y=changed?(pageScroll.get(state.media+':'+page)||0):0;
    if(changed||focus)window.scrollTo(0,page==='library'&&y<($('library-tabs')?.offsetHeight||44)+($('library-title')?.offsetHeight||32)+24?0:y);
    if(page==='search') {
      if(state.searchNeedsRefresh) void runSearch();
      if(!state.discoveryStarted) void loadDiscovery();
    }
  }
  function renderPage() {
    if(state.page!=='library')endFolderBatch();
    document.documentElement.dataset.screen=state.page;
    forumUI.visit(state.page==='community');
    const mediaSwitch=$('media-switch'), mediaVisible=state.page!=='settings'&&state.page!=='community';
    // Keep the controls mounted so the header can collapse and expand smoothly.
    // Hidden controls are immediately unavailable to both touch and keyboard.
    if(!mediaVisible&&mediaSwitch.contains(document.activeElement))$('main').focus({preventScroll:true});
    mediaSwitch.inert=!mediaVisible;
    mediaSwitch.setAttribute('aria-hidden',String(!mediaVisible));
    for(const button of mediaSwitch.querySelectorAll('button'))button.tabIndex=mediaVisible?0:-1;
    for(const page of ['library','search','profile','community','settings']) $(page).hidden=state.page!==page;
    document.querySelectorAll('.bottom-nav [data-nav]').forEach(b=>b.getAttribute('data-nav')===state.page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
    if(state.page==='library')renderLibrary();
    if(state.page==='search')renderSearch();
    if(state.page==='profile')renderProfile();
    if(state.page==='settings')renderSettings();
  }
  const accountStores=new Map();
  function rememberAccount(changedKeys=null) {
    if(!state.account)return Promise.resolve(false);
    const cache={snapshot:state.data,base:state.base,dirty:state.dirty,cloudVersion:state.cloudVersion,account:{...state.account,email:undefined,isOwner:false}};
    return saveAccountCache(cache,changedKeys);
  }
  function selectLocalAccount(id){
    const database=accountStores.get(id)?.persisted===true;
    const active=read(KEYS.active,null);
    if(active?.id!==id||Boolean(active.database)!==database)write(KEYS.active,{id,database});
  }
  async function saveAccountCache(cache,changedKeys,migrating=false){
    const id=cache.account.id,store=accountStores.get(id);
    if(!store)return false;
    if(store.indexed){
      try{
        await FilmLocalCache.save(cache,changedKeys);
        if(accountStores.get(id)!==store)return false;
        store.persisted=true;
        // The account's old JSON survives until its replacement transaction
        // commits. Guest titles and all other accounts stay untouched.
        if(store.legacy){
          try{if(localStorage.getItem(accountKey(id))===store.legacy)localStorage.removeItem(accountKey(id));}catch{}
          store.legacy=null;
        }
        if(state.account?.id===id)selectLocalAccount(id);
        return true;
      }catch(error){
        if(accountStores.get(id)!==store)return false;
        // Never create a stale shadow copy over an existing IndexedDB record.
        if(store.persisted||error?.code==='LOCAL_CONFLICT'){
          if(migrating)throw error;
          if(!storageWarned){
            storageWarned=true;
            showAccountNotice(error?.code==='LOCAL_CONFLICT'?error.message:
              'Could not save your device library. Export your library in Modus before closing.');
          }
          return false;
        }
        // A legacy device can expose IndexedDB but refuse even the first put.
        // Retain its working localStorage copy instead of removing it.
        store.indexed=false;
        if(migrating)return false;
      }
    }
    if(Math.max(cache.snapshot.items.length,cache.base.items.length)>=1200)packAccount(cache);
    const persisted=write(accountKey(id),cache);
    if(persisted&&state.account?.id===id)selectLocalAccount(id);
    return persisted;
  }
  async function forgetAccount(id){
    const store=accountStores.get(id);
    accountStores.delete(id);
    removeKey(accountKey(id));
    try{await globalThis.FilmSync?.clear?.(id);}catch{}
    if(store?.indexed){
      try{await FilmLocalCache.remove(id);}
      catch{toast('The account cache could not be removed. Close other Film Ledger tabs and retry.');}
    }
  }
  // Store a large archive once on the device. The cloud and exports keep
  // their normal v2 shape. Local edits keep both versions of changed rows.
  function packAccount(cache){
    const layouts=[],rows=[],values=[];
    const formats=new Map(),seen=new Map(),pool=new Map();
    function intern(value){
      const key=JSON.stringify(value);
      if(!pool.has(key)){pool.set(key,values.length);values.push(value);}
      return pool.get(key);
    }
    function pack(item){
      const {key}=item,prior=seen.get(key);
      if(prior&&equal(prior.item,item))return prior.index;
      const fields={...item};
      delete fields.key;
      if(fields.statusAt===fields.addedAt)delete fields.statusAt;
      if(fields.updatedAt===fields.addedAt)delete fields.updatedAt;
      // Omit only values restored by normalizeTitle / cleanSnapshot.
      if(fields.watching==='next')delete fields.watching;
      if(fields.type==='movie'){
        if(fields.status==='watched'&&fields.rating!=null)delete fields.status;
        delete fields.type;
      }
      if(fields.year===Number(fields.releaseDate?.slice(0,4)))delete fields.year;
      if(!fields.detailsLoaded)delete fields.detailsLoaded;
      for(const field of ['overview','backdropPath','posterPath','language','providers','studios','directors','actors','composers','folderIds']){
        if(!fields[field]?.length)delete fields[field];
      }
      for(const field of ['addedAt','genreIds','genres','countries','language','directors']){
        if(fields[field]!=null)fields[field]=intern(fields[field]);
      }
      if(fields.television?.episodes){
        fields.television={...fields.television,episodes:Object.entries(fields.television.episodes).map(([ep,entry])=>[ep,intern(entry)])};
      }
      const names=Object.keys(fields),layout=names.join(',');
      if(!formats.has(layout)){formats.set(layout,layouts.length);layouts.push(names);}
      const row=[formats.get(layout),...Object.values(fields)];
      seen.set(key,{index:rows.length,item});
      rows.push(row);
      return rows.length-1;
    }
    for(const k of ['base','snapshot'])cache[k]={...cache[k],items:cache[k].items.map(pack)};
    cache.packed={version:1,layouts,rows,values};
  }
  function unpackAccount(cache){
    const {version,layouts,rows,values}=cache.packed;
    if(version!==1)throw Error('Update Film Ledger to open this device library.');
    function unpack(index){
      const [layout,...data]=rows[index];
      const item=Object.fromEntries(layouts[layout].map((name,i)=>[name,data[i]]));
      item.type??='movie';
      if(item.type==='movie'&&item.rating!=null)item.status??='watched';
      for(const field of ['addedAt','genreIds','genres','countries','language','directors']){
        if(item[field]!=null)item[field]=values[item[field]];
      }
      if(Array.isArray(item.television?.episodes)){
        item.television={...item.television,episodes:Object.fromEntries(item.television.episodes.map(([ep,ref])=>[ep,values[ref]]))};
      }
      return item;
    }
    for(const k of ['base','snapshot'])cache[k].items=cache[k].items.map(unpack);
  }
  function commit({render=true,honorOnly=false,changedKeys=null}={}) {
    if(!honorOnly){honorUI.schedule();queueReleases();archiveGrid=null;}
    if(state.account) {
      state.dirty=true;state.revision++;state.cloudStatus=navigator.onLine?(state.cloudVersion===null?'ready':'pending'):'offline';rememberAccount(changedKeys);queueSync();
    } else {state.explore=state.data;write(KEYS.explore,state.explore);}
    renderHeader();if(render)renderPage();
  }
  // Apply local changes since the last confirmed server snapshot to a fresh cloud copy.
  // Local changes win per entity; untouched remote entities are preserved, including deletions.
  function reconcile(base,local,remote) {
    const mergeEntities=(old,ours,theirs,key)=>{
      const a=new Map(old.map(x=>[x[key],x])), b=new Map(ours.map(x=>[x[key],x])), c=new Map(theirs.map(x=>[x[key],x]));
      for(const id of new Set([...a.keys(),...b.keys()])) {
        if(equal(a.get(id),b.get(id)))continue;
        if(b.has(id)) {
          const prior=a.get(id), next=b.get(id), latest=c.get(id);
          // A background origin repair must never undo a deletion on another device.
          if(key==='key'&&prior&&!latest&&equal({...prior,countries:next.countries},next))continue;
          if(prior&&latest) {
            const patched={...latest};
            for(const property of Object.keys(next)) if(!equal(prior[property],next[property])) patched[property]=next[property];
            if(key==='key'&&next.type==='tv'&&next.television){
              patched.television=mergeTelevision(prior.television,next.television,latest.television);
              if(patched.television.tracking)tvReconcileStage(patched);
            }
            if(key==='key'&&!patched.television?.tracking&&(prior.status==='watched'||next.status==='watched'||latest.status==='watched'))patched.status='watched';
            c.set(id,patched);
          } else c.set(id,next);
        } else c.delete(id);
      }
      return [...c.values()];
    };
    const ranks={...remote.ranks};
    for(const k of new Set([...Object.keys(base.ranks),...Object.keys(local.ranks)])) {
      if(!equal(base.ranks[k],local.ranks[k])) {if(local.ranks[k])ranks[k]=local.ranks[k];else delete ranks[k];}
    }
    return cleanSnapshot({items:mergeEntities(base.items,local.items,remote.items,'key'),folders:mergeEntities(base.folders,local.folders,remote.folders,'id'),ranks,
      honores:FilmHonores.merge(base.honores,local.honores,remote.honores)});
  }
  const syncRevision=value=>Number.isSafeInteger(value)&&value>0&&value<Number.MAX_SAFE_INTEGER?value:null;
  // Earlier signups can lack the initial legacy JSON. A failed request and
  // an absent record produce the same adapter error. Verify absence separately.
  async function loadAccountLibrary(id){
    const generation=state.generation;
    try{return await cloud.loadLibrary(id);}
    catch(error){
      const current=()=>state.generation===generation&&state.account?.id===id&&state.cloudVersion===null;
      if(!current()||!navigator.onLine||![
        'Could not read your original saved library. No cloud data was changed.',
        'The saved library could not be decoded. No cloud data was changed.',
        'The original library snapshot was not found. No cloud data was changed.'
      ].includes(error?.message))throw error;
      const token=await accountToken(id), key=encodeURIComponent(id);
      const rows=await authCall('/rest/v1/profiles?select=id,library&id=eq.'+key,'GET',undefined,token);
      if(!current()||!Array.isArray(rows)||rows.length>1)throw error;
      if(rows.length){
        const entry=rows[0];
        if(entry?.id!==id||!Object.hasOwn(entry,'library'))throw error;
        const raw=entry.library;
        if(raw!==null&&!(typeof raw==='string'&&['','null'].includes(raw.trim()))){
          // A transient failure cleared. Only the original converter may
          // interpret nonempty legacy data, including folders and rankings.
          return cloud.loadLibrary(id);
        }
      }
      const older=await authCall('/rest/v1/movies?select=id&user_id=eq.'+key+'&limit=1','GET',undefined,token);
      if(!current()||!Array.isArray(older)||older.length)throw error;
      const verified=await cloud.verifiedUser();
      if(!current()||verified?.id!==id)throw error;
      return {...emptySnapshot(),cloudRevision:null};
    }
  }
  const blankInitialLibrary=(loaded,remote)=>loaded.cloudRevision===null&&!remote.items.length&&!remote.folders.length;
  function readSyncSnapshot(loaded) {
    if(!isObject(loaded)||loaded.version!==2||!Array.isArray(loaded.items)||!Array.isArray(loaded.folders)||!isObject(loaded.ranks)||
      !(loaded.cloudRevision===null||syncRevision(loaded.cloudRevision)!==null)) {
      throw new Error('The cloud library format is invalid. Saving has stopped.');
    }
    const remote=cleanSnapshot(loaded);
    if(remote.items.length!==loaded.items.length||remote.folders.length!==loaded.folders.length||
      loaded.recovery?.skipped||loaded.recovery?.duplicates) {
      throw new Error('Some cloud records could not be read. Saving has stopped to protect your library.');
    }
    if(state.cloudVersion!==null&&(loaded.cloudRevision===null||loaded.cloudRevision<state.cloudVersion)){
      throw new Error('The secure cloud library is missing or older than your local copy. Saving has stopped.');
    }
    if(blankInitialLibrary(loaded,remote)&&(state.base.items.length||state.base.folders.length||
      (!state.dirty&&(state.data.items.length||state.data.folders.length)))){
      throw new Error('The original library is missing. Your saved copy has been kept on this device.');
    }
    return remote;
  }
  function syncClient(id,generation){
    return FilmSync.client({id,live:()=>state.generation===generation&&state.account?.id===id,
      token:accountToken,call:authCall,load:loadAccountLibrary,save:cloud.saveLibrary,
      progress:(done,total)=>{
        const node=$('library-progress');
        node.hidden=!total;
        node.textContent=total?'Syncing '+done.toLocaleString()+' of '+total.toLocaleString()+' titles':'';
      }});
  }
  function queueSync() {
    clearTimeout(syncTimer);
    if(state.cloudVersion!==null&&can('cloudSync')&&navigator.onLine&&!transition&&!state.syncing)
      syncTimer=setTimeout(()=>void sync(),500);
  }
  async function sync({force=false,allowInitialize=false}={}) {
    if(!state.account||!can('cloudSync')||!navigator.onLine||state.syncing||transition||(!state.dirty&&!force))return;
    if(state.cloudVersion===null&&!force)return;
    // The confirmed base is replaced as a whole. Only live, editable data
    // needs a snapshot while awaiting the server.
    const generation=state.generation, accountId=state.account.id, rev=state.revision, base=state.base, local=state.dirty?clone(state.data):state.base, wasDirty=state.dirty;
    const client=syncClient(accountId,generation);
    clearTimeout(syncTimer);
    state.syncing=true;state.cloudStatus='syncing';state.cloudError='';renderHeader();if(state.page==='settings')renderSettings();
    try {
      let remote,merged,cloudRevision,saved=false;
      // Optimistic concurrency: re-read and reconcile distinct changes on a collision.
      for(let attempt=0;attempt<3;attempt++) {
        const loaded=await client.read(state.cloudVersion,base);
        if(generation!==state.generation)return;
        remote=loaded.unchanged?base:readSyncSnapshot(loaded);
        cloudRevision=loaded.cloudRevision;
        if(!loaded.unchanged)void FilmSync.clear(accountId);
        if(loaded.unchanged&&!wasDirty){
          state.cloudStatus=state.dirty?'pending':'synced';
          if($('account-notice').dataset.syncError==='true')dismissAccountNotice();
          return;
        }
        merged=wasDirty?(loaded.unchanged?local:reconcile(base,local,remote)):remote;
        const shouldWrite=cloudRevision===null?allowInitialize||blankInitialLibrary(loaded,remote):wasDirty;
        if(!shouldWrite)break;
        try {
          if(generation!==state.generation)return;
          // Keep the existing cloud v2 envelope. Extract the companion record in cleanSnapshot.
          cloudRevision=await client.write(remote,merged,cloudRevision);
          if(syncRevision(cloudRevision)===null)throw new Error('Cloud save confirmation is invalid. Local changes are retained.');
          saved=true;
          break;
        } catch(error) {
          if(error?.code!=='LEDGER_CONFLICT'||attempt===2)throw error;
        }
      }
      if(generation!==state.generation)return;
      const changed=rev!==state.revision;
      // Acknowledging an unchanged background save should not rebuild the
      // page under a user's finger. Still apply edits from other devices.
      const acknowledged=!changed&&(local===merged||(!force&&equal(local,merged)));
      if(!acknowledged)state.data=changed?reconcile(local,state.data,merged):merged;
      state.base=acknowledged?local:clone(saved?merged:remote);
      state.cloudVersion=cloudRevision;
      if(saved)void forumUI.synced(base?.honores,state.base.honores);
      state.dirty=changed||(!saved&&wasDirty);
      state.cloudStatus=cloudRevision===null?'ready':state.dirty?'pending':'synced';
      if(cloudRevision!==null&&$('account-notice').dataset.syncError==='true')dismissAccountNotice();
      rememberAccount(acknowledged?[]:null);
      if(!acknowledged){honorUI.schedule();if(!state.detail&&state.page!=='search')renderPage();}
    } catch(error) {
      if(generation!==state.generation)return;
      state.cloudStatus=navigator.onLine?'error':'offline';
      state.cloudError=error?.code==='LEDGER_CONFLICT'?'Another device is saving. Your edits are retained. Try Sync now again.':safeError(error);
      rememberAccount();if(state.page==='settings')renderSettings();
    } finally {
      if(generation===state.generation){state.syncing=false;queueReleases();renderHeader();if(state.page==='settings')renderSettings();if(state.dirty&&state.cloudStatus==='pending')queueSync();}
    }
  }
  function readDeviceSnapshot(raw){
    const clean=cleanSnapshot(raw);
    if(!Array.isArray(raw?.items)||!Array.isArray(raw?.folders)||clean.items.length!==raw.items.length||clean.folders.length!==raw.folders.length)
      throw Object.assign(Error('Some device records could not be read. Your local copy was kept.'),{code:'LOCAL_CORRUPT'});
    return clean;
  }
  async function cachedAccount(id) {
    const active=read(KEYS.active,null),mustRead=active?.id===id&&active.database;
    let cache=null,indexed=false,legacy;
    if(globalThis.FilmLocalCache&&'indexedDB' in globalThis){
      try{cache=await FilmLocalCache.read(id,readDeviceSnapshot);indexed=true;}
      catch(error){
        // A corrupt or temporarily unavailable database cannot safely be
        // replaced with a blank snapshot or an old localStorage entry.
        if(mustRead||error.code==='LOCAL_CORRUPT')throw error;
      }
    }else if(mustRead)throw Error('Device storage is unavailable. Reopen Film Ledger to retry.');
    if(!cache){
      try{legacy=localStorage.getItem(accountKey(id));}catch{}
      if(legacy!==undefined&&legacy!==null)cache=JSON.parse(legacy);
    }
    const store={indexed,persisted:Boolean(cache&&!legacy),legacy};
    accountStores.set(id,store);
    if(!cache)return null;
    if(!isObject(cache)||cache.account?.id!==id)throw Error('Could not confirm the saved account. Local changes were kept.');
    if(legacy){
      if(cache.packed)unpackAccount(cache);
      cache.snapshot=readDeviceSnapshot(cache.snapshot);
      cache.base=readDeviceSnapshot(cache.base);
    }
    const {snapshot:data,base}=cache;
    const dirty=cache.dirty===true,cloudVersion=syncRevision(cache.cloudVersion);
    if(indexed&&legacy)await saveAccountCache({account:{...cache.account,email:undefined,isOwner:false},snapshot:data,base,dirty,cloudVersion},null,true);
    return {account:cache.account,data,base,dirty,cloudVersion};
  }
  function mergeExplore(remote,local) {
    const out=clone(remote), map=new Map(out.items.map(i=>[i.key,i])), folderMap=new Map();
    for(const folder of local.folders) {
      const existing=out.folders.find(f=>f.name.toLowerCase()===folder.name.toLowerCase());
      const id=existing?.id||uid();folderMap.set(folder.id,id);
      if(!existing)out.folders.push({id,name:folder.name});
    }
    for(const item of local.items) {
      const saved=map.get(item.key), mapped=item.folderIds.map(x=>folderMap.get(x)).filter(Boolean);
      if(!saved)map.set(item.key,{...item,folderIds:mapped});
      else {
        const better=item.rating!==null&&(saved.rating===null||item.rating>saved.rating);
        map.set(item.key,{...saved,...(item.favorite===true?{favorite:true}:{}),...(item.television?{television:mergeTelevision(null,item.television,saved.television)}:{}),status:saved.status==='watched'||item.status==='watched'?'watched':saved.status,rating:better?item.rating:saved.rating,...(typeof saved.note!=='string'&&typeof item.note==='string'?{note:item.note}:{}),folderIds:[...new Set([...saved.folderIds,...mapped])],updatedAt:now()});
      }
    }
    out.items=[...map.values()];
    for(const [key,ids] of Object.entries(local.ranks))if(!out.ranks[key])out.ranks[key]=ids;
    if(local.honores)out.honores=FilmHonores.merge(null,{...local.honores,since:''},remote.honores);
    return cleanSnapshot(out);
  }
  // Save the merged account snapshot before clearing the independent Explore copy.
  // If a device storage write fails, keep both the original data and the user's ability to retry.
  async function persistExploreMerge() {
    if(!state.account||state.cloudVersion===null||state.syncing||transition)return false;
    const generation=state.generation;
    const previous={data:state.data,dirty:state.dirty,revision:state.revision,cloudStatus:state.cloudStatus};
    state.data=mergeExplore(state.data,state.explore);
    state.dirty=true;state.revision++;
    state.cloudStatus=navigator.onLine?'pending':'offline';
    transition=true;
    const persisted=await rememberAccount();
    if(generation!==state.generation)return false;
    transition=false;
    if(!persisted) {
      Object.assign(state,previous);
      if(state.dirty)queueSync();
      toast('Merge not saved. Your local and account libraries are unchanged.');
      return false;
    }
    const cleared=emptySnapshot();
    const localCleared=write(KEYS.explore,cleared);
    if(localCleared)state.explore=cleared;
    queueSync();queueReleases();renderHeader();renderPage();closeModal();
    toast(localCleared?'Local titles merged. Highest ratings kept.':'Titles merged. The separate local copy was retained because device storage could not be updated.');
    return true;
  }
  function offerMerge() {
    if(!state.account||!can('cloudSync')||state.cloudVersion===null||!state.explore.items.length)return;
    const id=state.account.id;
    showModal('Your on-device library',el('p',{},'You have '+state.explore.items.length+(state.explore.items.length===1?' guest title.':' guest titles.')+' Merging keeps the higher rating for duplicates and clears the separate guest copy after saving.'),
      el('button',{class:'button primary',type:'button',onclick:()=>{
        if(state.account?.id!==id)return;
        void perform(persistExploreMerge);
      }},'Merge into account'),
      el('button',{class:'button secondary',type:'button',onclick:()=>{
        if(state.account?.id!==id)return;
        confirmAction('Clear guest library?','This permanently deletes the guest library on this device. Your account library stays intact.','Clear guest library',()=>{
          if(state.account?.id!==id)return;
          const cleared=emptySnapshot();
          if(!write(KEYS.explore,cleared)){toast('Could not clear the local library. Your data is unchanged.');return;}
          state.explore=cleared;closeModal();toast('Using your account library.');renderPage();
        });
      }},'Clear guest library'),
      btn('Keep separate for now','close-modal'));
  }
  async function enterAccount(user,{verified=false,offer=true,resume=false}={}) {
    if(!user?.id)throw new Error('The account session does not contain a user.');
    dismissAccountNotice();resetAvatar();
    dismissMove?.();tycheAdds.clear();recSeed='';state.folder='all';tycheModeChanged(true);
    transition=true;clearTimeout(syncTimer);stopReleaseJob();state.ratingFilter='all';state.generation++;iqReset();state.syncing=false;state.revision=0;
    const generation=state.generation;
    const current=()=>state.generation===generation&&state.account?.id===user.id;
    // Bootstrap already decoded this exact account. Keep the current snapshot
    // (including any edits made while authentication was in flight).
    let cache;
    try{
      cache=state.account?.id===user.id?
        {data:state.data,base:state.base,dirty:state.dirty,cloudVersion:state.cloudVersion}:await cachedAccount(user.id);
    }catch(error){
      if(generation===state.generation)transition=false;
      throw error;
    }
    if(generation!==state.generation)return;
    clearAccountViews();resetOwner();state.account=cloud.entitlements.fromUser(user,verified);
    state.data=cache?.data||emptySnapshot();state.base=cache?.base||emptySnapshot();state.dirty=cache?.dirty||false;state.cloudVersion=cache?.cloudVersion??null;
    state.cloudStatus='syncing';state.cloudError='';state.chat=[];state.askError='';state.askBusy=false;state.discoveryStarted=false;
    selectLocalAccount(user.id);
    closeModal();renderShell();void checkOwner();
    let initialize=false;
    try {
      if(!navigator.onLine)throw new Error('No network connection.');
      const loaded=await syncClient(user.id,generation).read(state.cloudVersion,state.base);
      if(!current())return;
      const remote=loaded.unchanged?state.base:readSyncSnapshot(loaded);
      if(!loaded.unchanged){
        state.data=state.dirty?reconcile(state.base,state.data,remote):remote;
        state.base=clone(remote);state.cloudVersion=loaded.cloudRevision;
        void FilmSync.clear(user.id);
        rememberAccount();
      }
      state.cloudStatus=state.cloudVersion===null?'ready':state.dirty?'pending':'synced';
      initialize=blankInitialLibrary(loaded,remote);
      if(state.cloudVersion===null&&!initialize)showAccountNotice('Recovered '+remote.items.length+' titles and '+remote.folders.length+' folders. Tap Modus → Profile → Sync now to save them to your account.');
    } catch(error) {
      if(!current())return;
      state.cloudStatus=navigator.onLine?'error':'offline';state.cloudError=safeError(error);rememberAccount();
      showAccountNotice(cache?'Showing this device’s saved copy. Tap Modus → Profile → Sync now to retry.':'Your cloud library hasn’t loaded. Tap Modus → Profile → Sync now before editing.');
      $('account-notice').dataset.syncError='true';
    } finally {
      if(!current())return;
      transition=false;
      if(initialize)await sync({force:true});
      if(!current())return;
      renderShell();honorUI.schedule();if(state.dirty)queueSync();
      if(state.cloudStatus!=='error'){void tvCheckReleases();void checkFollowing();}
      if(state.page==='search')void loadDiscovery();
      // Explore remains separate until the user explicitly chooses to merge it from Modus.
    }
  }
  function exitAccount() {
    if(read(KEYS.active,null)?.id===state.account?.id)removeKey(KEYS.active);
    transition=false;clearAccountViews();dismissAccountNotice();resetAvatar();
    dismissMove?.();tycheAdds.clear();recSeed='';state.folder='all';tycheModeChanged(true);
    clearTimeout(syncTimer);stopReleaseJob();state.generation++;iqReset();resetOwner();state.account=null;state.base=emptySnapshot();state.cloudVersion=null;state.dirty=false;state.syncing=false;state.cloudStatus='local';state.cloudError='';
    state.data=state.explore;state.chat=[];state.askBusy=false;state.askError='';state.discoveryStarted=false;
    state.page='search';state.tab='watchlist';state.folder='all';state.decade='all';state.ratingFilter='all';
    if(location.hash!=='#search')history.replaceState(null,'','#search');
    closeModal();renderShell();honorUI.schedule();
    if(!$('shell').hidden)void loadDiscovery();
  }
  async function signOut(discard=false) {
    if(!state.account||transition||authPending)return;
    if(state.syncing){toast('Wait for the current sync to finish.');return;}
    if(state.dirty&&!discard){await sync();if(state.dirty){
      confirmAction('Unsynced changes','Your edits haven’t synced. To keep a copy, tap Modus → Data & privacy → Export JSON before signing out.','Discard and sign out',()=>signOut(true));
      return;
    }}
    if(state.syncing){toast('Wait for the current sync to finish.');return;}
    const id=state.account.id;transition=true;
    try {const result=await cloud.signOut();exitAccount();await forgetAccount(id);toast('Signed out.');if(result?.offlineLocal)location.reload();}
    catch(error){toast('Sign out failed: '+safeError(error));}finally{transition=false;}
  }
  function authModal(mode='signin',prefill='') {
    if(authPending||transition)return;
    const signup=mode==='signup',reset=mode==='reset',resend=mode==='resend';
    const title=signup?'Create account':reset?'Reset password':resend?'Resend confirmation':'Sign in';
    if(state.account&&signup){toast('Sign out before creating another account.');return;}
    const email=el('input',{type:'email',name:'email',autocomplete:'email',required:true,maxlength:254,placeholder:'you@example.com',value:prefill});
    const password=reset||resend?null:el('input',{type:'password',name:'password',autocomplete:signup?'new-password':'current-password',required:true,minlength:signup?8:1,maxlength:128,placeholder:'Password'});
    const repeated=signup?el('input',{type:'password',name:'confirm-password',autocomplete:'new-password',required:true,minlength:8,maxlength:128,placeholder:'Repeat password'}):null;
    const status=el('p',{class:'fine basher-auth-status',role:'status','aria-live':'polite'});
    const submit=el('button',{type:'submit',class:'button primary'},reset?'Send reset email':resend?'Send confirmation email':title);
    const link=(label,next)=>el('button',{type:'button',class:'button quiet compact',onclick:()=>{if(!authPending)authModal(next,email.value);}},label);
    const switchers=signup||reset||resend?[link('Back to sign in','signin')]:
      [...(state.account?[]:[link('Create account','signup')]),link('Forgot password?','reset'),link('Resend confirmation','resend')];
    const form=el('form',{class:'auth-form basher-auth-form'},
      reset?el('p',{},'Enter the email address on your account. Use the link in your inbox to set a new password.'):
      resend?el('p',{},'Request another confirmation link if the original expired or never arrived.'):null,
      field('Email',email),password?field('Password',password,signup?'At least 8 characters. Use a strong, unique password.':null):null,
      repeated?field('Confirm password',repeated):null,status,el('div',{class:'dialog-actions'},submit));
    openQuickModal(title,form,el('div',{class:'basher-auth-switchers'},switchers));
    const token=state.detailToken,current=()=>$('modal').open&&state.detailToken===token;
    const inputs=[email,password,repeated].filter(Boolean),buttons=[submit,...switchers];
    form.addEventListener('submit',event=>{event.preventDefault();void perform(async()=>{
      if(authPending||transition||!current())return;
      if(!navigator.onLine){status.textContent='Connect to the internet and try again.';return;}
      if(signup&&state.account){status.textContent='Sign out before creating a new account.';return;}
      if(signup&&(password.value.length<8||password.value!==repeated.value)){status.textContent='Use at least 8 characters and make sure both passwords match.';return;}
      authPending=true;for(const n of [...inputs,...buttons])n.disabled=true;
      status.textContent=signup?'Requesting account creation…':reset||resend?'Requesting email…':'Signing in…';
      let completed=false;
      try {
        if(reset||resend){
          await (reset?cloud.requestPasswordReset(email.value.trim()):cloud.resendConfirmation(email.value.trim()));
          completed=true;
          showAccountNotice(reset?'If an account matches this email, a password reset link should arrive. Check spam as well.':
            'If an account needs confirmation, a new link should arrive. Check spam as well.',current()?status:null);
          return;
        }
        const result=await (signup?cloud.signUp(email.value.trim(),password.value):cloud.signIn(email.value.trim(),password.value));
        if(!result?.session){
          if(!signup)throw new Error('Sign-in did not create a session. Try again.');
          completed=true;
          showAccountNotice('Check your inbox for a confirmation link, then sign in. If you already have an account, use sign in or reset your password instead.',current()?status:null);
          return;
        }
        let user=result.user||result.session.user,verified=false;
        const signedInId=user?.id;
        if(state.account&&state.dirty&&user.id!==state.account.id){
          if(current())status.textContent='Your previous account has unsynced changes. Sign in with that same account or export its library before switching.';
          await cloud.signOut().catch(()=>{});return;
        }
        try{user=await cloud.verifiedUser();verified=true;}catch{/* Owner controls remain off unless verified. */}
        if(!user?.id||user.id!==signedInId)throw new Error('The account changed during sign-in. Please sign in again.');
        signInDestination();await enterAccount(user,{verified});
      }catch(error){if(current())status.textContent=safeError(error);else toast(safeError(error));}
      finally{
        authPending=false;for(const n of [...inputs,...buttons])n.disabled=false;
        if(password)password.value='';if(repeated)repeated.value='';
        if(completed&&current()){submit.disabled=true;submit.textContent='Email requested';}
      }
    });});
  }
  // Use the existing project, session and publishable key. Never persist extra
  // credentials, phone numbers or the short-lived password verification session.
  async function authCall(path,method='GET',body,token){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),path.startsWith('/functions/')?55000:18000);
    try{
      const response=await fetch(new URL(path,askEndpoint).href,{
        method,cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
        headers:{apikey:publicApiKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
        body:body?JSON.stringify(body):undefined
      });
      const data=await response.json().catch(error=>{
        if(response.ok&&path.startsWith('/rest/v1/rpc/film_sync_')){
          // A legitimate null head means no cloud record. An interrupted
          // response must never look like an empty account.
          if(error instanceof SyntaxError)throw Error('Could not verify the sync response. Please try Sync now again.');
          throw error;
        }
        return null;
      });
      if(!response.ok){
        const error=new Error('Request failed.');
        error.httpStatus=response.status;error.apiCode=data?.code;error.detail=data?.message;
        error.reason=response.status===429?'too_many':data?.error_code||data?.error||'unavailable';
        throw error;
      }
      return data;
    }finally{clearTimeout(timer);}
  }
  async function accountToken(id){
    const session=await cloud.session();
    if(!id||state.account?.id!==id||!session?.access_token||session.user?.id!==id)throw Error('Account changed.');
    return session.access_token;
  }
  async function smsAvailable(){
    const config=await authCall('/auth/v1/settings');
    return config?.external?.phone===true&&config.phone_autoconfirm===false;
  }
  function phoneSecurity(contact,id,current){
    const line=el('p',{class:'basher-account-contact'},contact.phone||'No phone number linked');
    const status=el('p',{class:'fine basher-auth-status',role:'status'},'Checking text message availability…');
    const section=el('section',{class:'basher-account-security-form'},el('h3',{},'Phone number'),line,status);
    const unavailable='Text message verification is currently unavailable.';
    void smsAvailable().then(enabled=>{
      if(!current())return;
      if(!enabled){status.textContent=unavailable;return;}
      const phone=el('input',{type:'tel',inputmode:'tel',autocomplete:'tel',placeholder:'+1 555 555 0100',maxlength:30,required:true});
      const otp=el('input',{type:'text',autocomplete:'one-time-code',inputmode:'numeric',maxlength:10,required:true});
      const submit=el('button',{type:'submit',class:'button primary'},'Send verification code');
      const change=el('button',{type:'button',class:'button quiet'},'Start over');
      const form=el('form',{class:'auth-form'});
      let number='';
      const reset=()=>{
        number='';otp.value='';submit.textContent='Send verification code';status.textContent='';
        form.replaceChildren(field('New phone number',phone,'Include your country code. A verification code will be sent by text.'),status,submit);
      };
      change.onclick=()=>{if(!authPending){reset();phone.focus();}};
      form.onsubmit=async e=>{
        e.preventDefault();
        if(!current()||authPending)return;
        const destination=phone.value.replace(/[\s().-]/g,'');
        if(!/^\+[1-9]\d{6,14}$/.test(destination)){status.textContent='Enter a phone number with + and your country code.';return;}
        if(number&&!/^\d{4,10}$/.test(otp.value.trim())){status.textContent='Enter the code from your text.';return;}
        if(!navigator.onLine){status.textContent='Connect to the internet and try again.';return;}
        authPending=submit.disabled=phone.disabled=otp.disabled=change.disabled=true;
        status.textContent=number?'Verifying…':'Requesting code…';
        try{
          const jwt=await accountToken(id);
          if(!current())return;
          if(!number){
            if(!await smsAvailable()){status.textContent=unavailable;return;}
            if(!current())return;
            const user=await authCall('/auth/v1/user','PUT',{phone:destination,channel:'sms'},jwt);
            if(!current()||user?.id!==id)throw Error();
            number=destination;submit.textContent='Verify number';
            status.textContent='Enter the code sent to '+number+'.';
            form.replaceChildren(field('Verification code',otp),status,el('div',{class:'dialog-actions'},change,submit));
          }else{
            const verified=await authCall('/auth/v1/verify','POST',{type:'phone_change',phone:number,token:otp.value.trim()},jwt);
            if(!current()||(verified?.user?.id||verified?.id)!==id)throw Error();
            const updated=await cloud.loadContact(id);
            if(!current()||str(updated.phone).replace(/^\+/,'')!==number.slice(1))throw Error();
            line.textContent=number;reset();phone.value='';status.textContent='Phone number verified.';
          }
        }catch(err){
          if(current())status.textContent=err.reason==='too_many'?'Please wait before trying again.':
            number?'Could not verify this code. Check the code or start over.':'Could not send a code. Check your number and try again later.';
        }finally{authPending=submit.disabled=phone.disabled=otp.disabled=change.disabled=false;}
      };
      reset();section.append(form);
    }).catch(()=>{if(current())status.textContent=unavailable;});
    return section;
  }
  function deletionReview(id,email){
    if(transition||authPending||!email||id!==state.account?.id||state.account.isOwner)return;
    const phrase='DELETE MY ACCOUNT',generation=state.generation;
    const pass=el('input',{type:'password',autocomplete:'current-password',required:true,maxlength:256});
    const typed=el('input',{type:'text',autocomplete:'off',spellcheck:'false',required:true,autocapitalize:'characters'});
    const status=el('p',{class:'fine basher-auth-status',role:'alert'});
    const cancel=el('button',{type:'button',class:'button quiet',onclick:()=>{if(!authPending)void accountSecurity();}},'Cancel');
    const submit=el('button',{type:'submit',class:'button danger'},'Permanently delete account');
    const backup=el('button',{type:'button',class:'button quiet',onclick:()=>{if(id===state.account?.id)exportData(state.data,'account');}},'Export JSON');
    const form=el('form',{class:'auth-form basher-account-security-form'},
      el('p',{},'Permanently delete '+email+' and its profile, cloud library, ratings, notes and activity? You will be signed out on every device. This cannot be undone.'),
      el('p',{class:'fine'},'Your separate guest library stays on this device. Save a backup first if you want to keep a copy.'),backup,
      field('Current password',pass),field('Type '+phrase,typed),status,el('div',{class:'dialog-actions'},cancel,submit));
    openQuickModal('Delete account',form);
    $('modal-body').scrollTop=0;
    $('modal-title').focus({preventScroll:true});
    const same=()=>id===state.account?.id&&generation===state.generation;
    const active=()=>same()&&form.isConnected&&$('modal').open;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(authPending||transition||!active())return;
      if(typed.value!==phrase){status.textContent='Type '+phrase+' exactly to confirm.';return;}
      if(!navigator.onLine||state.syncing||state.dirty){status.textContent='Finish syncing your library before deleting your account.';return;}
      const close=$('modal').querySelector('[data-action="close-modal"]');
      const controls=[pass,typed,submit,backup,cancel,close].filter(Boolean);
      authPending=true;controls.forEach(n=>n.disabled=true);
      status.textContent='Verifying password…';
      let token,submitted=false,deleted=false;
      try{
        await accountToken(id);
        if(!active())return;
        // The password goes only to Supabase Auth. It never reaches the deletion function.
        const fresh=await authCall('/auth/v1/token?grant_type=password','POST',{email,password:pass.value});
        token=fresh?.access_token;pass.value='';
        if(!token||fresh?.user?.id!==id||!active()||state.syncing||state.dirty)throw Error();
        await accountToken(id);
        if(!active()||state.syncing||state.dirty)throw Error();
        transition=true;clearTimeout(syncTimer);submitted=true;status.textContent='Deleting account…';
        const done=await authCall('/functions/v1/basher-delete-account','POST',{confirmation:phrase},token);
        if(done?.deleted!==true)throw Error();
        deleted=true;
        await forgetAccount(id);
        for(const part of ['following','history'])removeKey(KEYS.prefs+':'+id+':'+part);
        // Avoid signing out an unrelated account if a second tab just switched users.
        const authKey=KEYS.prefs.replace(/v2-preferences$/,'auth-v2');
        if(same()){
          const session=await cloud.session().catch(()=>null);
          if(session?.user?.id===id)await cloud.signOut().catch(()=>{});
          if(read(authKey,null)?.user?.id===id)removeKey(authKey);
          if(same()){exitAccount();toast('Account deleted.');}
        }
      }catch(err){
        const message=({
          too_many:'Please wait before trying again.',
          transfer_project_ownership_first:'Transfer ownership before deleting this account.',
          transfer_legion_first:'Transfer your Legion before deleting this account.',
          mfa_required:'Additional verification is required. Your account has not been deleted.',
          recent_password_signin_required:'Sign in with your password and try again.'
        })[err.reason]||(submitted?'Deletion was not confirmed. Your photo may have been removed. Sign in again to check before retrying.':'Could not verify this account. Check your current password and connection.');
        if(active())status.textContent=message;else if(same())toast(message);
      }finally{
        if(token&&!deleted)void authCall('/auth/v1/logout?scope=local','POST',undefined,token).catch(()=>{});
        if(submitted)transition=false;
        authPending=false;pass.value='';controls.forEach(n=>n.disabled=false);
      }
    };
  }
  async function accountSecurity(){
    if(!state.account||transition||authPending)return;
    const accountId=state.account.id,generation=state.generation;
    const back=()=>{closeModal();modusSection='account';navigate('settings',{focus:false});};
    openQuickModal('Sign-in & security',loading('Reading your account…'));
    const token=state.detailToken,current=()=>$('modal').open&&state.detailToken===token&&state.account?.id===accountId&&state.generation===generation&&!transition;
    if(!navigator.onLine){if(current())set('modal-body',notice('Connect to the internet to view or change sign-in information.'),btn('Close','close-modal'));return;}
    let contact;
    try{contact=await cloud.loadContact(accountId);}
    catch(error){if(current())set('modal-body',notice(safeError(error),'error'),btn('Close','close-modal'));return;}
    if(!current())return;
    const newEmail=el('input',{type:'email',name:'new-email',autocomplete:'email',required:true,maxlength:254,placeholder:'New email address'});
    const sendEmail=el('button',{type:'submit',class:'button primary'},'Request email change');
    const emailStatus=el('p',{class:'fine basher-auth-status',role:'status','aria-live':'polite'});
    const emailForm=el('form',{class:'auth-form basher-account-security-form'},
      el('h3',{},'Email address'),el('p',{class:'basher-account-contact'},contact.email||'No verified email'),
      contact.pendingEmail?el('p',{class:'fine'},'Pending change to '+contact.pendingEmail+'. Complete the confirmation links before signing in with it.'):null,
      field('New email',newEmail,'For your protection, confirm the links sent to your current and new addresses before using the new email.'),
      emailStatus,el('div',{class:'dialog-actions'},sendEmail));
    emailForm.addEventListener('submit',event=>{event.preventDefault();void perform(async()=>{
      if(!current()||authPending||!navigator.onLine)return;
      authPending=true;sendEmail.disabled=true;newEmail.disabled=true;emailStatus.textContent='Requesting change…';
      try{
        const result=await cloud.changeEmail(accountId,newEmail.value.trim());
        if(current()){emailStatus.textContent=result.confirmed?'Email change confirmed. Reopen this panel to verify your new address.':'Check both email inboxes and complete the confirmation links. Keep using your current address until the change is verified.';newEmail.value='';}
      }catch(error){if(current())emailStatus.textContent=safeError(error);}
      finally{authPending=false;sendEmail.disabled=false;newEmail.disabled=false;}
    });});
    const pass=el('input',{type:'password',name:'new-password',autocomplete:'new-password',required:true,minlength:8,maxlength:128});
    const passConfirm=el('input',{type:'password',name:'repeat-new-password',autocomplete:'new-password',required:true,minlength:8,maxlength:128});
    const nonce=el('input',{type:'text',name:'password-code',autocomplete:'one-time-code',inputmode:'numeric',maxlength:6,pattern:'[0-9]{6}',placeholder:'Six-digit code'});
    const passwordStatus=el('p',{class:'fine basher-auth-status',role:'status','aria-live':'polite'});
    const savePass=el('button',{type:'submit',class:'button primary'},'Change password');
    const codeButton=el('button',{type:'button',class:'button secondary compact',onclick:()=>void perform(async()=>{
      if(!current()||authPending||!navigator.onLine)return;
      authPending=true;savePass.disabled=true;codeButton.disabled=true;passwordStatus.textContent='Requesting verification code…';
      try{await cloud.requestPasswordCode(accountId);if(current())passwordStatus.textContent='Check your registered email for a verification code.';}
      catch(error){if(current())passwordStatus.textContent=safeError(error);}
      finally{authPending=false;savePass.disabled=false;codeButton.disabled=false;}
    })},'Send verification code');
    const passwordForm=el('form',{class:'auth-form basher-account-security-form'},el('h3',{},'Password'),
      field('New password',pass,'At least 8 characters. Use a unique password.'),
      field('Confirm new password',passConfirm),
      field('Verification code (when required)',nonce),
      codeButton,passwordStatus,el('div',{class:'dialog-actions'},savePass));
    passwordForm.addEventListener('submit',event=>{event.preventDefault();void perform(async()=>{
      if(!current()||authPending||!navigator.onLine)return;
      if(pass.value.length<8||pass.value!==passConfirm.value){passwordStatus.textContent='Use at least 8 characters and make sure both passwords match.';return;}
      const controls=[savePass,codeButton,pass,passConfirm,nonce];authPending=true;
      for(const n of controls)n.disabled=true;
      passwordStatus.textContent='Saving password…';
      try{await cloud.changePassword(accountId,pass.value,nonce.value);if(current()){passwordStatus.textContent='Your password was changed.';nonce.value='';}}
      catch(error){if(current())passwordStatus.textContent=safeError(error);}
      finally{authPending=false;for(const n of controls)n.disabled=false;pass.value='';passConfirm.value='';}
    });});
    const phoneSection=phoneSecurity(contact,accountId,current);
    const deletionSection=el('section',{class:'basher-account-security-form'},el('h3',{},'Account deletion'),
      state.account.isOwner?el('p',{class:'fine'},'Transfer ownership before deleting this account.'):
      contact.email?el('button',{type:'button',class:'button danger',onclick:()=>{if(current())deletionReview(accountId,contact.email);}},'Delete account'):
      el('p',{class:'fine'},'A verified email address is required.'));
    set('modal-body',emailForm,passwordForm,phoneSection,deletionSection,el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:back},'Done')));
  }
  async function bootstrap() {
    state.page=entryPage();appearance();renderShell();
    const active=read(KEYS.active,null);
    let cached;
    if(active?.id){
      transition=true;
      try{cached=await cachedAccount(active.id);}
      catch{showAccountNotice('Could not open your saved library. Close other Film Ledger tabs and reopen the app. Your local copy was kept.');return;}
      finally{transition=false;}
    }
    if(active?.id&&cached) {
      const account=cached.account;
      state.account={...account,isOwner:false};state.data=cached.data;state.base=cached.base;state.dirty=cached.dirty;state.cloudVersion=cached.cloudVersion;state.cloudStatus='offline';selectLocalAccount(active.id);renderShell();
    }
    if(cloud.configured()) {
      try {
        const session=await cloud.session();
        if(session?.user&&state.account?.id&&state.dirty&&session.user.id!==state.account.id){
          // Do not silently replace the dirty account cache with a different session.
          await cloud.signOut().catch(()=>{});
          state.cloudStatus='error';state.cloudError='Sign in with the original account or export its unsynced library before switching.';rememberAccount();renderHeader();
        }else if(session?.user) {
          let user=session.user,verified=false;
          if(navigator.onLine)try{user=await cloud.verifiedUser();verified=true;}catch{/* session remains available but no owner */}
          await enterAccount(user,{verified,resume:!!cached});
        }else if(state.account&&!state.dirty){const id=state.account.id;exitAccount();await forgetAccount(id);}
        else if(state.account){state.cloudStatus='error';state.cloudError='Account session expired. Export unsynced data or sign in again.';renderHeader();}
        authSubscription=await cloud.onAuthChange((event,session)=>{
          if(authPending||transition)return;
          if(event==='SIGNED_OUT'&&state.account){
            if(!state.dirty){const id=state.account.id;exitAccount();void forgetAccount(id);}
            else{resetOwner();refreshOwnerViews();state.cloudStatus='error';state.cloudError='Session ended. Sign in again or export your unsynced library.';rememberAccount();renderHeader();if(state.page==='settings')renderSettings();}
          }
          if(event==='TOKEN_REFRESHED'&&state.account?.id===session?.user?.id&&navigator.onLine)void perform(async()=>{const user=await cloud.verifiedUser();if(state.account?.id===user.id){state.account={...cloud.entitlements.fromUser(user,true),isOwner:can('ask')};rememberAccount();renderHeader();void checkOwner();}});
          if(event==='SIGNED_IN'&&session?.user&&state.account?.id!==session.user.id&&!state.dirty)void perform(async()=>{let u=session.user,v=false;try{u=await cloud.verifiedUser();v=true;}catch{}signInDestination();await enterAccount(u,{verified:v});});
        });
      }catch(error){if(state.account){state.cloudStatus=navigator.onLine?'error':'offline';state.cloudError=safeError(error);renderHeader();}}
    }
    if(!state.account){void tvCheckReleases();void checkFollowing();}
    // Keep a deliberate tab change made while account restoration was in flight.
    if(!$('shell').hidden)navigate(state.page,{focus:false});
    if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)) navigator.serviceWorker.register('./service-worker.js').catch(error=>console.warn('Offline installation unavailable',error));
  }
  // Items are edited in place. Adds grow the array and removals, imports and
  // account changes replace it, so each snapshot owns a separate key index.
  const itemIndexes=new WeakMap();
  function findItem(key){
    const items=state.data.items;
    if(items.length<150)return items.find(item=>item.key===key);
    let index=itemIndexes.get(items);
    if(!index||index.size!==items.length){
      index=new Map(items.map(t=>[t.key,t]));itemIndexes.set(items,index);
    }
    return index.get(key);
  }
  // Film Ledger · Tyche
  const tycheAdds=new Map();
  const tycheRequests={search:0,recommended:0,seasonal:0};
  const tycheHistory=new Set();
  const isLean=()=>state.prefs.mode==='compact';
  function titleDate(value){
    const date=str(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date ? date : '';
  }
  function duration(v) {
    const n=Math.round(Number(v));
    if(!Number.isFinite(n)||n<1)return '';
    return [n>=60?Math.floor(n/60)+'h':'',n%60?n%60+'m':''].filter(Boolean).join(' ');
  }
  function meta(t) {
    return [t.year,t.type==='movie'?'Movie':'TV',duration(t.runtime)].filter(Boolean).join(' · ');
  }
  // Touch scrolling should not have to start a separate animation for every
  // image and card that enters the viewport. Keep the navigation and reel motion.
  const touchScreen=window.matchMedia('(any-pointer: coarse)');
  function poster(title,opportunity=false) {
    const box=el('div',{class:'poster'});
    const indicator=opportunity?honorUI.emblem(title):null;
    const fallback=()=>{box.replaceChildren(el('div',{class:'poster-fallback'},tycheIcon('clapper'),el('span',{},title.title),el('small',{},'Poster unavailable')));if(indicator)box.append(indicator);};
    if(!title.posterPath)fallback();
    else{
      const size=can('highQualityPosters')?'w500':'w342';
      const img=el('img',{alt:'',loading:'lazy',decoding:'async',width:342,height:513});
      if(!touchScreen.matches)img.addEventListener('load',()=>{img.classList.add('basher-image-ready');},{once:true});
      img.addEventListener('error',()=>{
        if(archiveGrid?.grid.contains(box))archiveGrid=null;
        fallback();
      },{once:true});
      img.src='https://image.tmdb.org/t/p/'+size+title.posterPath;
      box.append(img);if(indicator)box.append(indicator);
    }
    return box;
  }
  function isNewAddition(item) {
    const receipt=item&&tycheAdds.get(item.key);
    return !!(receipt && receipt.owner===(state.account?.id||'') && receipt.generation===state.generation && item.addedAt===receipt.time);
  }
  function canUndo(item){
    return isNewAddition(item)&&item.status==='watchlist'&&item.rating==null&&!item.folderIds.length&&
      !Object.values(state.data.ranks).some(row=>row.includes(item.key))&&!tycheAdds.get(item.key).changed;
  }
  function undoAddition(key){
    if(transition){toast('Wait for your library to load.');return;}
    if(!canUndo(findItem(key))){toast('Open the saved title to review it.');return;}
    tycheAdds.delete(key);removeItem(key);
  }
  // Tyche 3: quick actions use the same library mutators as the detail dialog.
  // Keep the cloud snapshot's established 0–10 scale; present whole percentages.
  function ratingPercent(value){return value==null?'':String(Math.round(value*10));}
  function formatRating(value){return value==null?'—':ratingPercent(value)+'%';}
  function score(item){return item?.rating==null?'Not rated':formatRating(item.rating);}
  function parseRating(value){
    const text=String(value).trim();
    if(!/^\d{1,3}%?$/.test(text))return null;
    const n=Number(text.replace(/%$/,''));
    return n>=0&&n<=100?n/10:null;
  }
  function openQuickModal(title,...contents){
    // An outstanding details request must never replace a quick-action dialog.
    state.detail=null;state.detailToken++;showModal(title,...contents);
  }
  // Only the latest manual move can be reversed. A rating or a completed
  // watch is permanent here, as in updateItem and the cloud reconciler.
  function moveTitle(key,stage){
    const item=findItem(key);
    if(!item||item.status==='watched'||!['next','now','watchlist'].includes(stage))return;
    const next=stage==='watchlist'?{status:'watchlist'}:{status:'watching',watching:stage};
    if(item.status===next.status&&(stage==='watchlist'||item.watching===stage))return;
    const previous={status:item.status,watching:item.watching,statusAt:item.statusAt};
    if(!updateItem(key,next))return;
    if(state.detail?.key===key)closeModal();
    showMoveUndo(item,previous,stage==='watchlist'?'Watchlist':stage==='next'?'Up Next':'Watching Now');
  }
  function showMoveUndo(item,previous,destination){
    const {key,title,addedAt,status,watching,statusAt}=item;
    const generation=state.generation,owner=state.account?.id,host=$('toast');
    dismissMove?.();clearTimeout(toastTimer);
    const dismiss=()=>{
      if(dismissMove!==dismiss)return;
      dismissMove=null;clearTimeout(toastTimer);
      host.hidden=true;host.classList.remove('basher-move-toast');host.replaceChildren();
    };
    const undo=()=>{
      if(dismissMove!==dismiss)return;
      dismiss();
      if(transition||state.generation!==generation||state.account?.id!==owner)return;
      const live=findItem(key);
      if(!live||live.addedAt!==addedAt||live.status!==status||live.watching!==watching||
        live.statusAt!==statusAt||live.rating!=null){toast('This title has changed.');return;}
      // Read the live record and restore only the list, stage and recent-sort date.
      if(updateItem(key,previous))toast('Move undone.');
    };
    dismissMove=dismiss;
    const start=()=>{if(dismissMove===dismiss){clearTimeout(toastTimer);toastTimer=setTimeout(dismiss,12000);}};
    const controls=el('div',{class:'basher-move-actions',onfocusin:()=>clearTimeout(toastTimer),onfocusout:start},
      el('span',{class:'basher-move-text'},el('small',{},title),el('span',{},'Moved to '+destination)),
      el('button',{type:'button',class:'basher-move-undo','aria-label':'Undo move of '+title+' to '+destination,onclick:undo},tycheIcon('undo'),'Undo'),
      el('button',{type:'button',class:'basher-move-dismiss','aria-label':'Dismiss move message',onclick:dismiss},tycheIcon('close')));
    host.replaceChildren(controls);host.classList.add('basher-move-toast');host.hidden=false;start();
  }
  function openRating(key,candidate=null,surprise=false){
    const item=findItem(key)||candidate;if(!item)return;
    const generation=state.generation;
    const input=el('input',{type:'text',inputmode:'numeric',name:'rating',autocomplete:'off',maxlength:4,
      'aria-label':'Rating percentage from 0 to 100',placeholder:'76',value:ratingPercent(item.rating),required:true});
    const warning=el('p',{class:'rating-error',role:'alert'});
    const preview=el('p',{class:'ty-rating-preview','aria-live':'polite'});
    const updatePreview=()=>{const value=parseRating(input.value);preview.textContent=value===null?'':formatRating(value);};
    updatePreview();
    let favorite=item.favorite===true;
    const heart=item.type==='movie'?movieFavorite(favorite,next=>{favorite=next;}):null;
    const form=el('form',{class:'ty-rating-form'},el('p',{class:'ty-dialog-title'},item.title),
      el('div',{class:'ty-rating-entry'},input,el('span',{},'%')),
      preview,el('p',{class:'fine'},'Enter a whole number from 0 to 100.'),heart,warning,
      item.television?.tracking?el('p',{class:'fine'},'Rating this series leaves your episode ratings and progress unchanged.'):item.status!=='watched'?el('p',{class:'fine'},'Saving your rating also marks this title as watched.'):null,
      el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:closeModal},'Cancel'),
        el('button',{type:'submit',class:'button primary'},'Save rating')));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(generation!==state.generation||(!candidate&&!findItem(key))){closeModal();return;}
      const rating=parseRating(input.value);
      if(rating===null){warning.textContent='Use a whole number from 0 to 100, like 85.';input.setAttribute('aria-invalid','true');input.focus();return;}
      if(candidate&&!findItem(key))addResult(key,'',surprise);
      if(updateItem(key,{rating,...(heart&&favorite!==!!item.favorite?{favorite}:{})})){closeModal();toast(item.status==='watched'?'Rated '+formatRating(rating)+' · Watched':'Rating saved.');}
    });
    input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');warning.textContent='';updatePreview();});
    openQuickModal('Rate title',form);input.focus();input.select();
  }
  function confirmRemoveTitle(key){
    const item=findItem(key);if(!item)return;
    const generation=state.generation;
    state.detail=null;state.detailToken++;
    confirmAction('Delete title?','Remove '+item.title+' from your library, including its rating and folder assignments?','Delete',()=>{
      if(generation===state.generation&&!transition)removeItem(key);
    });
  }
  function titleActions(item,{details=true,archiveMode='',removable=!archiveMode}={}){
    const posterCard=archiveMode==='posters',watchlist=item.status==='watchlist';
    const canQueue=watchlist||(item.status==='watching'&&item.watching==='now');
    const canStart=watchlist||(item.status==='watching'&&item.watching==='next');
    const ratingLabel=item.rating==null?'Rate':'Edit rating';
    const key=item.key,action=(name,fn,cls='',label=name,secondary=true)=>el('button',{type:'button',
      class:'ty-quick '+cls+(details&&secondary&&!archiveMode?' basher-desktop-action':'')+(details&&!secondary?' basher-primary-detail':''),
      'data-focus-key':key+':'+name,'aria-label':label+' — '+item.title,title:label!==name?label:null,onclick:fn},name);
    const compactLabels=posterCard&&watchlist;
    return el('div',{class:'ty-title-actions'+(archiveMode?' basher-archive-actions':details?' basher-card-actions':''),role:'group','aria-label':'Actions for '+item.title},
      details&&!posterCard?action('Details',()=>void perform(()=>openDetails(key)),'','Details',false):null,
      canQueue?action(compactLabels?'Next':'Up Next',()=>moveTitle(key,'next'),'','Move to Up Next'):null,
      canStart?action(compactLabels?'Now':'Start',()=>moveTitle(key,'now'),'','Start watching now'):null,
      action(ratingLabel,()=>openRating(key),'ty-rate'),
      !details&&item.type==='movie'&&item.status==='watched'&&item.rating!=null?movieFavorite(item.favorite===true,next=>{
        if(!updateItem(key,{favorite:next}))return false;
        if(state.detail?.key===key)renderDetail();
      }):null,
      archiveMode&&!posterCard?fileButton(item):null,
      removable?action('Delete',()=>confirmRemoveTitle(key),'danger','Delete'):null);
  }
  function folderScope(){
    if(state.folder!=='all'&&!state.data.folders.some(f=>f.id===state.folder))state.folder='all';
    return state.page==='profile'?'all':state.folder;
  }
  function inFolder(item){const folder=folderScope();return folder==='all'||item.folderIds.includes(folder);}
  // Release-decade filters and named folders are different concepts.
  // Do not delete or change any imported folder or title membership.
  function folderDecade(name){
    const match=String(name||'').trim().match(/^((?:18|19|20|21)\d0)\s*['’]?\s*s?$/i);
    return match?Number(match[1]):null;
  }
  function sortedFolders(){
    return [...state.data.folders].sort((a,b)=>{
      const x=folderDecade(a.name),y=folderDecade(b.name);
      if(x!==null&&y!==null)return x-y||a.name.localeCompare(b.name);
      if(x!==null)return -1;if(y!==null)return 1;
      return a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'});
    });
  }
  function folderFilter(){
    folderScope();
    const folders=sortedFolders(),watchlist=state.page==='library'&&state.tab==='watchlist';
    const visible=watchlist?folders.filter(f=>folderDecade(f.name)===null||state.folder===f.id):folders;
    return el('div',{class:'filters ty-shared-folders secondary-control','aria-label':'Folders'},
      pressed('All folders','library-folder','all',state.folder==='all'),
      visible.map(f=>pressed(watchlist&&folderDecade(f.name)!==null?'Folder: '+f.name:f.name,'library-folder',f.id,state.folder===f.id)),
      btn('Manage folders','folders',{compact:true}));
  }
  function folderLabels(item,folders){
    if(!item||isLean()||state.page==='profile'||!item.folderIds.length)return null;
    const names=[...new Set((folders||sortedFolders()).filter(f=>item.folderIds.includes(f.id)).map(f=>folderDecade(f.name)===null?f.name:folderDecade(f.name)+'s'))];
    return names.length?el('p',{class:'ty-folder-labels'},names.join(' · ')):null;
  }
  // Archive selection is transient. Keep keys across searches, tabs and
  // windowed batches, never across accounts or different media libraries.
  let folderBatch=null;
  function endFolderBatch(){
    if(!folderBatch)return;
    folderBatch=null;
    archiveGrid=null;
    $('archive-batch-bar')?.remove();
  }
  function startFolderBatch(){
    closeModal();
    if(state.page!=='library'||folderBatch)return;
    if(transition){toast('Wait for your library to load.');return;}
    folderBatch={generation:state.generation,media:state.media,keys:new Set(),matches:[],selectedHere:0};
    archiveGrid=null;
    const bar=el('div',{id:'archive-batch-bar',role:'group','aria-label':'File selected titles'},
      el('button',{type:'button',onclick:()=>{
        endFolderBatch();renderLibrary();$('archive-folders')?.focus({preventScroll:true});
      }},'Cancel'),
      el('button',{type:'button',id:'archive-batch-all',onclick:toggleFolderMatches}),
      el('button',{type:'button',id:'archive-batch-add','aria-haspopup':'dialog',onclick:pickBatchFolder},
        'Add to folder ',el('span',{id:'archive-batch-count',role:'status'})));
    document.querySelector('.bottom-nav').prepend(bar);
    renderLibrary();
    $('library-content').querySelector('.archive-batch-title')?.focus({preventScroll:true});
  }
  function refreshFolderBar(){
    const {keys,matches,selectedHere}=folderBatch;
    const all=$('archive-batch-all');
    all.disabled=!matches.length;
    all.textContent=matches.length&&selectedHere===matches.length?'Deselect all':'Select all';
    all.title=all.textContent+' matching titles in this tab';
    $('archive-batch-count').textContent='('+keys.size.toLocaleString()+')';
    $('archive-batch-add').disabled=!keys.size;
  }
  function toggleFolderMatches(){
    const {keys,matches,selectedHere}=folderBatch;
    const select=matches.length!==selectedHere;
    for(const {key} of matches)select?keys.add(key):keys.delete(key);
    folderBatch.selectedHere=select?matches.length:0;
    for(const button of $('library-content').querySelectorAll('.archive-batch-title')){
      button.setAttribute('aria-pressed',String(select));
    }
    refreshFolderBar();
  }
  function folderBatchCard(title,mode){
    const {key}=title, batch=folderBatch;
    const posterMode=mode==='posters';
    const toggle=el('button',{type:'button',class:'archive-batch-title','data-key':key,
      'aria-pressed':String(batch.keys.has(key)),onclick:()=>{
        if(batch!==folderBatch)return;
        const selected=batch.keys.has(key);
        if(selected)batch.keys.delete(key);else batch.keys.add(key);
        batch.selectedHere+=selected?-1:1;
        toggle.setAttribute('aria-pressed',String(!selected));
        refreshFolderBar();
      }},
      mode==='dots'?null:poster(title),
      el('span',{class:'archive-batch-info'},el('strong',{},title.title),el('span',{},meta(title))),
      el('span',{class:'archive-batch-mark','aria-hidden':'true'}));
    return el('article',{class:(posterMode?'poster-card':'list-card')+' ty-library-card archive-batch-item'},toggle);
  }
  function pickBatchFolder(){
    const batch=folderBatch;
    if(!batch?.keys.size)return;
    const limit=cloud.entitlements.folderLimit(state.account);
    const name=el('input',{name:'new-folder',type:'text',maxlength:60,required:true,autocomplete:'off',placeholder:'Folder name'});
    const error=el('p',{class:'rating-error',role:'alert'});
    function add(folderId){
      if(batch!==folderBatch||batch.generation!==state.generation||state.media!==batch.media||state.page!=='library'){closeModal();return;}
      if(transition){error.textContent='Wait for your library to load.';return;}
      const items=state.data.items.filter(item=>item.type===batch.media&&batch.keys.has(item.key));
      if(items.length!==batch.keys.size){
        batch.keys=new Set(items.map(item=>item.key));
        closeModal();renderLibrary();toast('Your library changed. Check your selection and try again.');return;
      }
      const folders=state.data.folders;
      let folder=folders.find(f=>f.id===folderId);
      if(!folderId){
        const value=name.value.trim();
        if(!value){error.textContent='Enter a folder name.';return;}
        folder=folders.find(f=>f.name.toLowerCase()===value.toLowerCase());
        if(!folder){
          if(folders.length>=cloud.entitlements.folderLimit(state.account)){error.textContent='Folder limit reached.';return;}
          folder={id:uid(),name:value};
          folders.push(folder);
        }
      }
      if(!folder){error.textContent='That folder is no longer available. Choose another.';return;}
      // One change set for the local cache and sync. Never overwrite a
      // membership, re-rate an item or touch its watch history.
      const changedKeys=[],stamp=now();
      for(const item of items){
        if(item.folderIds.includes(folder.id))continue;
        item.folderIds=[...item.folderIds,folder.id];
        item.updatedAt=stamp;
        if(isNewAddition(item))tycheAdds.get(item.key).changed=true;
        changedKeys.push(item.key);
      }
      closeModal();endFolderBatch();
      if(changedKeys.length)commit({changedKeys});else renderLibrary();
      const n=changedKeys.length;
      toast(n?'Added '+n.toLocaleString()+(n===1?' title':' titles')+' to '+folder.name+'.':'Already in '+folder.name+'.');
    }
    const counts=new Map();
    for(const item of state.data.items)if(batch.keys.has(item.key)){
      for(const id of item.folderIds)counts.set(id,(counts.get(id)||0)+1);
    }
    const n=batch.keys.size;
    openQuickModal('Add to folder',el('div',{class:'archive-folder-picker'},
      el('p',{class:'fine'},n.toLocaleString()+(n===1?' title':' titles')+' selected. Existing folders stay the same.'),
      error,
      state.data.folders.length<limit?el('form',{class:'archive-batch-create',onsubmit:event=>{event.preventDefault();add();}},
        field('New folder',name),el('button',{type:'submit',class:'button primary'},'Create and add')):null,
      sortedFolders().map(folder=>{
        const all=counts.get(folder.id)===n;
        return el('button',{type:'button',class:'archive-folder-option archive-batch-destination',disabled:all,onclick:()=>add(folder.id)},
          el('span',{},folder.name),el('span',{},all?'Already added':''),el('span',{'aria-hidden':'true'},all?'✓':'›'));
      })));
  }

  function folderIcon(selected){
    const icon=tycheIcon('folder');
    if(selected){
      const mark=document.createElementNS(icon.namespaceURI,'path');
      mark.setAttribute('d','M12 19l3 3 5-6');
      icon.append(mark);
    }
    return icon;
  }
  function fileButton(item){
    return el('button',{type:'button',class:'archive-file','aria-haspopup':'dialog',
      title:'Edit folders','aria-label':'Edit folders — '+item.title,'data-focus-key':'folders:'+item.key,
      onclick:()=>assignFolders(item.key)},folderIcon(item.folderIds.length));
  }
  function assignFolders(key){
    const item=findItem(key);if(!item)return;
    const generation=state.generation,limit=cloud.entitlements.folderLimit(state.account);
    const fromDetails=state.detail?.key===key;
    const returnToDetails=()=>{
      if(fromDetails&&generation===state.generation&&findItem(key)&&!transition)void perform(()=>openDetails(key));
      else closeModal();
    };
    const checks=sortedFolders().map(f=>({id:f.id,node:el('input',{type:'checkbox',checked:item.folderIds.includes(f.id)})}));
    const labels=checks.map(c=>el('label',{class:'folder-check'},c.node,state.data.folders.find(f=>f.id===c.id).name));
    const atLimit=state.data.folders.length>=limit;
    const newName=el('input',{name:'new-folder',type:'text',maxlength:60,placeholder:'e.g. Favorites',disabled:atLimit,autocomplete:'off'});
    const error=el('p',{class:'rating-error',role:'alert'});
    const form=el('form',{class:'ty-folder-form'},el('p',{class:'ty-dialog-title'},item.title),
      el('fieldset',{class:'folder-fieldset'},el('legend',{},'Select folders for this title'),labels.length?labels:el('p',{class:'fine'},'Create a folder below to save this title in it.')),
      field('Create and assign a new folder',newName,atLimit?'You’ve reached the limit of '+limit+' folders.':'Optional'),error,
      el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:returnToDetails},fromDetails?'Back to details':'Cancel'),el('button',{type:'submit',class:'button primary'},'Save folders')));
    form.addEventListener('submit',event=>{
      event.preventDefault();const live=findItem(key);
      if(generation!==state.generation||!live||transition){closeModal();return;}
      const ids=new Set(checks.filter(c=>c.node.checked&&state.data.folders.some(f=>f.id===c.id)).map(c=>c.id));
      // Preserve any folder assigned elsewhere after the dialog was opened.
      for(const id of live.folderIds)if(!checks.some(c=>c.id===id))ids.add(id);
      const name=newName.value.trim();
      if(name){
        const existing=state.data.folders.find(f=>f.name.toLowerCase()===name.toLowerCase());
        if(existing)ids.add(existing.id);
        else{
          if(state.data.folders.length>=cloud.entitlements.folderLimit(state.account)){error.textContent='Folder limit reached.';return;}
          const folder={id:uid(),name};state.data.folders.push(folder);ids.add(folder.id);
        }
      }
      if(updateItem(key,{folderIds:[...ids]})){returnToDetails();toast('Folders saved.');}
    });
    openQuickModal('Folders',form);
  }

  function removeDiscoveryTitle(key){
    if(transition){toast('Wait for your library to load.');return;}
    const item=findItem(key);
    if(!item)return;
    if(canUndo(item))undoAddition(key);
    else confirmRemoveTitle(key);
  }
  // The two main tap targets in a bullet row are the title and the score.
  // Keep secondary actions in the same archive menu used by Inquire.
  function bulletCard(title,saved,library,surprise,details,folders){
    const key=title.key, item=saved||title;
    const metaLine=[item.year,duration(item.runtime)];
    if(library){
      const labels=folderLabels(item,folders);
      if(labels)metaLine.push(labels.textContent);
    }else if(saved){
      metaLine.push(isNewAddition(saved)?'✓ Added':'✓ '+statuses[saved.status]);
    }
    const caption=metaLine.filter(Boolean).join(' · ');
    const open=el('button',{type:'button',class:'title-button bullet-open','data-focus-key':'title:'+key,
      'aria-label':'Details — '+title.title+(caption?', '+caption:''),onclick:details},
      el('span',{class:'bullet-name'},title.title),caption?el('span',{class:'bullet-meta'},caption):null);
    const rated=saved?.rating!=null;
    const control=saved?el('button',{type:'button',class:'bullet-rate ty-rate'+(rated?' score ty-card-score':''),
      'aria-label':(rated?'Edit rating, '+score(saved):'Rate')+' — '+title.title,
      'data-focus-key':library?'rate:'+key:'add:'+key,onclick:()=>openRating(key)},rated?score(saved):'Rate'):
      el('button',{type:'button',class:'bullet-add ty-add','aria-label':'Add '+title.title+' to watchlist',
        'data-focus-key':'add:'+key,onclick:()=>addResult(key,'',surprise)},'Add to watchlist');
    const more=library&&item.status==='watched'&&state.page!=='profile'?null:quickButton(item,surprise);
    return el('article',{class:'list-card dot-card bullet-row'+(library?' ty-library-card':saved?' ty-saved':'')},
      open,library&&item.television?.tracking?tvCardLink(item):null,control,
      library&&state.page==='library'?fileButton(item):null,more);
  }
  function card(title,context,mode,folders) {
    const library=context==='library', key=title.key, saved=library?title:findItem(key);
    if(library&&state.page==='library'&&folderBatch)return folderBatchCard(title,mode);
    if(!library)state.runtimeCache.set(key,title);
    const surprise=context==='surprise';
    const details=()=>void perform(()=>openDetails(key,false,surprise));
    if(mode==='dots')return bulletCard(title,saved,library,surprise,details,folders);
    const art=el('button',{type:'button',class:'poster-button','aria-label':'View details for '+title.title,onclick:details},poster(title,!library));
    const label=el('button',{type:'button',class:'title-button','data-focus-key':'title:'+key,onclick:details},title.title);
    let action;
    const attrs={type:'button','data-focus-key':'add:'+key};
    if(isLean())action=[library&&state.page==='library'&&mode!=='posters'?fileButton(saved):null,quickButton(saved||title,surprise)];
    else if(library)action=saved?titleActions(saved,{archiveMode:state.page==='profile'?'':mode}):null;
    else if(!saved)action=el('button',{...attrs,class:'button primary ty-add',onclick:()=>addResult(key,'',surprise)},'Add to watchlist');
    else action=el('span',{class:'basher-saved-status'},saved.status==='watched'?'✓ Watched'+(saved.rating==null?'':' · '+formatRating(saved.rating)):isNewAddition(saved)?'✓ Added':'✓ In library');
    const ratingLabel=saved?.rating==null?'Rate':'Edit rating';
    // Restore keyboard focus from Add onto Rate, never Remove.
    const rate=!library&&saved?el('button',{...attrs,class:'basher-rate ty-quick',
      'aria-label':ratingLabel+' — '+title.title,onclick:()=>openRating(key)},ratingLabel):null;
    const remove=!library&&saved?el('button',{type:'button','data-focus-key':'remove:'+key,class:'basher-remove danger','aria-label':'Remove '+title.title+' from library',onclick:()=>removeDiscoveryTitle(key)},'Remove'):null;
    const cls=(mode==='posters'?'poster-card':'list-card')+(!library&&saved?' ty-saved':'')+(library?' ty-library-card':'');
    return el('article',{class:cls},art,
      library&&state.page==='library'&&mode==='posters'?fileButton(saved):null,el('div',{class:'card-body'},el('div',{class:'title-wrap'},label,el('p',{class:'title-meta'},meta(library?title:(saved||title))),
        library&&saved?.rating!=null?el('p',{class:'score ty-card-score'},score(saved)):null,
        library&&saved?.television?.tracking?tvCardLink(saved):null,
        library?folderLabels(saved,folders):null,
        library&&mode==='posters'&&!isLean()&&title.overview?el('p',{class:'ty-card-overview'},title.overview):null),el('div',{class:'card-action'+(!library?(saved?' basher-saved-actions':' basher-add-actions'):'')},action,
        !library&&mode!=='posters'?el('button',{type:'button',class:'basher-primary-detail ty-quick',
          'data-focus-key':key+':Details','aria-label':'Details — '+title.title,onclick:details},'Details'):null,isLean()?null:rate,isLean()?null:remove)));
  }

  function cards(titles,context,mode) {
    const folders=context==='library'&&!isLean()?sortedFolders():null;
    return el('div',{class:mode==='posters'?'poster-grid':'list-grid'},titles.map(t=>card(t,context,mode,folders)));
  }
  const libraryViewScope=()=>state.tab==='watching'?'watching-'+state.watchStage:state.tab;
  const rankingViewScope=()=>'rank-'+state.rankType;
  const viewKey=scope=>state.media+':'+scope;
  const viewMode=scope=>isLean()?'posters':state.prefs.views[viewKey(scope)]||'posters';
  function viewControl(context) {
    const control=segment(
      [['dots','•'],['list','≡'],['posters','□']],
      'view:'+viewKey(context),
      viewMode(context)
    );

    control.classList.add('view-symbols');
    control.setAttribute('aria-label',(viewNames[context]||'Title')+' view mode');

    ['Bullet view','List view','Poster view'].forEach(
      (label,i) => {
        control.children[i].replaceChildren(tycheIcon(['bullets','rows','grid'][i]));
        control.children[i].setAttribute('aria-label',label);
        control.children[i].title=label;
      }
    );

    return control;
  }
  // A single layout for switchable collections. Equal side columns keep
  // the three view buttons centered even when the count changes.
  function resultTools(views,summary=null,action=null,kind=''){
    summary?.classList.add('result-summary');
    action?.classList.add('result-action');
    return el('div',{class:'result-tools '+kind},summary,views,action);
  }
  function refreshResults(label,refresh,busy=false){
    return el('button',{type:'button',class:'ty-refresh','data-focus-key':'refresh:'+label,
      'aria-label':'Refresh '+label,disabled:busy,onclick:refresh},
      tycheIcon('refresh'),el('span',{},busy?'Loading…':'Refresh'));
  }
  function addResult(key,folderId='',surprise=false) {
    // The discovery cache is populated only by validated Edge Function results.
    // Free-form user input never constructs or inserts a library title.
    if(findItem(key)){toast('Already in your library.');return;}
    const title=state.runtimeCache.get(key);
    if(!title)return;
    if(transition){toast('Wait for the account library to finish loading.');return;}
    const item={...title,status:'watchlist',watching:'next',rating:null,folderIds:folderId?[folderId]:[],addedAt:now(),updatedAt:now()};
    item.statusAt=item.addedAt;
    if(surprise&&item.type==='movie'){
      const book=honorBook();
      (book.picks??={})[key]=item.addedAt;
    }
    tycheAdds.set(key,{time:item.addedAt,generation:state.generation,owner:state.account?.id||''});
    if(state.recommended.items.some(t=>t.key===key))state.recommended.keep?.add(key);
    state.data.items.push(item);commit({changedKeys:[key]});if(folderId)toast('Added to Watchlist');else offerUndoAdd(key);
    if(state.detail?.key===key)renderDetail();
    void hydrateSaved(key);
  }
  function updateItem(key,changes,{render=true}={}) {
    if(transition){toast('Wait for your account library to finish loading.');return false;}
    const item=findItem(key);if(!item)return false;
    changes={...changes};
    if(item.type==='movie'&&changes.status==='watched'&&item.status!=='watched'&&changes.rating==null&&item.rating==null){openRating(key);return false;}
    if(Object.hasOwn(changes,'rating')&&changes.rating!==null){
      const rating=number(changes.rating);
      if(rating===null||rating<0||rating>10){toast('Enter a rating from 0 to 100%.');return false;}
      changes.rating=Math.round(rating*100)/100;if(!item.television?.tracking)changes.status='watched';
    }
    if(item.status==='watched'&&changes.status&&changes.status!=='watched'&&!(item.type==='tv'&&changes.television?.tracking)){toast('You can edit a rating, but you can’t move a watched title back to Watchlist or Watching.');return false;}
    if(changes.status&&!Object.hasOwn(statuses,changes.status))return false;
    if(changes.watching&&!['next','now'].includes(changes.watching))return false;
    if(changes.status&&changes.status!==item.status||changes.status==='watching'&&changes.watching!==item.watching)item.statusAt=now();
    if(isNewAddition(item)&&['rating','folderIds','status','watching','note','television'].some(k=>k in changes))tycheAdds.get(key).changed=true;
    if(item.type==='movie'&&item.status!=='watched'&&changes.status==='watched'){
      recordHonorWatch(item);
    }
    Object.assign(item,changes,{updatedAt:now()});inkIndex=null;commit({render,changedKeys:[key]});return true;
  }
  function removeItem(key) {
    if(transition)return;
    tycheAdds.delete(key);
    const book=honorBook();
    if(book.picks)delete book.picks[key];
    state.data.items=state.data.items.filter(i=>i.key!==key);
    for(const keyName of Object.keys(state.data.ranks)) state.data.ranks[keyName]=state.data.ranks[keyName].filter(id=>id!==key);
    closeModal();commit();toast('Removed from library.');
  }
  function decadeOf(item){return item.year?Math.floor(item.year/10)*10:null;}
  const archiveCollator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
  function sortItems(items) {
    const choice=state.prefs.sorts[state.tab];
    const key=t=>{
      if(choice==='best'||choice==='least')return number(t.rating);
      if(choice==='longest'||choice==='shortest')return t.runtime>0?Number(t.runtime):null;
      if(choice==='oldest'||choice==='year'||choice==='newest'){
        const date=titleDate(t.releaseDate);
        return date?Number(date.replaceAll('-','')):t.year?t.year*10000+101:null;
      }
      const value=Date.parse(t.statusAt||t.addedAt);
      return Number.isFinite(value)?value:null;
    };
    const byTitle=(a,b)=>archiveCollator.compare(a.title,b.title)||a.key.localeCompare(b.key);
    const rows=items.map(sortMetadata);
    if(choice==='title')return rows.sort(byTitle);
    const lowFirst=['shortest','least','oldest'].includes(choice);
    return rows.map(t=>({t,value:key(t)})).sort(({t:a,value:x},{t:b,value:y})=>{
      if(x==null||y==null)return x==null?(y==null?byTitle(a,b):1):-1;
      return (lowFirst?x-y:y-x)||byTitle(a,b);
    }).map(r=>r.t);
  }

  // Read missing public dates for legacy titles only while sorting by date or runtime.
  const sortExtras=new Map();
  const sortWork=new Set();
  let sortingBatch=false;
  function sortMetadata(t){
    const info=sortExtras.get(t.key);
    return info?{...t,releaseDate:t.releaseDate||info.releaseDate,runtime:t.runtime||info.runtime}:t;
  }
  async function supplySortDetails(items){
    const sort=state.prefs.sorts[state.tab];
    const date=['oldest','year'].includes(sort),runtime=['longest','shortest'].includes(sort);
    if(sortingBatch||(!date&&!runtime)||!cloud.configured()||!navigator.onLine)return;
    const gen=state.generation,tab=state.tab,media=state.media,epoch=metadataCacheEpoch;
    const current=()=>epoch===metadataCacheEpoch&&state.page==='library'&&tab===state.tab&&media===state.media&&gen===state.generation&&state.prefs.sorts[tab]===sort;
    const todo=items.filter(t=>!sortWork.has(t.key)&&((date&&!t.releaseDate)||(runtime&&!t.runtime)));
    if(!todo.length)return;
    sortingBatch=true;
    try{
      for(let i=0;i<todo.length&&current()&&navigator.onLine;i+=2){
        await Promise.all(todo.slice(i,i+2).map(async t=>{
          sortWork.add(t.key);
          try{
            const details=await cachedTMDB('/'+t.type+'/'+t.tmdbId,{append_to_response:'credits,watch/providers'});
            if(Number(details.id||details.tmdbId||t.tmdbId)!==t.tmdbId)return;
            const info=normalizeTitle({...t,...details,type:t.type},t.type);
            if(info&&epoch===metadataCacheEpoch)sortExtras.set(t.key,{runtime:info.runtime,releaseDate:info.releaseDate});
          }catch{/* A missing field never hides a saved title. */}
        }));
        if(i+2<todo.length&&current())await new Promise(done=>setTimeout(done,300));
      }
    }finally{
      sortingBatch=false;
      if(state.page==='library'&&state.generation===gen)renderLibraryResults();
    }
  }

  function libraryQueryKey() {
    return state.media+':'+state.tab;
  }

  function currentLibraryItems() {
    return state.data.items.filter(
      item => item.type===state.media && item.status===state.tab
    );
  }
  function renderLibrary() {
    if(folderBatch&&(folderBatch.generation!==state.generation||folderBatch.media!==state.media))endFolderBatch();
    const mediaItems=state.data.items.filter(
      item => item.type===state.media
    );

    const counts=Object.fromEntries(
      Object.keys(statuses).map(status => [
        status,
        mediaItems.filter(item => item.status===status).length
      ])
    );

    const tabs=el('div',{id:'library-tabs',class:'tabs','aria-label':'Archive categories'},
      Object.entries(statuses).map(([key,name]) =>
        pressed(
          [name+' ',el('span',{class:'count'},counts[key])],
          'library-tab',key,key===state.tab,'tab'
        )
      )
    );

    set('library-view',resultTools(viewControl(libraryViewScope()),
      el('span',{id:'library-summary',class:'summary-line'}),
      el('button',{type:'button',class:'button secondary compact','data-nav':'search','aria-label':'Discover titles'},
        'Discover',el('span',{'aria-hidden':'true'},' ↗')),'library-header-row'));

    const items=currentLibraryItems();
    const controls=[];

    if(state.tab==='watching') {
      controls.push(el('div',{class:'watch-stage-row'},
        segment(
          [['next','Up Next'],['now','Now']].map(([key,label])=>[key,[label+' ',el('span',{class:'count'},items.filter(item=>item.watching===key).length)]]),
          'watch-stage',state.watchStage
        )
      ));
    }

    const queryInput=el('input',{
      type:'search',
      class:'library-search',
      placeholder:'Search '+statuses[state.tab].toLowerCase()+'...',
      value:state.libraryQuery[libraryQueryKey()]||'',
      'aria-label':'Search your library',
      'data-focus-key':'library-query'
    });

    const clear=el('button',{type:'button',class:'icon-button clear-library','aria-label':'Clear search',
      hidden:!queryInput.value,onclick:()=>{
        queryInput.value='';updateQuery();queryInput.focus({preventScroll:true});
      }},'×');
    function updateQuery(){
      clear.hidden=!queryInput.value;
      state.libraryQuery[libraryQueryKey()]=queryInput.value;
      renderLibraryResults();
    }
    queryInput.addEventListener('input',updateQuery);
    const search=el('div',{class:'basher-library-search',role:'search'},
      el('button',{type:'button',class:'icon-button','aria-label':'Search your library',
        onclick:()=>queryInput.focus({preventScroll:true})},tycheIcon('search')),queryInput,clear,
      el('button',{type:'button',id:'archive-folders',class:'icon-button','aria-label':'Archive folders',
        title:'Folders','aria-haspopup':'dialog',onclick:showArchiveFolders},folderIcon(folderScope()!=='all')),
      filterToggle('library'));

    if(state.tab==='watchlist') {
      const decades=[...new Set(
        items.map(decadeOf).filter(Boolean)
      )].sort((a,b)=>a-b);

      if(
        state.decade!=='all' &&
        !decades.includes(Number(state.decade))
      ) state.decade='all';

      if(decades.length) {
        controls.push(el('div',{
          class:'filters decade-chips secondary-control',
          'aria-label':'Decades'
        },
          pressed('All decades','library-decade','all',
            state.decade==='all'),
          decades.map(d=>pressed(
            d+'s','library-decade',d,
            String(d)===String(state.decade)
          ))
        ));
      }
    }

    controls.push(folderFilter());

    const compactFilters=controls.filter(n=>n.className.split(' ').includes('filters'));
    if(compactFilters.length>1){
      const place=controls.indexOf(compactFilters[0]);
      controls.splice(place,compactFilters.length,el('div',{class:'ty-lib-filters secondary-control'},compactFilters));
    }
    controls.push(el('div',{
      class:'sort-chips secondary-control',
      'aria-label':'Sort library'
    },
      sortChoices[state.tab].map(([value,label]) =>
        pressed(label,'library-sort',value,
          state.prefs.sorts[state.tab]===value)
      )
    ));

    if(state.media==='movie')controls.push(el('div',{class:'basher-release-filter secondary-control'},'Release type',
      iqPicker('library-release',['Release type',releaseOptions],state.releaseFilter,value=>{state.releaseFilter=value;renderLibrary();},'row')));
    if(state.tab==='watched')controls.push(el('div',{class:'basher-release-filter secondary-control'},'Rating',
      iqPicker('library-rating',['Rating',ratingOptions],state.ratingFilter,value=>{state.ratingFilter=value;renderLibrary();},'row')));
    if(state.media==='tv'&&mediaItems.length)controls.push(tvArchiveTools());
    controls.push(libraryFilterChips());
    // Keep the folder shortcut in the same spot even on an empty tab.
    const populated=counts[state.tab]>0;
    $('library-view').hidden=!populated;
    set('library-controls',search,el('div',{class:'ty-library-top'},tabs),
      populated?controls:state.media==='tv'&&mediaItems.length?tvArchiveTools():null);
    renderLibraryResults();
  }

  // Keep filtering, sorting, totals and lookup on the complete collection. Only
  // the visible neighborhood needs buttons, poster elements or image requests.
  // Sixty divides evenly into every supported number of columns (2 through 6).
  function windowedList(rows,renderBatch,{root=null,restore=[]}={}){
    const step=60,blocks=[],host=el('div',{class:'ledger-window'});
    const more=el('button',{type:'button',class:'button ledger-more',onclick:()=>append(true)},'Show more');
    let stopped=false;
    function mount(block){
      block.style.removeProperty('height');
      block.replaceChildren(renderBatch(rows.slice(block.start,block.start+step)));
    }
    function append(manual=false,height=0){
      if(stopped||blocks.length*step>=rows.length)return;
      const block=el('div',{class:'ledger-batch'});
      block.start=blocks.length*step;
      blocks.push(block);
      if(height&&observer)block.style.height=height;else mount(block);
      host.insertBefore(block,more);
      observer?.observe(block);
      if(manual)block.querySelector('button')?.focus();
      if(blocks.length*step>=rows.length){observer?.unobserve(more);more.remove();}
    }
    function update(entries){
      if(stopped||!host.isConnected||host.closest('[hidden]'))return;
      for(const entry of entries){
        const block=entry.target;
        if(block===more){
          if(entry.isIntersecting&&more.isConnected)append();
        }else if(entry.isIntersecting){
          if(!block.firstChild)mount(block);
        }else if(block.firstChild&&!block.contains(document.activeElement)&&!block.contains(modalFocus)){
          // A measured spacer preserves the reading position in either direction.
          const height=block.getBoundingClientRect().height;
          if(height>0){block.style.height=height+'px';block.replaceChildren();}
        }
      }
    }
    const observer=typeof IntersectionObserver==='function'?
      new IntersectionObserver(update,{root,rootMargin:root?'500px 0px':'1400px 0px'}):null;
    host.append(more);
    if(restore.length)for(const height of restore)append(false,height);
    else append();
    if(more.parentNode)observer?.observe(more);
    return {host,stop(){stopped=true;observer?.disconnect();},sizes:()=>blocks.map(b=>b.style.height)};
  }

  // Long lists inside a dialog use the same bounded renderer and a local filter.
  let modalList=null;
  function stopModalList(){modalList?.stop();modalList=null;}
  function showTitleList(heading,rows,name,renderRow,lead=null){
    const box=el('div'),body=$('modal-body');
    const field=el('input',{type:'search','aria-label':'Search titles',placeholder:'Search titles…',oninput:refresh});
    const render=part=>el('div',{class:'basher-stat-list'},part.map(renderRow));
    function refresh(){
      stopModalList();
      const query=field.value.trim().toLowerCase();
      const found=query?rows.filter(row=>name(row).toLowerCase().includes(query)):rows;
      if(found.length>120)modalList=windowedList(found,render,{root:body});
      box.replaceChildren(modalList?.host||(found.length?render(found):el('p',{class:'fine'},'No matching titles.')));
      body.scrollTop=0;
    }
    openQuickModal(heading,rows.length>120?field:null,lead,box);
    refresh();
  }

  let archiveGrid=null,archiveWindow=null;
  function clearAccountViews(){
    endFolderBatch();
    $('library-progress').hidden=true;
    forumUI.reset();
    $('ho-notice')?.remove();
    archiveWindow?.stop();archiveWindow=null;archiveGrid=null;
    $('library-content')?.replaceChildren();
    // A hidden Persona or a dismissed sheet can still contain secret criteria.
    $('profile-content')?.replaceChildren();
    $('modal-body')?.replaceChildren();
    if($('modal-title'))$('modal-title').textContent='';
    pageScroll.clear();
  }
  function archiveEmptyState(items,unit,warning) {
    const explore=items.length?null:btn('Explore Inquire','go-search',{variant:'primary'});
    if(warning)return empty('Sync incomplete','Tap Retry sync above to load your account library.',explore);
    if(state.tab==='watching'&&!items.some(t=>t.watching===state.watchStage)){
      return state.watchStage==='next'
        ? empty('Nothing in Up Next','Open a Watchlist title and tap Up Next to line it up.',explore)
        : empty('Nothing in Watching Now','Open a Watchlist title and tap Start when you begin watching.',explore);
    }
    if(items.length)return empty('No matching titles','Clear your search or reset the filters in this tab.');
    const help=state.tab==='watchlist'?'Find a title in Inquire and tap Add to watchlist.':
      state.media==='movie'?'Rate a movie to move it to Watched.':'Rate a series or choose Mark watched without rating in Details.';
    return empty('No '+unit+'s in '+statuses[state.tab],help,explore);
  }
  const archiveQuery=()=>(state.libraryQuery[libraryQueryKey()]||'').trim().toLowerCase();
  // Both the folder picker and the grid use the same search, stage and filters.
  function archiveMatches(items,query,decade){
    return items.filter(item=>{
      if(query&&!item.title.toLowerCase().includes(query))return false;
      if(state.tab==='watchlist'&&decade!=='all'&&String(decadeOf(item))!==String(decade))return false;
      if(state.tab==='watching'&&item.watching!==state.watchStage)return false;
      if(state.media==='movie'&&state.releaseFilter!=='all'&&releaseKind(item)!==state.releaseFilter)return false;
      if(state.tab==='watched'&&state.ratingFilter!=='all')return state.ratingFilter==='unrated'?item.rating==null:item.rating!=null;
      return true;
    });
  }
  function showArchiveFolders(){
    const folders=sortedFolders(),current=folderScope(),generation=state.generation;
    const decadeIds=new Set(folders.filter(f=>folderDecade(f.name)!==null).map(f=>f.id));
    const counts=new Map();
    let total=0;
    // Selecting a decade folder clears the independent release-decade filter.
    for(const item of archiveMatches(currentLibraryItems(),archiveQuery(),'all')){
      const matches=state.tab!=='watchlist'||state.decade==='all'||String(decadeOf(item))===String(state.decade);
      if(matches)total++;
      for(const id of item.folderIds)if(matches||decadeIds.has(id))counts.set(id,(counts.get(id)||0)+1);
    }
    function option(id,name,count){
      return el('button',{type:'button',class:'archive-folder-option','aria-pressed':String(id===current),onclick:()=>{
        closeModal();
        if(state.page!=='library'||state.generation!==generation)return;
        state.folder=id;
        if(decadeIds.has(id))state.decade='all';
        renderLibrary();
        $('archive-folders')?.focus({preventScroll:true});
      }},el('span',{},name),el('span',{},count.toLocaleString()),el('span',{'aria-hidden':'true'},id===current?'✓':''));
    }
    openQuickModal('Folders',el('div',{class:'archive-folder-picker'},
      !folderBatch&&currentLibraryItems().length?el('button',{type:'button',class:'button primary archive-batch-start',onclick:startFolderBatch},'Select titles'):null,
      el('div',{class:'dialog-actions'},
        el('button',{type:'button',class:'button primary',disabled:folders.length>=cloud.entitlements.folderLimit(state.account),onclick:()=>folderEditor()},'Create folder'),
        el('button',{type:'button',class:'button secondary',onclick:showFolders},'Manage folders')),
      option('all','All folders',total),folders.map(f=>option(f.id,f.name,counts.get(f.id)||0)),
      !folders.length?el('p',{class:'fine'},'Tap the folder on a title to file it here.'):null));
  }
  function renderLibraryResults() {
    const items=currentLibraryItems(),query=archiveQuery();
    const matches=archiveMatches(items,query,state.decade);
    const shown=folderScope()==='all'?matches:matches.filter(item=>item.folderIds.includes(state.folder));
    if(folderBatch){
      folderBatch.matches=shown;
      folderBatch.selectedHere=shown.reduce((n,t)=>n+Number(folderBatch.keys.has(t.key)),0);
      refreshFolderBar();
    }
    const filterRelease=state.media==='movie'&&state.releaseFilter!=='all';
    const caughtUp=state.tab==='watched'&&state.ratingFilter==='unrated'&&items.length>0&&items.every(t=>t.rating!=null);
    const unit=state.media==='movie'?'movie':'TV show';
    $('library-summary').textContent=shown.length+' '+unit+(shown.length===1?'':'s');
    const warning=state.account && state.cloudStatus==='error'
      ? notice(
          state.cloudError||'Sync failed. Your local changes are safe.',
          'error',
          btn('Retry sync','sync',{compact:true})
        )
      : null;

    void supplySortDetails(shown);
    const ordered=shown.length?sortItems(shown):[],mode=viewMode(libraryViewScope());
    const canReuse=shown.length&&!warning&&!filterRelease&&state.media==='movie';
    const previous=archiveGrid;
    if(canReuse&&previous&&previous.generation===state.generation&&previous.mode===mode&&previous.lean===isLean()&&previous.hq===can('highQualityPosters')&&
       previous.grid.parentNode===$('library-content')&&previous.rows.length===ordered.length&&
       ordered.every((t,i)=>previous.rows[i]===t))return;
    const scope=JSON.stringify([state.generation,viewKey(libraryViewScope()),mode,!!folderBatch,state.prefs.sorts[state.tab],query,state.decade,state.folder,state.releaseFilter,state.ratingFilter]);
    // Rebuilding after a rating edit should not collapse previously read pages.
    const restore=archiveWindow?.scope===scope?archiveWindow.sizes():[];
    archiveWindow?.stop();archiveWindow=null;
    if(ordered.length>120){
      archiveWindow=windowedList(ordered,part=>cards(part,'library',mode),{restore});
      archiveWindow.scope=scope;
      if(mode==='posters')archiveWindow.host.classList.add('ledger-posters');
    }
    const grid=archiveWindow?.host||(shown.length?cards(ordered,'library',mode):null);
    archiveGrid=canReuse?{grid,rows:ordered,mode,lean:isLean(),hq:can('highQualityPosters'),generation:state.generation}:null;
    set('library-content',warning,
      filterRelease?el('div',{class:'basher-release-result'},el('span',{class:'fine'},shown.length+' match'+(shown.length===1?'':'es')+' · '+releaseMarket),
        releaseProgress(releaseMovies())):null,
      shown.length
        ? grid
        : caughtUp?empty('All caught up','Every watched '+(state.media==='movie'?'movie':'TV show')+' has a rating.',
            el('button',{type:'button',class:'button primary',onclick:showWatchedLibrary},'Show all watched'))
        : archiveEmptyState(items,unit,warning)
    );
  }
  // Restore only absent legacy decade folders. Existing folders, IDs, memberships
  // and all non-folder library fields remain unchanged.
  const defaultFolderDecades=Array.from({length:11},(_,i)=>1920+i*10);
  function missingDefaultDecades(){
    const present=new Set(state.data.folders.map(f=>folderDecade(f.name)));
    return defaultFolderDecades.filter(d=>!present.has(d));
  }
  function restoreDefaultFolders(generation){
    if(transition||generation!==state.generation){toast('Wait for your account library to finish loading.');return;}
    const missing=missingDefaultDecades();
    if(!missing.length){toast('All default decade folders are already present.');return;}
    const limit=cloud.entitlements.folderLimit(state.account);
    if(state.data.folders.length+missing.length>limit){toast('Not enough folder space. Free up '+(state.data.folders.length+missing.length-limit)+' slots to restore defaults.');return;}
    const newFolders=new Map(missing.map(d=>{
      const id='default-decade-'+d;
      return [d,{id:state.data.folders.some(f=>f.id===id)?uid():id,name:d+'s'}];
    }));
    state.data.folders.push(...newFolders.values());
    for(const item of state.data.items){
      const folder=newFolders.get(decadeOf(item));
      if(!folder||item.folderIds.includes(folder.id))continue;
      item.folderIds.push(folder.id);
      if(isNewAddition(item))tycheAdds.get(item.key).changed=true;
    }
    commit();showFolders();
    toast('Restored '+missing.length+' decade folder'+(missing.length===1?'':'s')+'.');
  }
  function showFolders() {
    const list=el('div',{class:'folder-list'});
    for(const folder of sortedFolders()) {
      const count=state.data.items.filter(x=>x.folderIds.includes(folder.id)).length;
      list.append(el('div',{class:'stat-row'},el('div',{},el('strong',{},folder.name),el('p',{class:'fine'},count+' title(s)')),el('div',{class:'folder-controls'},
        el('button',{class:'button secondary compact',type:'button',onclick:()=>{state.folder=folder.id;state.decade='all';state.releaseFilter='all';state.ratingFilter='all';closeModal();navigate('library');}},'View'),
        el('button',{class:'button secondary compact',type:'button',onclick:()=>folderEditor(folder)},'Rename'),
        el('button',{class:'button danger compact',type:'button',disabled:count>0,title:count?'Move titles out before deleting':'Delete empty folder',onclick:()=>{
          if(state.data.items.some(i=>i.folderIds.includes(folder.id)))return;
          confirmAction('Delete empty folder?',folder.name+' will be removed. No titles will be deleted.','Delete folder',()=>{if(state.data.items.some(i=>i.folderIds.includes(folder.id)))return;state.data.folders=state.data.folders.filter(f=>f.id!==folder.id);commit({changedKeys:[]});showFolders();toast('Folder deleted.');});
        }},'Delete'))));
    }
    const limit=cloud.entitlements.folderLimit(state.account);
    const generation=state.generation,missing=missingDefaultDecades();
    showModal('Custom folders',el('p',{class:'muted'},'Tap the folder icon on a title to add or remove it. Only empty folders can be deleted.'),list,
      state.data.folders.length===0?el('p',{class:'fine'},'Create a folder or restore the default decade folders.'):null,
      el('div',{class:'dialog-actions basher-folder-footer'},
        el('button',{type:'button',class:'button primary',disabled:state.data.folders.length>=limit,onclick:()=>folderEditor()},'Create folder'),
        el('button',{type:'button',class:'button secondary',disabled:!missing.length,onclick:()=>restoreDefaultFolders(generation)},'Restore defaults')),
      el('p',{class:'fine'},'Tap Restore defaults to rebuild missing decade folders (1920s–2020s) by release year. Existing folders stay unchanged.'),
      Number.isFinite(limit)?el('p',{class:'fine'},state.data.folders.length+' of '+limit+' custom folders used.'):null);
  }
  function folderEditor(folder) {
    const input=el('input',{name:'folder',maxlength:60,required:true,value:folder?.name||'',placeholder:'Folder name'});
    const error=el('p',{class:'fine',role:'status'});
    const form=el('form',{},field('Folder name',input),error,el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button secondary',onclick:showFolders},'Back'),el('button',{type:'submit',class:'button primary'},'Save')));
    form.addEventListener('submit',e=>{
      e.preventDefault();const name=input.value.trim();
      if(!name){error.textContent='Enter a folder name.';return;}
      if(state.data.folders.some(f=>f.id!==folder?.id&&f.name.toLowerCase()===name.toLowerCase())){error.textContent='A folder with that name already exists.';return;}
      if(folder)state.data.folders.find(f=>f.id===folder.id).name=name;
      else {if(state.data.folders.length>=cloud.entitlements.folderLimit(state.account)){error.textContent='Folder limit reached.';return;}state.data.folders.push({id:uid(),name});}
      commit({changedKeys:[]});showFolders();toast('Folder saved.');
    });
    openQuickModal(folder?'Rename folder':'Create folder',form);input.focus();
  }
  const detailsRequests=new Map();
  async function getMetadata(title,force=false) {
    if(title.detailsLoaded&&!force)return title;
    const key=title.key;
    if(!detailsRequests.has(key))detailsRequests.set(key,(async()=>{
      const epoch=metadataCacheEpoch,gen=state.generation;
      const append=title.type==='movie'?'credits,watch/providers,release_dates':'credits,watch/providers';
      const result=await cachedTMDB('/'+title.type+'/'+title.tmdbId,{append_to_response:append},force);
      if(epoch===metadataCacheEpoch&&gen===state.generation&&recordRelease(title,result))refreshReleaseViews();
      if(!isTitleDetail(result,title))throw new Error('The metadata service did not return detail data for this title.');
      if(epoch===metadataCacheEpoch&&gen===state.generation)keepCredits(key,result);
      const region=detailRegion();
      const available=result['watch/providers']?.results?.[region]||{};
      const providerNames=['free','ads','flatrate','rent','buy'].flatMap(kind=>Array.isArray(available[kind])?available[kind]:[]).map(v=>str(v?.provider_name));
      const normalized=normalizeTitle({...title,...result,id:title.tmdbId,type:title.type,detailsLoaded:true,providers:isObject(result['watch/providers']?.results)?providerNames:title.providers, composers:result.credits?undefined:title.composers,directors:result.credits?undefined:title.directors,actors:result.credits?undefined:title.actors,studios:Array.isArray(result.production_companies)?undefined:title.studios,countries:Array.isArray(result.origin_country)||Array.isArray(result.production_countries)?undefined:title.countries,genreIds:result.genres||result.genre_ids?undefined:title.genreIds,original_language:result.original_language||title.language},title.type);
      if(!normalized)throw new Error('Title details could not be read.');
      return normalized;
    })().finally(()=>detailsRequests.delete(key)));
    return detailsRequests.get(key);
  }
  async function hydrateSaved(key) {
    const item=findItem(key);
    if(!item||!cloud.configured())return;
    if(item.detailsLoaded){
      if(item.type==='movie'&&navigator.onLine&&needsRelease(item))void fetchRelease(item).then(refreshReleaseViews).catch(()=>{});
      return;
    }
    const generation=state.generation;
    try {
      const enriched=await getMetadata(item);
      if(generation!==state.generation||!findItem(key))return;
      updateItem(key,enriched,{render:!state.detail});
      if(state.detail?.key===key){state.detail.title=enriched;state.detail.error='';state.detail.loading=false;renderDetail();}
    }catch{/* Opening its details shows a retryable metadata error. */}
  }
  async function openDetails(key,force=false,surprise=false) {
    const title=findItem(key)||state.runtimeCache.get(key);
    if(!title)return;
    rememberFilm(title);
    const token=++state.detailToken,generation=state.generation;
    state.detail={key,title,surprise,tab:'about',loading:force||!title.detailsLoaded,error:''};renderDetail();$('basher-detail-scroll').scrollTop=0;
    if(title.detailsLoaded&&!force){
      const detail=state.detail;
      if(!ledgerCredits.has(key)&&navigator.onLine&&cloud.session&&globalThis.fetch){
        const cacheVersion=metadataCacheEpoch;
        try{
          const data=await basherApi('entry',{media:title.type,id:title.tmdbId});
          if(state.detailToken!==token||state.generation!==generation||cacheVersion!==metadataCacheEpoch)return;
          if(isTitleDetail(data,title)){
            keepCredits(key,data);
            if(recordRelease(title,data))refreshReleaseViews();
            if(detail.tab==='about')renderDetail();
          }
        }catch{} // Existing saved details stay usable without the catalogue.
      }
      if(state.detailToken===token)await loadDetailRelease(detail);
      return;
    }
    try {
      const enriched=await getMetadata(title,force);
      if(state.detailToken!==token||state.generation!==generation)return;
      state.detail.title=enriched;state.detail.loading=false;state.runtimeCache.set(key,enriched);
      if(findItem(key))updateItem(key,enriched,{render:true});
      renderDetail();
    }catch(error){if(state.detailToken===token){state.detail.loading=false;state.detail.error=safeError(error);renderDetail();}}
  }
  const countryNames=new Map();
  let countryFormatter;
  function countryName(code) {
    if(!/^[A-Z]{2}$/.test(code))return code;
    if(!countryNames.has(code)){
      try{
        countryFormatter??=new Intl.DisplayNames(['en'],{type:'region'});
        countryNames.set(code,countryFormatter.of(code)||code);
      }catch{countryNames.set(code,code);}
    }
    return countryNames.get(code);
  }
  // Tyche cinema details: all supplementary data must belong to the selected TMDB title.
  function isTitleDetail(result,title){
    return isObject(result)&&!Array.isArray(result.results)&&
      Number(result.tmdbId??result.tmdb_id??result.id)===title.tmdbId&&
      metadataMedia(result)===title.type&&Boolean(str(result.title||result.name).trim());
  }
  function detailRegion(){
    try{const region=new Intl.Locale(navigator.language||'en-US').region;return /^[A-Z]{2}$/.test(region||'')?region:'US';}
    catch{return 'US';}
  }
  function detailRegionName(region){return countryName(region);}
  function cinemaTab(id){
    const detail=state.detail;if(!detail||!['about','watch','extra'].includes(id))return;
    detail.tab=id;renderDetail();$('basher-detail-scroll').scrollTop=0;
    if(id!=='about'&&!detail.rich)void loadCinemaExtras();
  }
  async function cinemaMetadata(title,force){
    const freshness={};
    const raw=await cachedTMDB('/'+title.type+'/'+title.tmdbId,{append_to_response:'watch/providers,videos,similar,recommendations'},force,freshness);
    if(!isTitleDetail(raw,title))throw new Error('The metadata service did not return details for this title. Try again when the connection is restored.');
    FilmHonores.remember(title.key,raw);
    const region=detailRegion(),providers=raw['watch/providers']?.results;
    const available=isObject(providers)&&isObject(providers[region])?providers[region]:null;
    return {raw,info:{status:'ready',region,available,homepage:str(raw.homepage),catalogueTitle:str(raw.title||raw.name),providerData:isObject(providers),stale:!!freshness.stale}};
  }
  async function loadCinemaExtras(force=false){
    const detail=state.detail;
    if(!detail||detail.rich?.status==='loading')return;
    const token=state.detailToken,generation=state.generation,title=detail.title;
    const current=()=>state.detail===detail&&state.detailToken===token&&state.generation===generation;
    detail.rich={status:'loading'};renderDetail();
    try{
      const {raw,info}=await cinemaMetadata(title,force);
      if(!current())return;
      const result={...info,
        videos:Array.isArray(raw.videos?.results)?raw.videos.results:null,
        related:unique([...(Array.isArray(raw.similar?.results)?raw.similar.results:[]),...(Array.isArray(raw.recommendations?.results)?raw.recommendations.results:[])]
          .map(t=>normalizeTitle(t,title.type)).filter(t=>t&&t.type===title.type&&t.key!==title.key)).slice(0,12),
        relatedData:Array.isArray(raw.similar?.results)||Array.isArray(raw.recommendations?.results),
        collection:null,collectionError:false};
      detail.rich=result;renderDetail();
      const collectionId=Number(raw.belongs_to_collection?.id);
      if(title.type==='movie'&&Number.isSafeInteger(collectionId)&&collectionId>0){
        result.collectionLoading=true;renderDetail();
        try{
          const collection=await cachedTMDB('/collection/'+collectionId,{},force);
          honorUI.collection(title.key,collection);
          if(!current()||detail.rich!==result)return;
          if(Number(collection?.id)!==collectionId||!Array.isArray(collection.parts))throw new Error('Collection unavailable');
          result.collection={name:str(collection.name)||'Film collection',items:unique(collection.parts.map(t=>normalizeTitle(t,'movie')).filter(t=>t?.type==='movie'&&t.key!==title.key))
            .sort((a,b)=>(a.releaseDate||'9999').localeCompare(b.releaseDate||'9999')).slice(0,24)};
        }catch{if(current()&&detail.rich===result)result.collectionError=true;}
        finally{if(current()&&detail.rich===result){result.collectionLoading=false;renderDetail();}}
      }
    }catch(error){if(current()){detail.rich={status:'error',error:safeError(error)};renderDetail();}}
  }
  function detailSection(title,...items){
    return el('section',{class:'ty-cinema-section'},el('h3',{},title),items);
  }
  function detailFact(label,value){
    return value?el('div',{class:'ty-cinema-fact'},el('dt',{},label),el('dd',{},value)):null;
  }
  function detailHero(t,item){
    const path=validArtPath(t.backdropPath);
    const backdrop=path?el('img',{class:'ty-cinema-backdrop',src:'https://image.tmdb.org/t/p/w780'+path,alt:'',decoding:'async',onerror:e=>e.target.remove()}):null;
    const date=t.releaseDate?new Date(t.releaseDate+'T00:00:00Z').toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}):t.year;
    const status=item?(item.status==='watching'?(item.watching==='now'?'Watching Now':'Up Next'):statuses[item.status]):'Not in Archive';
    return el('div',{class:'ty-cinema-hero'},backdrop,el('div',{class:'ty-cinema-identity'},poster(t),
      el('div',{class:'ty-cinema-meta'},el('p',{class:'ty-cinema-type'},t.type==='movie'?'Motion picture':'Television series'),
        el('p',{class:'ty-cinema-meta-line'},[date,t.runtime?duration(t.runtime)+(t.type==='tv'?' / episode':''):''].filter(Boolean).join(' · ')),
        t.genres.length?el('p',{class:'ty-cinema-genres'},t.genres.join(' · ')):null,
        el('span',{class:'ty-cinema-status'},status),
        item?.rating!=null?el('p',{class:'ty-cinema-rating'},formatRating(item.rating)):null)));
  }
  function detailAbout(t,item,detail){
    const facts=[...ledgerFacts(t),detailFact('Country',titleCountries(t).map(countryName).join(', ')),
      detailFact('Original language',t.language?languageName(t.language):'')].filter(Boolean);
    const overview=detailSection('Synopsis',el('p',{class:'ty-cinema-overview'},t.overview||'A synopsis is not available yet.'));
    const local=detail.disclosures??=new Set();
    const notes=item?launchDisclosure('notes','Personal notes',personalNotes(item,detail),{local}):null;
    return el('div',{class:'ty-cinema-panel'},overview,honorUI.progressPanel(t),releaseDetail(t,detail),facts.length?detailSection('Credits & information',el('dl',{class:'ty-cinema-facts'},facts)):null,notes);
  }
  function languageName(code){
    try{return new Intl.DisplayNames([navigator.language||'en-US'],{type:'language'}).of(code)||code;}catch{return code;}
  }
  function personalNotes(item,detail){
    const input=el('textarea',{id:'ty-personal-note',name:'personal-note',rows:3,maxlength:4000,placeholder:'Your thoughts on this title…','aria-label':'Personal notes','data-focus-key':'cinema-note'});
    input.value=detail.noteDraft??str(item.note);
    input.addEventListener('input',()=>{detail.noteDraft=input.value;});
    const form=el('form',{class:'ty-cinema-note'},input,el('div',{class:'ty-cinema-note-footer'},el('span',{class:'fine'},'Saved with this title'),el('button',{type:'submit',class:'button primary'},'Save note')));
    form.addEventListener('submit',e=>{
      e.preventDefault();if(state.detail!==detail||!findItem(item.key))return;
      const note=input.value.slice(0,4000);
      if(updateItem(item.key,{note},{render:false})){detail.noteDraft=note;toast('Note saved.');}
    });
    return form;
  }
  // TMDB/JustWatch lists offers per region but does not supply per-service
  // playback URLs. Reserve the regional link for the explicit source shortcut.
  function providerLink(raw){
    try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['themoviedb.org','www.themoviedb.org','justwatch.com','www.justwatch.com'].includes(url.hostname)?url.href:'';}
    catch{return '';}
  }
  function watchSearch(t,region){
    const country=/^[A-Z]{2}$/.test(region||'')?region.toLowerCase():'us';
    return 'https://www.justwatch.com/'+country+'/search?q='+encodeURIComponent(t.title);
  }
  // Channel subscriptions belong to their storefront. Resolve these before
  // standalone services, even if the brand at the start of the name matches.
  // A {q} template opens the official search. A plain URL opens the catalog.
  const watchRoutes=[
    [/\b(?:amazon|prime video) channels?$|^(?:amazon video|(?:amazon )?prime video(?: (?:free )?with ads)?)$/, 'https://www.primevideo.com/search?phrase={q}', /^\/(?:[a-z]{2}\/)?detail\/[\w-]+/i],
    [/\broku (?:premium )?channel$|^the roku channel$/, 'https://therokuchannel.roku.com/search/{q}'],
    [/\bapple tv channels?$|^apple tv(?:\+| plus| store| \(apple tv plus\))?$/, 'https://tv.apple.com/{region}/search?term={q}', /^\/[a-z]{2}\/(?:movie|show)\/[^/]+\/umc\./i],
    [/^netflix(?: (?:standard|basic) with ads)?$/, 'https://www.netflix.com/search?q={q}', /^\/(?:[a-z-]+\/)?title\/\d+\/?$/i],
    [/^crunchyroll$/, 'https://www.crunchyroll.com/search?q={q}', /^\/(?:[a-z-]+\/)?series\/[a-z0-9]+(?:\/|$)/i],
    [/^hulu$/, 'https://www.hulu.com/search?q={q}', /^\/(?:series|movie)\/[\w-]+/],
    [/^paramount(?:\+| plus)(?: premium| essential| with showtime)?$/, 'https://www.paramountplus.com/search/?q={q}', /^\/(?:shows|movies)\/[\w-]+/],
    [/^google play movies(?: & tv)?$/, 'https://play.google.com/store/search?q={q}&c=movies'],
    [/^youtube(?: premium| free| movies)?$/, 'https://www.youtube.com/results?search_query={q}'],
    [/^youtube tv$/, 'https://tv.youtube.com/'],
    [/^(?:fandango at home|vudu)(?: free)?$/, 'https://athome.fandango.com/content/browse/search?searchString={q}'],
    [/^tubi(?: tv)?$/, 'https://tubitv.com/search/{q}', /^\/(?:movies|series)\/\d+/],
    [/^plex(?: channel| player)?$/, 'https://watch.plex.tv/search?q={q}', /^\/(?:movie|show)\/[\w-]+/],
    [/^hoopla$/, 'https://www.hoopladigital.com/search?q={q}'],
    [/^kanopy$/, 'https://www.kanopy.com/en/search?query={q}'],
    [/^(?:the )?criterion channel$/, 'https://www.criterionchannel.com/search?q={q}'],
    [/^mubi$/, 'https://mubi.com/en/search/films?query={q}'],
    [/^(?:disney plus|disney\+)(?: with ads)?$/, 'https://www.disneyplus.com/', /^\/(?:[a-z-]+\/)?(?:movies|series|browse\/entity)\/[\w-]+/],
    [/^(?:hbo )?max(?: with ads)?$/, 'https://www.hbomax.com/', /^\/(?:[a-z-]+\/)?(?:movies|shows|series)\/[\w-]+/],
    [/^peacock(?: premium(?: plus)?)?$/, 'https://www.peacocktv.com/', /^\/stream-tv\/[\w-]+/],
    [/^pluto tv$/, 'https://pluto.tv/'],
    [/^sling tv(?: (?:orange|blue|freestream).*)?$/, 'https://watch.sling.com/'],
    [/^spectrum on demand$/, 'https://watch.spectrum.net/'],
    [/^usa network$/, 'https://www.usanetwork.com/'],
    [/^amasian tv$/, 'https://amasian.tv/video', /^\/video\/(?:movies?|series)\/[\w-]+/],
    [/^flixfling$/, 'https://www.flixfling.com/'],
    [/^hidive$/, 'https://www.hidive.com/'],
    [/^fubo(?:tv)?$/, 'https://www.fubo.tv/'],
    [/^starz$/, 'https://www.starz.com/'],
    [/^shudder$/, 'https://watch.shudder.com/'],
    [/^mgm(?:\+| plus)$/, 'https://www.mgmplus.com/'],
    [/^amc(?:\+| plus)$/, 'https://www.amcplus.com/']
  ];
  function watchQuery(t,rich){
    return str(t.title).trim()+(rich.episode?' '+rich.episode:'');
  }
  function providerDestination(provider,t,rich){
    const name=str(provider?.provider_name).trim().toLowerCase().replace(/\s+/g,' ');
    const route=watchRoutes.find(([pattern])=>pattern.test(name));
    if(!route)return {url:watchSearch(t,rich.region),kind:'JustWatch'};
    const [,template,titlePath]=route;
    const region=/^[A-Z]{2}$/.test(rich.region)?rich.region.toLowerCase():'us';
    const query=encodeURIComponent(watchQuery(t,rich)).replace(/^\.{1,2}$/, '');
    const url=template.replace('{region}',region).replace('{q}',query);
    // Only use a title URL on the selected service's own host and title path.
    // Never substitute a studio homepage or the region's generic TMDB link.
    if(!rich.episode&&titlePath&&rich.homepage){
      try{
        const page=new URL(rich.homepage),host=new URL(url).hostname;
        if(page.protocol==='https:'&&!page.username&&!page.password&&!page.port&&
           (page.hostname===host||page.hostname===host.replace(/^www\./,''))&&titlePath.test(page.pathname)){
          return {url:'https://'+host+page.pathname,kind:'title'};
        }
      }catch{/* A missing or malformed title link still has a service fallback. */}
    }
    return {url,kind:template.includes('{q}')?'search':'catalog'};
  }
  // Resolve only the title currently open in Where to watch. A slow or
  // unavailable directory must never hold up the existing service links.
  const watchLookups=new Map(),watchStarts=[];
  function watchLookup(key,url,decode){
    const now=Date.now(),cached=watchLookups.get(key);
    if(cached&&cached.until>now&&cached.epoch===metadataCacheEpoch)return cached.value;
    while(watchStarts.length&&watchStarts[0]<now-60000)watchStarts.shift();
    if(!navigator.onLine||watchStarts.length>=18)return Promise.resolve(null);
    watchStarts.push(now);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
    const record={until:now+900000,epoch:metadataCacheEpoch};
    record.value=Promise.resolve().then(()=>fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}))
      .then(async r=>r.ok?decode(await r.json()):null)
      .catch(()=>null).then(value=>{if(!value)record.until=now+30000;return value;})
      .finally(()=>clearTimeout(timer));
    watchLookups.set(key,record);
    if(watchLookups.size>64)watchLookups.delete(watchLookups.keys().next().value);
    return record.value;
  }
  // Wikidata identifiers, keyed by the exact TMDB movie, series or episode.
  // Never follow URLs from the directory. Each template and host is fixed.
  function watchIds(type,id){
    const prop={movie:'P4947',tv:'P4983',episode:'P12559'}[type];
    if(!prop||!Number.isSafeInteger(id)||id<1)return Promise.resolve(null);
    const query='SELECT ?item ?prop ?id WHERE { ?item wdt:'+prop+' "'+id+'". '+
      'VALUES ?prop { wdt:P1874 wdt:P9750 wdt:P9751 wdt:P9586 wdt:P11330 wdt:P6467 wdt:P6466 wdt:P14440 wdt:P8055 wdt:P13902 wdt:P7760 wdt:P7761 wdt:P13147 } ?item ?prop ?id. } LIMIT 32';
    return watchLookup(type+':'+id,'https://query.wikidata.org/sparql?'+new URLSearchParams({format:'json',query}),data=>{
      const rows=data?.results?.bindings;
      if(!Array.isArray(rows)||!rows.length||rows.length>=32||new Set(rows.map(r=>r.item.value)).size!==1)return null;
      const ids=new Map();
      for(const row of rows){
        const key=row.prop.value.split('/').pop(),value=row.id.value;
        if(row.id.type==='literal'&&typeof value==='string')ids.set(key,ids.has(key)&&ids.get(key)!==value?'':value);
      }
      return ids;
    });
  }
  function appleEpisode(catalogue,ep,region){
    const clean=s=>str(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const show=clean(catalogue),title=clean(ep.name.replace(/\s*\((\d+)\)\s*$/,' part $1'));
    if(!show||!title||!ep.s||!ep.e||!/^\w\w$/.test(region))return Promise.resolve(null);
    const query=new URLSearchParams({term:(catalogue+' '+ep.name).slice(0,230),country:region,media:'tvShow',entity:'tvEpisode',limit:40});
    return watchLookup('apple:'+ep.id+':'+region,'https://itunes.apple.com/search?'+query,data=>{
      for(const row of data.results){
        if(row.kind!=='tv-episode'||clean(row.artistName)!==show)continue;
        const match=str(row.trackName).match(/^Season (\d+), Episode (\d+):\s*(.+)$/i);
        const season=str(row.collectionName).match(/\bSeason (\d+)\s*$/i);
        if(match?Number(match[1])!==ep.s||Number(match[2])!==ep.e:
           !season||Number(season[1])!==ep.s||row.trackNumber!==ep.e)continue;
        if(clean(match?.[3]||row.trackName).replace(/\bpt (\d+)$/,'part $1')!==title)continue;
        const page=new URL(row.trackViewUrl);
        if(page.origin!=='https://itunes.apple.com'||page.username||page.password||
           page.pathname.split('/')[1]!==region||!/^\/[a-z]{2}\/tv-season\/[^/]+\/id\d+$/.test(page.pathname)||
           !Number.isSafeInteger(row.trackId)||row.trackId<1||page.searchParams.get('i')!==String(row.trackId))continue;
        return page.origin+page.pathname+'?i='+row.trackId;
      }
      return null;
    });
  }
  async function improveWatchLink(link,t,rich,name){
    if(!link.isConnected||rich.stale||!/^([A-Z]{2})$/.test(rich.region))return;
    const service=link.hostname,ep=rich.episodeInfo,movie=t.type==='movie',region=rich.region.toLowerCase();
    if(/\bchannels?$/i.test(name)||!['tv.apple.com','www.netflix.com','www.primevideo.com',
      'www.paramountplus.com','www.hulu.com','www.crunchyroll.com','www.disneyplus.com','tubitv.com'].includes(service))return;
    if(ep&&(!Number.isSafeInteger(ep.id)||ep.id<1||!['tv.apple.com','www.netflix.com','www.primevideo.com','www.paramountplus.com','www.disneyplus.com'].includes(service)))return;
    const apply=url=>{
      if(!url||!link.isConnected||link.matches(':active'))return;
      const action='Open '+watchQuery(t,rich)+' on '+name;
      link.href=url;link.title=action;link.setAttribute('aria-label',action+' (external link)');
      link.dataset.destination=ep?'episode':'title';
      link.querySelector('small')?.remove();
    };
    if(ep&&service==='tv.apple.com'&&/^apple tv store$/i.test(name)){
      void appleEpisode(rich.catalogueTitle,ep,region).then(url=>{if(link.dataset.destination!=='episode')apply(url);});
    }
    const ids=await watchIds(ep?'episode':t.type,ep?ep.id:t.tmdbId);
    if(!ids)return;
    const get=(key,pattern)=>{const value=ids.get(key);return value&&pattern.test(value)?value:'';};
    let id;
    if(service==='tv.apple.com'&&(id=get(ep?'P9750':movie?'P9586':'P9751',/^umc\.cmc\.[a-z0-9]{22,25}$/)))
      apply('https://tv.apple.com/'+region+'/'+(ep?'episode':movie?'movie':'show')+'/'+id);
    if(service==='www.netflix.com'&&(id=get('P1874',/^\d{6,9}$/)))apply('https://www.netflix.com/'+(ep?'watch/':'title/')+id);
    if(service==='www.primevideo.com'){
      if((id=get('P14440',/^[0-9A-Z]{26}$/)))apply('https://www.primevideo.com/detail/'+id);
      else if(region==='us'&&(id=get('P8055',/^B[0-9A-Z]{9}$/)))apply('https://www.amazon.com/gp/video/detail/'+id);
    }
    if(service==='www.paramountplus.com'&&ep&&(id=get('P13147',/^[A-Za-z0-9_-]{20,48}$/)))apply('https://www.paramountplus.com/shows/video/'+id+'/');
    if(service==='www.hulu.com'&&(id=get(movie?'P6466':'P6467',/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)))apply('https://www.hulu.com/'+(movie?'movie/':'series/')+id);
    if(service==='www.crunchyroll.com'&&!movie&&(id=get('P11330',/^[A-Z0-9]{9}$/)))apply('https://www.crunchyroll.com/series/'+id);
    if(service==='www.disneyplus.com'&&(id=get('P13902',/^entity-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)))apply('https://www.disneyplus.com/browse/'+id);
    if(service==='tubitv.com'&&(id=get(movie?'P7760':'P7761',/^\d{1,12}$/)))apply('https://tubitv.com/'+(movie?'movies/':'series/')+id);
  }
  function providerMap(providers){
    const byName=new Map();
    if(Array.isArray(providers))for(const provider of providers){
      const name=str(provider?.provider_name).trim().toLowerCase();
      if(name&&!byName.has(name))byName.set(name,provider);
    }
    return byName;
  }
  function detailProviderGroup(label,byName,t,rich){
    if(!byName.size)return null;
    return detailSection(label,el('div',{class:'ty-provider-list'},[...byName.values()].map(provider=>{
      const path=validArtPath(provider.logo_path),{url,kind}=providerDestination(provider,t,rich);
      const name=str(provider.provider_name).trim();
      const action=kind==='title'?'Open '+t.title+' on '+name:kind==='search'?'Search '+name+' for '+watchQuery(t,rich):
        kind==='catalog'?'Open '+name+' catalog':'Check '+name+' availability on JustWatch';
      const link=el('a',{class:'ty-provider','data-destination':kind,href:url,target:'_blank',rel:'noopener noreferrer',
        'aria-label':action+' (external link)',title:action},
        path?el('img',{src:'https://image.tmdb.org/t/p/w92'+path,alt:'',loading:'lazy',onerror:e=>e.target.remove()}):null,
        el('span',{},name,kind==='JustWatch'?el('small',{class:'fine'},' · JustWatch'):
          kind==='catalog'&&rich.episode?el('small',{class:'fine'},' · Catalog'):null),
        el('span',{class:'ty-provider-arrow','aria-hidden':'true'},'↗'));
      if(kind==='search'||kind==='catalog')queueMicrotask(()=>void improveWatchLink(link,t,rich,name));
      return link;
    })));
  }
  function detailExternalLink(url,label){
    return el('a',{class:'ty-cinema-link',href:url,target:'_blank',rel:'noopener noreferrer'},label+' ↗');
  }
  function detailRefresh(label='Refresh information'){
    return el('button',{type:'button',class:'button quiet','data-focus-key':'cinema-retry',onclick:()=>void loadCinemaExtras(true)},label);
  }
  function providerGroups(t,rich){
    const available=rich.available||{};
    const free=providerMap(available.free),ads=providerMap(available.ads);
    const rent=providerMap(available.rent),buy=providerMap(available.buy),both=new Map();
    // Never infer a shared offer from a shared storefront, e.g. Amazon channels.
    for(const [name,rental] of rent){
      const purchase=buy.get(name);
      if(!purchase)continue;
      if(rental.provider_id!=null&&purchase.provider_id!=null&&String(rental.provider_id)!==String(purchase.provider_id))continue;
      both.set(name,{...rental,logo_path:validArtPath(rental.logo_path)||purchase.logo_path});
      rent.delete(name);buy.delete(name);
    }
    const groups=[
      detailProviderGroup('Free',free,t,rich),
      detailProviderGroup('Free with ads',ads,t,rich),
      detailProviderGroup('Subscription',providerMap(available.flatrate),t,rich),
      detailProviderGroup('Rent or buy',both,t,rich),
      detailProviderGroup('Rent',rent,t,rich),
      detailProviderGroup('Buy',buy,t,rich)
    ].filter(Boolean);
    return {groups,hasFree:free.size>0||ads.size>0};
  }
  function detailWatch(t,rich){
    const names=t.providers.length?detailSection('Previously saved providers',el('p',{},t.providers.join(' · ')),el('p',{class:'fine'},'Availability has not been verified.')):null;
    if(!rich||rich.status==='loading')return el('div',{class:'ty-cinema-panel'},loading('Checking availability…'),names);
    if(rich.status==='error')return el('div',{class:'ty-cinema-panel'},notice('Couldn’t check streaming services. '+rich.error,'error',detailRefresh('Retry')),names);
    const {groups,hasFree}=providerGroups(t,rich);
    const link=providerLink(rich.available?.link);
    return el('div',{class:'ty-cinema-panel ty-watch-panel'},el('div',{class:'ty-cinema-section-head'},el('h3',{},'Availability'),el('span',{class:'fine'},detailRegionName(rich.region))),
      rich.stale?notice('Showing saved availability while offline.'):null,
      !hasFree&&rich.providerData?el('p',{class:'fine ty-free-status'},'No free offers listed for this region.'):null,
      groups.length?groups:el('p',{class:'muted'},rich.providerData?'No services are listed for this region. Check JustWatch for updates.':'We couldn’t check availability. Tap Refresh or open JustWatch.'),
      !groups.length?names:null,
      el('div',{class:'ty-watch-links'},detailExternalLink(watchSearch(t,rich.region),'JustWatch'),link?detailExternalLink(link,'TMDB'):null,detailRefresh('Refresh')),
      el('p',{class:'fine'},'Availability via TMDB / JustWatch. Links open the title, a service search or the catalog. Offers may change.'));

  }
  function cinemaRelated(items){
    const detail=state.detail,generation=state.generation;
    return el('div',{class:'ty-cinema-related'},items.map(title=>{
      const key=title.key;
      const cache=()=>{if(!state.runtimeCache.get(key)?.detailsLoaded)state.runtimeCache.set(key,title);};
      const view=()=>{cache();void perform(()=>openDetails(key));};
      const link=el('button',{type:'button',class:'ty-related-title poster-button','aria-label':'Details for '+title.title,onclick:view},
        poster(title),el('span',{class:'ty-related-name'},title.title),title.year?el('span',{class:'fine'},title.year):null);
      const status=item=>el('span',{class:'ty-related-status',role:'status'},'✓ '+statuses[item.status]);
      const saved=findItem(key);
      const action=saved?status(saved):el('button',{type:'button',class:'ty-related-add primary',
        'aria-label':'Add '+title.title+' to watchlist',onclick:()=>{
          if(!action.isConnected||generation!==state.generation||state.detail!==detail)return;
          const focused=document.activeElement===action;
          if(!findItem(key)){cache();addResult(key);}
          const item=findItem(key);
          if(!item)return;
          action.replaceWith(status(item));
          if(focused)link.focus({preventScroll:true});
        }},'Add to watchlist');
      return el('div',{class:'ty-related-card'},link,action);
    }));
  }
  function detailExtra(rich){
    if(!rich||rich.status==='loading')return el('div',{class:'ty-cinema-panel'},loading('Finding extra media…'));
    if(rich.status==='error')return el('div',{class:'ty-cinema-panel'},notice('Extra media unavailable. '+rich.error,'error',detailRefresh('Retry')));
    const videos=(rich.videos||[]).filter(v=>v?.site==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(str(v.key))&&['Trailer','Teaser','Featurette','Behind the Scenes','Clip'].includes(v.type))
      .sort((a,b)=>Number(!!b.official)-Number(!!a.official)||Number(b.type==='Trailer')-Number(a.type==='Trailer')).slice(0,8);
    const related=rich.related.filter(t=>!rich.collection?.items.some(c=>c.key===t.key));
    const clip=v=>detailExternalLink('https://www.youtube.com/watch?v='+v.key,str(v.name)||v.type);
    const more=videos.length-2;
    return el('div',{class:'ty-cinema-panel ty-extra-panel'},
      rich.stale?notice('Showing saved media information while offline.'):null,
      videos.length?detailSection('Trailers & extras',el('div',{class:'ty-cinema-videos'},videos.slice(0,2).map(clip)),
        more>0?el('details',{class:'ty-more-videos',open:!!rich.videosOpen,ontoggle:e=>{rich.videosOpen=e.target.open;}},
          el('summary',{},more+' more video'+(more===1?'':'s')),el('div',{class:'ty-cinema-videos'},videos.slice(2).map(clip))):null):null,
      rich.collectionLoading?loading('Finding films in the collection…'):rich.collection?.items.length?detailSection(rich.collection.name,cinemaRelated(rich.collection.items)):null,
      rich.collectionError?el('p',{class:'fine'},'Couldn’t load the other films in this collection. Tap Refresh information to retry.'):null,
      related.length?detailSection('Related titles',cinemaRelated(related)):null,
      !videos.length&&!rich.related.length&&!rich.collection?.items.length&&!rich.collectionLoading?el('p',{class:'muted'},rich.videos||rich.relatedData?'No trailers or related titles are listed yet.':'Couldn’t load extras. Tap Refresh information to retry.'):null,
      detailRefresh());
  }

  async function refreshCinemaAbout(){
    const detail=state.detail;if(!detail||detail.loading)return;
    const token=state.detailToken,generation=state.generation;
    detail.loading=true;detail.error='';renderDetail();
    try{
      const enriched=await getMetadata(findItem(detail.key)||detail.title,true);
      if(state.detail!==detail||state.detailToken!==token||state.generation!==generation)return;
      detail.title=enriched;detail.loading=false;state.runtimeCache.set(detail.key,enriched);
      if(findItem(detail.key))updateItem(detail.key,enriched,{render:true});
    }catch(error){if(state.detail===detail&&state.detailToken===token&&state.generation===generation){detail.loading=false;detail.error=safeError(error);}}
    if(state.detail===detail&&state.detailToken===token&&state.generation===generation)renderDetail();
  }
  // Dated credit is created only by individual, in-app watch actions.
  // Keep the local civil date alongside the UTC instant for cross-device rules.
  function honorRewatchWarning(key,episode){
    const events=honorBook().events||[],today=tvToday(),time=Date.now();
    let wait=0;
    for(const log of events){
      if(!log.rewatch)continue;
      if(log.key===key&&log.episode===episode){
        if(log.day===today)return episode?'You already logged a rewatch of this episode today.':'You already logged a rewatch of this film today.';
      }else{
        const remaining=Date.parse(log.at)+600000-time;
        if(remaining>wait)wait=remaining;
      }
    }
    if(!wait)return '';
    const minutes=Math.ceil(wait/60000);
    return 'Wait '+minutes+' more minute'+(minutes===1?'':'s')+' before logging a rewatch of another film or episode.';
  }
  function recordHonorWatch(item,episode,rewatch=false,tv=null){
    const book=honorBook(),events=book.events??=[],key=item.key;
    const at=now(),day=tvToday();
    // An undone episode can legitimately be watched for the first time later.
    // The evaluator checks the recorded day against the surviving watch dates.
    if(!rewatch&&events.some(log=>log.key===key&&log.episode===episode&&!log.rewatch&&(!episode||log.day===day)))return;
    const event={key,at,day,rewatch,surprise:!episode&&!rewatch&&book.picks?.[key]===item.addedAt};
    if(episode)event.episode=episode;
    if(episode==='1.1'&&rewatch)event.completed=!!(tv?.guide?.ended&&tvProgress(tv).done);
    events.push(event);
  }
  // Four separate strokes, then one slash through the group. Keep long
  // histories compact and leave the exact text count for screen readers.
  function rewatchTally(count,showLabel=true,toggle=null){
    const full=Math.floor(count/5),tail=count%5;
    const marks=el('span',{class:'rewatch-marks','aria-hidden':'true'});
    function group(n){
      const ns='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
      const columns=Math.min(n,4),width=8*columns+2;
      svg.setAttribute('class','tally-group');
      svg.setAttribute('viewBox','0 0 '+width+' 24');
      svg.setAttribute('focusable','false');
      svg.style.width=width/24+'em';
      // A flared Roman I on an eight-unit grid. The fifth stroke cuts
      // across the stems with a fine clearance on either side.
      const stem='h5.6v.75q-1.6.2-1.6 1.75v15q0 1.55 1.6 1.75v.75h-5.6v-.75q1.6-.2 1.6-1.75v-15q0-1.55-1.6-1.75Z';
      path.setAttribute('d',Array.from({length:columns},(_,i)=>'M'+(2.2+8*i)+' 2'+stem).join(' '));
      svg.append(path);
      if(n===5){
        const slash=document.createElementNS(ns,'path');
        slash.setAttribute('class','tally-slash');
        slash.setAttribute('d','M0 20L4 16.6L30 5L34 4L30 7.4L4 19Z');
        svg.append(slash);
      }
      marks.append(svg);
    }
    if(full>4){
      group(5);
      marks.append('×'+full+(tail?' +':''));
    }else for(let i=0;i<full;i++)group(5);
    if(tail)group(tail);
    return el(toggle?'button':'span',{class:'rewatch-tally',type:toggle?'button':null,onclick:toggle},count?marks:null,
      el('span',{},count+(showLabel?(count===1?' rewatch':' rewatches'):'')));
  }
  function rewatchDisclosure(days,view={}){
    if(!days.length)return {tally:rewatchTally(0),history:null};
    const history=el('section',{class:'rewatch-history',id:'rewatch-dates','aria-label':'Rewatch dates, newest first'});
    const tally=rewatchTally(days.length,true,()=>setOpen(!view.rewatchOpen));
    tally.setAttribute('aria-controls',history.id);
    tally.dataset.focusKey='rewatch-dates';
    function setOpen(open){
      view.rewatchOpen=open;
      tally.setAttribute('aria-expanded',String(open));
      tally.setAttribute('aria-label',tally.lastChild.textContent+' · '+(open?'Hide dates':'Show dates'));
      history.hidden=!open;
      if(!open||history.childElementCount)return;
      const short=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
      const long=new Intl.DateTimeFormat(undefined,{month:'long',day:'numeric',year:'numeric'});
      // Sort a copy. Episode edits and undo depend on the original log order.
      let year,grid;
      for(const day of [...days].sort().reverse()){
        if(year!==day.slice(0,4)){
          year=day.slice(0,4);
          grid=el('div',{class:'rewatch-days'});
          history.append(el('h4',{},year),grid);
        }
        const date=new Date(day+'T12:00:00');
        grid.append(el('time',{datetime:day,'aria-label':long.format(date)},short.format(date)));
      }
      if(days.length>12)history.append(el('button',{type:'button',class:'rewatch-hide',onclick:()=>{
        setOpen(false);tally.focus({preventScroll:true});tally.scrollIntoView({block:'nearest'});
      }},'Hide dates'));
    }
    setOpen(!!view.rewatchOpen);
    return {tally,history};
  }
  function honorFilmWatches(item,detail){
    if(item?.type!=='movie'||item.status!=='watched'||item.rating==null)return null;
    const key=item.key,gen=state.generation,today=tvToday();
    const days=[...new Set((honorBook().events||[]).filter(log=>log.key===key&&log.rewatch).map(log=>titleDate(log.day)).filter(Boolean))].sort();
    const {tally,history}=rewatchDisclosure(days,detail);
    const last=days.at(-1),logged=days.includes(today);
    const note=el('p',{class:'fine',role:'status'},logged?'Logged today':last?'Last logged '+tvAir(last):'You can log one rewatch of this film per day.');
    const button=el('button',{type:'button',class:'button quiet','data-focus-key':'film-rewatch',onclick:()=>{
      if(transition||state.detail!==detail||gen!==state.generation||!button.isConnected)return;
      const live=findItem(key);
      if(live?.status!=='watched'||live.rating==null||live.addedAt!==item.addedAt){renderDetail();return;}
      const warning=honorRewatchWarning(key);
      if(warning){note.textContent=warning;return;}
      recordHonorWatch(live,undefined,true);
      commit({changedKeys:[]});renderDetail();
    }},'Log rewatch');
    return el('div',{class:'ty-detail-folder honor-film-watches'},
      el('div',{},el('strong',{},tally),note),button,history);
  }

  function detailOverviewContent(t,item,detail){
    const {key,loading:busy,error}=detail;
    const folderNames=item?sortedFolders().filter(f=>item.folderIds.includes(f.id)).map(f=>f.name):[];
    const folderRow=item?el('div',{class:'ty-detail-folder'},el('div',{},el('strong',{},'Folders'),folderNames.length?el('p',{class:'fine'},folderNames.join(' · ')):null),
      el('button',{type:'button',class:'button primary','data-focus-key':'detail-folders',onclick:()=>assignFolders(key)},folderNames.length?'Edit folders':'Add to folder')):null;
    const shortcuts=item?titleActions(item,{details:false,removable:false}):
      el('button',{type:'button',class:'button primary',onclick:()=>addResult(key,'',detail.surprise)},'Add to watchlist');
    const contents=[detailHero(t,item),shortcuts,t.type==='tv'?tvDetailLink(t,item):honorFilmWatches(item,detail),
      el('div',{class:'ty-cinema-about'},busy?loading('Loading title details…'):error?notice('Additional details unavailable: '+error,'',btn('Retry details','retry-detail',{compact:true})):!t.overview?btn('Refresh details','retry-detail',{compact:true}):null,detailAbout(t,item,detail)),
      folderRow?launchDisclosure('folders',folderNames.length?'Folders · '+folderNames.length:'Folders',folderRow,{local:detail.disclosures??=new Set()}):null];
    if(item) {
      const controls=[];
      // Film ratings log a watch. TV seasons can still be tracked separately.
      if(item.status!=='watched'&&!item.television?.tracking){
        const forward=el('div',{class:'ty-detail-extra'},item.type==='movie'?null:el('button',{type:'button',class:'button quiet',onclick:()=>{
          state.detail=null;state.detailToken++;
          confirmAction('Mark as watched?','This marks the series as watched without logging individual episodes. Rate it anytime.','Mark watched',()=>{if(updateItem(key,{status:'watched'})){closeModal();toast('Moved to Watched.');}});
        }},'Mark watched without rating'));
        if(item.status==='watching')forward.append(el('button',{type:'button',class:'button quiet',onclick:()=>moveTitle(key,'watchlist')},'Return to Watchlist'));
        if(forward.childElementCount)controls.push(forward);
      }
      const actions=el('div',{class:'ty-title-actions'});
      if(item.rating!==null)actions.append(el('button',{type:'button',class:'ty-quick basher-clear-rating',onclick:()=>{if(updateItem(key,{rating:null})){renderDetail();toast(item.television?.tracking?'Series rating cleared.':'Rating cleared. Title remains Watched.');}}},'Clear rating'));
      actions.append(el('button',{type:'button',class:'ty-quick danger','aria-label':'Delete — '+t.title,onclick:()=>confirmRemoveTitle(key)},'Delete'));
      controls.push(actions);
      contents.push(el('div',{class:'detail-controls'},controls));
    }
    return contents;
  }
  function renderDetail(){
    if(!state.detail)return;
    const detail=state.detail,item=findItem(detail.key),t=item||detail.title;
    const tab=detail.tab||'about';
    const tabs=el('nav',{class:'ty-cinema-tabs','aria-label':'Title detail sections'},
      [['about','About'],['watch','Where to watch'],['extra','Extra media']].map(([id,name])=>
        el('button',{type:'button','aria-pressed':String(tab===id),'data-focus-key':'cinema-tab:'+id,onclick:()=>cinemaTab(id)},name)));
    const contents=tab==='about'?detailOverviewContent(t,item,detail):
      tab==='watch'?detailWatch(t,detail.rich):detailExtra(detail.rich);
    const modal=$('modal'),same=modal.open&&modal.classList.contains('ty-cinema-modal'),scroll=same?($('basher-detail-scroll')?.scrollTop||0):0;
    const pane=el('div',{class:'basher-detail-scroll',id:'basher-detail-scroll'},contents);
    showModal(t.title,tabs,pane);
    modal.classList.toggle('ty-cinema-modal',true);
    pane.scrollTop=scroll;
    if(!same){const heading=$('modal-title');heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }


  // Version the public metadata cache only. Older builds cached the hardcoded
  // search response under unrelated queries; don't reuse those entries.
  const metadataCacheVersion=3,rawDiscoveryCache=read(KEYS.cache,null);
  let discoveryCache=rawDiscoveryCache?.version===metadataCacheVersion&&isObject(rawDiscoveryCache.entries)?rawDiscoveryCache.entries:{};
  const metadataRequests=new Map();
  let metadataCacheEpoch=0;

  // First documented distribution in the same market as Where to watch.
  // Festival premieres (1) and today's providers do not tell how a movie opened.
  const releaseLabels={
    theatrical:'Theatrical',limited:'Limited theatrical',streaming:'Streaming first',
    digital:'Digital first',sameDay:'Theaters + digital',television:'TV first',physical:'Physical first',
    unknown:'Unknown',unchecked:'Not checked'
  };
  const releaseOptions=[['all','All release types'],...Object.entries(releaseLabels)];
  const releaseMarket=detailRegion();
  const releaseCacheKey=KEYS.cache+'-releases-v1';
  const releases=new Map(),releaseRequests=new Map(),pendingReleases=new Map();
  let releaseCacheReady=false;
  let releaseJob=null, releaseMessage='';
  let releaseWake,releaseWakeAt=0,releasePaused=false,releaseAway=document.hidden;
  let releaseBackoff=0,releaseFailures=0,releaseChanges=0;
  const retryReleases=new Map();
  function releaseKind(t){return t.type==='movie'?releases.get(t.tmdbId)?.kind||'unchecked':'unchecked';}
  function classifyRelease(results,region){
    const events=results.filter(m=>m?.iso_3166_1===region&&Array.isArray(m.release_dates))
      .flatMap(m=>m.release_dates).filter(e=>[2,3,4,5,6].includes(e?.type))
      .map(e=>({type:e.type,date:titleDate(str(e.release_date).slice(0,10)),note:str(e.note)}))
      .filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date));
    if(!events.length)return {kind:'unknown',date:''};
    const date=events[0].date,opening=events.filter(e=>e.date===date);
    const has=type=>opening.some(e=>e.type===type);
    const theater=has(3)||has(2);
    // Digital also covers purchases and rentals. Require a streaming cue on that date.
    const streaming=opening.some(e=>e.type===4&&
      !/\b(?:rentals?|rent|purchases?|buy|pvod|tvod|vod|itunes|premium vod|early access)\b/i.test(e.note)&&
      /\b(?:netflix|hulu|hbo max|peacock|paramount plus|disney plus|apple tv plus|svod|streaming|direct to streaming|prime video|amazon prime|mubi|crunchyroll|shudder)\b|^(?:max|disney\+|paramount\+|apple tv\+|discovery\+|amc\+)(?:\s|$)/i.test(e.note.trim()));
    const kind=theater&&has(4)?'sameDay':has(3)?'theatrical':has(2)?'limited':
      has(6)?'television':has(4)?(streaming?'streaming':'digital'):'physical';
    const expanded=kind==='limited'?events.find(e=>e.type===3)?.date:'';
    return {kind,date,expanded:expanded||''};
  }
  function releaseCountries(codes){
    return Array.isArray(codes)?[...new Set(codes.filter(c=>typeof c==='string'&&/^[A-Z]{2}$/.test(c)))].slice(0,24):[];
  }
  function titleCountries(t){
    const origin=t.type==='movie'&&releases.get(t.tmdbId)?.countries;
    if(origin?.length)return origin;
    return t.countries.filter(code=>!/^(?:theatrical(?: \(limited\))?|limited(?: theatrical)?|streaming|television|tv|digital|physical|home video|direct[- ]to[- ](?:video|streaming)|festival|vod|dvd|unknown|cinema)$/i.test(code.trim()));
  }
  function restoreReleases(entries){
    for(const r of entries){
      if(!Number.isSafeInteger(r?.id)||r.id<1||!Object.hasOwn(releaseLabels,r.kind)||r.kind==='unchecked'||!Number.isFinite(r.checked))continue;
      const date=titleDate(r.date);
      if((!date&&r.kind!=='unknown')||releases.get(r.id)?.checked>=r.checked)continue;
      releases.set(r.id,{id:r.id,kind:r.kind,date,checked:r.checked,countries:releaseCountries(r.countries),expanded:titleDate(r.expanded)});
    }
  }
  async function readReleases(){
    const epoch=metadataCacheEpoch;
    let legacy,saved;
    try{legacy=localStorage.getItem(releaseCacheKey);saved=JSON.parse(legacy);}catch{}
    if(saved?.region===releaseMarket&&Array.isArray(saved.entries))restoreReleases(saved.entries);
    const imported=[...releases.values()];
    try{
      const entries=await FilmLocalCache.readReleases(releaseMarket);
      if(epoch!==metadataCacheEpoch)return;
      restoreReleases(entries);
      if(imported.length){
        await FilmLocalCache.writeReleases(releaseMarket,imported);
        if(epoch===metadataCacheEpoch&&localStorage.getItem(releaseCacheKey)===legacy)removeKey(releaseCacheKey);
      }
    }catch{} // Legacy storage remains available if the device refuses IndexedDB.
  }
  const releaseHydration=readReleases().then(()=>{
    releaseCacheReady=true;
    if(shareReady){refreshReleaseViews();queueReleases();}
  });
  async function saveReleases(){
    if(!pendingReleases.size)return;
    const epoch=metadataCacheEpoch,batch=[...pendingReleases.values()];
    pendingReleases.clear();releaseChanges=0;
    // Only newly checked entries are persisted. Individual sessions no longer
    // evict older films after a large library passes 5,000 release checks.
    try{await FilmLocalCache.writeReleases(releaseMarket,batch);}
    catch{
      if(epoch!==metadataCacheEpoch)return;
      try{
        const entries=Array.from(releases.values()).slice(-5000);
        localStorage.setItem(releaseCacheKey,JSON.stringify({region:releaseMarket,entries}));
      }catch{releaseMessage='Storage is full. New results are available for this session.';}
    }
  }
  function clearReleases(){
    metadataCacheEpoch++;pendingReleases.clear();releaseChanges=0;stopReleaseJob();
    releases.clear();removeKey(releaseCacheKey);
    globalThis.FilmLocalCache?.clearReleases().catch(()=>{releaseMessage='Could not clear the saved release results.';});
  }
  function recordRelease(t,raw,save=true,fromCredits=false){
    if(t.type!=='movie'||!isTitleDetail(raw,t)||!Array.isArray(raw.release_dates?.results))return false;
    if(!fromCredits)FilmHonores.remember(t.key,raw);
    const entry={id:t.tmdbId,...classifyRelease(raw.release_dates.results,releaseMarket),countries:releaseCountries(raw.origin_country),checked:Date.now()};
    releases.delete(t.tmdbId);releases.set(t.tmdbId,entry);
    retryReleases.delete(t.tmdbId);pendingReleases.set(t.tmdbId,entry);releaseChanges++;
    if(save)saveReleases();
    return true;
  }
  function needsRelease(t){
    const r=releases.get(t.tmdbId);
    return !r||Date.now()-r.checked>(r.kind==='unknown'||r.date>=now().slice(0,10)?7:180)*86400000;
  }
  function fetchRelease(t,save=true){
    if(t.type!=='movie'||!needsRelease(t))return Promise.resolve();
    const id=t.tmdbId,epoch=metadataCacheEpoch,gen=state.generation;
    if(releaseRequests.has(id))return releaseRequests.get(id);
    const request=(async()=>{
      const path='/movie/'+id,params={append_to_response:'release_dates'};
      const raw=validateMetadataResponse(await cloud.tmdb(path,params),path,params);
      if(gen!==state.generation||epoch!==metadataCacheEpoch)return;
      if(!recordRelease(t,raw,save))throw new Error('Release history unavailable.');
    })().finally(()=>{if(releaseRequests.get(id)===request)releaseRequests.delete(id);});
    releaseRequests.set(id,request);
    return request;
  }
  function stopReleaseJob(){
    clearTimeout(releaseWake);releaseWake=null;
    if(releaseChanges)saveReleases();
    releasePaused=false;releaseFailures=releaseBackoff=releaseChanges=0;retryReleases.clear();
    releaseJob=null;releaseMessage='';releaseRequests.clear();state.releaseFilter='all';
  }
  function releaseDetail(t,detail){
    if(t.type!=='movie')return null;
    const r=releases.get(t.tmdbId);
    const dateText=date=>new Date(date+'T00:00:00Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
    const text=r?(r.date>now().slice(0,10)?'Scheduled · ':'')+releaseLabels[r.kind]+(r.date?' · '+dateText(r.date):'')+(r.expanded?' · Theatrical '+dateText(r.expanded):''):
      detail.releaseLoading||detail.loading?'Checking…':navigator.onLine?'Unavailable':'Offline';
    return el('div',{class:'basher-release-detail'},el('span',{},'First release · '+releaseMarket),
      el('strong',{},text),!r&&!detail.releaseLoading&&!detail.loading&&!detail.error&&navigator.onLine&&cloud.configured()?
        el('button',{type:'button',class:'button quiet',onclick:()=>void loadDetailRelease(detail)},'Retry'):null);
  }
  async function loadDetailRelease(detail){
    const t=detail.title,gen=state.generation;
    if(t.type!=='movie'||!cloud.configured()||!navigator.onLine||!needsRelease(t)||detail.releaseLoading)return;
    detail.releaseLoading=true;renderDetail();
    try{await fetchRelease(t);}catch{/* Other information remains usable offline. */}
    finally{
      detail.releaseLoading=false;
      if(state.detail===detail&&state.generation===gen&&detail.tab==='about')renderDetail();
      if(gen===state.generation)refreshReleaseViews();
    }
  }

  function releaseMovies(){return state.data.items.filter(t=>t.type==='movie');}
  function releasePanel(items){
    if(!isLean())return releaseStatistics(items);
    // Keep Pause accessible even when the full breakdown is hidden.
    return el('div',{class:'basher-release-stats'},releaseProgress(items));
  }
  function refreshReleaseViews(){
    if(state.media!=='movie')return;
    if(state.page==='profile'&&state.profileTab==='statistics'){
      const container=$('profile-content');
      const panel=container.querySelector('.basher-release-stats');
      if(!panel)return;
      const items=releaseMovies(),next=releasePanel(items);
      const totals=next.querySelector('.basher-release-overview');
      if(totals)totals.open=panel.querySelector('.basher-release-overview')?.open??totals.open;
      const disclosure=next.querySelector('.launch-disclosure');
      if(disclosure)disclosure.open=panel.querySelector('.launch-disclosure')?.open??disclosure.open;
      const focused=panel.contains(document.activeElement)&&document.activeElement.dataset.focusKey==='release-check';
      panel.replaceWith(next);
      if(focused)next.querySelector('[data-focus-key="release-check"]')?.focus({preventScroll:true});
      const country=container.querySelector('.basher-country-stat');
      if(country)country.replaceWith(countryStat(items));
    }else if(state.page==='library'&&state.releaseFilter!=='all')renderLibraryResults();
  }
  function releaseProgress(items){
    if(!items.length)return null;
    const pending=items.some(needsRelease);
    if(!pending&&!releaseMessage)return null;
    const checked=items.filter(t=>releaseKind(t)!=='unchecked').length;
    const status=releasePaused?'Paused':!navigator.onLine?'Offline':releaseMessage||
      (releasesEnabled()?'Checking':'Waiting');
    const action=releasePaused?'Resume':'Pause';
    return el('div',{class:'basher-release-progress'},
      el('span',{class:'fine',role:'status'},status+' · Release types · '+checked+' of '+items.length+' in Archive checked'),
      pending&&cloud.configured()?el('button',{class:'button quiet',type:'button','data-focus-key':'release-check',
        onclick:()=>{if(releasePaused)resumeReleases();else pauseReleases();},
        'aria-label':action+' release check'},action):null);
  }

  // The release cache itself is the checkpoint. Never store an array position:
  // library order can change on another device while this app is closed.
  function flushReleases(){
    if(!releaseChanges)return;
    saveReleases();
    if(!document.hidden&&!releaseAway)refreshReleaseViews();
  }
  function refreshReleaseStatus(){
    if(state.media!=='movie'||releaseAway)return;
    const root=state.page==='profile'&&state.profileTab==='statistics'?$('profile-content'):
      state.page==='library'&&state.releaseFilter!=='all'?$('library-content'):null;
    const row=root?.querySelector('.basher-release-progress');
    if(!row)return;
    const focused=row.contains(document.activeElement),next=releaseProgress(releaseMovies());
    if(!next)return row.remove();
    row.replaceWith(next);
    if(focused)next.querySelector('button')?.focus({preventScroll:true});
  }
  function releaseFromCredits(t,data){
    // Honores already receives release dates for many watched movies.
    if(t.type!=='movie'||releasePaused||releaseAway||!needsRelease(t)||!findItem(t.key))return;
    if(recordRelease(t,data,false,true)&&releaseChanges>=8)flushReleases();
  }
  function suspendReleases(){
    clearTimeout(releaseWake);releaseWake=null;
    if(releaseJob)releaseJob.stopped=true;
    flushReleases();
  }
  function pauseReleases(){
    releasePaused=true;suspendReleases();refreshReleaseStatus();
  }
  function resumeReleases(){
    releasePaused=false;refreshReleaseStatus();queueReleases(0);
  }
  function leaveReleases(){
    releaseAway=true;suspendReleases();
  }
  function returnToReleases(){
    if(document.hidden||!releaseAway)return;
    releaseAway=false;releasePaused=false;refreshReleaseViews();queueReleases();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?leaveReleases():returnToReleases());
  window.addEventListener('pagehide',leaveReleases);
  window.addEventListener('pageshow',returnToReleases);
  window.addEventListener('offline',()=>{suspendReleases();refreshReleaseStatus();});
  window.addEventListener('online',()=>{refreshReleaseStatus();queueReleases();});

  function releasesEnabled(){
    return releaseCacheReady&&shareReady&&!releaseAway&&!document.hidden&&!releasePaused&&navigator.onLine&&
      !$('shell').hidden&&cloud.configured()&&!(state.account&&['error','offline'].includes(state.cloudStatus));
  }
  function queueReleases(delay=2400){
    if(releaseJob||!releasesEnabled()||!state.data.items.length)return;
    const when=Math.max(Date.now()+delay,releaseBackoff,cooldown);
    if(releaseWake&&releaseWakeAt<=when)return;
    clearTimeout(releaseWake);
    releaseWakeAt=when;
    releaseWake=setTimeout(()=>{releaseWake=null;void checkReleases();},Math.max(0,when-Date.now()));
  }
  function releaseBusy(){
    return transition||authPending||state.syncing||directoryPending.size||metadataRequests.size||
      Date.now()<Math.max(releaseBackoff,cooldown);
  }
  async function checkReleases(){
    if(releaseJob||!releasesEnabled())return;
    if(releaseBusy()){queueReleases();return;}
    const watched=t=>Number(t.status==='watched');
    const queue=releaseMovies().filter(t=>needsRelease(t)&&!honorUI.checkingMovie(t))
      .sort((a,b)=>watched(b)-watched(a));
    // The credit worker wakes us on completion. No polling while it owns the rest.
    if(!queue.length){
      if(releaseChanges)flushReleases();
      return;
    }
    const job=releaseJob={generation:state.generation,stopped:false};
    const current=()=>releaseJob===job&&state.generation===job.generation;
    try{
      if(releaseMessage){releaseMessage='';refreshReleaseStatus();}
      for(const t of queue){
        if(!current()||job.stopped||!releasesEnabled()||releaseBusy())break;
        if(!findItem(t.key)||!needsRelease(t)||(retryReleases.get(t.tmdbId)||0)>Date.now()||
           honorUI.checkingMovie(t))continue;
        try{
          await fetchRelease(t,false);
          if(!current())return;
          releaseFailures=0;
        }catch(error){
          if(!current()||job.stopped||!navigator.onLine)return;
          const limited=error?.code==='TMDB_RATE_LIMIT';
          if(!limited)retryReleases.set(t.tmdbId,Date.now()+(error?.status===404?86400000:300000));
          if(limited||++releaseFailures>=3){
            releaseBackoff=Date.now()+60000;releaseFailures=0;
            releaseMessage=limited?'Rate limit · Retrying later':'Retrying later';
            break;
          }
        }
        if(job.stopped)break;
        if(releaseChanges>=8)flushReleases();
        if(t!==queue[queue.length-1])await new Promise(resolve=>setTimeout(resolve,650));
      }
    }finally{
      if(current()){
        releaseJob=null;
        const pending=releaseMovies().filter(t=>needsRelease(t)&&!honorUI.checkingMovie(t));
        let next=Infinity;
        for(const t of pending)next=Math.min(next,retryReleases.get(t.tmdbId)||0);
        if(pending.length&&next>Date.now()&&!releaseMessage)releaseMessage='Retrying later';
        if(releaseChanges)flushReleases();
        else if(releaseMessage)refreshReleaseStatus();
        // Re-read the current library for additions, retries and interrupted work.
        if(pending.length)queueReleases(Math.max(1200,next-Date.now()));
      }
    }
  }
  function releaseStatistics(items){
    const groups=new Map();
    for(const t of items){
      const kind=releaseKind(t);
      if(!groups.has(kind))groups.set(kind,[]);
      groups.get(kind).push(t);
    }
    const rows=Object.entries(releaseLabels).filter(([kind])=>groups.has(kind)).map(([kind,label])=>{
      const group=groups.get(kind),watched=group.filter(t=>t.status==='watched');
      return {kind,label,group,watched};
    });
    const count=rows.reduce((n,row)=>n+row.watched.length,0);
    const peak=Math.max(1,...rows.map(row=>row.watched.length));
    const overview=items.length?el('details',{class:'basher-release-overview',open:!count},
      el('summary',{},'Library totals & averages'),
      el('p',{class:'fine'},'Averages use your ratings. Digital includes rentals and purchases. Unknown means no local release date was found. Not checked means the lookup is pending.'),
      el('table',{},el('thead',{},el('tr',{},['Release','In library','Watched','Avg.'].map(label=>el('th',{scope:'col'},label)))),
        el('tbody',{},rows.map(({kind,label,group,watched})=>{
          const avg=average(watched);
          const cell=(value,list,fn,context)=>el('td',{},list.length?el('button',{type:'button','aria-label':label+' · '+context+' · '+value,onclick:fn},value):value);
          const rated=watched.filter(t=>t.rating!=null);
          return el('tr',{},el('th',{scope:'row'},label),
            cell(group.length,group,()=>openStatTitles(label,group),'In library'),
            cell(watched.length,watched,()=>showArchiveGroup('watched',{release:kind}),'Watched'),
            cell(avg==null?'—':formatRating(avg),rated,()=>showArchiveGroup('watched',{release:kind,rating:'rated'}),'Average rating'));
        })))):null;
    return el('section',{class:'panel section-block basher-release-stats'},
      launchDisclosure('release-types','Release types',[
      el('p',{class:'fine'},count+' watched · First release in '+detailRegionName(releaseMarket)),
      count?rows.filter(row=>row.watched.length).map(({kind,label,watched})=>
        statBar(label,watched.length/peak,watched.length,()=>showArchiveGroup('watched',{release:kind}),'View watched movies · '+label+' · '+watched.length)):
        el('p',{class:'muted'},items.length?'Rate a movie to see how it was released.':'Save a movie to see its release type here.'),
      overview]),releaseProgress(items));
  }

  function metadataMedia(raw){
    if(!isObject(raw))return null;
    if(raw.media_type)return valid(raw.media_type,['movie','tv'],null);
    if(['movie','tv'].includes(raw.type))return raw.type;
    if(['movie','tv'].includes(raw.media))return raw.media;
    // TV details use type: 'Scripted' (etc.), not a media-type discriminator.
    return raw.title&&!raw.name?'movie':raw.name&&!raw.title?'tv':null;
  }
  function validateMetadataResponse(raw,path,params={}){
    if(isObject(raw)&&(raw.success===false||raw.error))throw new Error('The metadata service rejected the request.');
    const data=isObject(raw)&&(isObject(raw.data)||Array.isArray(raw.data))?raw.data:raw;
    const detail=/^\/(movie|tv)\/([1-9][0-9]*)$/.exec(path),collection=/^\/collection\/([1-9][0-9]*)$/.exec(path);
    if(detail){
      const id=Number(detail[2]);
      if(!isObject(data)||Array.isArray(data.results)||metadataMedia(data)!==detail[1]||
        Number(data.tmdbId??data.tmdb_id??data.id)!==id||!str(data.title||data.name).trim())
        throw new Error('The metadata service returned a different response instead of title details.');
    }else if(collection){
      if(!isObject(data)||!Array.isArray(data.parts)||Number(data.id)!==Number(collection[1]))throw new Error('The metadata service returned a different response instead of a film collection.');
    }else{
      const results=Array.isArray(data)?data:data?.results;
      if(!Array.isArray(results))throw new Error('The metadata service did not return a list of titles.');
      const expected=/^\/(?:search|discover|trending)\/(movie|tv)(?:\/week)?$/.exec(path)?.[1]||/^\/(movie|tv)\/[1-9][0-9]*\/(?:recommendations|similar)$/.exec(path)?.[1];
      if(expected&&results.length&&!results.some(t=>isObject(t)&&metadataMedia(t)===expected&&normalizeTitle(t,expected)))
        throw new Error('The metadata service returned results for a different media type.');
      if(params.page&&data?.page&&Number(data.page)!==Number(params.page))throw new Error('No additional page was returned by the metadata service.');
    }
    return data;
  }
  async function cachedTMDB(path,params={},force=false,status={}) {
    const key=JSON.stringify([path,Object.entries(params).sort(([a],[b])=>a.localeCompare(b))]), previous=discoveryCache[key];
    if(!force&&previous?.value&&Date.now()-previous.time<15*60*1000)return previous.value;
    if(!navigator.onLine) {if(previous?.value){status.stale=true;status.reason='Offline.';return previous.value;}throw new Error('No cached results for this search. Connect to the internet to discover new titles.');}
    try {
      if(!metadataRequests.has(key)){
        const epoch=metadataCacheEpoch;
        const request=(async()=>{
          const entry=params.append_to_response?.includes('credits')&&/^\/(movie|tv)\/([1-9]\d*)$/.exec(path);
          const fetchBase=()=>cloud.tmdb(path,params);
          const response=entry&&globalThis.fetch&&cloud.session
            ?await basherApi('entry',{media:entry[1],id:Number(entry[2])},force).catch(fetchBase)
            :await fetchBase();
          const data=validateMetadataResponse(response,path,params);
          if(epoch===metadataCacheEpoch){
            discoveryCache[key]={time:Date.now(),value:data};
            const entries=Object.entries(discoveryCache).sort((a,b)=>b[1].time-a[1].time).slice(0,40);
            discoveryCache=Object.fromEntries(entries);write(KEYS.cache,{version:metadataCacheVersion,entries:discoveryCache});
          }
          return data;
        })().finally(()=>{if(metadataRequests.get(key)===request)metadataRequests.delete(key)});
        metadataRequests.set(key,request);
      }
      return await metadataRequests.get(key);
    } catch(error) {if(!force&&previous?.value&&discoveryCache[key]===previous){status.stale=true;status.reason=safeError(error);return previous.value;}throw error;}
  }
  function normalizeResults(payload,fallback) {
    const results=Array.isArray(payload)?payload:payload?.results;
    if(!Array.isArray(results))throw new Error('The TMDB proxy response needs a results array.');
    return results.filter(t=>isObject(t)&&t.adult!==true&&metadataMedia(t)===fallback).map(t=>normalizeTitle({...t,type:fallback},fallback)).filter(Boolean);
  }
  function orderSearchResults(items,query){
    const exact=value=>str(value).normalize('NFKD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase();
    const wanted=exact(query);
    return wanted?[...items].sort((a,b)=>Number(exact(b.title)===wanted)-Number(exact(a.title)===wanted)):items;
  }
  function unique(items) {return [...new Map(items.map(t=>[t.key,t])).values()];}
  function combineMedia(movie,tv) {
    const result=[];for(let i=0;i<Math.max(movie.length,tv.length);i++){if(movie[i])result.push(movie[i]);if(tv[i])result.push(tv[i]);}return result;
  }
  function shownResults(id,result){
    const src=result.items||[];
    return src.filter(item=>
      (id!=='recommended'||!findItem(item.key)||result.keep?.has(item.key)&&isNewAddition(findItem(item.key))));
  }
  function resultPages({id,label,page,total,next,locked=false,go}){
    if(!next&&page===1&&total<2)return null;
    const nav=el('nav',{class:(id==='credits'?'iq-pager':'ty-pages')+' result-pages','aria-label':label});
    function link(caption,n,disabled=false){
      const number=typeof caption==='number';
      const name=number?'Page '+n:caption+' page';
      const contents=number?n:[el('span',{},caption),el('span',{'aria-hidden':'true'},caption==='Previous'?'‹':'›')];
      nav.append(el('button',{type:'button','data-motion-selection':'true',
        'data-focus-key':id+':page:'+String(caption).toLowerCase(),disabled:locked||disabled,
        'aria-current':number&&n===page?'page':null,'aria-label':name,
        onclick:()=>{if(n!==page)void perform(()=>go(n))}},contents));
    }
    const jump=()=>{
      const input=el('input',{type:'number',min:1,max:total,value:page,'aria-label':'Page number',inputmode:'numeric',required:true});
      openQuickModal('Jump to page',el('form',{class:'iq-jump',onsubmit:e=>{
        e.preventDefault();const n=Number(input.value);if(!Number.isInteger(n)||n<1||n>total)return;
        closeModal();if(n!==page&&nav.isConnected)void perform(()=>go(n));
      }},input,' of '+total,el('button',{type:'submit',class:'primary'},'Go')));
      input.focus();input.select();
    };
    link('Previous',page-1,page===1);
    if(total){
      const start=Math.min(Math.max(1,page-1),Math.max(1,total-2));
      for(let n=start;n<=Math.min(start+2,total);n++)link(n,n);
      if(total>3)nav.append(el('button',{type:'button',disabled:locked,onclick:jump,
        'aria-label':'Jump to page',title:'Jump to page'},'…'));
    }else nav.append(el('span',{},'Page '+page));
    link('Next',page+1,!next);
    return nav;
  }
  function pageControls(id,r){
    if(r.status==='idle')return null;
    return resultPages({id,label:(id==='search'?'Search':id)+' pages',page:r.page||1,total:r.total||0,
      next:r.next,locked:r.status==='loading',go:n=>getPage(id,n,false,true)});
  }
  function discoveryLoading(mode){
    return el('div',{},loading('Finding titles…'),
      el('div',{class:'ty-skeletons '+(mode==='posters'?'ty-skeleton-posters':'ty-skeleton-list'),'aria-hidden':'true'},
        Array.from({length:mode==='posters'?4:3},()=>el('div',{class:'ty-skeleton-tile'},el('span',{class:'ty-skeleton-art'}),el('span',{class:'ty-skeleton-caption'})))));
  }
  function resultSection(r,id,mode){
    if(r.status==='idle')return null;
    const busy=r.status==='loading',items=shownResults(id,r);
    const count=el('span',{class:'muted basher-page-count',hidden:!r.page||(!r.next&&r.page===1&&r.total<2)},
      r.page?'Page '+r.page+(r.total?' of '+r.total:''):'');
    const head=resultTools(viewControl(id),count,
      refreshResults(id,()=>void getPage(id,r.page||1,true),busy),'ty-results-heading');
    let main;
    if(items.length)main=cards(items,id==='recommended'&&r.sign==='movie:surprise'?'surprise':'discovery',mode);
    else if(busy)main=discoveryLoading(mode);
    else if(r.status==='error')main=notice(r.error,'error');
    else if(id==='recommended'&&r.items.length&&r.items.every(t=>!!findItem(t.key)))main=empty('Already in your library','Tap Refresh to try a different set of suggestions.');

    else main=empty('No matches',r.next?'Try the next page or change your filters.':'Try a different search or refresh.');
    return el('div',{class:'ty-results','aria-busy':String(busy)},head,r.note?notice(r.note):null,main,pageControls(id,r));
  }
  function renderSearchResults(){
    renderJournalBar();
    if(iqRender())return;
    const result=state.search,n=shownResults('search',result).length;
    $('search-results-section').hidden=result.status==='idle';
    $('result-count').textContent=result.status==='ready'?n+' result'+(n===1?'':''):'';
    set('search-results',resultSection(result,'search',viewMode('search')));
  }
  function queryConfig(id){
    const media=state.media,selected=[...state.genres],decade=state.searchDecade;
    const query=state.query.trim(),current=season();
    let path,params={include_adult:false};
    if(id==='recommended'){
      path='/trending/'+media+'/week';params={};
    }else if(id==='seasonal'){
      if(current.query||media==='tv'){path='/search/'+media;params.query=current.query||'Love';}
      else {path='/discover/'+media;Object.assign(params,{with_genres:current.genre,sort_by:'popularity.desc'});}
    }else if(query){
      path='/search/'+media;params.query=query;
    }else if(selected.length||decade!=='all'){
      path='/discover/'+media;params.sort_by='popularity.desc';
      const ids=selected.map(n=>genres.find(g=>g[0]===n)?.[media==='movie'?1:2]).filter(Boolean);
      if(ids.length)params.with_genres=[...new Set(ids)].join(',');
      if(selected.includes('Anime'))params.with_original_language='ja';
      if(decade!=='all'){
        const field=media==='movie'?'primary_release_date':'first_air_date';
        params[field+'.gte']=decade+'-01-01';
        params[field+'.lte']=(Number(decade)+9)+'-12-31';
      }
    }else return null;
    const sign=JSON.stringify([media,path,params,...(id==='search'?[selected,decade]:[])]);
    return {path,params,media,selected,decade,sign};
  }
  function renderGroup(id){
    if(id==='search')renderSearchResults();
    else if(id==='recommended')renderRecommended();
    else set(id+'-results',resultSection(state[id],id,viewMode(id)));
  }
  function clearTycheRequests(){
    for(const name of Object.keys(tycheRequests))tycheRequests[name]++;
    tycheHistory.clear();recPool=[];recPoolSign='';
  }
  // Tyche 2.0: discovery picks independent of the Ask service.
  const recHistoryKey='film-ledger-tyche-discovery-history';
  let recSeed='',recPool=[],recPoolSign='';
  const recPageSize=12;
  function rememberedPicks(media){
    const raw=read(recHistoryKey,{});
    return new Set(Array.isArray(raw?.[media])?raw[media].filter(k=>typeof k==='string'&&k.startsWith(media+':')).slice(-160):[]);
  }
  function rememberPicks(media,items){
    const saved=rememberedPicks(media);
    for(const t of items){saved.delete(t.key);saved.add(t.key)}
    const old=read(recHistoryKey,{});
    write(recHistoryKey,{...(isObject(old)?old:{}),[media]:[...saved].slice(-160)});
  }
  const pickCollator=new Intl.Collator(undefined,{sensitivity:'base'});
  function watchedPicks(){
    return state.data.items.filter(t=>t.type===state.media&&t.status==='watched').sort((a,b)=>pickCollator.compare(a.title,b.title));
  }
  function seedTitle(){
    const item=recSeed&&findItem(recSeed);
    return item?.type===state.media&&item.status==='watched'?item:null;
  }
  function renderRecommended(){
    renderRecommendationPicker();
    set('recommended-results',resultSection(state.recommended,'recommended',viewMode('recommended')));
  }
  function renderRecommendationPicker(){
    const host=$('recommendation-control'),current=host.querySelector('.ty-rec-select');
    const seed=seedTitle(),value=seed?.key||'';
    // The list only needs to be sorted when someone opens the chooser.
    let total=0;
    const large=state.data.items.length>120&&state.data.items.some(t=>t.type===state.media&&t.status==='watched'&&++total>120);
    const watched=large?(seed?[seed]:[]):watchedPicks();
    const hint=seed?'Inspired by '+seed.title+'.':!large&&!watched.length?'Rate a title to get similar picks here.':'Pick a watched title for similar suggestions, or choose Surprise me for a fresh mix.';
    const options=[['','Surprise me'],...watched.map(t=>[t.key,t.title+(t.year?' ('+t.year+')':'')])];
    // Leave the picker mounted as results stream in, preserving keyboard focus,
    // the open list's scroll position and the chevron's closing transition.
    if(current&&current.largeList===large&&current.sourceOptions.length===options.length&&
       options.every(([key,name],i)=>key===current.sourceOptions[i][0]&&name===current.sourceOptions[i][1])){
      if(current.value!==value)current.setChoice(value);
      const help=host.querySelector('.basher-rec-help');
      if(help.textContent!==hint)help.textContent=hint;
      return;
    }
    if(current&&iqOpenChoice?.trigger===current)iqDismissChoice();
    const select=next=>{recSeed=next;void getRecommended(1,true);};
    const openLarge=()=>{
      const row=t=>el('button',{type:'button',class:'basher-stat-link','aria-pressed':String(value===t.key),
        onclick:()=>{closeModal();select(t.key);}},el('span',{},t.title,t.year?' ('+t.year+')':''),value===t.key?'✓':null);
      showTitleList('Recommendation source',watchedPicks(),t=>t.title,row,
        el('div',{class:'basher-stat-list'},row({key:'',title:'Surprise me'})));
    };
    const choose=iqPicker('recommendation',['Recommendation source',options],value,select,'bar',large?openLarge:null);
    choose.largeList=large;
    choose.sourceOptions=options;
    choose.classList.add('ty-rec-select');
    set('recommendation-control',
      el('div',{class:'ty-rec-bar'},el('div',{class:'ty-rec-label'},el('span',{class:'basher-rec-label'},'Recommend'),choose),
        el('p',{class:'muted basher-rec-help'},hint)));
  }
  function randomOrder(values){
    const list=[...values];
    for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
    return list;
  }
  function weightedPicks(items,media,previous){
    const seen=rememberedPicks(media),last=new Set(previous.map(t=>t.key));
    return randomOrder(items).sort((a,b)=>(last.has(a.key)?2:seen.has(a.key)?1:0)-(last.has(b.key)?2:seen.has(b.key)?1:0));
  }
  async function getRecommended(want=1,force=false,jump=false){
    const media=state.media,seed=seedTitle(),sign=media+':'+(seed?.key||'surprise');
    const seq=++tycheRequests.recommended,gen=state.generation,current=()=>seq===tycheRequests.recommended&&gen===state.generation&&state.media===media&&sign===media+':'+(seedTitle()?.key||'surprise');
    const old=state.recommended,previous=old.sign===sign?old:null;
    const eligible=t=>t.type===media&&!findItem(t.key);
    const publish=(pool,page,note='',keep=new Set())=>{
      if(!current())return;
      const available=pool.filter(t=>eligible(t)||keep.has(t.key)&&isNewAddition(findItem(t.key)));
      const total=Math.max(1,Math.ceil(available.length/recPageSize));
      page=Math.max(1,Math.min(total,page));
      const items=available.slice((page-1)*recPageSize,page*recPageSize);
      state.recommended={status:'ready',sign,items,page,total,next:page<total,note,keep};
      rememberPicks(media,items);
      renderRecommended();
      if(jump&&!$('recommended-panel').hidden){$('recommended-panel').scrollIntoView?.({block:'start',behavior:reducedMotion()?'auto':'smooth'});}
    };
    if(!force&&recPoolSign===sign&&recPool.length&&want!==old.page){
      publish(recPool,want,old.note,old.keep||new Set());return;
    }
    state.recommended={...(previous||{items:[],sign}),status:'loading',note:''};
    renderRecommended();
    let pool=[],stale=false,similar=false,genreFallback=false,hadResponse=false,lastError=null;
    const fetch=async(path,params)=>{
      if(!current()||lastError?.code==='TMDB_RATE_LIMIT')return [];
      try{
        const status={};
        // Only a user-requested refresh bypasses the cache.
        const payload=await cachedTMDB(path,params,force,status);
        stale=stale||!!status.stale;
        hadResponse=true;
        const list=normalizeResults(payload,media).filter(t=>t.type===media);
        return list;
      }catch(error){lastError=error;return [];}
    };
    const merge=values=>{pool=unique([...pool,...values]).filter(eligible);};
    const discovery=(params)=>fetch('/discover/'+media,{include_adult:false,sort_by:'popularity.desc',page:1,...params});
    try{
      if(navigator.onLine){
        if(seed){
          // Use the saved TMDB id; fall back to related genres if the proxy limits routes.
          const rooted=await fetch('/'+media+'/'+seed.tmdbId+'/recommendations',{page:1});
          if(!current())return;
          merge(rooted);similar=pool.length>0;
          if(pool.length<recPageSize){
            const more=await fetch('/'+media+'/'+seed.tmdbId+'/similar',{page:1});
            merge(more);similar=similar||pool.length>0;
          }
          if(pool.length<recPageSize*2){
            let ids=[...seed.genreIds];
            if(!ids.length&&current()){
              try{const details=await cachedTMDB('/'+media+'/'+seed.tmdbId,{append_to_response:'credits,watch/providers'});ids=normalizeTitle({...seed,...details,type:media},media)?.genreIds||[];}catch{}
            }
            if(ids.length&&current()){
              const groups=randomOrder([...new Set(ids)]).slice(0,3);
              const related=[];
              for(let i=0;i<groups.length&&current()&&lastError?.code!=='TMDB_RATE_LIMIT';i++){
                related.push(await discovery({with_genres:String(groups[i]),page:i===0?1:1+Math.floor(Math.random()*4)}));
                merge(related.at(-1).filter(t=>t.genreIds.some(g=>ids.includes(g))));
                if(pool.length>=recPageSize*2)break;
              }
              if(related.flat().length)genreFallback=true;
              merge(related.flat().filter(t=>t.genreIds.some(g=>ids.includes(g))));
            }
          }
        }else{
          const allGenres=[...new Set(genres.map(g=>g[media==='movie'?1:2]).filter(Boolean))];
          const options=randomOrder(allGenres).slice(0,3);
          const eraOptions=randomOrder([1980,1990,2000,2010,2020]);
          const field=media==='movie'?'primary_release_date':'first_air_date';
          const tasks=options.map((g,i)=>i===0?{with_genres:String(g),page:1+Math.floor(Math.random()*6)}:i===1?{with_genres:String(g),page:1}:{
            with_genres:String(g),[field+'.gte']:eraOptions[0]+'-01-01',[field+'.lte']:(eraOptions[0]+9)+'-12-31',page:1});
          tasks.push({page:2+Math.floor(Math.random()*14)});
          for(const args of tasks){if(!current()||lastError?.code==='TMDB_RATE_LIMIT'||pool.length>=recPageSize*2)break;merge(await discovery(args));}
          if(pool.length<recPageSize*2)merge(await fetch('/trending/'+media+'/week',{}));
        }
      }
      if(!current())return;
      // Cached public TMDB results can also provide a shuffled offline pool.
      if(!navigator.onLine||!pool.length){
        for(const [key,entry] of Object.entries(discoveryCache)){
          try{
            const [path,pairs]=JSON.parse(key);
            if(!Array.isArray(pairs)||!entry?.value)continue;
            const publicDiscovery=path==='/discover/'+media||path==='/trending/'+media+'/week';
            const related=seed&&[ '/'+media+'/'+seed.tmdbId+'/recommendations','/'+media+'/'+seed.tmdbId+'/similar'].includes(path);
            if(!publicDiscovery&&!related)continue;
            let list=normalizeResults(entry.value,media).filter(t=>t.type===media);
            if(seed&&!related)list=list.filter(t=>t.genreIds.some(g=>seed.genreIds.includes(g)));
            if(seed&&related&&list.length)similar=true;
            if(seed&&!related&&list.length)genreFallback=true;
            if(list.length){stale=true;merge(list);}
          }catch{}
        }
      }
      if(!current())return;
      if(!pool.length){
        if(previous?.items?.length&&(!navigator.onLine||!hadResponse)){
          state.recommended={...previous,status:'ready',note:'Could not get fresh picks. Keeping the previous results.'};renderRecommended();return;
        }
        if(!hadResponse&&lastError){
          state.recommended={status:'error',sign,items:[],error:'Could not load recommendations. '+safeError(lastError)};
          renderRecommended();return;
        }
      }
      recPool=weightedPicks(pool,media,previous?.items||[]).slice(0,84);recPoolSign=sign;
      let note=stale?'Showing available cached picks. Refresh when connected.':'';
      if(seed&&genreFallback&&!similar)note=(note?note+' ':'')+'Showing titles with matching genres.';
      if(seed&&!recPool.length&&!note)note='No unseen similar titles found. Choose another watched title or Surprise me.';
      publish(recPool,1,note);
    }catch(error){
      if(!current())return;
      state.recommended=previous?{...previous,status:'ready',note:'Could not update picks. '+safeError(error)}:{status:'error',sign,items:[],error:safeError(error)};
      renderRecommended();
    }
  }
  async function getPage(id,want=1,force=false,jump=false){
    if(id==='search'&&state.query.trim())return iqSearch(want,force,jump);
    if(id==='recommended')return getRecommended(want,force,jump);
    const seq=++tycheRequests[id],gen=state.generation,cfg=queryConfig(id);
    if(id==='search')state.searchNeedsRefresh=false;
    if(!cfg){state[id]={status:'idle',items:[]};renderGroup(id);return;}
    const {path,params,media,selected,decade,sign}=cfg;
    const old=state[id],same=old.sign===sign;
    const page=Math.max(1,Math.min(500,same?want:1));
    const prior=same&&old.page?old:null;
    const current=()=>tycheRequests[id]===seq&&state.media===media&&state.generation===gen;
    state[id]={...(prior||{items:[],sign}),status:'loading',note:''};
    renderGroup(id);
    try{
      const args=page===1&&id==='recommended'?{}:{...params,page};
      const status={};
      let payload;
      try{payload=await cachedTMDB(path,args,force,status)}
      catch(error){
        if(!force||prior||!navigator.onLine)throw error;
        const k=JSON.stringify([path,Object.entries(args).sort(([a],[b])=>a.localeCompare(b))]);
        if(!discoveryCache[k]?.value)throw error;
        payload=discoveryCache[k].value;status.stale=true;status.reason=safeError(error);
      }
      if(!current())return;
      if(force&&status.stale&&prior){state[id]={...prior,status:'ready',note:'Keeping the previous results. '+(status.reason||'Could not refresh the metadata service.')};renderGroup(id);return;}
      const raw=Array.isArray(payload)?payload:payload?.results;
      const all=orderSearchResults(unique(normalizeResults(payload,media).filter(t=>t.type===media)),id==='search'?params.query:'');
      const fingerprint=all.map(t=>t.key).join(',');
      const reported=Number(payload.page);
      const totalRaw=Number(payload.total_pages??payload.totalPages);
      const total=Number.isInteger(totalRaw)&&totalRaw>=page?Math.min(totalRaw,500):0;
      if(prior&&page!==prior.page&&((reported&&reported!==page)||!raw.length||fingerprint&&fingerprint===prior.fingerprint)){
        state[id]={...prior,status:'ready',next:page<prior.page?prior.next:false,total:page>prior.page?prior.page:prior.total,note:'No additional page was returned.'};
        renderGroup(id);return;
      }
      let items=all;
      if(id==='search')items=all.filter(t=>genreMatches(t,selected,decade));
      const next=page<500&&(total?page<total:raw.length>=20);
      let note=status.stale?'Showing cached results. '+(status.reason||'Could not update.') : '';
      if(!items.length&&all.length&&id==='recommended')note=note||'All eligible picks on this page are already saved or hidden.';
      state[id]={sign,status:'ready',items,page,total,next,note,fingerprint,keep:new Set()};
    }catch(error){
      if(!current())return;
      state[id]=prior?{...prior,status:'ready',note:'Could not update. Keeping the previous results. '+safeError(error)}:
        {status:'error',sign,items:[],error:safeError(error)};
    }
    if(!current())return;
    renderGroup(id);
    if(jump&&state.page==='search'&&state[id].page===page){
      const target=$(id==='search'?'search-results-section':id+'-panel');
      if(!target.hidden){
        target.scrollIntoView?.({block:'start',behavior:reducedMotion()?'instant':'smooth'});
        target.querySelector('.ty-refresh')?.focus({preventScroll:true});
      }
    }
  }
  function runSearch(){return getPage('search')}
  function loadDiscovery(force=false){
    state.discoveryStarted=true;
    $('season-label').textContent=season().label;
    return Promise.all(['recommended','seasonal'].map(id=>getPage(id,state[id].page||1,force)));
  }

  // Redistribute every genre on each resize rather than leaving a sparse last row.
  let genreObserver=null,genreLayoutVersion=0;
  // Tyche 4: measure real label widths; balance row counts without splitting words.
  function balanceRowSizes(widths,width,gap){
    const total=widths.length;
    if(!total)return [];
    for(let rowCount=1;rowCount<=total;rowCount++){
      const small=Math.floor(total/rowCount),extra=total%rowCount;
      const preferred=Array(rowCount).fill(small);
      let rest=extra;
      if(rowCount%2&&rest%2){preferred[(rowCount-1)/2]++;rest--;}
      for(let i=0;i<Math.floor(rowCount/2)&&rest>=2;i++){
        preferred[i]++;preferred[rowCount-1-i]++;rest-=2;
      }
      if(rest){const i=preferred.findIndex(n=>n===small);if(i>=0)preferred[i]++;}
      const failed=new Set();
      const choose=(row,used)=>{
        if(row===rowCount)return used===extra?[]:null;
        const key=row+':'+used;
        if(failed.has(key))return null;
        const offset=row*small+used;
        for(const count of [...new Set([preferred[row],small,small+1])]){
          const next=used+count-small;
          if(next>extra||next+rowCount-row-1<extra)continue;
          const space=widths.slice(offset,offset+count).reduce((a,b)=>a+b,0)+(count-1)*gap;
          if(space>width&&count!==1)continue;
          const tail=choose(row+1,next);
          if(tail)return [count,...tail];
        }
        failed.add(key);return null;
      };
      const sizes=choose(0,0);
      if(sizes)return sizes;
    }
    return widths.map(()=>1);
  }
  function balanceGenres(grid){
    const token=++genreLayoutVersion;
    genreObserver?.disconnect();
    let stamp='';
    const buttons=[...grid.querySelectorAll('button')];
    const num=value=>parseFloat(value)||0;
    const layout=()=>{
      if(token!==genreLayoutVersion||!grid.isConnected)return;
      const width=Math.floor(grid.clientWidth);
      if(width<1||!buttons.length)return;
      const gap=6,canvas=document.createElement('canvas').getContext('2d');
      const widths=buttons.map(button=>{
        const font=getComputedStyle(button);
        const label=font.textTransform==='uppercase'?button.textContent.toUpperCase():font.textTransform==='lowercase'?button.textContent.toLowerCase():button.textContent;
        if(canvas)canvas.font=[font.fontStyle||'normal',font.fontWeight,font.fontSize,font.fontFamily].join(' ');
        // Include letter spacing, CSS padding and borders plus a few pixels of tolerance.
        const measured=canvas?canvas.measureText(label).width:label.length*num(font.fontSize);
        return Math.max(44,Math.ceil(measured+Math.max(0,num(font.letterSpacing))*label.length+
          Math.max(12,num(font.paddingLeft)+num(font.paddingRight))+num(font.borderLeftWidth)+num(font.borderRightWidth)+8));
      });
      const next=[width,...widths].join(':');
      if(stamp===next)return;stamp=next;
      const sizes=balanceRowSizes(widths,width,gap),active=document.activeElement;
      const target=Math.floor((width-(Math.max(...sizes)-1)*gap)/Math.max(...sizes));
      let offset=0;
      const rows=sizes.map(count=>{
        const members=buttons.slice(offset,offset+count),minimums=widths.slice(offset,offset+count);
        const available=width-(count-1)*gap;
        // Use matching cells wherever possible; move space from short words to long ones if necessary.
        const cells=minimums.map(n=>Math.max(n,target));
        let excess=cells.reduce((a,b)=>a+b,0)-available;
        if(excess>0&&count>1){
          for(let i=0;i<cells.length&&excess>0;i++){
            const reduction=Math.min(excess,cells[i]-minimums[i]);cells[i]-=reduction;excess-=reduction;
          }
        }
        members.forEach((button,i)=>button.style.setProperty('--ty-genre-width',cells[i]+'px'));
        offset+=count;
        return el('div',{class:'ty-genre-row'+(excess>0&&count===1?' ty-wide-label':'')},members);
      });
      grid.replaceChildren(...rows);
      if(buttons.includes(active))active.focus({preventScroll:true});
    };
    if(typeof ResizeObserver==='function'){genreObserver=new ResizeObserver(()=>requestAnimationFrame(layout));genreObserver.observe(grid);}
    layout();
    document.fonts?.ready.then(layout);
  }

  // Basher mobile filters: draft controls are independent of live state until Apply.
  const searchDecadeOptions=()=>[['all','All decades'],...Array.from({length:16},(_,i)=>[String(1870+i*10),(1870+i*10)+'s'])];
  const libraryDecadeOptions=()=>[['all','All decades'],...([...new Set(currentLibraryItems().map(decadeOf).filter(Boolean))].sort((a,b)=>a-b).map(d=>[String(d),d+'s']))];
  function filterToggle(scope){
    return el('button',{type:'button',id:'basher-'+scope+'-filter',class:'basher-filter-toggle icon-button','aria-label':scope==='search'?'Filter discovery':'Filter and sort archive','aria-haspopup':'dialog','data-action':'open-'+scope+'-filters'},tycheIcon('filters'));
  }
  function activeChip(label,remove){
    return el('button',{type:'button',class:'basher-active-chip','aria-label':'Remove '+label+' filter',onclick:remove},el('span',{},label),tycheIcon('close'));
  }
  function activeChips(children){return children.length?el('div',{class:'basher-active-chips','aria-label':'Active filters'},children):null;}
  function rerunFilteredSearch(){renderSearchFilters();void runSearch();}
  function searchFilterChips(){
    const chips=[...state.genres].map(g=>activeChip(g,()=>{state.genres.delete(g);rerunFilteredSearch();}));
    if(state.searchDecade!=='all')chips.push(activeChip(state.searchDecade+'s',()=>{state.searchDecade='all';rerunFilteredSearch();}));
    return activeChips(chips);
  }
  function libraryFilterChips(){
    const chips=[];
    if(state.tab==='watched'&&state.ratingFilter!=='all')chips.push(activeChip(ratingLabels[state.ratingFilter],()=>{state.ratingFilter='all';renderLibrary();}));
    if(state.media==='movie'&&state.releaseFilter!=='all')chips.push(activeChip(releaseLabels[state.releaseFilter],()=>{state.releaseFilter='all';renderLibrary();}));
    if(state.tab==='watchlist'&&state.decade!=='all')chips.push(activeChip(state.decade+'s',()=>{state.decade='all';renderLibrary();}));
    const folder=state.data.folders.find(f=>f.id===state.folder);
    if(folder)chips.push(activeChip(folder.name,()=>{state.folder='all';renderLibrary();}));
    const current=state.prefs.sorts[state.tab];
    if(current!==defaults.sorts[state.tab])chips.push(activeChip('Sort: '+(sortChoices[state.tab].find(([key])=>key===current)?.[1]||current),()=>{state.prefs.sorts[state.tab]=defaults.sorts[state.tab];savePrefs();renderLibrary();}));
    return activeChips(chips);
  }
  function openFilterSheet(title,form){
    openQuickModal(title,form);$('modal').classList.add('basher-filter-sheet');
    const heading=$('modal-title');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }
  function returnFilterFocus(scope){requestAnimationFrame(()=>document.getElementById('basher-'+scope+'-filter')?.focus({preventScroll:true}));}
  function showSearchFilters(){
    const q=state.search.iq;
    if(q?.ready&&!q.entities&&!iqCurrent)return iqAdvanced(q,$('basher-search-filter'));
    const media=state.media,available=genres.filter(g=>g[media==='movie'?1:2]);
    const draft=new Set(state.genres);
    const decade=iqPicker('search-decade',['Decade',searchDecadeOptions()],state.searchDecade);
    const buttons=available.map(([name])=>el('button',{type:'button',class:'basher-sheet-chip','aria-pressed':String(draft.has(name)),onclick:e=>{
      draft.has(name)?draft.delete(name):draft.add(name);e.currentTarget.setAttribute('aria-pressed',String(draft.has(name)));
    }},name));
    const clear=el('button',{type:'button',class:'button quiet',onclick:()=>{draft.clear();decade.setChoice('all');buttons.forEach(b=>b.setAttribute('aria-pressed','false'));}},'Clear');
    const form=el('form',{class:'basher-filter-form'},
      el('div',{class:'basher-sheet-fields ledger-fields'},el('h3',{},'Genres'),el('p',{class:'fine'},'Titles must match every genre you select.'),el('div',{class:'basher-sheet-genres',role:'group','aria-label':'Genres'},buttons),
      decade),el('div',{class:'basher-sheet-actions'},clear,el('button',{type:'submit',class:'button primary'},'Apply filters')));
    form.addEventListener('submit',e=>{e.preventDefault();if(state.page!=='search'||state.media!==media){closeModal();return;}
      state.genres=new Set(draft);state.searchDecade=decade.value;closeModal();rerunFilteredSearch();returnFilterFocus('search');});
    openFilterSheet('Filters',form);
  }
  function showLibraryFilters(){
    const media=state.media,tab=state.tab,generation=state.generation;
    const decadeFolder=()=>folderDecade(state.data.folders.find(f=>f.id===folder.value)?.name)!==null;
    const decade=iqPicker('library-decade',['Release decade',libraryDecadeOptions()],state.decade,
      ()=>{if(decadeFolder())folder.setChoice('all');},'field');
    const folder=iqPicker('folder',['Folder',[['all','All folders'],...sortedFolders().map(f=>[f.id,f.name])]],state.folder,
      ()=>{if(decadeFolder())decade.setChoice('all');},'field');
    const release=media==='movie'?iqPicker('library-release',['Release type',releaseOptions],state.releaseFilter):null;
    const rating=tab==='watched'?iqPicker('library-rating',['Rating',ratingOptions],state.ratingFilter):null;
    // Keep both directions of each sort together and the draft local until Apply.
    const recent={watchlist:'Recently added',watching:'Recently started',watched:'Recently watched'}[tab];
    const options=[['recent',recent],['title','Title A–Z'],['year','Newest release'],['oldest','Oldest release'],
      ['longest','Longest first'],['shortest','Shortest first']];
    if(tab==='watched')options.push(['best','Highest rated'],['least','Lowest rated']);
    const order=el('div',{class:'archive-order',role:'radiogroup','aria-labelledby':'archive-order-heading'},
      options.map(([value,label])=>el('label',{},
        el('input',{type:'radio',name:'archive-order',value,checked:state.prefs.sorts[tab]===value}),
        el('span',{},label))));
    const clear=el('button',{type:'button',class:'button quiet',onclick:()=>{
      for(const input of [decade,release,rating,folder])input?.setChoice('all');
      form.elements.namedItem('archive-order').value=defaults.sorts[tab];
    }},'Reset');
    const form=el('form',{class:'basher-filter-form archive-filters'},el('div',{class:'basher-sheet-fields ledger-fields'},
      tab==='watchlist'?decade:null,rating,release,folder,
      el('button',{type:'button',class:'button secondary compact basher-manage-folders',onclick:showFolders},'Manage folders'),
      el('h3',{id:'archive-order-heading'},'Sort by'),order),
      el('div',{class:'basher-sheet-actions'},clear,el('button',{type:'submit',class:'button primary'},'Apply filters')));
    // Expanded filters flow in the same scroll area as the sort options.
    form.addEventListener('focusin',e=>{
      if(e.target.matches('.iq-choice'))e.target.scrollIntoView({block:'nearest'});
    });
    form.addEventListener('submit',e=>{e.preventDefault();if(state.page!=='library'||state.media!==media||state.tab!==tab||state.generation!==generation){closeModal();return;}
      if(tab==='watchlist')state.decade=decade.value;
      state.ratingFilter=rating?.value||'all';state.releaseFilter=release?.value||'all';state.folder=folder.value;
      state.prefs.sorts[tab]=form.elements.namedItem('archive-order').value;
      savePrefs();closeModal();renderLibrary();returnFilterFocus('library');});
    openFilterSheet('Filter & sort',form);
  }
  function renderSearchFilters() {
    const available=genres.filter(genre=>genre[state.media==='movie'?1:2]);
    const grid=el('div',{class:'genre-grid ty-balanced-genres secondary-control','aria-label':'Genres'},
      available.map(([name])=>pressed(name,'genre',name,state.genres.has(name))));
    set('search-filters',grid,!isLean()?el('div',{class:'search-filter-row secondary-control'},
      iqPicker('search-decade',['Decade',searchDecadeOptions()],state.searchDecade,value=>{state.searchDecade=value;rerunFilteredSearch();},'row'),
      btn('Clear filters','clear-search-filters',{variant:'quiet',compact:true})):null,searchFilterChips());
    balanceGenres(grid);
  }

  function renderSearchTabs() {
    const showAsk=can('ask')||Boolean(state.account&&accessState==='failed');
    if(!showAsk&&state.searchTab==='ask')state.searchTab='recommended';
    const tabs=[
      ['recommended','Recommended'],
      ['seasonal','Seasonal'],
      ...(showAsk?[['ask','Ask']]:[])
    ];
    $('ask-panel').hidden=!showAsk||state.searchTab!=='ask';

    set('discovery-tabs',tabs.map(([value,label]) =>
      pressed(
        label,'search-subtab',value,
        state.searchTab===value,'tab'
      )
    ));

    tabs.forEach(([value]) => {
      $(value+'-panel').hidden=state.searchTab!==value;
    });
    window.FLClub?.upcoming({state,el,tvGetGuide,tvToday,tvAir,tvLabel,tvGuides,openDetails,tvOpen,tvCalendar,tvExportButton,tvCalendarEntries});
  }

  // Keep a received share only in memory until Explore or sign-in is ready.
  // Shortcuts can use #share=<URL-encoded title or link> to keep it off the server.
  function readQuickShare(){
    const url=new URL(location.href),params=url.searchParams;
    const fragment=url.hash.startsWith('#share=')?new URLSearchParams(url.hash.slice(1)):null;
    const keys=['share','share_url','share_title','share_text'];
    if(!fragment&&!keys.some(k=>params.has(k)))return null;
    const primary=fragment?.get('share')||params.get('share_url')||params.get('share')||'';
    const input=[primary,params.get('share_title'),params.get('share_text')].map(s=>str(s).trim().slice(0,4096));
    keys.forEach(k=>params.delete(k));
    if(fragment)url.hash='';
    try{history.replaceState(history.state,'',url.href);}catch{/* Some local viewers restrict history. */}
    return input;
  }
  let receivedShare=readQuickShare(),shareReady=false;
  function deliverQuickShare(){
    if(!shareReady||!receivedShare||transition||$('shell').hidden||$('modal').open)return;
    const input=receivedShare;receivedShare=null;
    void perform(()=>quickAdd(input));
  }
  const sharedLink=/\b(?:https?:\/\/|(?:www\.|m\.)?(?:themoviedb\.org|tmdb\.org|imdb\.com|letterboxd\.com|boxd\.it|google\.com)\/)[^\s<>"‘’“”]+/i;
  function sharedSource(input){
    // Never visit a supplied URL. Extract only a supported catalogue ID or title.
    let name='',ref=null;
    const link=input.join(' ').match(sharedLink)?.[0];
    if(link){
      try{
        const u=new URL(/^https?:/i.test(link)?link:'https://'+link);
        if(u.username||u.password||u.port)return {};
        const host=u.hostname.toLowerCase().replace(/^(?:www|m)\./,'');
        if(host==='themoviedb.org'||host==='tmdb.org'){
          const m=u.pathname.match(/^\/(movie|tv)\/([1-9]\d{0,9})(?=[-/]|$)/);
          if(m)return {media:m[1],id:m[2]};
        }else if(host==='imdb.com'){
          const m=u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/(tt\d{7,10})(?:\/|$)/i);
          if(m)ref=m[1].toLowerCase();
        }else if(host==='letterboxd.com'){
          const m=u.pathname.match(/^\/(?:[^/]+\/)?film\/([^/]+)/);
          if(m)name=decodeURIComponent(m[1]).replace(/-/g,' ');
        }else if(/^google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)&&u.pathname==='/search'){
          name=u.searchParams.get('q')||'';
        }
      }catch{return {};}
    }
    const label=input.map(part=>part.replace(sharedLink,'').trim()).find(s=>s&&!/^(?:imdb|letterboxd|google|tmdb|https?:)/i.test(s));
    let title=(name||label||'').replace(/[\u0000-\u001f\u200e\u200f]/g,' ').trim()
      .replace(/\s+[-–—|•]\s+(?:IMDb|Letterboxd|Google Search|The Movie Database).*$/i,'')
      .replace(/\s+directed by .+$/i,'').replace(/\s+(?:movie|film|tv series|tv show)$/i,'').trim();
    if(sharedLink.test(title)||/(?:^|[?&\s])(?:access_token|refresh_token|token|password|code)=|\w+:\/\//i.test(title))title='';
    const year=title.match(/^(.+?)\s+\(?(?:TV (?:Mini )?Series\s+)?((?:18|19|20)\d\d)(?:[–-]\d*)?\)?$/i);
    const hasYear=year&&(title.endsWith(')')||Number(year[2])<=new Date().getFullYear()+3);
    if(hasYear)title=year[1].replace(/\s+(?:movie|film|tv series|tv show)$/i,'');
    return {title:title.trim().slice(0,180),year:hasYear?Number(year[2]):0,ref};
  }
  async function sharedMatches(source){
    if(source.id){
      const append_to_response=source.media==='movie'?'credits,watch/providers,release_dates':'credits,watch/providers';
      const raw=await cachedTMDB('/'+source.media+'/'+source.id,{append_to_response});
      const item=normalizeTitle({...raw,type:source.media});
      return item&&item.key===source.media+':'+source.id&&!raw.adult?[item]:[];
    }
    if(source.ref){
      const page=await basherApi('imdb',{id:source.ref});
      return unique(['movie','tv'].flatMap(m=>normalizeResults(page,m)));
    }
    if(!source.title)return [];
    const both=await Promise.allSettled(['movie','tv'].map(async media=>
      normalizeResults(await cachedTMDB('/search/'+media,{query:source.title,include_adult:false,page:1}),media)));
    const results=unique(both.flatMap(r=>r.value||[]));
    if(!results.length&&both.some(r=>r.status==='rejected'))throw Error('Catalogue unavailable');
    const score=t=>Number(iqExact(t.title)===iqExact(source.title))*2+Number(t.year===source.year);
    return results.sort((a,b)=>score(b)-score(a)).slice(0,12);
  }
  async function quickAdd(input){
    const source=sharedSource(input),generation=state.generation;
    const panel=el('div',{class:'ty-folder-form'},loading('Finding a match…'));
    openQuickModal('Quick Add',panel);
    const live=()=>generation===state.generation&&$('modal').open&&panel.isConnected;
    function show(...parts){
      if(!live())return;
      panel.replaceChildren(...parts.filter(Boolean));
      $('modal-body').scrollTop=0;
    }
    const button=(name,run,style='quiet')=>el('button',{class:'button '+style,type:'button',onclick:()=>{if(live())run();}},name);
    const actions=(...buttons)=>el('div',{class:'dialog-actions'},buttons);
    function refine(note){
      const query=el('input',{type:'search',required:true,maxlength:180,placeholder:'Movie or TV title',value:source.title||''});
      show(el('form',{class:'ty-folder-form',onsubmit:e=>{
        e.preventDefault();if(live()&&query.value.trim())void perform(()=>quickAdd([query.value.trim()]));
      }},el('p',{class:'fine'},note),field('Title',query),
        actions(button('Cancel',closeModal),el('button',{class:'button primary',type:'submit'},'Search'))));
    }
    let matches;
    try{matches=await sharedMatches(source);}
    catch{refine('Could not reach the catalogue. Check your connection or search by title.');return;}
    if(!live())return;
    if(!matches.length){refine(source.title||source.ref||source.id?'No match found. Try another title.':'Enter the movie or TV title to find a match.');return;}
    const caption=t=>[t.year,t.type==='movie'?'Movie':'TV show'].filter(Boolean).join(' · ');
    function choose(){
      show(el('p',{class:'ty-dialog-title'},'Choose a title'),
        el('div',{class:'iq-titles'},matches.map(t=>el('article',{class:'iq-title'},
          el('button',{type:'button',class:'iq-item',onclick:()=>review(t)},poster(t),
            el('span',{class:'iq-copy'},el('strong',{},t.title),el('span',{},caption(t)),
              findItem(t.key)?el('small',{},'Already in your library'):null))))),
        actions(button('Search again',()=>refine('Enter the title and year.'))));
    }
    function review(t){
      const saved=findItem(t.key),folders=sortedFolders();
      const art=poster(t);art.style.width='min(34vw, 132px)';art.style.margin='0 auto';
      const folder=!saved&&folders.length?iqPicker('folder',['Folder',[['','No folder'],...folders.map(f=>[f.id,f.name])]],''):null;
      const back=matches.length>1?button('Back',choose):button('Cancel',closeModal);
      const save=button('Add to watchlist',()=>{
        if(transition){toast('Wait for your library to load.');return;}
        if(findItem(t.key)){review(t);return;}
        if(folder?.value&&!state.data.folders.some(f=>f.id===folder.value)){review(t);return;}
        state.runtimeCache.set(t.key,t);
        closeModal();addResult(t.key,folder?.value);
      },'primary');
      show(art,el('p',{class:'ty-dialog-title'},t.title),el('p',{class:'fine',style:{'text-align':'center'}},caption(t)),
        saved?el('p',{class:'ty-dialog-title'},'Already in '+statuses[saved.status]):null,folder,
        actions(back,saved?button('View details',()=>void perform(()=>openDetails(t.key)),'primary'):save));
    }
    if(matches.length===1)review(matches[0]);else choose();
  }

  function syncClearQuery(){$('clear-query').hidden=!$('query').value;}
  function clearQuery(){
    state.query='';$('query').value='';tycheRequests.search++;
    state.search={status:'idle',items:[]};state.searchNeedsRefresh=false;
    syncClearQuery();renderSearchResults();
    if(queryConfig('search'))void runSearch();
    $('query').focus({preventScroll:true});
  }
  function renderSearch() {
    if(document.activeElement!==$('query'))$('query').value=state.query;
    syncClearQuery();renderSearchFilters();renderSearchResults();renderSearchTabs();renderDiscovery();renderAsk();
  }
  function genreMatches(title, selected, decade) {
    if(decade!=='all'&&String(decadeOf(title))!==String(decade))return false;
    return selected.every(name=>{
      const genre=genres.find(g=>g[0]===name),id=genre?.[title.type==='movie'?1:2];
      return id&&title.genreIds.includes(id)&&(name!=='Anime'||title.language==='ja'||title.countries.includes('JP'));
    });
  }

  function season() {
    const month=new Date().getMonth()+1;
    if(month===12)return {label:'Holiday stories for December',query:'Christmas'};
    if(month===10)return {label:'Halloween picks for October',query:'Halloween'};
    if(month===2)return {label:'Romance for February',query:null,genre:'10749'};
    if(month>=6&&month<=8)return {label:'Summer adventures',query:'Summer'};
    if(month===9||month===11)return {label:'Autumn viewing',query:'Autumn'};
    if(month>=3&&month<=5)return {label:'Spring stories',query:'Spring'};
    return {label:'Winter viewing',query:'Winter'};
  }
  function renderDiscovery() {
    $('season-label').textContent=season().label;
    renderRecommended();
    set('seasonal-results',resultSection(state.seasonal,'seasonal',viewMode('seasonal')));
  }

  function switchMedia(media) {
    if(!['movie','tv'].includes(media) || media===state.media) return;

    state.media=media;state.releaseFilter='all';state.ratingFilter='all';
    recSeed='';
    state.prefs.media=media;
    tycheAdds.clear();
    state.decade='all';
    state.rankDecade=null;

    state.genres=new Set(
      [...state.genres].filter(name =>
        genres.find(g=>g[0]===name)?.[media==='movie'?1:2]
      )
    );

    

    state.searchRequest++;
    state.discoveryRequest++;clearTycheRequests();

    state.search={status:'idle',items:[]};
    state.recommended={status:'idle',items:[]};
    state.seasonal={status:'idle',items:[]};

    state.searchNeedsRefresh=Boolean(
      queryConfig('search')
    );

    state.discoveryStarted=false;

    savePrefs();
    renderPage();window.scrollTo(0,0);

    if(state.page==='search') {
      if(state.searchNeedsRefresh) void runSearch();
      void loadDiscovery();
    }
  }
  // Owner is session-only. Never infer access from saved data or profile metadata.
  let accessVersion=0,askVersion=0,accessState='idle',askDraft='';
  function clearPrivateAsk(){
    askVersion++;
    state.chat=[];state.askBusy=false;state.askError='';askDraft='';
    $('ask-content').replaceChildren();
    $('profile-account').replaceChildren();
  }
  function resetOwner(){
    accessVersion++;accessState='idle';clearPrivateAsk();
    if(state.account)state.account.isOwner=false;
  }
  function refreshOwnerViews(){
    if(state.page==='profile')renderProfile();
    if(state.page==='search'){renderSearchTabs();renderAsk();}
  }
  async function askRequest(body,id){
    if(!navigator.onLine)throw Error('Connect to the internet to use Ask.');
    const session=await cloud.session();
    const denied=()=>Object.assign(Error('Sign in again to verify your access.'),{status:401});
    if(!id||id!==state.account?.id||session?.user?.id!==id||!session?.access_token)throw denied();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),body.action==='access'?14500:44000);
    try{
      const response=await fetch(askEndpoint,{method:'POST',cache:'no-store',credentials:'omit',
        signal:controller.signal,headers:{apikey:publicApiKey,Authorization:'Bearer '+session.access_token,
          'Content-Type':'application/json'},body:JSON.stringify(body)});
      const data=await response.json().catch(()=>null);
      if(response.status===401)throw denied();
      if(response.status===403)throw Object.assign(Error('Ask is unavailable for this account.'),{status:403});
      if(!response.ok||!data||data.error){
        const hint=response.status===429?'Ask is busy. Try again shortly.':response.status===504?'Ask timed out. Try again.':'Ask is temporarily unavailable. Please try again.';
        throw Error(hint);
      }
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Error('Ask timed out. Please retry.');
      throw error;
    }finally{clearTimeout(timer);}
  }
  async function checkOwner(){
    const id=state.account?.id,generation=state.generation,version=++accessVersion;
    if(!id)return;
    const active=()=>version===accessVersion&&generation===state.generation&&state.account?.id===id;
    accessState='checking';
    if(state.page==='search'&&!can('ask'))renderAsk();
    let allowed=false;
    try{
      const data=await askRequest({action:'access'},id);
      if(!active())return;
      if(typeof data.owner!=='boolean')throw Error('Could not verify access.');
      allowed=data.owner;
      accessState=allowed?'owner':'standard';
    }catch(error){
      if(!active())return;
      accessState='failed';
    }
    if(!allowed)clearPrivateAsk();
    state.account.isOwner=allowed;
    if(allowed)state.account.verified=true;
    refreshOwnerViews();
  }
  async function askMatches(reply,media){
    const refs=Array.from(reply.matchAll(/^\s*(?:[-*•]\s*)?TITLE:\s*([^\r\n]+)$/gim)).slice(0,5);
    return (await Promise.all(refs.map(async ([,line])=>{
      const raw=line.replace(/\*\*/g,'').trim(),year=raw.match(/\((\d{4})\)\s*$/);
      const query=(year?raw.slice(0,year.index):raw).trim();
      if(!query||query.length>150)return null;
      try{
        const result=await basherApi('universal',{media,query,kind:'titles',page:1});
        const candidates=result.titles.results.map(t=>normalizeTitle(t,media)).filter(t=>
          t?.type===media&&iqExact(t.title)===iqExact(query)&&(!year||t.year===Number(year[1])));
        return candidates.length===1?candidates[0]:null;
      }catch{return null;}
    }))).filter(Boolean);
  }
  function renderAsk() {
    if(!can('ask')) {
      if(state.account&&accessState==='checking'){set('ask-content',loading('Checking access…'));return;}
      if(state.account&&accessState==='failed'){
        set('ask-content',notice('Could not check Ask access. Check your connection and try again.','',btn('Retry','retry-access',{compact:true})));return;
      }
      set('ask-content',notice(state.account?'Ask is currently unavailable for this account.':'Ask is currently reserved for authorized accounts. Sign in to check availability.'));
      return;
    }
    const oldInput=$('ask-content').querySelector('textarea');
    const selection=oldInput&&document.activeElement===oldInput?[oldInput.selectionStart,oldInput.selectionEnd]:null;
    const currentChat=state.chat.filter(message=>message.media===state.media);
    const readable=message=>message.role==='user'?message.content:message.content.replace(/^[ \t]*(?:[-*•]\s*)?TITLE:[ \t]*/gim,'').replace(/\*\*/g,'');
    const chat=el('div',{class:'ask-chat',role:'log','aria-live':'polite'},currentChat.map(message=>
      el('div',{},el('div',{class:'message '+message.role},el('p',{class:'fine'},message.role==='user'?'You':'Film Ledger'),readable(message)),
        message.titles?.some(t=>t.type===state.media)
      ? cards(
          message.titles.filter(t=>t.type===state.media),
          'discovery',viewMode('ask')
        )
      : null)));
    const input=el('textarea',{rows:2,placeholder:'Ask about movies or series…','aria-label':'Message to Ask',required:true,maxlength:2000,disabled:state.askBusy});
    input.value=askDraft;
    input.addEventListener('input',()=>{askDraft=input.value;});
    const form=el('form',{class:'ask-form'},input,el('button',{class:'button primary',type:'submit',disabled:state.askBusy},'Send'));
    form.addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(text)void sendAsk(text);});
    set('ask-content',el('div',{class:'panel'},resultTools(viewControl('ask')),currentChat.length?chat:el('p',{class:'muted'},'Try “Find a mystery with a twist.”'),
      state.askBusy?loading('Thinking…'):null,state.askError?notice(state.askError,'error',btn('Retry message','retry-ask',{compact:true})):null,form,
      el('p',{class:'fine ask-privacy'},'Ask sends up to 12 recent messages from this chat to xAI.'),
      currentChat.length?btn('Clear conversation','clear-chat',{variant:'quiet',compact:true,attrs:{disabled:state.askBusy}}):null));
    if(selection&&!input.disabled){input.focus({preventScroll:true});input.setSelectionRange(...selection);}
    return form;
  }
  // The document owns the whole conversation. Reveal the next prompt for
  // short answers, but stop at the first line of a long answer or poster list.
  function revealAskTurn(form) {
    const reply=$('ask-content').querySelector(state.askError?'.notice':'.ask-chat > :last-child');
    if(!form||!reply||!form.getClientRects().length)return;
    const top=$('shell').querySelector('header').getBoundingClientRect().bottom+12;
    const bottom=$('shell').querySelector('.bottom-nav').getBoundingClientRect().top-12;
    const distance=Math.min(form.getBoundingClientRect().bottom-bottom,reply.getBoundingClientRect().top-top);
    if(distance>0)window.scrollBy({top:distance,behavior:reducedMotion()?'instant':'smooth'});
  }
  async function sendAsk(text,retry=false) {
    if(!can('ask')||state.askBusy)return;
    const generation=state.generation,id=state.account.id,version=++askVersion;
    const active=()=>version===askVersion&&generation===state.generation&&state.account?.id===id&&can('ask');
    const media=retry?state.chat.at(-1)?.media||state.media:state.media;
    if(!retry){state.chat.push({role:'user',content:text,media});askDraft='';}
    state.askBusy=true;state.askError='';
    const pending=renderAsk();
    pending?.scrollIntoView({block:'nearest',behavior:'instant'});
    const sentAt=window.scrollY;
    try {
      const messages=state.chat.filter(m=>m.media===media).slice(-12).map(({role,content})=>({role,content}));
      const payload=await askRequest({action:'ask',media,messages},id);
      if(!active())return;
      const reply=typeof payload==='string'?payload:str(payload?.text||payload?.reply||payload?.answer||payload?.message||payload?.content);
      const rawTitles=Array.isArray(payload?.titles)?payload.titles:Array.isArray(payload?.results)?payload.results:[];
      // Only display cards backed by catalogue data. Never invent a title or ID from a chat reply.
      const titles=(await Promise.all(rawTitles.slice(0,12).map(async raw=>{
        if(!isObject(raw))return null;
        const type=typeOf(raw),id=Number(raw?.tmdbId??raw?.tmdb_id??raw?.id);
        if(!type||!Number.isSafeInteger(id)||id<=0)return null;
        try {return normalizeTitle({...await cachedTMDB('/'+type+'/'+id,{}),id,media_type:type},type);}catch{return null;}
      }))).filter(Boolean);
      if(!active())return;
      if(!reply&&!titles.length)throw new Error('Ask returned no readable reply or TMDB results.');
      const message={role:'assistant',media,content:reply||'Here are some titles to explore.',titles:unique(titles)};
      state.chat.push(message);
      // Keep the answer readable while the catalogue loads or if it is unavailable.
      if(!titles.length&&reply)void askMatches(reply,media).then(matches=>{
        if(generation===state.generation&&state.chat.includes(message)&&can('ask')&&matches.length){
          message.titles=unique(matches);renderAsk();
        }
      });
    }catch(error){
      if(!active())return;
      if(error.status===401||error.status===403){
        resetOwner();accessState=error.status===403?'standard':'failed';refreshOwnerViews();return;
      }
      state.askError=safeError(error);
    }finally{
      if(active()){
        // A different screen, a modal or a reader scrolling back owns the position.
        const follow=pending?.isConnected&&state.page==='search'&&state.searchTab==='ask'&&
          state.media===media&&!$('modal').open&&!document.hidden&&window.scrollY>=sentAt-12;
        state.askBusy=false;
        const form=renderAsk();
        if(follow)revealAskTurn(form);
      }
    }
  }
  function renderProfile() {
    void ensureAvatar();
    const honors=honorUI.profile();
    set('profile-account',el('div',{class:'panel profile-card'},el('div',{class:'profile-left'},forumUI.avatar(avatarButton()),
      el('div',{},el('h2',{class:'ho-name'},honorUI.identity()),honors.title||el('p',{class:'fine'},state.account?'Account · '+(can('ask')?'Owner':state.account.plan==='full'?'Full access':state.account.plan):'Local collection · No account'),state.account?.bio?el('p',{class:'muted profile-bio'},state.account.bio):null)),
      state.account?btn('Account','go-account',{compact:true}):btn('Sign in','auth',{compact:true,attrs:{'data-mode':'signin'}})),honors.case);
    set('profile-tabs',[['rankings','Rankings'],['statistics','Statistics'],['honores','Honores']].map(([id,name])=>pressed(name,'profile-tab',id,state.profileTab===id,'tab')));
    set('profile-content',
      state.profileTab==='rankings'
        ? (state.media==='tv'?tvRankings():renderRankings())
        : state.profileTab==='honores'?honorUI.render():renderStatistics()
    );
  }
  function rankingCandidates() {
    let items=state.data.items.filter(i=>i.type===state.media&&i.rating!==null&&inFolder(i));
    const available=[...new Set(items.map(decadeOf).filter(Boolean))].sort((a,b)=>a-b);
    if(!available.includes(Number(state.rankDecade)))state.rankDecade=available.at(-1)||null;
    if(!isLean()&&state.rankType==='decade')items=items.filter(i=>decadeOf(i)===Number(state.rankDecade));
    const scope=state.media+':'+(!isLean()&&state.rankType==='decade'?'decade:'+state.rankDecade:(isLean()?'top':state.rankType));
    const worst=!isLean()&&state.rankType==='worst';
    const byScore=items.sort((a,b)=>(worst?a.rating-b.rating:b.rating-a.rating)||a.title.localeCompare(b.title)||a.key.localeCompare(b.key));
    const byKey=new Map(byScore.map(item=>[item.key,item]));
    const manual=(state.data.ranks[scope]||[]).map(key=>byKey.get(key)).filter(Boolean);
    const chosen=new Set(manual.map(item=>item.key));
    return {items:[...manual,...byScore.filter(item=>!chosen.has(item.key))].slice(0,10),scope,available,pool:byScore};
  }
  function moveRank(key,direction) {
    if(transition||folderScope()!=='all')return;
    const {items,scope}=rankingCandidates(), ids=items.map(i=>i.key), pos=ids.indexOf(key), target=pos+direction;
    if(pos<0||target<0||target>=ids.length)return;
    [ids[pos],ids[target]]=[ids[target],ids[pos]];
    const positions=rankMotionPositions();
    state.data.ranks[scope]=ids;commit({honorOnly:true,changedKeys:[]});animateRankMove(positions);toast('Ranking updated.');
  }
  // Basher 1.5: edit a complete ranking in a reversible draft, not one arrow at a time.
  // Stats describe the entire current media library. A stale Archive search
  // or folder should never narrow the matching titles behind a count.
  function showArchiveGroup(tab,{stage='next',rating='all',release='all'}={}) {
    state.tab=tab;state.folder='all';state.decade='all';
    if(tab==='watching')state.watchStage=stage;
    state.ratingFilter=tab==='watched'?rating:'all';
    state.releaseFilter=state.media==='movie'?release:'all';
    state.libraryQuery[libraryQueryKey()]='';
    closeModal();navigate('library');window.scrollTo(0,0);
  }
  function showWatchedLibrary() {showArchiveGroup('watched');}
  function showRankingEditor() {
    if(folderScope()!=='all'||transition){toast('Select All folders and wait for your library to finish loading.');return;}
    const initial=rankingCandidates(), scope=initial.scope, generation=state.generation;
    const original=initial.items.map(item=>item.key);
    const draft=original.slice(), all=initial.pool, byKey=new Map(all.map(item=>[item.key,item]));
    if(!draft.length){showWatchedLibrary();return;}
    const label=scope.endsWith(':worst')?'Worst 10':scope.includes(':decade:')?'Top 10 · '+scope.split(':').at(-1)+'s':'Top 10';
    let slot=0;
    const list=el('div',{class:'basher-ranking-editor-list','aria-label':'Ranking order'});
    const search=el('input',{type:'search',placeholder:'Search by title or year…','aria-label':'Search rated watched titles'});
    const replacements=el('div',{class:'basher-ranking-replacements','aria-label':'Matching titles'});
    const replacing=el('h3',{class:'basher-ranking-replace-title'});
    const message=el('p',{class:'fine',role:'status'});
    const save=el('button',{class:'button primary',type:'button',disabled:true},'Save ranking');
    function refreshResults() {
      replacing.textContent='Replace #'+(slot+1);
      const q=search.value.trim().toLowerCase();
      const matches=all.filter(item=>!draft.includes(item.key)&&(!q||item.title.toLowerCase().includes(q)||String(item.year)===q));
      replacements.replaceChildren(...matches.slice(0,30).map(item=>
        el('button',{type:'button',class:'basher-ranking-choice',onclick:()=>{
          draft[slot]=item.key;message.textContent=item.title+' selected for rank '+(slot+1)+'.';search.value='';refresh();
        }},el('span',{},item.title,item.year?' · '+item.year:''),el('strong',{},formatRating(item.rating)))));
      if(!matches.length)replacements.append(el('p',{class:'fine'},all.length===draft.length?'Every rated title in this group is already ranked.':'No matches outside this ranking. Try another title or year.'));
      else if(matches.length>30)replacements.append(el('p',{class:'fine'},'Showing 30 of '+matches.length+'. Search by title or year to narrow the list.'));
    }
    function selectSlot(index) {
      slot=index;
      Array.from(list.children).forEach((row,i)=>{
        row.classList.toggle('selected',slot===i);
        row.querySelector('[aria-pressed]').setAttribute('aria-pressed',String(slot===i));
      });
      refreshResults();
      search.focus({preventScroll:true});search.scrollIntoView({block:'center',inline:'nearest'});
    }
    function refresh() {
      const active=document.activeElement, focusKey=active?.dataset?.focusKey;
      list.replaceChildren(...draft.map((key,i)=>{
        const item=byKey.get(key);
        const move=(direction)=>{const target=i+direction;if(target<0||target>=draft.length)return;[draft[i],draft[target]]=[draft[target],draft[i]];if(slot===i)slot=target;else if(slot===target)slot=i;refresh();};
        return el('div',{class:'basher-ranking-editor-row'+(slot===i?' selected':'')},
          el('span',{class:'basher-ranking-index'},String(i+1)),
          el('div',{class:'basher-ranking-editor-title'},el('strong',{},item.title),el('span',{class:'fine'},[item.year,formatRating(item.rating)].filter(Boolean).join(' · '))),
          el('div',{class:'basher-ranking-editor-actions'},
            el('button',{type:'button',class:'button compact',disabled:i===0,'aria-label':'Move '+item.title+' up','data-focus-key':'up:'+key,onclick:()=>move(-1)},'↑'),
            el('button',{type:'button',class:'button compact',disabled:i===draft.length-1,'aria-label':'Move '+item.title+' down','data-focus-key':'down:'+key,onclick:()=>move(1)},'↓'),
            el('button',{type:'button',class:'button compact','aria-pressed':String(slot===i),'data-focus-key':'replace:'+key,onclick:()=>selectSlot(i)},'Replace')));
      }));
      if(focusKey)Array.from(list.querySelectorAll('[data-focus-key]')).find(node=>node.dataset.focusKey===focusKey&&!node.disabled)?.focus({preventScroll:true});
      save.disabled=equal(draft,original);refreshResults();
    }
    search.addEventListener('input',refreshResults);
    save.addEventListener('click',()=>{
      const current=rankingCandidates();
      if(transition||generation!==state.generation||scope!==current.scope||folderScope()!=='all'||
        !equal(original,current.items.map(item=>item.key))||draft.some(key=>!current.pool.some(item=>item.key===key))){
        message.textContent='Your library changed while editing. Close this editor and reopen it.';return;
      }
      state.data.ranks[scope]=draft.slice();closeModal();commit({honorOnly:true,changedKeys:[]});toast('Ranking saved.');
    });
    openQuickModal('Edit '+label,el('div',{class:'basher-ranking-editor'},
      el('p',{class:'fine'},'Use the arrows to reorder. Tap Replace to pick another rated title. Saving leaves ratings and watch history unchanged.'),
      list,el('div',{class:'basher-ranking-replace'},replacing,search,replacements),message,
      el('div',{class:'dialog-actions basher-ranking-editor-footer'},btn('Cancel','close-modal'),save)));
    refresh();
  }
  function rankMotionPositions(){
    const root=$('profile-content');
    if(reducedMotion()||state.page!=='profile'||state.profileTab!=='rankings'||!root.getClientRects?.().length)return null;
    return new Map([...root.querySelectorAll('[data-motion-rank]')].map(node=>[node.dataset.motionRank,node.getBoundingClientRect()]));
  }
  function animateRankMove(positions){
    if(!positions||reducedMotion())return;
    for(const node of $('profile-content').querySelectorAll('[data-motion-rank]')){
      const old=positions.get(node.dataset.motionRank),rect=node.getBoundingClientRect();
      if(!old||!node.animate||!rect.width||!old.width)continue;
      const x=old.left-rect.left,y=old.top-rect.top;
      // Hero/podium changes can resize dramatically. Crossfade instead of stretching art.
      const resized=Math.abs(old.width-rect.width)>12||Math.abs(old.height-rect.height)>24;
      if(resized){node.animate([{opacity:.68},{opacity:1}],{duration:210,easing:'ease-out'});continue;}
      if(Math.abs(x)+Math.abs(y)>2)node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],{duration:230,easing:'cubic-bezier(.2,.75,.25,1)'});
    }
  }
  const rankNumerals=['I','II','III','IV','V','VI','VII','VIII','IX','X'];
  function rankControls(item,i,items,filtered){
    if(filtered)return null;
    return el('div',{class:'rank-actions'},el('button',{class:'icon-button',type:'button','aria-label':'Move '+item.title+' up',disabled:i===0,onclick:()=>moveRank(item.key,-1)},'↑'),
      el('button',{class:'icon-button',type:'button','aria-label':'Move '+item.title+' down',disabled:i===items.length-1,onclick:()=>moveRank(item.key,1)},'↓'));
  }
  function rankLabel(item,i){const honor=[' gold',' silver',' bronze'][i]||'';return el('span',{class:'ty-rank-number'+honor,'aria-label':'Rank '+(i+1)},rankNumerals[i]);}
  // Render immediately with portrait/neutral art; promote only a successfully loaded wide image.
  // Lookups use the existing metadata proxy/cache, never modify the user's library.
  const heroLookups=new Map();
  function heroArt(stage,art,item){
    let portrait=null,banner=null;
    const showPoster=path=>{
      if(!path||portrait)return;
      portrait=el('img',{class:'basher-hero-poster',alt:'',decoding:'async'});
      portrait.addEventListener('load',()=>{
        stage.setAttribute('data-has-poster','true');
        if(stage.dataset.art!=='banner')stage.setAttribute('data-art','poster');
      },{once:true});
      portrait.addEventListener('error',()=>{portrait?.remove();portrait=null;stage.removeAttribute('data-has-poster');if(stage.dataset.art!=='banner')stage.setAttribute('data-art','none');},{once:true});
      art.append(portrait);portrait.src='https://image.tmdb.org/t/p/w342'+path;
    };
    const showBanner=path=>{
      if(!path||banner)return;
      banner=el('img',{class:'basher-hero-banner',alt:'',decoding:'async'});
      banner.addEventListener('load',()=>{
        if(banner.naturalWidth<=banner.naturalHeight){banner.remove();banner=null;return;}
        stage.setAttribute('data-art','banner');
      },{once:true});
      banner.addEventListener('error',()=>{banner?.remove();banner=null;},{once:true});
      art.append(banner);banner.src='https://image.tmdb.org/t/p/w780'+path;
    };
    const posterPath=validArtPath(item.posterPath),backdrop=validArtPath(item.backdropPath);
    showPoster(posterPath);showBanner(backdrop);
    if(!backdrop&&navigator.onLine){
      let entry=heroLookups.get(item.key);
      if(!entry||Date.now()-entry.time>15*60*1000){
        entry={time:Date.now(),promise:cachedTMDB('/'+item.type+'/'+item.tmdbId).then(result=>
          isTitleDetail(result,item)?{backdrop:validArtPath(result.backdrop_path||result.backdropPath),poster:validArtPath(result.poster_path||result.posterPath)}:null
        ).catch(()=>null)};
        heroLookups.set(item.key,entry);
        if(heroLookups.size>50)heroLookups.delete(heroLookups.keys().next().value);
      }
      entry.promise.then(paths=>{if(stage.isConnected&&paths){showPoster(paths.poster);showBanner(paths.backdrop);}});
    }
  }
  function rankedFeature(item,items,filtered){
    const details=()=>void perform(()=>openDetails(item.key));
    const art=el('button',{type:'button',class:'poster-button basher-hero-art','aria-label':'Details for '+item.title,onclick:details});
    const stage=el('div',{class:'basher-hero-stage','data-art':'none'},art,el('span',{class:'basher-hero-noart'},tycheIcon('clapper')),
      el('div',{class:'basher-hero-badges'},rankLabel(item,0)));
    heroArt(stage,art,item);
    const artToggle=el('button',{type:'button',class:'basher-art-toggle button compact',onclick:()=>{
      const posterMode=stage.getAttribute('data-preferred')==='poster';
      stage.setAttribute('data-preferred',posterMode?'banner':'poster');
      artToggle.textContent=posterMode?'Poster':'Banner';
      artToggle.setAttribute('aria-label',posterMode?'Show portrait poster':'Show widescreen banner');
    },'aria-label':'Show portrait poster'},'Poster');
    return el('article',{class:'basher-rank-hero','data-motion-rank':item.key},stage,
      el('div',{class:'basher-hero-copy'},el('button',{type:'button',class:'title-button basher-hero-name',onclick:details},item.title),
        el('div',{class:'basher-hero-meta'},el('p',{class:'ty-feature-meta'},meta(item)),el('strong',{class:'basher-hero-rating'},formatRating(item.rating))),
        el('div',{class:'basher-hero-commandbar'},
          el('button',{type:'button',class:'button compact',onclick:details},'Details'),
          el('button',{type:'button',class:'button compact',onclick:()=>openRating(item.key)},'Edit rating'),
          artToggle),
        rankControls(item,0,items,filtered)));
  }
  // Measure available content space and the chosen type size, rather than device names.
  let podiumResizer=null,podiumFitCount=0,podiumFitPrior=false;
  function podiumMinimum(count){
    const font=getComputedStyle($('profile-content')),size=parseFloat(font.fontSize)||17;
    const canvas=document.createElement('canvas').getContext('2d');
    const labels=['Details','Edit rating','Delete'];
    if(canvas)canvas.font='560 '+Math.round(size*.89)+'px '+(font.fontFamily||'system-ui');
    const actionWidth=labels.reduce((sum,label)=>sum+(canvas?canvas.measureText(label).width:label.length*size*.52),0)+32;
    const side=Math.max(138,Math.ceil(size*8.6),Math.ceil(actionWidth));
    const gap=24;
    return side*(count-1)+Math.ceil(side*1.21)+gap*(count-1);
  }
  function podiumFits(count){
    return count>1&&$('profile-content').clientWidth>=podiumMinimum(count);
  }
  function watchPodium(count){
    podiumFitCount=count;podiumFitPrior=podiumFits(count);
    if(!podiumResizer&&typeof ResizeObserver==='function'){
      const check=()=>{
        if(state.page!=='profile'||state.profileTab!=='rankings'||!$('profile-content').clientWidth)return;
        const fits=podiumFits(podiumFitCount);
        if(fits!==podiumFitPrior){podiumFitPrior=fits;renderProfile();}
      };
      podiumResizer=new ResizeObserver(()=>requestAnimationFrame(check));podiumResizer.observe($('profile-content'));
      document.fonts?.ready.then(check);
    }
    return podiumFitPrior;
  }
  function podiumCard(item,items,filtered,i){
    const place=['first','second','third'][i];
    const details=()=>void perform(()=>openDetails(item.key));
    return el('article',{class:'ty-podium-tile ty-podium-'+place,'data-motion-rank':item.key},
      el('div',{class:'ty-podium-visual'},rankLabel(item,i),
        el('button',{type:'button',class:'poster-button ty-podium-art','aria-label':'Details for '+item.title,onclick:details},poster(item))),
      el('button',{type:'button',class:'title-button ty-podium-name',onclick:details},item.title),
      el('p',{class:'ty-podium-score'},formatRating(item.rating)),
      el('p',{class:'ty-podium-meta'},meta(item)),
      titleActions(item),rankControls(item,i,items,filtered));
  }
  function renderRankings() {
    const titles=state.data.items.filter(i=>i.type===state.media);
    if(!titles.some(i=>i.rating!=null))return empty('Your rankings begin with a rating',
      'Rate a '+(state.media==='movie'?'movie':'series')+' to start your Top 10. You can edit the order later.',
      titles.some(i=>i.status==='watched')?el('button',{type:'button',class:'button primary',onclick:showWatchedLibrary},'View watched'):
      el('button',{type:'button',class:'button primary','data-nav':'search'},'Discover titles'));
    const {items,available,scope}=rankingCandidates(),filtered=folderScope()!=='all',mode=viewMode(rankingViewScope());
    const toolbar=el('div',{class:'ty-rank-toolbar basher-ranking-tabs secondary-control'},
      segment([['top','Top 10'],['worst','Worst 10'],['decade','By decade']],'rank-type',state.rankType));
    if(!isLean()&&state.rankType==='decade'&&available.length){
      toolbar.append(el('div',{class:'segmented basher-decade-tabs',role:'group','aria-label':'Ranking decade'},
        available.map(d=>pressed(d+'s','rank-decade',d,d===state.rankDecade,''))));
    }
    // Bullet rankings use the same compact row for all ten places.
    const featured=mode!=='dots'&&items.length>0;
    const count=Math.min(3,items.length);
    const podium=featured&&watchPodium(count);
    const featureCount=featured?(podium?count:1):0;
    const leaders=featureCount?(podium?el('div',{class:'ty-podium ty-podium-aligned','data-count':featureCount,'aria-label':'Top ranked titles',style:{'--ty-podium-max':Math.max(featureCount===2?560:760,podiumMinimum(featureCount)+16)+'px'}},
      items.slice(0,featureCount).map((item,i)=>podiumCard(item,items,filtered,i))):
      rankedFeature(items[0],items,filtered)):null;
    const rows=items.slice(featureCount).map((item,index)=>{
      const i=index+featureCount;
      return el('article',{class:'ty-ranked-title'+(mode==='posters'&&featured?' basher-medal-card':''), 'data-rank':i+1,'data-motion-rank':item.key},el('div',{class:'ty-rank-line'},rankLabel(item,i),rankControls(item,i,items,filtered)),card(item,'library',mode));
    });
    const watchedCount=state.data.items.filter(item=>item.type===state.media&&item.status==='watched').length;
    const editBar=resultTools(viewControl(rankingViewScope()),
      el('button',{type:'button',class:'button secondary compact',onclick:showWatchedLibrary},'Watched ('+watchedCount+')'),
      el('button',{type:'button',class:'button primary compact',disabled:!items.length||filtered||transition,onclick:showRankingEditor,'aria-label':'Edit ranking'},'Edit',el('span',{},' ranking')),
      'basher-ranking-editbar');
    return el('div',{class:'ty-rankings'},toolbar,editBar,
      items.length?el('div',{},leaders,rows.length?el('div',{class:'ty-ranked-grid '+(mode==='posters'?'ty-ranked-posters':mode==='dots'?'ty-ranked-list bullet-ranks':'ty-ranked-list')},rows):null):empty('Your rankings begin with a rating',filtered?'No rated titles in this folder.':state.rankType==='decade'?'Rate a title with a known release year to rank it by decade.':'Rate a title to add it to your rankings.'),
      items.length&&!filtered?el('div',{class:'ty-rank-footer'},state.data.ranks[scope]?btn('Reset to rating order','reset-ranking',{variant:'quiet',compact:true}):null):null,
      items.length&&filtered?el('p',{class:'fine ty-rank-footer'},'Select All folders to edit the main ranking.'):null);
  }

  function average(items) {const rated=items.filter(x=>x.rating!==null);return rated.length?rated.reduce((sum,i)=>sum+i.rating,0)/rated.length:null;}
  function openStatTitles(heading,items,lead=null){
    const rows=[...items].sort((a,b)=>a.title.localeCompare(b.title)||a.year-b.year);
    showTitleList(heading+' · '+rows.length,rows,t=>t.title,t=>
      el('button',{type:'button',class:'basher-stat-link',onclick:()=>void perform(()=>openDetails(t.key))},
        el('span',{},t.title,t.year?' ('+t.year+')':''),el('small',{},t.rating!=null?score(t):t.status==='watching'?(t.watching==='next'?'Up Next':'Now'):statuses[t.status])),lead);
  }
  function metric(value,label,go) {
    return el(go?'button':'div',{type:go?'button':null,class:go?'metric basher-watched-metric':'metric',
      onclick:go,'aria-label':go===showWatchedLibrary?'View watched titles':null},el('strong',{},value),el('span',{},label,go?' ↗':''));
  }
  function stat(label,value,go) {
    return el(go?'button':'div',{type:go?'button':null,class:go?'stat-row basher-stat-link':'stat-row',onclick:go},
      el('span',{},label),el('strong',{},value));
  }
  function statBar(label,ratio,value,go,aria){
    return el('button',{type:'button',class:'stat-row basher-stat-link basher-stat-bar',onclick:go,'aria-label':aria},
      el('span',{},label),el('span',{class:'bar','aria-hidden':'true'},el('span',{style:{width:(100*ratio)+'%'}})),el('strong',{},value));
  }
  function highlightRow(label,name,titles,value,person=false){
    return el('button',{type:'button',class:'fl-highlight',onclick:()=>openStatTitles(name,titles)},
      el('span',{class:'fl-stat-identity'},label?el('small',{},label):null,
        el('span',{class:'fl-stat-name'},person?personInk(name):name)),
      el('span',{class:'fl-stat-number'},value??titles.length.toLocaleString(),
        value==null?el('span',{class:'sr-only'},' '+(state.media==='movie'?'film':'show')+(titles.length===1?'':'s')):null));
  }
  function favoriteStat(items,label,key,transform=x=>x) {
    const groups=new Map();
    for(const i of items){
      const entries=key==='countries'?titleCountries(i):i[key];
      for(const name of new Set((entries||[]).map(transform).filter(Boolean))){
        if(!groups.has(name))groups.set(name,[]);
        groups.get(name).push(i);
      }
    }
    let top;
    for(const [name,titles] of groups){
      if(!top||titles.length>top[1].length||titles.length===top[1].length&&name.localeCompare(top[0])<0)top=[name,titles];
    }
    return top?highlightRow(label,top[0],top[1],null,['actors','directors','composers'].includes(key)):null;
  }
  function countryStat(items){
    // Release checks refresh this slot when the first country becomes known.
    const row=favoriteStat(items,'Country of origin','countries',countryName)||el('span',{hidden:true});
    row.classList.add('basher-country-stat');
    return row;
  }
  function renderStatistics() {
    const items=state.data.items.filter(i=>i.type===state.media);
    const watched=items.filter(i=>i.status==='watched'),rated=watched.filter(i=>i.rating!=null),avg=average(rated);
    const watchlist=items.filter(i=>i.status==='watchlist').length;
    const now=items.filter(i=>i.status==='watching'&&i.watching==='now').length;
    const next=items.filter(i=>i.status==='watching'&&i.watching==='next').length;
    const timed=watched.filter(i=>i.runtime>0);
    const viewRated=()=>showArchiveGroup('watched',{rating:'rated'});
    const metrics=el('div',{class:'metrics'},
      metric(items.length,'In library',items.length?()=>openStatTitles('In library',items):null),
      metric(watched.length,'Watched',showWatchedLibrary),
      metric(watchlist,'Watchlist',()=>showArchiveGroup('watchlist')),
      metric(avg===null?'—':formatRating(avg),'Average rating',avg===null?null:viewRated));
    const advanced=can('advancedStats');
    const decades=[...new Set(rated.map(decadeOf).filter(Boolean))].sort((a,b)=>a-b);
    const decadePanel=()=>el('section',{class:'panel section-block'},el('h2',{},'Average by decade'),decades.map(d=>{
      const subset=rated.filter(i=>decadeOf(i)===d),value=average(subset);
      return statBar(d+'s',value/10,[formatRating(value),el('span',{class:'fine'},' ('+subset.length.toLocaleString()+')')],()=>openStatTitles(d+'s',subset));
    }));
    let details=null;
    if(items.length&&!isLean()){
      const body=el('div',{class:'fl-stat-details'});
      details=launchDisclosure('stats-more','Detailed statistics',body);
      // Skip credit grouping for large archives until this disclosure opens.
      function showDetails(){
        if(!details.open||body.childElementCount)return;
        if(!advanced){body.append(notice('Advanced statistics are unavailable for your current plan.'));return;}
        const scope=state.media+':stats-archive';
        const panel=el('div',{id:'fl-stat-panel'});
        const buttons=['Watched','Full archive'].map((label,i)=>el('button',{
          type:'button','aria-controls':panel.id,onclick:()=>selectScope(!!i)
        },label));
        function selectScope(all){
          if(all)launchOpen.add(scope);else launchOpen.delete(scope);
          buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(all===!!i)));
          panel.replaceChildren(expandedStats(all?items:watched,all));
          if(!all&&decades.length)panel.append(decadePanel());
        }
        body.append(el('div',{class:'fl-stat-scope',role:'group','aria-label':'Titles to count'},buttons),panel);
        selectScope(!watched.length||launchOpen.has(scope));
      }
      details.addEventListener('toggle',showDetails);
      showDetails();
    }
    return el('div',{},el('div',{class:'section-heading'},el('h2',{},state.media==='movie'?'Movie statistics':'TV statistics')),metrics,
      el('div',{class:'panel'},
        now?stat('Watching now',now,()=>showArchiveGroup('watching',{stage:'now'})):null,
        next?stat('Up next',next,()=>showArchiveGroup('watching',{stage:'next'})):null,
        watched.length>rated.length?stat('Needs a rating',watched.length-rated.length,()=>showArchiveGroup('watched',{rating:'unrated'})):null,
        rated.length?stat('Rated titles',rated.length,viewRated):null,
        state.media==='movie'&&timed.length?stat('Known watched runtime',Math.round(timed.reduce((total,i)=>total+i.runtime,0)/60)+' h',()=>openStatTitles('Known watched runtime',timed)):null),
      items.length?(state.media==='movie'?releasePanel(items):items.some(i=>i.television?.tracking||Object.keys(i.television?.episodes||{}).length||Object.keys(i.television?.seasons||{}).length)?tvStatistics(items):null):null,
      details);
  }
  let modusSection='account',profileWritePending=false;
  let avatarCache={id:null,generation:-1,status:'idle',url:'',pending:null,error:''},avatarWriting=false;
  function resetAvatar(){
    if(avatarCache.url)URL.revokeObjectURL(avatarCache.url);
    avatarCache={id:null,generation:-1,status:'idle',url:'',pending:null,error:''};
  }
  function avatarSlot(){
    const id=state.account?.id||null;
    if(avatarCache.id!==id||avatarCache.generation!==state.generation){
      resetAvatar();avatarCache.id=id;avatarCache.generation=state.generation;
    }
    return avatarCache;
  }
  function avatarCurrent(slot){return avatarCache===slot&&slot.id===state.account?.id&&slot.generation===state.generation;}
  function setAvatarBlob(slot,blob){
    if(!avatarCurrent(slot))return;
    if(slot.url)URL.revokeObjectURL(slot.url);
    slot.url=blob?URL.createObjectURL(blob):'';slot.status='ready';slot.error='';
  }
  function repaintAvatar(){
    if(state.page==='profile')renderProfile();
    if(state.page==='settings')renderSettings();
  }
  function ensureAvatar(force=false){
    const slot=avatarSlot();
    if(!slot.id||transition||!navigator.onLine||typeof cloud.loadAvatar!=='function')return Promise.resolve();
    if(slot.pending)return slot.pending;
    if(!force&&slot.status!=='idle'||avatarWriting)return Promise.resolve();
    slot.status='loading';slot.error='';
    slot.pending=(async()=>{
      try{const blob=await cloud.loadAvatar(slot.id);if(avatarCurrent(slot))setAvatarBlob(slot,blob);}
      catch(error){if(avatarCurrent(slot)){slot.status='error';slot.error=safeError(error);}}
      finally{slot.pending=null;if(avatarCurrent(slot))repaintAvatar();}
    })();
    return slot.pending;
  }
  const portraits=[
    ['augustus','Augustus'],['caesar','Julius Caesar'],['aurelius','Marcus Aurelius'],
    ['livia','Livia Drusilla'],['hadrian','Hadrian'],['agrippa','Marcus Agrippa'],
    ['cicero','Cicero'],['scipio','Scipio Africanus'],['centurion','Centurion'],['gladiator','Gladiator']
  ].map(([id,name])=>({id,name,url:'honors/'+id+'.webp'}));
  const guestPortraitKey=KEYS.explore+':portrait';
  function guestPortrait(){
    const id=read(guestPortraitKey,'');
    return portraits.find(p=>p.id===id);
  }
  function avatarButton(){
    const name=state.account?null:guestPortrait()?.name;
    return el('button',{type:'button',class:'fl-avatar-button','aria-haspopup':'dialog',
      'aria-label':'Change picture'+(name?' · '+name:''),title:'Change picture',
      onclick:()=>void perform(()=>editAvatar())},avatarVisual());
  }
  function avatarVisual(extra=''){
    const slot=avatarSlot();
    const url=state.account?slot.url:guestPortrait()?.url;
    return el('div',{class:'avatar ty-profile-avatar '+extra,'aria-hidden':'true'},
      url?el('img',{src:url,alt:'',decoding:'async'}):(state.account?.username||(state.account?'E':'G')).slice(0,1).toUpperCase());
  }
  function decodeAvatar(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)
      return Promise.reject(new Error('Choose a JPEG, PNG or WebP image under 15 MB.'));
    const url=URL.createObjectURL(file);
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>{URL.revokeObjectURL(url);if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)reject(new Error('This image is too large. Choose a smaller picture.'));else resolve(img);};
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('This image could not be opened. Choose a different picture.'));};
      img.src=url;
    });
  }
  function drawAvatar(canvas,img,zoom,x,y){
    const side=Math.min(img.naturalWidth,img.naturalHeight)/zoom;
    const left=(img.naturalWidth-side)*x/100,top=(img.naturalHeight-side)*y/100;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Image cropping is unavailable on this device.');
    ctx.fillStyle='#171717';ctx.fillRect(0,0,512,512);
    ctx.drawImage(img,left,top,side,side,0,0,512,512);
  }
  function encodeAvatar(canvas){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('The image could not be prepared.')),'image/jpeg',.88));}
  async function editAvatar(returnToProfile=null){
    if(transition||avatarWriting)return;
    const guest=!state.account;
    if(!guest&&!navigator.onLine){toast('Connect to the internet to change your profile picture.');return;}
    const slot=avatarSlot();
    openQuickModal('Profile picture',loading('Loading your picture…'));
    const token=state.detailToken;
    const current=()=>!transition&&state.detailToken===token&&$('modal').open&&
      (guest?!state.account&&slot.generation===state.generation:avatarCurrent(slot));
    if(!guest)await ensureAvatar(true);
    if(!current())return;
    if(slot.status==='error'){
      set('modal-body',notice(slot.error,'error'),
        el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:()=>returnToProfile?void perform(returnToProfile):closeModal()},'Back'),
          el('button',{type:'button',class:'button primary',onclick:()=>void perform(()=>editAvatar(returnToProfile))},'Retry')));return;
    }
    const oldPicture=avatarVisual('ty-avatar-large');
    const canvas=el('canvas',{class:'ty-avatar-preview',width:512,height:512,hidden:true,'aria-label':'Cropped avatar preview'});
    canvas.hidden=true;
    const chooser=el('input',{type:'file',name:'avatar-image',accept:'image/jpeg,image/png,image/webp','aria-label':'Choose profile picture'});
    const zoom=el('input',{type:'range',min:1,max:3,step:.05,value:1,'aria-label':'Zoom'});
    const x=el('input',{type:'range',min:0,max:100,step:1,value:50,'aria-label':'Horizontal position'});
    const y=el('input',{type:'range',min:0,max:100,step:1,value:50,'aria-label':'Vertical position'});
    const cropControls=el('div',{class:'ty-avatar-crop'},field('Zoom',zoom),field('Horizontal position',x),field('Vertical position',y));
    cropControls.hidden=true;
    const status=el('p',{class:'fine',role:'status'});
    const save=el('button',{type:'submit',class:'button primary',disabled:true},'Save picture');
    const cancel=el('button',{type:'button',class:'button quiet',onclick:()=>returnToProfile?void perform(returnToProfile):closeModal()},returnToProfile?'Back':'Cancel');
    let image=null,selection=0,chosen=null;
    const original=guest?guestPortrait():null;
    const label=el('p',{class:'fl-portrait-name','aria-live':'polite'},original?.name||'Choose a portrait');
    const grid=el('div',{class:'fl-portraits',role:'group','aria-label':'Roman portraits'});
    const options=portraits.map(p=>{
      const img=el('img',{src:p.url,alt:'',width:512,height:512,decoding:'async',draggable:'false'});
      return el('button',{type:'button','data-portrait':p.id,'aria-label':p.name,title:p.name,
        'aria-pressed':String(original===p),onclick:()=>void choosePortrait(p,img)},img);
    });
    grid.append(...options);
    const fileField=field('Choose image',chooser,'JPEG, PNG or WebP up to 15 MB. Saved at 512 × 512.');
    fileField.hidden=true;
    const tabs=guest?null:el('div',{class:'fl-portrait-tabs',role:'group','aria-label':'Picture source'},
      ...['Roman portraits','Upload photo'].map((text,i)=>el('button',{type:'button','aria-pressed':String(!i),
        onclick:()=>switchSource(i)},text)));
    function highlight(p){
      options.forEach((b,i)=>b.setAttribute('aria-pressed',String(portraits[i]===p)));
    }
    function switchSource(i){
      if(avatarWriting||!current()||grid.hidden===!!i)return;
      selection++;image=null;chosen=null;chooser.value='';status.textContent='';
      canvas.hidden=cropControls.hidden=save.disabled=true;oldPicture.hidden=false;
      grid.hidden=label.hidden=!!i;fileField.hidden=!i;
      label.textContent='Choose a portrait';highlight(null);
      Array.from(tabs.children).forEach((button,n)=>button.setAttribute('aria-pressed',String(n===i)));
    }
    async function choosePortrait(p,img){
      if(!current()||avatarWriting||grid.hidden)return;
      const serial=++selection;
      save.disabled=true;image=null;chosen=null;status.textContent='';
      label.textContent=p.name;highlight(p);
      try{
        await img.decode();
        if(!current()||selection!==serial)return;
        drawAvatar(canvas,img,1,50,50);image=img;chosen=p;
        canvas.hidden=false;oldPicture.hidden=true;save.disabled=original===p;
      }catch{
        if(!current()||selection!==serial)return;
        canvas.hidden=true;oldPicture.hidden=false;label.textContent=original?.name||'Choose a portrait';
        highlight(original);status.textContent='This portrait could not load. Try again.';
      }
    }
    function preview(){if(image)drawAvatar(canvas,image,Number(zoom.value),Number(x.value),Number(y.value));}
    for(const control of [zoom,x,y])control.addEventListener('input',()=>{try{preview();}catch(error){status.textContent=safeError(error);save.disabled=true;}});
    chooser.addEventListener('change',()=>void perform(async()=>{
      const serial=++selection;image=null;save.disabled=true;canvas.hidden=true;oldPicture.hidden=false;cropControls.hidden=true;status.textContent='Preparing image…';
      try{
        const candidate=await decodeAvatar(chooser.files?.[0]);
        if(!current()||serial!==selection)return;
        image=candidate;zoom.value='1';x.value='50';y.value='50';preview();canvas.hidden=false;oldPicture.hidden=true;cropControls.hidden=false;status.textContent='Adjust the crop, then save.';save.disabled=false;
      }catch(error){if(current()&&serial===selection){image=null;status.textContent=safeError(error);}}
    }));
    async function changeAvatar(remove=false){
      if(!current()||avatarWriting)return;
      if(!remove&&!image)return;
      if(guest){
        if(!remove&&!chosen)return;
        if(!(remove?removeKey(guestPortraitKey):write(guestPortraitKey,chosen.id)))return;
        closeModal();repaintAvatar();
        toast(remove?'Profile picture removed.':'Portrait saved on this device.');
        return;
      }
      if(!navigator.onLine){status.textContent='Reconnect to save your picture.';return;}
      avatarWriting=true;save.disabled=true;cancel.disabled=true;chooser.disabled=true;status.textContent=remove?'Removing…':'Uploading…';
      try{
        const blob=remove?null:await encodeAvatar(canvas);
        if(!avatarCurrent(slot))return;
        if(remove)await cloud.removeAvatar(slot.id);else await cloud.saveAvatar(slot.id,blob);
        if(!avatarCurrent(slot))return;
        setAvatarBlob(slot,blob);repaintAvatar();
        void forumUI.portrait(slot.url);
        if(current()){if(returnToProfile)void perform(returnToProfile);else closeModal();}
        toast(remove?'Profile picture removed.':'Profile picture updated.');
      }catch(error){if(current())status.textContent=safeError(error);}
      finally{avatarWriting=false;save.disabled=!image;cancel.disabled=false;chooser.disabled=false;}
    }
    const remove=(guest?original:slot.url)?el('button',{type:'button',class:'button danger',onclick:()=>void perform(()=>changeAvatar(true))},'Remove picture'):null;
    const form=el('form',{class:'ty-avatar-form'},tabs,el('div',{class:'ty-avatar-stage'},oldPicture,canvas,label),
      grid,guest?el('p',{class:'fine fl-local-portrait'},'Guest portraits stay on this device.'):fileField,
      cropControls,status,el('div',{class:'dialog-actions'},cancel,save),remove);
    form.addEventListener('submit',event=>{event.preventDefault();void perform(()=>changeAvatar(false));});
    set('modal-body',form);
    $('modal-body').scrollTop=0;
  }
  function profileSignOut(){return btn('Sign out','sign-out',{variant:'danger',compact:true});}
  async function editProfile(draft=null){
    if(!state.account||transition||authPending||profileWritePending)return;
    const accountId=state.account.id,generation=state.generation;
    const sameAccount=()=>state.account?.id===accountId&&state.generation===generation&&!transition;
    if(draft&&(draft.accountId!==accountId||draft.generation!==generation))return;
    const signout=profileSignOut();
    openQuickModal('Edit profile',loading('Loading your profile…'));
    const token=state.detailToken;
    const current=()=>sameAccount()&&state.detailToken===token&&$('modal').open;
    const restricted=message=>{if(current())set('modal-body',
      el('div',{class:'ty-profile-editor-avatar'},avatarVisual(),el('h3',{class:'ho-name'},honorUI.identity())),
      notice(message,'error'),el('div',{class:'dialog-actions'},btn('Close','close-modal',{variant:'quiet'}),signout));};
    if(!navigator.onLine){restricted('Connect to the internet to edit your profile.');return;}
    let details;
    try{details=draft||await cloud.loadProfile(accountId);}
    catch(error){restricted(safeError(error));return;}
    if(!current())return;
    await ensureAvatar();if(!current())return;
    const username=el('input',{type:'text',name:'profile-username',autocomplete:'nickname',maxlength:40,required:true,value:details.username});
    const bio=el('textarea',{name:'profile-bio',rows:5,maxlength:500,placeholder:'A little about yourself…'});
    bio.value=details.bio;
    const count=el('span',{class:'fine','aria-live':'polite'},bio.value.length+' / 500');
    const status=el('p',{class:'fine',role:'status'});
    const save=el('button',{type:'submit',class:'button primary'},'Save changes');
    const cancel=el('button',{type:'button',class:'button quiet',onclick:closeModal},'Cancel');
    const updateCount=()=>{count.textContent=bio.value.length+' / 500';};
    bio.addEventListener('input',updateCount);
    const changePicture=el('button',{type:'button',class:'button secondary compact',onclick:()=>{
      if(!current()||profileWritePending)return;
      const pending={accountId,generation,username:username.value,bio:bio.value};
      void perform(()=>editAvatar(()=>editProfile(pending)));
    }},'Change picture');
    const form=el('form',{class:'auth-form ty-profile-editor'},
      el('div',{class:'ty-profile-editor-avatar'},avatarVisual('ty-editor-picture'),changePicture),
      field('Username',username,'1–40 characters. This name appears in Forum.'),field('Biography',bio),count,status,
      el('div',{class:'dialog-actions'},cancel,save),
      el('div',{class:'ty-profile-editor-foot'},signout));
    form.addEventListener('submit',event=>{event.preventDefault();void perform(async()=>{
      if(!current()||profileWritePending)return;
      if(!username.value.trim()||username.value.trim().length>40||bio.value.trim().length>500){status.textContent='Use 1–40 characters for your username and up to 500 for your bio.';return;}
      if(!navigator.onLine){status.textContent='Connect to the internet to save changes.';return;}
      profileWritePending=true;save.disabled=true;cancel.disabled=true;username.disabled=true;bio.disabled=true;changePicture.disabled=true;signout.disabled=true;status.textContent='Saving…';
      try{
        const saved=await cloud.updateProfile(accountId,{username:username.value,bio:bio.value});
        if(!sameAccount())return;
        state.account={...state.account,username:saved.username||'Patron',bio:saved.bio};
        rememberAccount();renderHeader();renderPage();
        if(current())closeModal();
        toast('Profile updated.');
      }catch(error){if(current())status.textContent=safeError(error);}
      finally{profileWritePending=false;save.disabled=false;cancel.disabled=false;username.disabled=false;bio.disabled=false;changePicture.disabled=false;signout.disabled=false;}
    });});
    set('modal-body',form);username.focus();
  }
  function setting(label,desc,control) {return el('div',{class:'setting'+(control?.classList?.contains('danger')?' basher-danger-setting':'')},el('div',{},el('h3',{},label),desc?el('p',{},desc):null),control);}
  function settingsGroup(title,...children) {return el('section',{class:'settings-group'},el('h2',{},title),children);}
  function editCustomAccent(){
    // Keep the draft local until Save, including when the sheet is dismissed outside.
    const sample=el('span',{class:'swatch-sample','aria-hidden':'true'});
    const hex=el('input',{type:'text',value:state.prefs.custom.toUpperCase(),autocomplete:'off',
      autocapitalize:'characters',spellcheck:'false','aria-label':'Hex color','aria-describedby':'accent-warning'});
    const warning=el('p',{class:'rating-error',id:'accent-warning',role:'alert'});
    const sliders=['Red','Green','Blue'].map(name=>{
      const number=el('span',{'aria-hidden':'true'});
      const input=el('input',{type:'range',min:0,max:255,step:1,'aria-label':name,oninput:()=>{
        hex.value='#'+sliders.map(({input})=>Number(input.value).toString(16).padStart(2,'0')).join('').toUpperCase();
        preview();
      }});
      return {input,number,row:el('label',{},name,input,number)};
    });
    function preview(){
      const code=hex.value.trim().replace(/^#/,'');
      warning.textContent='';hex.removeAttribute('aria-invalid');
      if(!/^[\da-f]{6}$/i.test(code))return;
      const color='#'+code.toLowerCase();
      sample.style.setProperty('--swatch',color);
      sliders.forEach(({input,number},i)=>{
        const k=1+i*2;
        input.value=parseInt(color.slice(k,k+2),16);
        number.textContent=input.value;
        input.style.setProperty('--from',color.slice(0,k)+'00'+color.slice(k+2));
        input.style.setProperty('--to',color.slice(0,k)+'ff'+color.slice(k+2));
      });
      return color;
    }
    hex.addEventListener('input',preview);preview();
    const form=el('form',{class:'accent-editor'},
      el('div',{class:'accent-preview'},sample,hex),warning,sliders.map(s=>s.row),
      el('div',{class:'dialog-actions'},btn('Cancel','close-modal'),el('button',{type:'submit',class:'button primary'},'Save')));
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const color=preview();
      if(!color){
        warning.textContent='Enter six hex digits, like #D9B976.';
        hex.setAttribute('aria-invalid','true');hex.focus();return;
      }
      state.prefs.custom=color;state.prefs.accent='Custom';
      savePrefs();syncAccentChoices();closeModal();
    });
    openQuickModal('Custom accent',form);
  }
  function accentChoices(p) {
    const sample=(name,color)=>el('button',{
      type:'button',class:'swatch','aria-label':name,'aria-pressed':String(p.accent===name),
      style:{'--swatch':color},'data-action':'accent','data-value':name
    },el('span',{class:'swatch-sample','aria-hidden':'true'}),el('span',{},name));
    const edit=el('span',{class:'swatch-edit'},
      el('button',{type:'button',title:'Edit custom color','aria-label':'Edit custom accent color','aria-haspopup':'dialog',onclick:editCustomAccent},tycheIcon('pencil')));
    return el('div',{class:'swatches',role:'group','aria-label':'Accent color'},
      Object.entries(accents).map(([name,color])=>sample(name,color)),
      el('div',{class:'swatch-custom'},sample('Custom',p.custom),edit));
  }
  // Repaint the selected swatch without replacing the focused control.
  function syncAccentChoices() {
    for(const button of $('settings-content').querySelectorAll('.swatch')){
      const name=button.dataset.value;
      button.setAttribute('aria-pressed',String(state.prefs.accent===name));
      if(name==='Custom')button.style.setProperty('--swatch',state.prefs.custom);
    }
  }
  function renderSettings() {
    const p=state.prefs;
    if(modusSection==='account')void ensureAvatar();
    const appearancePanel=settingsGroup('Appearance',
      setting('Interface',p.mode==='compact'?'Lean uses posters and hides extra filters and detailed stats.':'Automatic fits your screen. Lean hides extra filters and stats. Full shows all controls.',segment([['automatic','Automatic'],['compact','Lean'],['full','Full']],'interface',p.mode)),
      setting('Theme','',segment([['dark','Dark'],['light','Light']],'theme',p.theme)),
      setting('Text size','',segment([['small','Small'],['medium','Medium'],['large','Large']],'size',p.size)),
      isLean()?null:launchDisclosure('appearance-more','Customize appearance',[
      setting('Accent color','',accentChoices(p)),
      setting('Font','',iqPicker('font',['Font',[['system','System'],['cinzel','Cinzel / Palatino'],['trajan','Trajan / Copperplate'],['editorial','Editorial serif'],['rounded','Rounded'],['tyche','Tyche']]],p.font,
        value=>{p.font=value;savePrefs();renderSettings();},'row')),
      setting('Persona icon','',profileChoices()),
      setting('Reset appearance','Reset colors, font, text size, interface mode and Persona icon.',btn('Restore defaults','restore-appearance',{compact:true}))]));
    const counts=state.data.items.length+' titles · '+state.data.folders.length+' folders';
    const syncing=state.syncing||state.cloudStatus==='syncing';
    const syncStatus=state.cloudError||(syncing?'Syncing…':
      (!navigator.onLine?'Offline · changes saved locally':state.cloudVersion===null?'First sync required':state.dirty?'Changes pending':'Synced')+' — '+counts);
    const accountPanel=settingsGroup('Account & profile',
      state.account?el('div',{class:'ty-modus-identity'},
        el('div',{class:'ty-modus-person'},avatarButton(),el('div',{class:'ty-modus-identity-text'},
          el('h3',{class:'ho-name'},honorUI.identity()),state.account.bio?el('p',{class:'profile-bio muted'},state.account.bio):null)),
        btn('Edit','edit-profile',{compact:true,attrs:{disabled:transition,'aria-label':'Edit profile'}})):
        setting('Guest','Your library is saved only on this device.',el('div',{class:'basher-auth-settings'},btn('Sign in','auth',{compact:true,attrs:{'data-mode':'signin'}}),btn('Create account','auth',{compact:true,attrs:{'data-mode':'signup'}}))),
      !state.account?el('div',{class:'ty-modus-identity'},el('div',{class:'ty-modus-person'},avatarButton(),
        el('div',{class:'ty-modus-identity-text'},el('h3',{},'Guest portrait'),el('p',{class:'fine'},guestPortrait()?.name||'Saved on this device'))),
        dirButton('Change picture',()=>editAvatar())):null,
      state.account?setting('Sign-in & security','Change your email or password, or delete your account.',btn('Manage','account-security',{compact:true,attrs:{disabled:transition||authPending}})):null,
      state.account?setting('Cloud synchronization',syncStatus,btn(syncing?'Syncing…':'Sync now','sync',{compact:true,attrs:{disabled:syncing||transition||!navigator.onLine}})):null,
      state.account&&state.explore.items.length?setting('Explore library',state.explore.items.length+(state.explore.items.length===1?' guest title on this device':' guest titles on this device'),state.cloudVersion!==null?btn('Review local data','merge',{compact:true}):null):null,
      state.account&&state.cloudStatus==='error'?setting('Session recovery','',btn('Sign in again','auth',{compact:true,attrs:{'data-mode':'signin'}})):null);
    const dataPanel=settingsGroup('Data & privacy',
      setting('Library backup','Export a JSON backup of your ratings, folders and rankings, or merge a backup into this library.',backupControls()),
      state.account&&state.explore.items.length?setting('Explore backup','Save a copy of your separate guest library.',btn('Export local JSON','export-local',{compact:true})):null,
      setting('Achievement notifications','Get one alert for unseen awards when you leave the app.',dirButton('Enable',()=>honorUI.notificationSetting())),
      setting('Recent activity','Searches and viewed titles stay on this device.',dirButton('Review',historyPanel)),
      setting('Following','See new releases from people, studios and collections you follow.',dirButton('Manage',followingPanel)),
      launchDisclosure('data-more','Advanced',[
        setting('Discovery cache','Clear cached results and release data. Your library stays intact.',btn('Clear cache','clear-cache',{compact:true})),
        setting('Reset preferences','Reset appearance, filters and views. Your library stays intact.',btn('Reset','restore-defaults',{compact:true}))]),
      !state.account?setting('Delete local library','Permanently removes titles, ratings, folders and rankings from this device.',btn('Delete library','delete-library',{variant:'danger',compact:true,attrs:{disabled:state.syncing||transition}})):null);
    const connectionPanel=settingsGroup('About',
      !cloud.configured()?setting('Connection','Supabase is not configured.'):null,
      setting('Metadata','Film Ledger uses the TMDB API but is not endorsed or certified by TMDB. Watch-provider data is supplied via TMDB / JustWatch.'),
      setting('Academy Awards','Individual credits indexed through the 98th ceremony. Coverage varies by film.',el('a',{href:'https://github.com/mattgrosso/film-awards-api',target:'_blank',rel:'noopener noreferrer',class:'dl-gold'},'Film Awards API ↗')),
      setting('Version','Basher Final'));
    const sections=[['account','Profile',accountPanel],['appearance','Appearance',appearancePanel],['data','Data & privacy',dataPanel],['about','About',connectionPanel]];
    const nav=el('div',{class:'filters ty-modus-nav',role:'group','aria-label':'Settings sections'},
      sections.map(([key,label])=>pressed(label,'modus-section',key,modusSection===key,'chip',{'aria-controls':'modus-'+key,'data-focus-key':'modus:'+key})));
    for(const [key,label,panel] of sections){
      panel.id='modus-'+key;panel.setAttribute('aria-label',label);panel.hidden=key!==modusSection;
    }
    set('settings-content',nav,sections.map(x=>x[2]));
  }
  // Accept only Film Ledger library snapshots. Authentication, settings and
  // remote URLs never come from the file. Normalize before previewing anything.
  function readBackup(text) {
    const invalid=()=>{throw new Error('Choose a valid Film Ledger JSON export. Nothing was imported.')};
    let raw;
    try{
      raw=JSON.parse(text.replace(/^\uFEFF/,''),(key,v)=>{
        if(typeof v==='string'&&/[\u0000\uD800-\uDFFF]/u.test(v))invalid();
        return v;
      });
    }catch{invalid();}
    if(!isObject(raw)||raw.version!==2||!Array.isArray(raw.items)||!Array.isArray(raw.folders)||!isObject(raw.ranks))invalid();
    let data;
    try{data=cleanSnapshot(raw);}catch{invalid();}
    if(data.items.length!==raw.items.length||data.folders.length!==raw.folders.length)invalid();
    const folderIds=new Set(data.folders.map(f=>f.id));
    for(const f of raw.folders)if(!f.id.trim()||f.id!==f.id.trim()||f.name.trim().length>60)invalid();
    const keys=new Set();
    data.items.forEach((item,i)=>{
      const src=raw.items[i];
      if(item.key!==titleKey(src.type,src.tmdbId)||(src.key!=null&&src.key!==item.key)||
        !Object.hasOwn(statuses,src.status)||(src.rating!=null&&item.rating===null)||
        (src.folderIds!=null&&(!Array.isArray(src.folderIds)||src.folderIds.some(id=>!folderIds.has(id)))))invalid();
      keys.add(item.key);
      if(src.television!=null){
        if(!isObject(src.television)||!item.television)invalid();
        for(const group of ['seasons','episodes']){
          const rows=src.television[group]??{};
          if(!isObject(rows))invalid();
          for(const [key,row] of Object.entries(rows)){
            const saved=item.television[group][key];
            if(!saved||!isObject(row)||(row.rating!=null&&saved.rating!==row.rating)||
              (row.days!=null&&(!Array.isArray(row.days)||row.days.length!==(saved.days?.length||0))))invalid();
          }
        }
      }
    });
    for(const [scope,ids] of Object.entries(raw.ranks)){
      if(!Object.hasOwn(data.ranks,scope)||!Array.isArray(ids))invalid();
      data.ranks[scope]=data.ranks[scope].filter(key=>keys.has(key)&&key.startsWith(scope.split(':')[0]+':'));
    }
    return data;
  }
  function planImport(current,backup){
    const data=clone(current),items=new Map(data.items.map(item=>[item.key,item]));
    const names=new Map(data.folders.map(f=>[f.name.toLowerCase(),f.id])),mapped=new Map();
    for(const f of backup.folders){
      const name=f.name.toLowerCase();
      if(!names.has(name)){
        const id=uid();names.set(name,id);data.folders.push({id,name:f.name});
      }
      mapped.set(f.id,names.get(name));
    }
    const limit=cloud.entitlements.folderLimit(state.account);
    if(data.folders.length>Math.max(current.folders.length,limit))throw new Error('This backup would exceed the '+limit+' folder limit. No changes were made.');
    let updated=0;
    for(const row of backup.items){
      const item=items.get(row.key),ids=[...new Set(row.folderIds.map(id=>mapped.get(id)))];
      if(!item){data.items.push({...row,folderIds:ids});continue;}
      const previous=clone(item);
      item.folderIds=[...new Set([...item.folderIds,...ids])];
      if(item.rating===null&&row.rating!==null)item.rating=row.rating;
      for(const field of ['note','favorite','legacySeason','legacySeries','legacyOrder','legacyWatchedDate']){
        if(item[field]==null&&row[field]!=null)item[field]=row[field];
      }
      // Existing entries win, including their complete watch dates. Repeated
      // imports cannot increment a rewatch count or replace a newer rating.
      if(row.television){
        const tv=item.television;
        if(!tv)item.television=clone(row.television);
        else{
          if(!tv.guide&&row.television.guide)tv.guide=row.television.guide;
          for(const group of ['seasons','episodes']){
            for(const [key,fields] of Object.entries(row.television[group])){
              const saved=tv[group][key]??={};
              for(const [name,value] of Object.entries(fields))if(!Object.hasOwn(saved,name))saved[name]=value;
            }
          }
        }
        // Resume an imported episode ledger on an untracked watchlist entry.
        // A completed series must never reopen because of a partial backup.
        if(row.television.tracking&&!previous.television?.tracking){
          item.television.tracking=item.status!=='watched'||row.status==='watched'&&tvProgress(item.television).done;
          if(item.status==='watchlist')item.status='watching';
        }
      }
      if(!equal(item,previous)){
        if(item.rating!==null&&!item.television?.tracking)item.status='watched';
        if(item.television?.tracking&&item.television.guide&&!equal(item.television,previous.television))tvReconcileStage(item);
        if(item.status!==previous.status)item.statusAt=now();
        item.updatedAt=now();updated++;
      }
    }
    let rankings=0;
    for(const [scope,ids] of Object.entries(backup.ranks)){
      const existing=data.ranks[scope]||[],combined=[...new Set([...existing,...ids])];
      if(combined.length!==existing.length){data.ranks[scope]=combined;rankings++;}
    }
    return {data,added:data.items.length-current.items.length,folders:data.folders.length-current.folders.length,updated,rankings};
  }
  async function reviewBackup(file){
    const generation=state.generation,id=state.account?.id,revision=state.cloudVersion;
    const progress=loading('Reading backup…');
    openQuickModal('Import library',progress);
    const token=state.detailToken;
    const active=()=>$('modal').open&&token===state.detailToken&&generation===state.generation&&id===state.account?.id;
    const fail=message=>{if(active())showModal('Import library',notice(message,'error'),btn('Close','close-modal'));};
    const syncReady=()=>!transition&&!state.syncing&&!authPending&&(!id||(
      can('cloudSync')&&navigator.onLine&&!state.dirty&&revision!==null&&state.cloudVersion===revision&&state.cloudStatus==='synced'));
    const retry='Sync your library in Modus → Profile before importing. Nothing was imported.';
    try{
      if(!syncReady())return fail(retry);
      if(file.size>16*1024*1024)return fail('This backup exceeds 16 MB. Choose a smaller export.');
      const text=await file.text();
      if(!active()||!progress.isConnected)return;
      const original=JSON.stringify(state.data);
      const {data,added,updated,folders,rankings}=planImport(state.data,readBackup(text));
      if(!added&&!updated&&!folders&&!rankings){
        showModal('Import library',el('p',{},'There is nothing new to import.'),btn('Done','close-modal'));return;
      }
      const confirm=el('button',{type:'button',class:'button primary'},'Import');
      confirm.addEventListener('click',async()=>{
        if(!active()||confirm.disabled||!confirm.isConnected)return;
        confirm.disabled=true;
        if(!syncReady())return fail(retry);
        if(id){
          confirm.textContent='Checking…';
          try{
            const remote=await cloud.loadLibrary(id);
            if(!active()||!confirm.isConnected)return;
            if(!syncReady()||remote.cloudRevision!==revision||!equal(readSyncSnapshot(remote),state.base))return fail(retry);
          }catch{return fail('Could not verify your account. Sync your library and try again.');}
        }
        if(original!==JSON.stringify(state.data))return fail('Your library changed. Select the backup again to review the latest totals.');
        // Persist first. A full or disabled store must not change the live
        // library or queue an upload. Existing cloud sync owns revision checks.
        const full='Could not save this backup. Check device storage and try again. Your library is unchanged.';
        if(id){
          const prior={data:state.data,dirty:state.dirty};
          state.data=data;state.dirty=true;
          transition=true;
          const persisted=await rememberAccount();
          if(generation!==state.generation||id!==state.account?.id)return;
          transition=false;
          if(!persisted){Object.assign(state,prior);return fail(full);}
          state.revision++;state.cloudStatus='pending';queueSync();
        }else{
          if(!write(KEYS.explore,data))return fail(full);
          state.data=state.explore=data;
        }
        archiveGrid=null;closeModal();queueReleases();renderHeader();renderPage();
        toast(id?'Backup imported. Cloud sync queued.':'Backup imported on this device.');
      });
      const count=(n,label)=>n+' '+label+(n===1?'':'s');
      showModal('Import library',
        el('p',{},id?'Merge into the account library for '+state.account.username+' and sync across devices?':'Merge into the guest library on this device?'),
        el('p',{},count(added,'new title')+' · '+count(updated,'title')+' updated · '+count(folders,'new folder')+' · '+count(rankings,'ranking')+' updated'),
        el('p',{class:'fine'},'Existing ratings, notes and watch dates take priority. No titles will be removed.'),
        el('div',{class:'dialog-actions'},btn('Cancel','close-modal'),confirm));
    }catch(error){fail(error.message||'Could not read this backup. Nothing was imported.');}
  }
  function backupControls(){
    const generation=state.generation;
    const chooser=el('input',{type:'file',hidden:true,accept:'.json,application/json','aria-label':'Choose a Film Ledger backup'});
    chooser.addEventListener('change',()=>{
      const file=chooser.files?.[0];chooser.value='';
      if(file&&state.page==='settings'&&modusSection==='data'&&generation===state.generation)void reviewBackup(file);
    });
    return el('div',{class:'basher-auth-settings'},btn('Export JSON','export',{compact:true}),
      el('button',{type:'button',class:'button secondary compact',disabled:transition||state.syncing||authPending,onclick:()=>chooser.click()},'Import JSON'),chooser);
  }
  function exportData(snapshot,label) {
    const blob=new Blob([JSON.stringify({...snapshot,exportedAt:now(),source:label},null,2)],{type:'application/json'});
    const href=URL.createObjectURL(blob),link=el('a',{href,download:'film-ledger-'+label+'-'+now().slice(0,10)+'.json'});
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);toast('Library export prepared.');
  }
  function deleteLibrary() {
    if(state.account){toast('Cloud deletion remains disabled until account management is complete.');return;}
    const generation=state.generation;
    confirmAction('Delete your library?','This permanently deletes the local library on this device. Export first if you want a backup.','Delete library',()=>{
      if(state.account||state.generation!==generation){closeModal();toast('Library changed. No data was deleted.');return;}
      if(state.syncing||transition){toast('Wait for sync to finish.');return;}
      state.data=emptySnapshot();commit();closeModal();toast('Local library deleted.');
    });
  }
  function resetAppearance() {
    for(const key of ['theme','accent','custom','font','size','mode','pose'])state.prefs[key]=defaults[key];
    tycheModeChanged();savePrefs();renderPage();toast('Appearance restored.');
  }
  const actions={
    'switch-media':b=>switchMedia(b.dataset.value),

    'search-subtab':b=>{
      state.searchTab=b.dataset.value;
      renderSearchTabs();
      if(state.searchTab==='ask') renderAsk();
      if(state.searchTab==='recommended'&&state.recommended.status==='idle')void getRecommended(1,true);
    },

    'library-sort':b=>{
      state.prefs.sorts[state.tab]=b.dataset.value;
      savePrefs();
      renderLibrary();
    },
    explore:()=>{state.prefs.explored=true;savePrefs();closeModal();renderShell();navigate(entryPage());honorUI.schedule();},
    auth:button=>authModal(button.dataset.mode),
    'account-security':()=>void perform(accountSecurity),'close-modal':closeModal,'go-search':()=>navigate('search'),'go-settings':()=>navigate('settings'),'go-account':()=>{modusSection='account';navigate('settings');},'edit-profile':()=>void perform(editProfile),'edit-avatar':()=>void perform(editAvatar),
    'library-tab':b=>{if(state.tab!==b.dataset.value)state.ratingFilter='all';state.tab=b.dataset.value;renderLibrary();window.scrollTo(0,0);},
    'watch-stage':b=>{state.watchStage=b.dataset.value;renderLibrary();window.scrollTo(0,0);},
    'library-decade':b=>{state.decade=b.dataset.value;if(folderDecade(state.data.folders.find(f=>f.id===state.folder)?.name)!==null)state.folder='all';renderLibrary();},
    'library-folder':b=>{state.folder=b.dataset.value;if(folderDecade(state.data.folders.find(f=>f.id===state.folder)?.name)!==null)state.decade='all';renderPage();},
    folders:showFolders,
    'retry-detail':()=>{if(state.detail)void perform(()=>refreshCinemaAbout());},
    'clear-rating':()=>{if(state.detail&&updateItem(state.detail.key,{rating:null}))renderDetail();},
    'remove-detail':()=>{if(state.detail){const key=state.detail.key;confirmAction('Remove title?','This removes the title and its personal rating from your library.','Remove title',()=>removeItem(key));}},
    'open-search-filters':showSearchFilters,'open-library-filters':showLibraryFilters,
    genre:b=>{const g=b.dataset.value;state.genres.has(g)?state.genres.delete(g):state.genres.add(g);renderSearchFilters();void runSearch();},
    'clear-search-filters':()=>{state.genres.clear();state.searchDecade='all';renderSearchFilters();void runSearch();},
    'run-search':()=>void runSearch(),'refresh-discovery':()=>void loadDiscovery(true),
    'retry-access':()=>void checkOwner(),
    'retry-ask':()=>{if(state.chat.at(-1)?.role==='user')void sendAsk(state.chat.at(-1).content,true);},
    'clear-chat':()=>{if(!state.askBusy){state.chat=state.chat.filter(m=>m.media!==state.media);state.askError='';askDraft='';renderAsk();}},
    'profile-tab':b=>{state.profileTab=b.dataset.value;renderProfile();},
    'profile-media':b=>switchMedia(b.dataset.value),
    'rank-type':b=>{state.rankType=b.dataset.value;renderProfile();},
    'rank-decade':b=>{state.rankDecade=Number(b.dataset.value);renderProfile();},
    'reset-ranking':()=>{if(folderScope()!=='all')return;delete state.data.ranks[rankingCandidates().scope];commit({honorOnly:true,changedKeys:[]});toast('Rating order restored.');},
    theme:b=>{state.prefs.theme=b.dataset.value;savePrefs();renderSettings();},
    accent:b=>{state.prefs.accent=b.dataset.value;savePrefs();syncAccentChoices();},
    size:b=>{state.prefs.size=b.dataset.value;savePrefs();renderSettings();},
    'ty-pose':b=>{const key=b.dataset.value;if(Object.hasOwn(tychePoses,key)){state.prefs.pose=key;savePrefs();renderSettings();}},
    interface:b=>{
      state.prefs.mode=valid(b.dataset.value,['automatic','compact','full'],'automatic');
      if(isLean()){
        state.folder=state.decade=state.ratingFilter=state.releaseFilter=state.searchDecade='all';
        state.genres.clear();state.rankType='top';state.searchTab='recommended';
        state.searchNeedsRefresh=true;
      }
      savePrefs();renderSettings();
    },
    'restore-appearance':()=>confirmAction('Restore appearance?','This restores the default colors, font, layout and icon. Your titles and account are unchanged.','Restore appearance',()=>{resetAppearance();closeModal();}),
    'restore-defaults':()=>confirmAction('Restore original defaults?','This resets all interface preferences, filters and view modes, but does not remove titles.','Restore defaults',()=>{
      iqReset();state.prefs=cleanPrefs({...defaults,explored:true});state.tab='watchlist';state.decade='all';state.folder='all';state.releaseFilter='all';state.ratingFilter='all';state.watchStage='next';state.genres.clear();state.searchDecade='all';state.query='';state.searchRequest++;state.search={status:'idle',items:[]};state.profileTab='rankings';state.media='movie';
    state.libraryQuery={};state.searchTab='recommended';
    state.discoveryRequest++;clearTycheRequests();state.discoveryStarted=false;
    state.recommended={status:'idle',items:[]};
    state.seasonal={status:'idle',items:[]};
    state.searchNeedsRefresh=false;
    state.rankType='top';state.rankDecade=null;savePrefs();closeModal();renderPage();toast('App preferences restored.');
    }),
    'modus-section':b=>{if(['account','appearance','data','about'].includes(b.dataset.value)){modusSection=b.dataset.value;renderSettings();$('settings-content').querySelector('[data-focus-key="modus:'+modusSection+'"]')?.focus({preventScroll:true});}},
    sync:()=>void perform(async()=>{await sync({force:true,allowInitialize:true});toast(state.cloudStatus==='synced'?'Library synced.':state.cloudStatus==='pending'?'Local changes are queued for synchronization.':state.cloudError||'Sync is unavailable right now.');renderPage();}),
    merge:offerMerge,'sign-out':()=>void perform(signOut),
    export:()=>exportData(state.data,state.account?'account':'local'),'export-local':()=>exportData(state.explore,'local'),
    'clear-cache':()=>{honorUI.clearCache();iqReset();tvGuides.clear();tvSeasonCache.clear();tvChecks.clear();directoryCache.clear();directoryPending.clear();ledgerCredits.clear();clearReleases();metadataRequests.clear();heroLookups.clear();discoveryCache={};sortExtras.clear();sortWork.clear();removeKey(KEYS.cache);state.runtimeCache.clear();state.searchRequest++;state.discoveryRequest++;clearTycheRequests();state.search={status:'idle',items:[]};state.recommended={status:'idle',items:[]};state.seasonal={status:'idle',items:[]};state.discoveryStarted=false;state.searchNeedsRefresh=!!queryConfig('search');toast('Discovery cache cleared.');},
    'delete-library':deleteLibrary
  };
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-nav],[data-action]');
    if(!button||button.disabled)return;
    const nav=button.dataset.nav;if(nav){event.preventDefault();if(iqProfileActive()&&state.page==='search'&&nav==='search'){iqGoHome();return;}navigate(nav);return;}
    const action=button.dataset.action;
    if(action?.startsWith('view:')){
      const name=action.slice(5);if(Object.hasOwn(state.prefs.views,name)&&name.startsWith(state.media+':')&&modes.includes(button.dataset.value)){state.prefs.views[name]=button.dataset.value;savePrefs();renderPage();}
    }else if(actions[action])void perform(()=>actions[action](button));
  });
  document.addEventListener('input',event=>{
    if(event.target.id==='query'){state.query=event.target.value;tycheRequests.search++;state.search={status:'idle',items:[]};syncClearQuery();renderSearchResults();}
  });
  $('clear-query').addEventListener('click',clearQuery);
  // WebKit can carry :focus-visible from the dialog into a touch-activated
  // filter button when focus returns. Keep focus in place for assistive tech.
  document.addEventListener('pointerdown',()=>document.documentElement.toggleAttribute('data-pointer-input',true),true);
  document.addEventListener('keydown',()=>document.documentElement.removeAttribute('data-pointer-input'),true);
  document.addEventListener('keydown',event=>{
    if(state.page!=='search'||$('shell').hidden||$('modal').open||event.ctrlKey||event.metaKey||event.altKey||event.key!=='/')return;
    const target=event.target;
    if(target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName))return;
    event.preventDefault();$('query').focus({preventScroll:false});
  });
  $('search-form').addEventListener('submit',event=>{event.preventDefault();state.query=$('query').value;void runSearch();});
  window.addEventListener('hashchange',()=>{
    if(forumUI.capture()){if(!$('shell').hidden)navigate('community');return;}
    if(location.hash.startsWith('#share=')){
      receivedShare=readQuickShare();
      if(!$('shell').hidden)history.replaceState(history.state,'','#'+state.page);
      deliverQuickShare();
    }else if(!$('shell').hidden)navigate(location.hash.slice(1),{focus:false});
  });
  window.addEventListener('online',()=>{renderHeader();if(state.account)void perform(async()=>{
    try {const user=await cloud.verifiedUser();if(user?.id===state.account?.id){state.account={...cloud.entitlements.fromUser(user,true),isOwner:can('ask')};rememberAccount();void checkOwner();}}
    catch{/* Retry sync still reports the actual failure. */}
    await sync({force:true});if(state.page==='search')renderAsk();
  });if(state.page==='search')void loadDiscovery();});
  window.addEventListener('offline',()=>{if(state.account)state.cloudStatus='offline';renderHeader();});
  window.addEventListener('focus',()=>{if(state.account&&can('cloudSync')&&navigator.onLine)void sync({force:true});});
  const tychePoses={orator:'Orator',imperator:'Imperator',patrician:'Patrician',triumph:'Triumph'};
  const tychePaths={
    clapper:'M4 13h24v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M4 13 3 8l23-5 1 5z M9 7l4 4 M17 5l4 4 M4 18h24 M10 13l-4 5 M18 13l-4 5 M26 13l-4 5',
    library:'M7 3h18v26H7z M11 3v26 M21 3v26 M7 9h4m10 0h4M7 16h18M7 23h4m10 0h4',
    search:'M23.4 13.7a9.7 9.7 0 1 1-19.4 0 9.7 9.7 0 1 1 19.4 0Z M20.7 20.7 28 28',
    community:'M3 10 16 3l13 7z M5 13h22 M8 13v12m5-12v12m6-12v12m5-12v12 M5 25h22M3 29h26',
    settings:'M13 3h6l1 4 2 1 4-1 3 5-3 3v2l3 3-3 5-4-1-2 1-1 4h-6l-1-4-2-1-4 1-3-5 3-3v-2l-3-3 3-5 4 1 2-1z M20 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    undo:'M12 7 5 14l7 7 M5 14h12q11 0 11 11',
    refresh:'M27 13a11 11 0 1 0-1 9M27 5v8h-8',
    folder:'M3 8a2 2 0 0 1 2-2h8l3 3h11a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 13h26',
    filters:'M4 7h24 M4 16h24 M4 25h24 M11 4v6 M21 13v6 M13 22v6',
    bullets:'M5 7h1 M5 16h1 M5 25h1 M11 7h16 M11 16h16 M11 25h16',
    rows:'M4 5h7v9H4z M4 18h7v9H4z M15 7h13 M15 12h9 M15 20h13 M15 25h9',
    grid:'M4 4h10v11H4z M18 4h10v11H18z M4 19h10v9H4z M18 19h10v9H18z',
    close:'M9 9l14 14M23 9 9 23',
    patrons:'M11 15a5 5 0 1 0 0-10 5 5 0 1 0 0 10z M2 27v-3q0-6 9-6t9 6v3 M22 6a4 4 0 0 1 0 8 M23 18q7 0 7 6v3',
    legions:'M16 3l11 5v7q0 9-11 14Q5 24 5 15V8z M16 9v12 M10 15h12',
    invites:'M4 6h24v20H4z M4 7l12 10L28 7',
    orator:'M14 7.3c-1.4-3.1-.5-5.4 2.6-5.4 2 0 3.1 1.2 3 3.1l.8 1-1.5.6-.6 1.7 M14 7.3l-4 2-3 4-5 2 5.8.1 4.5-3.5.7 3-2.5 5 10.5.4-1.3-5.7 1.3-3 3.1 6-.9 8-3.5 1 M18.3 8.3q4 .2 5 4.2l.8 5.1 M12 9l8 3 M13 20l-.7 8L10 30m7-10 1 7 2 3M8 30h15',
    imperator:'M13.4 4.9q0-3.1 2.6-3.1t2.6 3.1q-.2 3-2.6 3t-2.6-3Z M14 7.4l-4.2 2L8 17l1.2 2L12 12l1.1 3.3-2.4 5.1h10.6l-2.4-5.1L20 12l2.8 7L24 17l-1.8-7.6-4.2-2M10.8 9l9 3 M13 15.5h6 M10 18l-.7 8.5 3 .8M22 18l.7 8.5-3 .8M13.2 20.4l-.5 7.6-2 2 M18.8 20.4l.5 7.6 2 2M8 30h16',
    patrician:'M13 5q0-3 3-3t3 3l.8 1-1.5.7-.9 1.8 M13.6 7.4 9 9.4 5.4 14l5.6 4.6 2.5-2-4.1-3 2.3-2.2 1.4 3.7-2.3 5.1 10.8.5-2.2-6 2.1-4 M17.4 8.5q6-.6 6.3 4l.4 14-4 1 M10 9l11 3.7 M13.2 20.5 12 28l-2 2 M18.5 20.5l.8 7.5 2 2 M8 30h16',
    triumph:'M13.6 5q0-3 3-3t3 3l.7 1-1.7 1-.3 1.2 M14 7.8l-4 2-4-4.3L4 2l.5 5.8 5.1 6 2.5-1.4.8 3-2.6 5.2h10l-1-6.4 1-2.2 3.3 5.8-1.8 7.7-3.4 2.3 M18.3 8.2q5 0 5.3 9.6 M11 9.3l9 3 M12.3 20.8l-.9 3 5.7 6.1M18.1 20.7l-2.5 7.1-2.5 2.2M8 30h15'
  };
  function tycheIcon(id){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    for(const [k,v] of Object.entries({viewBox:'0 0 32 32',width:26,height:26,fill:'none',stroke:'currentColor','stroke-width':tychePoses[id]?1.56:1.9,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'ty-icon'}))svg.setAttribute(k,v);
    const add=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);svg.append(node);};
    if(id==='clapper'){
      svg.setAttribute('viewBox','14 11 100 100');svg.setAttribute('stroke','none');
      add('rect',{"x": "22", "y": "36", "width": "85", "height": "14", "rx": "3", "fill": "currentColor", "transform": "rotate(-16 22 51)"});
      add('path',{"fill": "var(--bg)", "d": "M32 36h10l8 14H40zM55 36h10l8 14H63zM78 36h10l8 14H86z", "transform": "rotate(-16 22 51)"});
      add('rect',{"x": "21", "y": "53", "width": "86", "height": "13", "rx": "3", "fill": "currentColor"});
      add('path',{"fill": "var(--bg)", "d": "M42 53h10l-8 13H34zM65 53h10l-8 13H57zM88 53h10l-8 13H80z"});
      add('path',{"d": "M21 64H107V99Q107 105 101 105H27Q21 105 21 99Z", "fill": "currentColor"});
      add('path',{"fill": "var(--bg)", "d": "M40 71H62L63 78L59 74H50V82H56L59 79V88L56 85H50V95L54 98H40L44 95V74ZM65 71H79L75 74V95H83L89 89L87 98H65L69 95V74Z"});
    }else if(id==='pencil'){
      add('path',{d:'M5 27l1.5-7L22 4.5a2 2 0 0 1 2.8 0l2.7 2.7a2 2 0 0 1 0 2.8L12 25.5 5 27ZM19 7.5l5.5 5.5M6.5 20l5.5 5.5'});
    }else if(id==='owner'){
      return el('span',{class:'owner-medal ho-owner',role:'img','aria-label':'Owner',title:'Owner'});
    }else if(id==='reel'){
      add('circle',{cx:16,cy:16,r:13});
      add('circle',{cx:16,cy:16,r:1.8});
      for(let i=0;i<5;i++){const angle=i*Math.PI*2/5-Math.PI/2;add('circle',{cx:16+7.4*Math.cos(angle),cy:16+7.4*Math.sin(angle),r:3,fill:'none'});}
    }else if(['bullets','rows','grid'].includes(id)){
      svg.setAttribute('stroke-width','1.5');
      const rect=(x,y,w,h)=>add('rect',{x,y,width:w,height:h,rx:.8});
      if(id==='bullets'){
        for(const y of [7,16,25]){add('circle',{cx:5,cy:y,r:1.25,fill:'currentColor',stroke:'none'});add('path',{d:'M10 '+y+'H27'});}
      }else if(id==='rows'){
        for(const y of [3,18]){rect(3,y,7,11);add('path',{d:'M14 '+(y+3)+'H28 M14 '+(y+8)+'H24'});}
      }else for(const y of [3,17])for(const x of [6.5,17.5])rect(x,y,8,11);
    }else add('path',{d:tychePaths[id]});
    return svg;
  }
  function profileChoices(){
    return el('div',{class:'ty-poses',role:'group','aria-label':'Persona icon'},
      Object.entries(tychePoses).map(([key,name])=>pressed([tycheIcon(key),el('span',{},name)],'ty-pose',key,key===state.prefs.pose,'ty-pose')));
  }
  function brandTyche(){
    const header=$('media-switch')?.closest('header')||document.querySelector('#shell header');
    if(header)header.classList.add('ty-header');
    const heads=[header,$('landing')].filter(Boolean);
    for(const area of heads){
      const walker=document.createTreeWalker(area,NodeFilter.SHOW_TEXT);
      const nodes=[];
      while(walker.nextNode())nodes.push(walker.currentNode);
      let mark=nodes.find(n=>/^film\s*ledger$/i.test(n.textContent.trim()));
      let target=mark||[...area.querySelectorAll('h1,.brand,.brand-name,strong,a,span')].reverse().find(n=>/^film\s*ledger$/i.test(n.textContent.trim()));
      if(!target)continue;
      const parent=target.parentElement;
      const prev=nodes.find(n=>/^FL$/i.test(n.textContent.trim()));
      if(prev&&prev.parentElement!==parent&&prev.parentElement.childNodes.length===1&&!prev.parentElement.matches('button,a'))prev.parentElement.hidden=true;
      else if(prev)prev.textContent='';
      const wrap=el('span',{class:'ty-brand'},tycheIcon('clapper'),el('span',{class:'tyche-wordmark'},'Film Ledger'));
      if(mark)mark.replaceWith(wrap);else target.replaceChildren(wrap);
      if(header&&header.contains(wrap)){
        const row=$('media-switch').closest('.header-inner')||$('media-switch').parentElement;
        const slot=n=>[...row.children].find(child=>child.contains(n));
        const name=slot(wrap),acct=slot($('account-button')),status=slot($('sync-status'));
        if(name&&acct&&name!==acct){
          row.classList.add('ty-head-grid');name.classList.add('ty-head-brand');
          acct.classList.add('ty-head-acct');
          if(status&&status!==acct&&status!==name)status.classList.add('ty-head-status');
        }
        // Preserve the brand link and remove all previous marks within it.
        let holder=wrap.parentElement;
        for(let i=0;i<5;i++){
          const up=holder?.parentElement;
          if(!up||up===header||up.contains($('media-switch'))||up.contains($('account-button'))||up.querySelector('button,a,input,select,[data-action],[data-nav]')||!/^(\s*FL\s*)?film\s*ledger\s*$/i.test(up.textContent.trim()))break;
          holder=up;
        }
        const existing=wrap.closest('.brand');
        if(existing&&!existing.contains($('media-switch'))&&!existing.contains($('account-button'))&&!existing.querySelector('a,button,input,select,[data-nav],[data-action]'))holder=existing;
        if(holder&&holder!==header&&!holder.contains($('media-switch'))&&!holder.contains($('account-button'))){
          holder.replaceChildren(wrap);holder.classList.add('ty-single-mark');
        }
        const brand=wrap.closest('.brand')||wrap.parentElement;
        if(brand&&!brand.contains($('media-switch'))&&!brand.contains($('account-button')))brand.classList.add('ty-brand-slot');
      }
    }
    for(const logo of document.querySelectorAll('.landing-brand img,.ty-header .brand>img'))logo.hidden=true;
    const nav=document.querySelector('.bottom-nav');
    if(nav){
      for(const [id,label] of Object.entries({library:'Archive',profile:'Persona',search:'Inquire',community:'Forum',settings:'Modus'})){
        const b=nav.querySelector('[data-nav="'+id+'"]');
        if(!b)continue;
        b.setAttribute('aria-label',label);b.replaceChildren(tycheIcon(id==='profile'?state.prefs.pose:id),el('span',{},label));
        b.parentElement.classList.add('ty-nav-items');b.parentElement.append(b);
      }
    }
    const searchSubmit=$('basher-search-submit');
    if(searchSubmit)searchSubmit.replaceChildren(tycheIcon('search'));
    $('basher-search-filter-slot')?.replaceWith(filterToggle('search'));
    document.querySelectorAll('[data-bash-icon]').forEach(n=>n.replaceChildren(tycheIcon(n.dataset.bashIcon)));
    document.querySelectorAll('[data-action="refresh-discovery"]').forEach(b=>b.hidden=true);
  }
  function themeBrand(r,color){
    const light=r.dataset.theme==='light',target=light?0:255;
    let rgb=color.match(/[\da-f]{2}/ig).map(s=>parseInt(s,16));
    const lum=arr=>arr.map(v=>v/255).reduce((n,v,i)=>n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)),0);
    for(let i=0;i<18&&(light?lum(rgb)>.144:lum(rgb)<.29);i++)rgb=rgb.map(n=>Math.round(n*.92+target*.08));
    const ink='rgb('+rgb.join(',')+')';
    r.style.setProperty('--ty-ink',ink);r.style.setProperty('--accent-visible',ink);
    const prof=document.querySelector('.bottom-nav [data-nav="profile"]');
    if(prof&&prof.dataset.pose!==state.prefs.pose){
      prof.dataset.pose=state.prefs.pose;prof.replaceChildren(tycheIcon(state.prefs.pose),el('span',{},'Persona'));
    }
    let fav=document.querySelector('link[rel="icon"]');
    if(!fav){fav=document.createElement('link');fav.rel='icon';document.head.append(fav)}
    fav.type='image/svg+xml';fav.removeAttribute('sizes');
    const logo=tycheIcon('clapper');
    logo.setAttribute('xmlns','http://www.w3.org/2000/svg');
    if(!logo.outerHTML)return;
    fav.href='data:image/svg+xml,'+encodeURIComponent(logo.outerHTML.replaceAll('currentColor',color).replaceAll('var(--bg)',getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()));
  }
  function reducedMotion(){return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
  function tycheMotion(){
    if(touchScreen.matches||!window.IntersectionObserver||!window.MutationObserver||reducedMotion())return;
    const selector='.poster-card,.list-card,.settings-group,.rank-row,.community-grid article';
    const armed=new WeakSet();
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const node=entry.target;
        if(!entry.isIntersecting){armed.add(node);continue;}
        observer.unobserve(node);
        if(armed.has(node)&&!reducedMotion()&&!node.contains(document.activeElement))node.classList.add('ty-enter');
      }
    },{threshold:0,rootMargin:'0px 0px -6% 0px'});
    const watch=(root,fn)=>{
      if(root.nodeType!==1)return;
      if(root.matches(selector))fn(root);
      root.querySelectorAll(selector).forEach(fn);
    };
    new MutationObserver(changes=>{
      for(const c of changes){
        c.removedNodes.forEach(el=>watch(el,n=>observer.unobserve(n)));
        c.addedNodes.forEach(el=>watch(el,n=>observer.observe(n)));
      }
    }).observe($('main'),{subtree:true,childList:true});
  }

  function tycheModeChanged(accountChanged=false){
    if(accountChanged){
      if(modalScroll)modalScroll.y=0;
      window.scrollTo(0,0);
      pageScroll.clear();state.query='';$('query').value='';syncClearQuery();
      state.searchTab='recommended';state.genres.clear();state.searchDecade='all';
    }
    clearTycheRequests();state.discoveryStarted=false;
    for(const key of ['search','recommended','seasonal'])state[key]={status:'idle',items:[]};
    state.searchNeedsRefresh=!!queryConfig('search');
  }
  // In-app pull-to-refresh. Start only at the top of the page content,
  // leave the fixed navigation in place, and refresh the active data source.
  // Never reload the document, clear storage, or initialize a cloud library.
  async function refreshCurrentPage(){
    if(transition||!navigator.onLine){toast('Offline — saved information is unchanged.');return;}
    if(state.page==='community')return forumUI.refresh();
    if(state.page==='search'&&iqProfileActive())return iqRefresh();
    const page=state.page,generation=state.generation;
    if(page==='search'){
      if(queryConfig('search')){
        if(state.search.status!=='loading')await getPage('search',state.search.page||1,true);
      }else if(state.searchTab==='recommended'){
        if(state.recommended.status!=='loading')await getRecommended(1,true);
      }else if(state.searchTab==='seasonal'){
        if(state.seasonal.status!=='loading')await getPage('seasonal',state.seasonal.page||1,true);
      }else renderAsk();
    }else{
      if(state.account&&can('cloudSync')&&!state.syncing&&['library','profile','settings'].includes(page)){
        await sync({force:true});
        if(state.generation===generation&&state.cloudStatus==='error')toast(state.cloudError||'Could not sync. Your library is unchanged.');
      }
      if(state.generation===generation&&state.media==='tv'&&['library','profile'].includes(page))await tvCheckReleases(true);
      if(state.generation===generation&&state.page===page&&!$('modal').open)renderPage();
    }
  }
  function installPullRefresh(){
    const main=$('main'),indicator=$('basher-pull-refresh');
    if(!main||!indicator)return;
    const reel=tycheIcon('reel'),label=el('span',{class:'sr-only',role:'status','aria-live':'polite'});
    indicator.replaceChildren(reel,label);
    let start=null,distance=0,busy=false;
    // A touch event is authoritative, including on tablets with a trackpad.
    // Only use capability hints to set up overscroll before the first touch.
    const root=document.documentElement;
    if(navigator.maxTouchPoints>0||touchScreen.matches)root.classList.add('basher-touch-refresh');
    const blocked=()=>$('shell').hidden||$('modal').open||transition||busy;
    const draw=(pixels,mode)=>{
      distance=pixels;indicator.dataset.phase=mode;
      indicator.style.setProperty('--pull-height',pixels+'px');
      if(mode!=='refreshing')indicator.style.setProperty('--pull-turn',Math.round(pixels*3.5)+'deg');
    };
    let frame=0;
    function disarm(){
      start=null;
      if(frame){cancelAnimationFrame(frame);frame=0;}
    }
    const reset=()=>{
      disarm();
      if(distance||indicator.dataset.phase!=='idle'){draw(0,'idle');label.textContent='';}
    };
    // Register before the first move so WebKit can hand off a downward pull.
    // Keep the browser's normal scroll path free of blocking listeners below the top.
    let listening=false;
    function watchTop(){
      const nearTop=window.scrollY<=48;
      if(listening===nearTop)return;
      listening=nearTop;
      if(nearTop)main.addEventListener('touchmove',drag,{passive:false});
      else{
        main.removeEventListener('touchmove',drag);
        if(start)reset();
      }
    }
    watchTop();
    window.addEventListener('scroll',watchTop,{passive:true});
    main.addEventListener('touchstart',event=>{
      if(start)reset();
      if(blocked()||event.touches.length!==1||window.scrollY>1||window.visualViewport?.scale>1.01||event.target.closest('input,textarea,select,[contenteditable="true"],.iq-options,[role="listbox"]'))return;
      if(!root.classList.contains('basher-touch-refresh'))root.classList.add('basher-touch-refresh');
      if(!listening)watchTop();
      const finger=event.touches[0];start={x:finger.clientX,y:finger.clientY,id:finger.identifier,page:state.page,media:state.media,generation:state.generation};
    },{passive:true});
    function drag(event){
      if(!start)return;
      if(blocked()||event.touches.length!==1||state.page!==start.page||state.media!==start.media||state.generation!==start.generation||window.scrollY>1){reset();return;}
      const finger=event.touches[0],dy=finger.clientY-start.y,dx=finger.clientX-start.x;
      if(finger.identifier!==start.id){reset();return;}
      if(!distance){
        if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
        if(dy<=Math.abs(dx)){reset();return;}
      }
      // iPadOS may keep sending touches after native scrolling has claimed
      // the gesture. Still track a downward pull while the page is at the top.
      if(event.cancelable)event.preventDefault();
      distance=Math.min(80,Math.max(0,dy*.55));
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;draw(distance,distance>=56?'ready':'pulling');
      });
    }
    main.addEventListener('touchcancel',()=>{if(!busy)reset()},{passive:true});
    main.addEventListener('touchend',()=>{
      if(!start)return;
      const ready=distance>=56&&window.scrollY<=1&&!blocked()&&state.page===start.page&&state.media===start.media&&state.generation===start.generation;
      disarm();
      if(!ready){reset();return;}
      busy=true;draw(52,'refreshing');label.textContent='Refreshing';
      // Let the reel be visible briefly even when local data refreshes instantly.
      void Promise.all([perform(refreshCurrentPage),new Promise(resolve=>setTimeout(resolve,400))]).finally(()=>{busy=false;reset();});
    },{passive:true});
  }
  // A click follows a short, stationary primary pointer gesture. Keeping the
  // dialog open through pointerup prevents the underlying grid receiving it.
  function installTapDismiss(){
    const dialog=$('modal'),body=$('modal-body');
    const actionable='button,a,input,select,textarea,label,summary,video,audio,iframe,canvas,.tv-calendar,[role="listbox"],[contenteditable="true"],[role="button"],[role="slider"],[draggable="true"],[data-action]';
    let pointer=null;
    const modified=new WeakSet();
    const changed=event=>{
      const field=event.target;
      if(field.matches('textarea,input:not([type=search]):not([type=hidden]),.tv-watch-date'))modified.add(field);
    };
    dialog.addEventListener('input',changed);
    dialog.addEventListener('change',changed);
    function unsaved(){
      if(state.detail?.noteDraft!==undefined&&state.detail.noteDraft!==str(findItem(state.detail.key)?.note))return true;
      return [...body.querySelectorAll('textarea:not(#ty-personal-note),input,.tv-watch-date')].some(field=>modified.has(field));
    }
    function requestDismiss(){
      if(!dialog.open||transition||authPending)return;
      if(!unsaved()){closeModal();return;}
      if(dialog.querySelector('.dl-keep'))return;
      const editing=document.activeElement;
      const bar=el('div',{id:'dl-keep-message',class:'dl-keep',role:'alert'},
        el('span',{},'Discard unsaved changes?'),
        dirButton('Keep editing',()=>{bar.remove();if(editing?.isConnected)editing.focus({preventScroll:true});},'dl-gold'),
        dirButton('Discard',closeModal,'danger'));
      dialog.insertBefore(bar,body);
      bar.querySelector('button').focus({preventScroll:true});
    }
    dialog.addEventListener('close',()=>{pointer=null;dialog.querySelector('.dl-keep')?.remove();});
    dialog.addEventListener('cancel',event=>{if(unsaved()){event.preventDefault();requestDismiss();}});
    dialog.addEventListener('pointerdown',event=>{
      pointer=null;
      if(event.button!==0||event.isPrimary===false||event.target.closest(actionable))return;
      const tablet=matchMedia('(any-pointer: coarse) and (min-width: 600px)').matches||
        (navigator.maxTouchPoints>1&&navigator.platform==='MacIntel')||/iPad/.test(navigator.userAgent)||
        (event.pointerType!=='mouse'&&Math.max(screen.width,screen.height)>=1000);
      const rect=dialog.getBoundingClientRect();
      const backdrop=event.target===dialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom);
      if(!tablet&&!backdrop)return;
      pointer={id:event.pointerId,x:event.clientX,y:event.clientY,start:event.timeStamp,body:body.firstChild,target:event.target};
    },true);
    const moved=event=>pointer&&(event.pointerId!==pointer.id||Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>9);
    dialog.addEventListener('pointermove',event=>{if(moved(event))pointer=null;},{passive:true,capture:true});
    dialog.addEventListener('pointerup',event=>{if(moved(event))pointer=null;else if(pointer)pointer.done=true;},true);
    for(const type of ['pointercancel','scroll','contextmenu'])dialog.addEventListener(type,()=>{pointer=null;},true);
    dialog.addEventListener('click',event=>{
      const tap=pointer;pointer=null;
      const closeButton=event.target.closest('[data-action="close-modal"]');
      if(!closeButton&&(!tap?.done||tap.body!==body.firstChild||tap.target!==event.target||
        event.timeStamp-tap.start>750||event.target.closest(actionable)||window.getSelection()?.isCollapsed===false))return;
      if(closeButton&&!unsaved())return;
      event.stopPropagation();event.preventDefault();requestDismiss();
    },true);
  }


// Indexed competitive award facts by TMDB person, film and category through the 98th Academy Awards.
// Source: mattgrosso/film-awards-api, AcademyAwards.json (MIT). Only explicit individual credits with both IDs.
const awardCategories=["Acting","Directing","Producing","Writing","Cinematography","Music","Editing","Costume","Design","Effects","Makeup","Casting","Sound"],oscarIndex={"1":[[838,1,0],[838,3,0],[11,1,0],[11,3,0]],"3":[[9281,0,0]],"7":[[862,3,0],[12,3,0],[10681,3,0],[10193,3,0]],"8":[[10193,3,0]],"10":[[12,3,0],[14160,3,0]],"11":[[12,3,0]],"13":[[12626,0,0]],"19":[[389015,0,1]],"24":[[105,3,0],[13,1,1]],"27":[[13,3,1],[9008,3,0],[612,3,0],[4922,3,0],[332562,3,0],[614560,2,0],[438631,3,0]],"28":[[13,2,1]],"29":[[13,2,1]],"30":[[13,2,1]],"31":[[2280,0,0],[9800,0,1],[13,0,1],[857,0,0],[8358,0,0],[501907,0,0]],"33":[[13,0,0]],"35":[[40842,0,1],[13681,0,1],[72976,0,0]],"36":[[13,4,0]],"37":[[13,5,0],[5255,5,0]],"38":[[16769,6,0],[856,6,1],[13,6,1]],"39":[[14,1,1],[530915,2,0],[530915,1,0],[530915,3,0],[858024,2,0]],"40":[[15,0,0],[15,1,0],[15,3,1]],"42":[[16,5,0]],"47":[[16,5,0]],"50":[[2731,0,0]],"64":[[49517,0,0],[399404,0,1],[614560,0,0]],"65":[[9443,0,0]],"70":[[36652,4,1],[94209,4,0],[84087,4,0]],"85":[[22,0,0],[866,0,0],[13885,0,0]],"98":[[1919,3,0],[777245,3,1]],"103":[[39781,0,0],[87492,0,0],[314365,0,0],[792307,0,0]],"108":[[1024,3,0],[120,2,0],[120,1,0],[120,3,0],[121,2,0],[122,2,1],[122,3,1],[122,1,1],[17654,2,0]],"110":[[2252,0,0],[334533,0,0],[490132,0,0]],"112":[[4518,0,0],[2567,0,1],[1259,0,0],[4517,0,0],[3902,0,0],[160588,0,1],[258480,0,0],[817758,0,0]],"116":[[4348,0,0],[205596,0,0]],"117":[[120,5,1],[122,5,1],[122,5,1],[44826,5,0]],"118":[[7863,0,1],[1934,0,0],[10876,0,0],[45269,0,0]],"120":[[581032,4,0]],"123":[[120,2,0],[121,2,0],[122,2,1]],"126":[[1024,3,0],[120,2,0],[120,3,0],[121,2,0],[122,2,1],[122,3,1],[122,5,1]],"128":[[120,3,0],[122,3,1]],"131":[[142,0,0]],"134":[[1677,0,1],[1538,0,0]],"138":[[680,1,0],[680,3,1],[16869,1,0],[16869,3,0],[68718,3,1],[466272,2,0],[466272,1,0],[466272,3,0]],"139":[[680,0,0]],"142":[[568,3,0]],"149":[[792,4,0],[2604,4,0],[820,4,1],[10219,4,0],[2567,4,1],[16869,4,0],[44826,4,1],[68718,4,0],[273248,4,0],[466272,4,0]],"151":[[278,4,0],[275,4,0],[9746,4,0],[134,4,0],[10778,4,0],[6977,4,0],[4512,4,0],[8055,4,0],[44264,4,0],[37724,4,0],[146233,4,0],[227306,4,0],[273481,4,0],[335984,4,1],[530915,4,1],[814757,4,0]],"153":[[9587,5,0],[278,5,0],[52856,5,0],[14,5,0],[4147,5,0],[12,5,0],[11774,5,0],[182,5,0],[10681,5,0],[10681,5,0],[37724,5,0],[140823,5,0],[296098,5,0],[274870,5,0],[530915,5,0]],"154":[[592,12,0],[42222,6,0],[28,6,0],[28,12,1],[251,6,0],[242,6,0],[409,6,1],[409,12,1],[2289,6,0]],"156":[[680,6,0],[16869,6,0]],"190":[[33,0,0],[33,1,1],[33,2,1],[322,2,0],[322,1,0],[70,2,1],[70,0,0],[70,1,1],[1251,2,0],[1251,1,0],[190859,2,0]],"192":[[60631,0,0],[403,0,0],[278,0,0],[70,0,1],[22954,0,0]],"193":[[475,0,0],[92283,0,0],[1051,0,1],[1632,0,0],[33,0,1]],"194":[[18774,0,0],[31651,0,0]],"201":[[38,3,1]],"202":[[492,3,0],[2757,3,0],[2757,3,0],[38,3,1]],"204":[[4584,0,0],[597,0,0],[11889,0,0],[38,0,0],[1440,0,0],[8055,0,1],[321697,0,0]],"205":[[600583,0,0]],"207":[[1999,0,0],[4566,0,0]],"222":[[38,3,1]],"223":[[1164,2,0],[1164,1,0],[194662,2,1],[194662,1,1],[194662,3,1],[281957,2,0],[281957,1,1]],"227":[[11703,0,1],[1890,0,0],[12626,0,0],[59,0,0]],"228":[[568,0,0],[37165,0,0],[12509,0,0],[590,0,0]],"240":[[935,1,0],[935,2,0],[935,3,0],[62,1,0],[62,9,1],[62,3,0],[185,1,0],[185,2,0],[185,3,0],[3175,1,0],[3175,2,0],[3175,3,0],[600,3,0]],"241":[[62,3,0]],"243":[[15421,4,0],[10784,4,1],[4176,4,0],[11121,4,1]],"244":[[679,6,0]],"270":[[1164,0,0]],"273":[[1164,3,0]],"275":[[142,4,0],[68730,4,0],[398978,4,0],[466420,4,0]],"278":[[142,5,1],[1164,5,1]],"280":[[68,3,0]],"282":[[168672,2,0],[872585,2,1]],"284":[[857,2,0]],"287":[[63,0,0],[4922,0,0],[60308,2,0],[60308,0,0],[76203,2,1],[318846,2,0],[466272,0,1],[911430,2,0]],"290":[[36811,0,0],[55347,0,1],[446791,0,0]],"293":[[20024,4,0]],"305":[[59,3,0]],"309":[[64,1,0],[64,3,1]],"322":[[1164,2,0],[314365,2,1],[281957,2,0]],"323":[[2118,1,0],[2118,2,0],[2118,3,1]],"324":[[45317,3,0],[475557,3,0]],"325":[[65,5,1]],"326":[[2118,0,1]],"335":[[4148,0,0],[340666,0,0]],"339":[[2619,3,0],[568,2,0],[453,2,1],[11499,2,0]],"348":[[642,3,1],[891,3,1]],"350":[[14295,0,0],[11184,0,0],[8272,0,0]],"351":[[15927,0,0],[28384,0,0]],"356":[[33,4,0]],"366":[[263115,3,0],[359724,2,0],[661539,2,0],[661539,1,0],[661539,3,0]],"368":[[69,0,1],[228970,0,0]],"369":[[426,8,0],[595,8,1],[9277,8,1],[33,8,0]],"372":[[68,3,0],[1934,3,1]],"374":[[68,3,0]],"375":[[9268,12,0],[5551,12,0],[1251,12,1],[3683,12,0],[190859,12,1],[363676,12,0]],"376":[[2118,2,0],[281957,2,0]],"378":[[551332,0,0]],"380":[[240,0,1],[103,0,0],[11778,0,0],[1578,0,1],[11005,0,0],[1598,0,0],[82693,0,0],[398978,2,0],[466420,0,0]],"382":[[10002,0,0]],"384":[[33,6,1],[70,6,0],[190859,6,0]],"388":[[11889,0,1]],"391":[[68,8,0],[9665,8,0],[879,8,0]],"405":[[1985,5,0],[7979,5,0],[49517,5,0],[766798,5,0]],"432":[[129670,4,0],[556984,4,0]],"433":[[69,6,0],[359724,6,1]],"448":[[226,0,1],[70,0,1]],"455":[[70,3,0],[1640,2,1],[1640,1,0],[1640,3,1],[1251,3,0]],"457":[[238,2,1],[70,2,1]],"460":[[3580,4,0]],"465":[[974576,2,0]],"468":[[71,1,0],[590,1,0],[8055,1,0]],"469":[[1934,5,1]],"470":[[71,3,0]],"471":[[205596,8,0]],"475":[[205596,8,0]],"477":[[38291,0,0],[71,0,0]],"488":[[840,1,0],[85,1,0],[601,1,0],[601,2,0],[873,2,0],[424,1,1],[424,2,1],[857,1,1],[857,2,0],[612,2,0],[612,1,0],[1251,2,0],[57212,2,0],[72976,2,0],[72976,1,0],[296098,2,0],[446354,2,0],[511809,2,0],[511809,1,0],[804095,2,0],[804095,1,0],[804095,3,0],[523607,2,0],[858024,2,0]],"489":[[601,2,0],[873,2,0],[745,2,0],[4464,2,0],[612,2,0],[4922,2,0],[57212,2,0],[72976,2,0]],"491":[[3055,5,0],[5928,5,0],[42607,5,0],[14811,5,1],[29449,5,0],[551,5,0],[84847,5,0],[84847,5,0],[42473,5,0],[5919,5,0],[578,5,1],[11,5,1],[840,5,0],[1924,5,0],[1891,5,0],[85,5,0],[601,5,1],[88451,5,0],[1892,5,0],[87,5,0],[38557,5,0],[10110,5,0],[6069,5,0],[31052,5,0],[2604,5,0],[89,5,0],[771,5,0],[771,5,0],[820,5,0],[879,5,0],[424,5,1],[10858,5,0],[11860,5,0],[11860,5,0],[819,5,0],[11831,5,0],[857,5,0],[10397,5,0],[2024,5,0],[644,5,0],[671,5,0],[640,5,0],[673,5,0],[1904,5,0],[612,5,0],[17578,5,0],[57212,5,0],[72976,5,0],[203833,5,0],[140607,5,0],[181808,5,0],[181812,5,0],[804095,5,0],[335977,5,0]],"492":[[424,4,1],[11831,4,0],[857,4,1],[2013,4,0],[57212,4,0],[72976,4,0],[511809,4,0]],"493":[[840,6,0],[85,6,1],[10110,6,0],[10998,6,0],[424,6,1],[857,6,1],[612,6,0],[72976,6,0]],"496":[[13,8,0],[19995,8,1],[57212,8,0],[72976,8,1],[804095,8,0]],"498":[[72976,7,0],[369885,7,0]],"500":[[2604,0,0],[9390,0,0],[334,0,0],[361743,2,0]],"504":[[687,1,0],[322,0,1]],"514":[[624,0,0],[26617,0,0],[14886,0,0],[829,0,0],[510,0,1],[18254,0,0],[11050,0,1],[2075,0,0],[40962,0,0],[881,0,0],[2898,0,1],[2755,0,0]],"515":[[11307,0,0],[12560,0,0],[11393,0,0],[10998,0,0],[859,0,0],[73873,0,0],[340613,0,0],[592984,0,0]],"516":[[18129,0,0],[14,0,0],[18701,0,0],[39781,0,0],[895549,0,0]],"518":[[462,2,0]],"522":[[654,0,0],[20540,0,0],[10633,0,1]],"524":[[2288,0,0],[44214,0,1],[376866,0,0]],"525":[[77,3,0],[27205,2,0],[27205,3,0],[374720,2,0],[374720,1,0],[872585,2,1],[872585,1,1],[872585,3,0]],"527":[[77,3,0]],"528":[[92311,0,0]],"529":[[549509,0,0]],"531":[[489,5,0],[607,5,0],[587,5,0],[10139,5,0]],"541":[[744,6,0],[8963,6,0]],"554":[[329865,2,0]],"555":[[10337,8,1],[290,8,0],[13,8,0],[4147,8,0],[1125,8,0],[44264,8,0],[270487,8,0],[466272,8,1],[591538,8,0]],"556":[[27205,2,0],[374720,2,0],[872585,2,1]],"557":[[9587,7,0],[39437,7,0],[2668,7,0],[1574,7,1],[11774,7,0],[1904,7,1],[13885,7,0],[10197,7,0],[12155,7,1],[58595,7,0],[224141,7,0],[259316,7,1]],"559":[[272,4,0],[1124,4,0],[155,4,0],[27205,4,1]],"563":[[77,6,0]],"564":[[80,3,0],[132344,3,0],[85350,2,0],[85350,1,0],[85350,3,0]],"568":[[80,3,0]],"569":[[2034,0,0],[80,3,0],[132344,3,0],[85350,0,0],[1299655,0,0]],"578":[[1541,1,0],[98,1,0],[855,1,0],[286217,2,0]],"580":[[85350,6,0]],"581":[[11778,2,1]],"587":[[29154,0,0]],"594":[[10013,4,0]],"595":[[9443,5,1]],"596":[[78,8,0]],"601":[[78,8,0]],"602":[[152,8,0],[78,8,0],[873,8,0],[380,8,0],[11597,8,0]],"606":[[197,7,0]],"638":[[9008,1,0],[9008,2,0],[9008,3,0],[2567,2,0]],"639":[[9008,2,0]],"647":[[1574,4,0],[1904,4,1]],"648":[[10644,3,0]],"656":[[11257,0,0]],"664":[[85,2,0],[873,2,0],[745,2,0],[4464,2,0],[4922,2,0]],"666":[[5183,4,0],[42222,4,0],[85,4,0]],"669":[[147362,8,0],[11,8,1],[1891,8,0],[85,8,1],[1892,8,0],[10110,8,0]],"670":[[601,12,1],[1892,12,0],[1892,12,0],[847,12,0],[89,12,1],[89,12,0],[1893,12,0],[10681,12,0],[10681,12,0]],"671":[[609,12,0],[11228,12,0]],"686":[[838,3,0]],"687":[[838,3,0]],"690":[[545611,0,1]],"707":[[403,0,0]],"715":[[42791,8,0],[147362,8,0],[856,8,0]],"719":[[11072,5,0],[1955,5,0]],"736":[[873,3,0]],"738":[[117,0,1]],"741":[[18197,0,0]],"769":[[9475,1,0],[9475,2,0]],"770":[[361743,2,0],[911430,2,0]],"772":[[90,3,0]],"774":[[90,3,0]],"776":[[1125,0,0]],"792":[[27094,4,0]],"793":[[4593,3,0],[5781,3,0]],"794":[[240,8,1],[24429,8,0],[28,8,0],[11393,8,0]],"795":[[3580,8,0]],"796":[[16769,8,0]],"799":[[96,5,0]],"819":[[1592,0,0],[73,0,0],[194662,0,0],[661539,0,0]],"827":[[26520,0,0]],"834":[[1939,1,0],[93,2,0],[3010,1,0]],"844":[[93,3,0]],"851":[[9427,5,1]],"852":[[1051,6,1],[28,6,0],[12102,6,0]],"853":[[10774,6,0],[16858,6,1]],"854":[[3083,0,0],[981,0,1],[1585,0,0],[11787,0,0],[93,0,0]],"855":[[32488,0,0]],"857":[[39940,0,0],[93,0,0]],"858":[[33710,5,0]],"860":[[3309,0,0]],"862":[[93,0,0],[990,0,0],[11202,0,1],[32082,0,0]],"870":[[11414,4,1],[93,4,0],[1941,4,0]],"871":[[93,6,0],[3010,6,0]],"874":[[43839,8,0],[42678,8,0],[1712,8,0],[1725,8,1],[15121,8,0],[5923,8,0],[52959,8,0],[10514,8,0],[11873,8,0]],"878":[[14030,12,1],[76002,12,0],[39282,12,0],[10730,12,0],[16214,12,0],[40160,12,0]],"879":[[12498,0,0],[12498,3,1],[10223,0,0]],"880":[[489,3,1],[68734,2,1]],"887":[[9428,3,0]],"892":[[4464,4,0]],"898":[[280,6,0]],"900":[[597,12,1],[120,12,0],[676,12,1],[121,12,0],[22,12,0],[122,12,1],[22,12,0],[254,12,1],[58,12,0],[58,12,0],[1726,12,0],[19995,12,0],[19995,12,0],[57158,12,0],[76600,12,0]],"906":[[4437,8,0],[8592,8,1]],"909":[[744,6,0],[8741,6,0]],"923":[[2321,0,0]],"929":[[98,2,1],[98,3,0]],"930":[[424,2,1],[98,2,1]],"931":[[3525,2,0],[98,2,1]],"932":[[98,3,0],[2567,3,0],[44826,3,0]],"933":[[10445,3,0],[98,3,0]],"934":[[9008,0,0],[98,0,1],[453,0,0]],"938":[[10511,0,0],[1372,0,0]],"943":[[98,4,0],[9833,4,0]],"944":[[98,8,0],[4982,8,0],[286217,8,0],[753342,8,0]],"945":[[679,8,0],[403,8,0],[98,8,0]],"946":[[98,7,1],[753342,7,0],[558449,7,0]],"947":[[380,5,0],[8587,5,1],[21539,5,0],[2898,5,0],[8741,5,0],[9837,5,0],[98,5,0],[10528,5,0],[27205,5,0],[157336,5,0],[374720,5,0],[438631,5,1]],"950":[[820,6,1],[489,6,0],[98,6,0],[855,6,1]],"955":[[219,0,0],[5038,0,1],[10197,0,0],[766798,0,0]],"982":[[11688,5,0],[11232,5,0],[2289,5,0],[373441,5,0]],"1002":[[7093,8,0]],"1004":[[925,0,0]],"1032":[[1578,1,0],[11051,1,0],[769,1,0],[769,3,0],[10436,3,0],[3131,1,0],[2567,1,0],[1422,1,1],[44826,2,0],[44826,1,0],[106646,2,0],[106646,1,0],[398978,2,0],[398978,1,0],[466420,2,0],[466420,1,0]],"1035":[[458737,3,0]],"1037":[[10337,0,0]],"1038":[[103,0,0],[10868,0,1],[274,0,1],[1945,0,0],[895549,0,0]],"1044":[[1578,4,0],[5503,4,0]],"1045":[[29451,5,1],[15,5,0],[43471,5,0],[4780,5,0],[103,5,0]],"1047":[[9549,6,1]],"1051":[[1162,7,0]],"1052":[[891,12,1],[20416,12,0],[9576,12,0],[526,12,0],[10015,12,0],[941,12,0],[24679,12,1],[33,12,0]],"1058":[[105,3,0]],"1060":[[856,4,0]],"1073":[[86837,2,0]],"1093":[[2323,2,0]],"1095":[[824,4,0]],"1096":[[152,8,0]],"1099":[[562,6,0]],"1114":[[44115,6,0]],"1121":[[1900,0,1],[470,0,0],[1054867,0,0]],"1126":[[110,1,0],[110,3,0]],"1128":[[8996,3,0]],"1129":[[855,4,0]],"1132":[[110,3,0]],"1137":[[409,0,1],[392,0,0]],"1146":[[80,3,0],[132344,3,0]],"1151":[[968,2,0]],"1152":[[11327,3,1],[792,1,1],[792,3,0],[6106,3,0],[2604,1,1],[2604,2,0],[2604,3,0],[820,1,0],[820,2,0],[820,3,0],[10858,3,0]],"1153":[[829,4,0]],"1154":[[11327,5,1],[535,5,1],[744,5,1]],"1155":[[746,8,1],[11597,8,0]],"1158":[[238,0,0],[9040,0,0],[240,0,0],[968,0,0],[17443,0,0],[8592,0,0],[9475,0,1],[9504,0,0],[398978,0,0]],"1160":[[859,0,0],[10875,0,0],[66599,0,0]],"1161":[[11873,0,0]],"1162":[[12235,0,0]],"1164":[[279,0,1]],"1204":[[10860,0,0],[114,0,0],[462,0,1],[152737,0,0]],"1208":[[14675,0,0]],"1213":[[10333,5,0],[5503,5,0],[6280,5,0],[7300,5,0],[8874,5,0],[6947,5,0],[4566,5,0],[13813,5,0],[581032,5,0]],"1222":[[16561,8,0],[61280,8,0],[26686,8,0],[4437,8,0],[15592,8,0]],"1223":[[275,1,0],[275,6,0],[275,3,1],[134,3,0],[6977,2,1],[6977,1,1],[6977,3,1],[6977,6,0],[12573,2,0],[12573,3,0],[44264,2,0],[44264,1,0],[44264,3,0],[296098,3,0],[537996,3,0]],"1224":[[275,6,0],[275,2,0],[275,3,1],[134,3,0],[6977,2,1],[6977,1,1],[6977,3,1],[6977,6,0],[12573,2,0],[12573,3,0],[44264,2,0],[44264,1,0],[44264,3,0],[296098,3,0],[537996,3,0]],"1225":[[258480,5,0],[359940,5,0],[674324,5,0]],"1226":[[2668,8,1],[11774,8,0],[58,8,0]],"1229":[[25188,0,0],[8348,0,0],[9663,0,0],[6521,0,0],[25196,0,1],[44264,0,0],[338766,0,0]],"1231":[[4995,0,0],[20024,0,0],[10712,0,0],[590,0,0],[284293,0,1]],"1233":[[398,0,1],[6538,0,0],[14359,0,0],[68722,0,0]],"1243":[[703,0,0],[703,1,1],[703,3,1],[15867,1,0],[15867,3,0],[696,3,0],[12762,1,0],[12762,3,0],[10849,3,0],[5143,1,0],[5143,3,1],[30890,3,0],[11562,1,0],[11562,3,0],[8217,3,0],[28384,3,0],[11382,1,0],[11382,3,0],[11448,3,0],[2639,3,0],[116,3,0],[59436,1,0],[59436,3,1],[160588,3,0]],"1245":[[492188,0,0],[515001,0,0]],"1251":[[4518,4,0]],"1255":[[24226,3,0],[586,3,0]],"1258":[[10410,4,0]],"1259":[[16642,5,0],[11416,5,0],[117,5,0],[10337,5,0],[10867,5,0],[273248,5,1]],"1260":[[117,8,0]],"1261":[[17984,8,0],[433,8,0],[12335,8,0],[42453,8,0],[117,8,0]],"1265":[[59436,2,0]],"1268":[[59436,2,0]],"1269":[[581,0,0],[581,1,1],[581,2,1]],"1271":[[242,0,0]],"1276":[[1550,0,0]],"1283":[[45609,0,0],[45269,0,0]],"1297":[[578,2,0],[24226,2,0],[403,2,1]],"1301":[[32054,4,0],[17993,4,0],[293,4,1]],"1304":[[14506,7,0],[10436,7,1],[118,7,0]],"1310":[[510,2,1],[279,2,1],[409,2,1]],"1313":[[120,4,1]],"1314":[[120,8,0],[121,8,0],[122,8,1],[254,8,0],[600583,8,0]],"1315":[[120,6,0],[324786,6,1]],"1320":[[121,8,0],[122,8,1]],"1322":[[120,7,0],[122,7,1],[616,7,0]],"1323":[[120,7,0],[120,9,1],[120,10,1],[122,7,1],[122,10,1],[254,9,1]],"1327":[[3033,0,0],[120,0,0]],"1351":[[146,2,0]],"1360":[[146,5,1],[146,5,0]],"1370":[[510,0,0]],"1373":[[120,8,0],[121,8,0],[122,8,1],[254,8,0],[49051,8,0]],"1376":[[121,6,0]],"1390":[[122,6,1]],"1461":[[231,0,1],[3291,1,0],[3291,3,0],[4566,0,0],[22947,0,0],[65057,0,0],[10316,3,0],[68734,2,1]],"1466":[[16363,0,0],[22998,0,0]],"1483":[[2289,5,0],[25196,5,1]],"1487":[[11004,5,1]],"1499":[[36652,6,0]],"1528":[[783,5,0],[12506,5,0],[12506,5,0],[859,5,0],[177,5,0]],"1531":[[11165,6,0],[42232,6,0],[606,6,0]],"1532":[[153,0,0]],"1546":[[43898,3,0],[13528,3,0]],"1551":[[9746,5,0],[590,5,0],[1259,5,0]],"1570":[[12405,4,1]],"1579":[[25196,0,0],[554230,3,0]],"1581":[[581,0,0],[41768,0,0]],"1587":[[419430,2,0],[487558,2,0]],"1614":[[146,1,0],[146,2,0],[142,1,1],[87827,2,0],[87827,1,1]],"1617":[[146,5,0],[146,3,0],[142,2,0]],"1618":[[146,3,0]],"1620":[[545611,0,1]],"1633":[[146,4,1]],"1635":[[146,6,0],[87827,6,0]],"1638":[[3131,12,0],[44826,12,1],[87827,12,0]],"1639":[[145,0,0],[46992,0,0]],"1640":[[1124566,0,0]],"1650":[[147,3,0],[1675,1,0],[1675,3,0]],"1652":[[147,3,0]],"1666":[[24134,0,1],[29005,0,0],[26941,0,0],[1919,0,0]],"1705":[[808,3,0]],"1706":[[808,3,0]],"1718":[[8818,8,0]],"1721":[[19995,6,0]],"1729":[[679,5,0],[4978,5,0],[2323,5,0],[568,5,0],[197,5,0],[597,5,1],[597,5,1],[453,5,0],[11093,5,0],[19995,5,0]],"1732":[[403,6,0]],"1733":[[10333,0,0],[31662,0,0],[59440,0,0]],"1734":[[13370,5,0]],"1744":[[15,6,0],[28577,1,0],[1725,1,1],[1725,2,1],[15121,1,1],[15121,2,1],[5923,2,0]],"1758":[[990,4,1]],"1760":[[35806,5,0],[33364,5,0],[5923,5,0],[871,5,0],[11202,5,0],[5924,5,0],[829,5,0],[14815,5,0],[794,5,1],[794,5,0],[16241,5,0],[152,5,0],[609,5,0],[12503,5,0],[5693,5,0],[402,5,0],[2118,5,0],[10674,5,0]],"1761":[[95358,5,0],[16081,5,0]],"1762":[[18978,4,0],[10730,4,0]],"1763":[[152,8,0]],"1765":[[152,8,0],[11050,8,0]],"1769":[[153,2,0],[153,3,1],[153,1,0]],"1776":[[11202,3,1],[238,1,0],[238,3,1],[838,2,0],[240,1,1],[240,2,1],[592,2,0],[592,3,0],[240,3,1],[28,1,0],[28,2,0],[28,3,0],[242,1,0],[242,2,0]],"1777":[[1999,2,0],[153,2,0]],"1783":[[152601,8,0]],"1788":[[29578,3,0]],"1802":[[152,8,0]],"1805":[[142,2,0],[142,3,1]],"1807":[[25188,3,0],[142,3,1]],"1808":[[10403,6,0]],"1809":[[7345,6,0],[97630,6,0]],"1810":[[142,0,0],[155,0,1]],"1811":[[14886,0,0]],"1812":[[142,0,0],[46705,0,0],[75900,0,0],[334541,0,0],[804095,0,0]],"1813":[[14976,0,0],[82695,0,1]],"1818":[[42489,0,0]],"1824":[[11050,8,0]],"1884":[[1412,3,0],[1900,1,1],[462,1,0]],"1891":[[1900,6,1],[1164,6,0],[281957,6,0],[911430,6,0]],"1892":[[489,0,0],[489,3,1],[22954,0,0],[286217,0,0],[334541,2,0]],"1893":[[4512,0,0],[334541,0,1]],"1896":[[205,0,0]],"1902":[[5143,0,1],[1552,0,0],[11382,0,1]],"1903":[[31918,0,0],[22176,0,0],[773,0,1],[68734,0,0]],"1918":[[1366,6,1]],"1920":[[10436,0,0],[9587,0,0]],"1922":[[1574,0,1]],"1927":[[12614,3,0]],"1931":[[164,3,0]],"1932":[[804,0,1],[6620,0,0],[27029,0,0],[164,0,0],[11206,0,0]],"1934":[[24748,0,1],[118872,0,0]],"1936":[[42731,0,1]],"1937":[[32610,0,0],[48993,0,0],[191227,0,0],[17264,0,0]],"1938":[[17729,5,0],[164,5,1],[52841,5,0],[164,5,1],[32488,5,1],[4808,5,0],[101226,5,0],[936,5,0],[11575,5,0],[1863,5,0],[42586,5,0],[42586,5,0],[40083,5,0],[12268,5,0],[9051,5,0],[9051,5,0],[12614,5,1],[52961,5,0]],"1939":[[42791,4,0],[11123,4,0]],"1940":[[25918,4,0],[104394,4,0],[804,4,0],[27029,4,0],[20139,4,0]],"1951":[[451,0,0]],"1963":[[5618,3,0]],"1979":[[629,0,1],[14,0,1]],"1981":[[115332,0,0]],"1994":[[1632,2,0]],"2000":[[102384,1,1],[143,1,1],[42814,1,0]],"2003":[[143,3,0]],"2004":[[143,3,0]],"2005":[[83989,4,0],[143,4,0],[289,4,0]],"2007":[[62000,0,0]],"2027":[[3175,5,1],[42232,5,1],[115332,5,0],[168,5,0]],"2032":[[37774,8,0]],"2033":[[10998,6,0]],"2034":[[12405,1,1],[44115,2,0],[44115,3,0]],"2036":[[264660,3,0]],"2037":[[872585,0,1]],"2038":[[376867,0,0]],"2039":[[674324,0,0]],"2048":[[24153,0,0]],"2090":[[25918,0,0],[32499,0,0],[29592,0,0]],"2091":[[3111,0,0],[42719,0,0],[24226,0,0]],"2092":[[68440,0,1]],"2106":[[433,2,0]],"2107":[[408,5,0],[10895,5,1],[22779,5,0],[14906,5,0],[15947,5,0],[13850,5,0],[11224,5,0],[162139,5,0]],"2108":[[288,6,1],[173,6,0]],"2113":[[3170,12,0],[14906,12,0],[15947,12,0],[11224,12,0]],"2117":[[19186,12,0],[103709,12,0],[433,12,0]],"2118":[[10671,8,0],[7227,8,0]],"2152":[[14,3,1]],"2157":[[801,0,0],[207,0,0],[177,0,0],[489,0,1]],"2163":[[177,3,0]],"2167":[[177,0,1]],"2176":[[820,0,0],[5503,0,1],[6973,0,0],[72976,0,0]],"2178":[[1523,0,1]],"2199":[[1389,3,0],[263115,3,0]],"2201":[[11174,0,0],[64685,0,0]],"2206":[[9684,0,0],[10511,0,0]],"2211":[[424,2,1]],"2212":[[860,3,0],[11005,2,0]],"2216":[[280,12,1],[2924,12,0],[280,12,1],[2924,12,0],[329,12,1],[329,12,1],[597,12,1],[857,12,1],[857,12,1],[1893,12,0],[585,12,0],[180,12,0],[12,12,0],[57212,12,0],[57212,12,0],[72976,12,0],[296098,12,0],[419704,12,0],[511809,12,0]],"2226":[[28145,1,0],[9576,1,0],[9576,2,0],[606,1,1],[606,2,1],[4566,2,0],[8055,2,0]],"2227":[[824,0,0],[590,0,1],[27585,0,0],[334543,0,0],[517088,0,0]],"2228":[[687,0,0],[9684,0,0],[10950,0,0],[322,0,1],[10139,0,1],[1054867,0,1]],"2229":[[492,0,0],[398,0,0]],"2231":[[680,0,0]],"2232":[[194662,0,0]],"2236":[[4518,2,0],[4347,2,0],[82695,2,0],[266856,2,0],[399404,2,0],[933260,2,0]],"2238":[[4518,2,0],[4347,2,0],[11499,2,0],[82695,2,0],[266856,2,0],[399404,2,0],[933260,2,0]],"2239":[[409,1,1],[409,3,0],[1213,3,0],[8055,2,0]],"2240":[[8818,4,0],[685691,4,0],[1317288,4,0]],"2241":[[9576,6,0],[606,6,0],[10875,6,0]],"2260":[[11005,3,0],[424,3,1],[3131,3,0],[60308,3,0],[398978,3,0]],"2282":[[783,0,1],[10337,0,0],[11826,0,0],[11093,0,0]],"2283":[[7980,0,0]],"2286":[[3175,4,1]],"2287":[[510,4,0]],"2289":[[15347,5,1],[15347,5,1],[18988,5,1],[46067,5,0],[606,5,1],[581,5,1],[10435,5,0]],"2295":[[12163,0,0]],"2296":[[2288,0,0]],"2307":[[804,4,0]],"2314":[[15375,0,0],[248,0,0]],"2366":[[14506,8,0],[10264,8,0],[10436,8,0],[628,8,0],[9746,8,0],[9746,7,0],[3131,8,0],[2567,8,1],[13885,8,1],[44826,8,1]],"2395":[[873,0,0],[251,0,1]],"2419":[[194,3,0]],"2420":[[194,3,0]],"2423":[[194,4,0],[2841,4,0],[767,4,0],[86829,4,0],[399404,4,0],[591538,4,0]],"2428":[[83990,1,0],[51759,1,0],[18727,1,0]],"2430":[[173749,3,0],[43898,3,0]],"2433":[[43888,0,0]],"2440":[[760099,0,0]],"2446":[[911430,2,0]],"2453":[[38772,0,1]],"2460":[[197,3,0]],"2461":[[197,1,1],[197,2,1],[324786,1,0]],"2481":[[10243,0,0]],"2483":[[4476,4,1],[197,4,1],[8741,4,0]],"2484":[[9665,6,0],[197,6,0],[1372,6,0]],"2486":[[6114,8,0],[857,8,0]],"2487":[[197,2,1]],"2488":[[197,2,1]],"2491":[[13562,0,0]],"2493":[[69605,0,0]],"2498":[[1859,3,0]],"2500":[[3592,5,0],[43799,5,0],[198,5,0],[218093,5,0]],"2505":[[9598,0,0]],"2523":[[1924,6,0],[10130,6,0]],"2524":[[281957,0,0]],"2530":[[10110,7,0],[652,7,0]],"2545":[[680,2,0],[489,2,0],[16869,2,0]],"2551":[[838,6,0],[11,6,1]],"2589":[[7984,3,0],[205,3,0]],"2590":[[205,3,0]],"2596":[[10995,4,0]],"2598":[[205,0,0]],"2621":[[2604,2,0],[820,2,0]],"2626":[[31174,8,0]],"2636":[[223,1,0],[13321,1,0],[4174,1,0],[567,1,0],[539,1,0]],"2637":[[6620,3,0],[213,3,0],[1725,3,0],[396,2,0],[396,3,0],[14030,2,0]],"2638":[[43795,0,0],[52362,0,0]],"2639":[[654,0,1]],"2641":[[28176,0,0],[11562,0,0],[522,0,1]],"2654":[[845,4,0],[567,4,0],[381,4,1],[33364,4,0]],"2655":[[213,6,0]],"2657":[[213,8,0],[147357,8,0],[14811,8,0],[12584,8,0]],"2662":[[43130,1,0],[3078,1,1],[24807,1,1],[34106,1,1],[3083,1,0],[1585,1,0]],"2663":[[16347,2,0],[11113,2,1]],"2665":[[67880,3,0],[289,3,1],[107774,3,0],[31944,3,0]],"2666":[[289,3,1]],"2667":[[11787,0,1]],"2669":[[43806,0,0]],"2690":[[9281,1,0],[207,1,0],[12157,3,0],[37165,1,0],[8619,2,0],[8619,1,0]],"2691":[[207,3,1]],"2702":[[9281,4,0],[380,4,0],[409,4,1],[2289,4,0],[76341,4,0]],"2704":[[947,5,1],[43001,5,0],[907,5,1],[33638,5,0],[26842,5,0],[15927,5,1],[9281,5,0],[10130,5,0],[251,5,0]],"2706":[[207,2,0]],"2707":[[207,2,0]],"2708":[[207,2,0]],"2709":[[8619,7,0]],"2710":[[597,1,1],[597,6,1],[597,2,1],[19995,2,0],[19995,1,0],[19995,6,0],[76600,2,0]],"2723":[[280,4,0]],"2746":[[33667,1,1],[702,1,0],[654,1,1],[220,1,0],[47249,1,0],[47249,2,0],[47249,3,0]],"2747":[[13321,3,0],[114077,3,0],[1810,3,0]],"2748":[[220,3,0],[40885,3,0]],"2749":[[220,0,0],[1712,0,0]],"2750":[[93775,0,0]],"2752":[[220,0,1]],"2753":[[12501,0,1]],"2760":[[62000,4,0],[76344,4,0],[15121,4,0]],"2761":[[289,6,0],[215689,6,0]],"2763":[[3084,8,0],[14710,8,0],[43516,8,1],[67967,8,0],[18050,8,0]],"2764":[[3111,8,0],[16347,8,0]],"2765":[[221,3,0]],"2766":[[62000,6,0]],"2768":[[217948,3,0],[42635,3,0]],"2769":[[221,0,0],[28569,0,0],[39495,0,0]],"2770":[[221,0,0],[1941,0,0]],"2773":[[16347,6,0],[13671,6,0],[11113,6,0]],"2774":[[1976,4,0],[770,4,1],[43807,4,0],[3309,4,0],[32563,4,0],[10242,4,0],[38805,4,0]],"2778":[[624,3,0],[5693,0,0]],"2787":[[138990,0,0]],"2838":[[226,0,0]],"2862":[[666277,2,0]],"2870":[[240,2,1],[28,2,0]],"2871":[[240,2,1],[28,2,0]],"2872":[[240,5,1],[242,5,0]],"2875":[[240,8,1],[24429,8,0],[28,8,0],[28176,8,0],[242,8,0]],"2876":[[1640,0,0]],"2882":[[2251,0,0]],"2887":[[41291,5,0]],"2888":[[8489,0,0],[1402,0,0],[614917,2,0],[614917,0,1]],"2889":[[28,12,1]],"2891":[[42641,1,0],[875,1,0]],"2895":[[52679,0,1]],"2896":[[42641,0,0]],"2916":[[180004,5,0],[23159,5,0],[52278,5,0],[33743,5,0]],"2920":[[30295,6,0]],"2926":[[120481,0,0],[37257,0,0]],"2940":[[121010,4,0]],"2945":[[1900,3,1],[231,3,0]],"2946":[[4566,2,0]],"2948":[[11450,2,0]],"2949":[[1165,5,0],[4922,5,0],[10315,5,0],[45269,5,0],[68734,5,0],[205220,5,0],[120467,5,1],[205596,5,0],[399055,5,1],[399174,5,0],[331482,5,0],[1062722,5,0]],"2950":[[3291,4,0],[7345,4,1]],"2954":[[1056360,0,0]],"2955":[[2757,0,1]],"2958":[[39503,0,0]],"2963":[[451,0,1],[2757,0,0]],"2975":[[15765,0,0]],"2988":[[2148,6,0],[242,6,0]],"2989":[[11873,3,0]],"2997":[[590,2,0],[6977,2,1],[37799,2,0],[44264,2,0],[64685,2,0],[109424,2,0],[120467,2,0],[393457,2,0],[391713,2,0]],"3019":[[2039,0,1]],"3026":[[881,2,0]],"3028":[[235,3,0]],"3029":[[235,3,0]],"3030":[[881,2,0]],"3032":[[881,6,0]],"3037":[[14741,0,1],[2054,0,0]],"3050":[[824,6,0]],"3051":[[745,0,0]],"3052":[[46992,0,0]],"3056":[[746,2,1]],"3063":[[4566,0,1]],"3078":[[746,5,1],[545611,5,0]],"3083":[[238,3,1],[240,3,1]],"3084":[[702,0,0],[1810,0,0],[18019,0,0],[654,0,1],[40885,0,0],[238,0,1],[1643,0,0],[32075,0,0]],"3085":[[238,0,0]],"3086":[[42593,0,0]],"3087":[[238,0,0],[28,0,0],[21887,0,0],[42121,0,1],[2895,0,0],[9422,0,0],[205587,0,0]],"3092":[[703,0,1],[18254,0,0],[9819,0,0],[6964,0,0]],"3094":[[240,0,0],[1366,0,0]],"3097":[[11030,4,0],[242,4,0]],"3098":[[238,5,0],[240,5,1]],"3099":[[84050,6,0],[15121,6,1],[5923,6,0],[14030,6,0],[238,6,0],[9277,6,1],[61280,6,0]],"3100":[[238,6,0],[11778,6,1],[2623,6,0]],"3103":[[238,12,0],[829,12,0],[792,12,1]],"3104":[[1051,12,0],[238,12,0],[9552,12,1],[3537,12,0],[279,12,1],[1816,12,0],[274,12,0],[409,12,1]],"3105":[[76002,12,0],[21711,12,0],[238,12,0],[11293,12,0],[42470,12,0],[3034,12,0],[39282,12,0],[11778,12,1],[16769,12,0],[11816,12,0],[38557,12,0]],"3113":[[1417,4,1]],"3129":[[11780,0,0]],"3131":[[519010,0,0]],"3136":[[1360,0,0]],"3141":[[10377,0,1],[1999,0,0],[12163,0,0]],"3142":[[9062,0,0]],"3146":[[1859,3,0],[29884,3,0],[51395,3,0],[996,1,0],[996,3,0],[28580,1,1],[28580,3,1],[61650,3,0],[599,1,0],[599,3,1],[25364,3,0],[632,1,0],[6620,1,0],[6620,3,0],[37257,1,0],[239,1,0],[239,3,0],[284,1,1],[284,2,1],[284,3,1],[1888,3,0]],"3147":[[239,3,0],[284,3,1],[1888,3,0]],"3148":[[173746,4,0],[22649,4,1],[131770,4,0],[94241,4,0],[150778,4,0],[16373,4,0],[22292,4,0],[61650,4,0],[19171,4,0],[6620,4,0],[28296,4,0],[43136,4,0],[239,4,0],[39219,4,0],[18647,4,0],[11897,4,0],[26520,4,0],[55106,4,0]],"3150":[[11414,0,0]],"3151":[[37853,0,1],[239,0,0],[284,0,0],[32488,0,0],[38714,0,1],[988,0,0],[130917,0,0],[15600,0,0]],"3159":[[60216,6,0],[28580,6,0],[599,6,0]],"3171":[[240,0,0]],"3172":[[240,0,0]],"3175":[[28,6,0],[11050,6,0],[12626,6,0],[2898,6,0]],"3177":[[28,12,1],[9549,12,1],[279,12,1],[409,12,1]],"3178":[[28,12,1]],"3186":[[37799,5,1],[508442,5,1],[614560,5,0]],"3190":[[318846,6,0],[429197,6,0],[646380,6,0]],"3196":[[1598,0,0]],"3223":[[10435,0,0],[7446,0,0],[872585,0,1]],"3224":[[18129,1,0],[1165,1,0]],"3225":[[24684,3,0],[167073,3,0]],"3234":[[3525,0,0],[10806,0,0]],"3238":[[3109,2,0]],"3249":[[28288,5,0],[46910,5,0],[43896,5,1],[151848,5,0],[1976,5,0],[27972,5,0],[770,5,0],[17801,5,0],[16442,5,0],[32847,5,1],[289,5,0],[42401,5,1],[120747,5,0],[43491,5,0],[43485,5,0],[41465,5,0],[217153,5,0],[62000,5,0],[35896,5,0],[32563,5,0],[49616,5,0],[216925,5,0],[10178,5,0],[51426,5,0]],"3252":[[188125,9,0],[99674,9,0],[62749,9,0],[96366,9,0]],"3255":[[28288,8,0],[3080,8,0],[66473,8,0],[162110,8,0],[43503,8,0],[17984,8,0],[433,8,0]],"3258":[[14030,12,1],[11165,12,0]],"3274":[[28,6,0],[9549,6,1],[242,6,0]],"3284":[[9800,5,1],[687,5,0]],"3285":[[4347,4,0],[96724,4,0]],"3288":[[245,3,0]],"3289":[[245,3,0]],"3290":[[245,3,0]],"3293":[[1985,0,1],[375262,0,0]],"3305":[[398978,2,0]],"3350":[[129193,5,0]],"3351":[[85640,4,0]],"3356":[[42538,4,0],[171341,4,0],[171343,4,0],[42614,4,0],[223,4,1],[4174,4,0],[97735,4,0],[29993,4,0]],"3357":[[770,9,0],[223,9,0],[19140,9,0],[42401,9,0],[4174,9,0]],"3358":[[43867,8,0],[30977,8,0],[770,8,1],[223,8,0],[1939,8,0],[17645,8,0],[43471,8,1],[217155,8,0],[120481,8,0],[705,8,0],[54139,8,0],[28434,8,0],[42567,8,0],[29577,8,0],[94529,8,0],[1810,8,0],[4460,8,0],[89158,8,0],[16535,8,0],[29912,8,1],[43333,8,0],[33218,8,0],[53879,8,0],[94257,8,0],[16520,8,1],[98508,8,0],[2576,8,1],[11571,8,0],[3010,8,0]],"3359":[[3084,0,0],[223,0,0],[22638,0,0],[23383,0,1],[23383,1,0],[43323,0,0],[18929,0,0],[44006,0,0],[993,0,0],[10518,0,0],[16241,0,0]],"3360":[[223,0,0],[11462,0,1],[85677,0,0]],"3361":[[705,0,1]],"3362":[[223,0,0]],"3366":[[32847,0,0],[43516,0,0],[11113,0,0]],"3373":[[770,9,0],[223,9,0],[42401,9,0],[34127,9,1]],"3375":[[218304,5,0],[218294,5,0],[40719,5,0],[112492,5,0],[22994,5,0],[218090,5,0],[16618,5,0],[16085,5,0],[252,5,0],[42476,5,0]],"3380":[[43905,0,0],[52863,0,1],[1976,0,1],[27972,0,0],[17801,0,0],[43802,0,0],[32847,0,0],[43307,0,0],[705,0,0],[85783,0,0],[10242,0,0]],"3382":[[43236,0,0]],"3383":[[77250,0,0],[995,0,1]],"3386":[[223,3,0],[887,3,1]],"3388":[[11050,1,1],[11050,2,1],[11050,3,1],[12626,2,0],[12626,3,0],[9390,2,0],[2898,2,0],[2898,3,0]],"3391":[[10013,0,0]],"3392":[[510,2,1],[10673,0,1]],"3393":[[9444,5,0]],"3394":[[510,6,0]],"3416":[[933260,0,0]],"3427":[[251,2,0]],"3431":[[251,3,1]],"3448":[[17661,5,1],[44323,5,0],[32430,5,0],[43326,5,0],[133792,5,1],[38724,5,0],[33725,5,1],[104602,5,0],[248,5,0],[74088,5,1],[17696,5,0],[73348,5,0],[32489,5,0],[52959,5,0]],"3449":[[39519,6,0],[916,6,1],[46059,6,0],[56150,6,0]],"3454":[[22522,4,0]],"3460":[[30197,0,0],[3034,3,0]],"3461":[[118872,0,1]],"3488":[[43739,8,0]],"3489":[[470,0,0],[80278,0,0]],"3490":[[423,0,1],[549509,0,1]],"3503":[[57158,12,0],[122917,12,0]],"3506":[[17654,2,0]],"3535":[[22522,5,0],[42470,5,0],[42222,5,0],[20813,5,1],[24735,5,0]],"3556":[[805,3,0],[829,1,0],[11121,1,0],[423,2,0],[423,1,1]],"3558":[[42122,3,0],[423,3,1],[2013,3,0]],"3559":[[423,2,0]],"3560":[[423,2,0]],"3561":[[423,4,0]],"3562":[[3573,5,1],[1715,5,0],[392,5,0]],"3563":[[424,8,1]],"3564":[[423,6,0]],"3569":[[16642,4,1],[12102,4,0],[5689,4,0],[15764,4,0]],"3571":[[9289,9,1]],"3573":[[4034,3,0]],"3583":[[1675,3,0]],"3599":[[25670,3,0]],"3609":[[84090,0,0],[42852,0,1]],"3616":[[16081,5,0],[16081,5,1],[42607,5,0],[13765,5,0],[13765,5,0],[252,5,0],[12614,5,1],[52961,5,0],[771,5,0],[879,5,0]],"3632":[[26516,3,0],[261,1,0],[261,3,0],[22013,3,1],[22383,1,0],[22383,3,0],[18900,1,0],[18900,3,0]],"3633":[[261,2,0]],"3634":[[702,3,0],[40478,3,0]],"3635":[[65488,0,0],[261,0,0],[14698,0,0],[23724,0,1],[396,0,1]],"3636":[[261,0,0],[990,0,0],[24748,0,0],[903,0,0],[42635,2,0],[19429,0,0],[24226,0,0],[11873,0,1],[11593,0,0],[4147,0,0]],"3637":[[42812,4,0],[20482,4,1],[261,4,0],[11897,4,0]],"3638":[[2897,3,1],[261,3,0],[38805,3,0],[28145,3,0]],"3642":[[14906,5,0],[14906,5,0],[15947,5,0],[13850,5,0]],"3643":[[26516,6,0],[982,6,0],[5925,6,0]],"3646":[[18283,12,0],[40633,12,0],[830,9,0],[43232,12,0]],"3647":[[98328,7,0],[32499,7,1],[185197,7,0],[52365,7,0],[43336,7,0],[28575,7,1],[43318,7,0],[193562,7,0],[1789,7,0],[207681,7,0]],"3648":[[26516,8,0],[17281,8,1],[213,8,0],[46623,8,0],[43007,8,0],[11085,8,0],[28367,8,0],[138990,8,0],[11897,8,0],[42791,8,0],[42797,8,0],[33364,8,0],[207681,8,0]],"3649":[[15919,8,0],[39940,8,1],[40885,8,1]],"3657":[[337401,7,0]],"3658":[[5143,2,0]],"3661":[[9459,6,0],[1578,6,1],[769,6,0],[3131,6,0],[2567,6,1],[1422,6,1],[44826,6,0],[398978,6,0],[466420,6,0]],"3672":[[15927,0,1]],"3683":[[82695,7,0],[306819,7,0]],"3718":[[497,2,0]],"3721":[[33,8,0]],"3753":[[37550,0,0]],"3769":[[12626,4,0],[10875,4,0],[3131,4,0]],"3771":[[10784,8,1]],"3778":[[907,2,0]],"3785":[[19171,0,0],[3110,0,0],[1406,0,1]],"3807":[[268,8,1]],"3810":[[5001,0,0],[6977,0,1],[45958,0,0],[517088,0,0]],"3892":[[45240,5,0],[23627,5,0],[80720,5,0],[25862,5,0],[43787,5,0],[108220,5,0],[43515,5,0],[43500,5,0],[28907,5,1],[27629,5,1],[33218,5,0],[39219,5,0],[164,5,1],[32488,5,1],[4808,5,0],[11575,5,0],[42586,5,0],[42586,5,0],[76002,5,0]],"3894":[[45317,0,1],[168672,0,0],[318846,0,0],[429197,0,0]],"3895":[[15598,0,0],[993,0,0],[38291,0,0],[5143,0,1],[1715,0,1],[8198,0,0]],"3896":[[424,0,0]],"3898":[[10784,6,1]],"3899":[[616,0,0]],"3904":[[8619,6,0],[155,6,0],[374720,6,1]],"3905":[[275,0,0]],"3910":[[1632,0,0],[275,0,1],[786,0,0],[9701,0,0],[359940,0,1],[581734,2,1],[581734,0,1],[777245,2,0]],"3926":[[5769,0,0],[4176,0,0],[42122,0,0],[41089,0,0],[462,0,0]],"3945":[[111315,8,0],[151935,8,0]],"3960":[[11257,4,0],[8293,4,0]],"3974":[[510,1,1],[279,1,1],[1630,1,0]],"3975":[[37258,3,0],[279,3,1]],"3985":[[280,6,0],[597,6,1]],"3987":[[280,6,0],[597,6,1]],"3990":[[174,10,0]],"3992":[[280,12,1],[13,12,0]],"3993":[[848,9,0],[601,9,1],[87,9,1],[11904,9,0],[2614,9,1],[847,9,0],[2756,9,1],[280,9,1],[329,9,1],[330,9,0],[1893,9,0],[644,9,0],[74,9,0]],"3995":[[280,10,1]],"3996":[[280,12,1],[13,12,0],[597,12,1],[686,12,0],[1893,12,0],[8358,12,0],[5255,12,0],[57212,12,0],[419704,12,0]],"3999":[[279,0,0]],"4008":[[25566,4,0],[279,4,0]],"4009":[[279,6,0]],"4011":[[279,6,0]],"4027":[[278,3,0],[497,2,0],[497,3,0]],"4028":[[278,2,0]],"4032":[[19101,8,0],[11000,8,0],[607,8,0],[11774,8,0],[58,8,0]],"4037":[[287,3,0]],"4038":[[23954,0,0],[1541,0,0],[2007,0,0],[10731,0,0],[687,0,1]],"4058":[[28176,8,0]],"4065":[[41131,1,0],[288,1,0],[11426,1,1],[27029,1,0],[43047,1,0],[43047,2,0],[874,1,1],[874,2,1],[42222,1,0]],"4066":[[25918,3,0],[1882,3,0],[288,3,0],[826,3,1],[10911,2,0],[10911,3,0],[66775,3,0]],"4068":[[24807,0,0],[16442,0,1],[19140,0,0],[27854,0,0],[288,0,1]],"4069":[[42328,0,0]],"4070":[[25009,0,0],[2438,0,1]],"4081":[[288,2,0],[10178,2,0],[11414,1,0],[11414,2,0],[821,1,0],[821,2,0],[30080,2,0],[1879,1,0],[1879,2,0]],"4082":[[3083,5,0],[43800,5,0],[56146,5,0],[151386,5,0],[25918,5,0],[288,5,1],[288,5,1],[17761,5,0],[17761,5,1],[43258,5,0],[1712,5,0],[93528,5,0],[11331,5,1],[18447,5,0],[11209,5,0],[11209,5,0],[93427,5,0],[10911,5,0],[27759,5,0],[27759,5,0],[17277,5,0],[150102,5,0]],"4083":[[977,4,1]],"4085":[[23159,8,0],[90984,8,0],[821,8,0]],"4090":[[38724,0,0],[284,0,0],[2690,0,0],[61280,0,0],[11050,0,1]],"4094":[[284,0,0]],"4100":[[25209,5,1],[17820,5,0],[29376,5,0],[16563,5,1],[13936,5,1]],"4101":[[1939,4,1],[120481,4,0],[94529,4,0],[15919,4,0],[216859,4,0],[284,4,0],[11897,4,0],[2690,4,0],[1888,4,0]],"4102":[[43802,6,0],[19140,6,1],[887,6,1],[37257,6,0],[284,6,1]],"4103":[[284,8,1],[983,8,0]],"4104":[[80086,8,0],[239,8,0],[284,8,1],[20139,8,0],[23518,8,0],[1888,8,0],[147357,8,0]],"4109":[[16905,1,0],[67880,1,0],[13696,1,0],[3087,1,0],[289,1,1]],"4110":[[289,0,0],[488,0,1],[10178,0,0]],"4111":[[27854,0,0],[13528,0,1],[32430,0,0],[43443,0,0],[38171,0,1],[4176,0,1],[12761,0,0]],"4113":[[3083,0,0],[289,0,0],[43307,0,0],[303,0,0]],"4114":[[963,0,0]],"4123":[[65550,2,0],[15421,2,0],[22522,2,0]],"4125":[[10907,8,1],[161512,8,0]],"4126":[[161512,8,0],[43517,8,0],[41465,8,0],[702,8,1],[3111,8,0],[16347,8,0],[72354,8,0],[32488,8,0],[13671,8,0],[11113,8,1],[49683,8,0],[396,8,1],[14030,8,1]],"4127":[[2769,7,1],[43232,7,1],[239,7,1],[39391,7,0]],"4135":[[9277,0,0],[16619,1,1],[11450,1,0],[11450,2,0]],"4137":[[293,3,0]],"4140":[[293,5,0]],"4148":[[616,8,0],[1904,8,1],[1247,8,0]],"4154":[[11159,0,0],[8545,0,0]],"4165":[[18712,0,0],[11209,2,0],[17529,0,1]],"4167":[[25918,6,1],[288,6,1]],"4173":[[274,0,1],[1245,0,0],[10858,0,0],[11831,0,0],[551332,0,0],[600354,0,1]],"4181":[[510,3,1],[38772,3,1],[9475,3,0]],"4184":[[16619,2,1],[26522,2,0]],"4185":[[19101,4,0],[2668,4,0],[11400,4,0],[9693,4,0],[8967,4,0],[49047,4,1],[194662,4,1],[281957,4,1]],"4186":[[2604,6,1],[820,6,1],[9390,6,0],[786,6,0]],"4188":[[30890,8,0]],"4238":[[273895,5,1],[392982,5,0]],"4248":[[10337,8,1],[290,8,0],[4147,8,0],[2268,8,0],[224141,8,0],[335984,8,0],[530915,8,0]],"4250":[[290,0,0]],"4280":[[2013,6,0],[974950,6,0]],"4297":[[12311,3,0]],"4302":[[93313,0,1],[118889,0,1],[14710,0,1],[16442,0,0]],"4308":[[43367,4,0],[26516,4,0],[595,4,0],[11385,4,0],[11575,4,0],[14689,4,0]],"4309":[[41357,6,0]],"4311":[[1712,8,0]],"4312":[[34233,7,1],[1712,7,0],[72354,7,0],[2428,7,0]],"4341":[[42565,3,1],[43604,3,0],[37089,3,1],[3084,3,0],[42756,3,0],[303,3,0]],"4343":[[101653,0,0]],"4345":[[52237,5,0],[41463,5,0],[25970,5,0],[45801,5,0],[26533,5,0],[22994,5,0],[43494,5,0]],"4346":[[23159,4,0]],"4347":[[11426,0,1],[541,0,0]],"4349":[[218367,8,0],[965,8,0],[162110,8,0],[43503,8,0],[30574,8,0]],"4350":[[38804,7,0],[28571,7,1],[705,7,1],[29993,7,1],[25673,7,1],[43358,7,0],[27191,7,0],[804,7,1],[6620,7,1],[65550,7,0],[381,7,0],[60525,7,0],[6844,7,0],[13320,7,0],[4933,7,0],[216859,7,0],[17677,7,0],[39219,7,1],[82792,7,0],[248,7,0],[11697,7,0],[43006,7,0],[39495,7,0],[169788,7,0],[42798,7,0],[216661,7,0],[23574,7,0],[51054,7,0],[49683,7,0],[56168,7,0],[42618,7,0],[10671,7,0],[9277,7,1],[983,7,0],[7227,7,0]],"4354":[[25670,9,0],[32558,9,1]],"4357":[[18712,3,0],[25673,3,1]],"4359":[[40885,6,0],[19186,6,0]],"4360":[[34662,5,0],[33726,5,0],[17696,5,0],[20391,5,0],[11034,5,1]],"4399":[[11121,2,0]],"4410":[[8429,3,0]],"4413":[[307,3,0],[43469,3,0],[8429,3,0],[43100,3,0]],"4415":[[307,3,0],[8429,3,0],[405,3,0],[12548,3,0],[439,1,0],[439,3,0],[422,1,0],[422,3,0],[11163,1,0],[7857,1,0],[7857,3,0],[42236,3,0]],"4421":[[65550,0,1],[93528,0,0]],"4422":[[8429,3,0]],"4430":[[524,0,0]],"4431":[[3526,0,0],[9576,0,1],[42087,0,0],[42045,0,0],[2263,0,0],[57834,0,1]],"4446":[[1164,2,0]],"4453":[[580175,1,0]],"4483":[[37247,0,0],[3116,0,0],[27094,0,0],[12102,0,1],[9576,0,0],[380,0,1],[586,0,0]],"4495":[[87492,0,0]],"4500":[[615,5,0]],"4501":[[581,4,1]],"4508":[[16442,3,0],[289,3,1]],"4509":[[16905,3,0]],"4512":[[6106,0,0],[31908,0,0]],"4513":[[25566,0,0]],"4514":[[37749,0,0]],"4517":[[1578,0,0],[769,0,1],[398978,0,0]],"4521":[[1366,0,0]],"4581":[[205220,2,0],[205220,3,0]],"4587":[[1365,0,1]],"4616":[[348,8,0]],"4671":[[603,6,1]],"4687":[[85350,0,1]],"4690":[[11778,0,1],[640,0,0]],"4701":[[194662,2,1]],"4723":[[2118,3,1],[322,3,0]],"4726":[[12509,0,1],[322,0,0]],"4745":[[322,2,0]],"4746":[[322,2,0],[1251,2,0],[190859,2,0]],"4762":[[4995,3,0],[334,3,0],[7345,2,0],[7345,1,0],[7345,3,0],[171274,3,0],[400617,2,0],[400617,1,0],[718032,2,0],[718032,1,0],[718032,3,0],[1054867,2,1],[1054867,1,1],[1054867,3,1]],"4764":[[1574,0,0]],"4765":[[891,0,1],[42222,0,1],[38772,0,0]],"4767":[[37799,2,0],[60308,2,0],[109424,2,0]],"4769":[[7345,2,0],[400617,2,0],[466420,2,0]],"4770":[[7345,2,0],[400617,2,0]],"4771":[[334,5,0]],"4772":[[1054867,11,1]],"4778":[[840,0,0],[19429,0,0]],"4784":[[32221,0,0],[228970,0,0],[492188,0,1]],"4786":[[783,1,1],[783,2,1]],"4800":[[29845,0,0],[10889,0,0]],"4810":[[10443,0,0]],"4818":[[637,0,1],[637,1,0],[637,3,0]],"4855":[[773,2,0]],"4857":[[773,2,0]],"4867":[[44214,4,0],[332562,4,0],[523607,4,0]],"4869":[[18254,6,0],[274,6,0]],"4935":[[7984,0,0]],"4945":[[85,9,1]],"4948":[[9451,3,0],[9675,3,1],[65057,2,0]],"4951":[[17264,6,0]],"4956":[[8416,3,0],[1643,1,0],[746,1,1],[746,3,1]],"4958":[[596,0,0],[389,2,0],[11816,0,1]],"4964":[[31918,6,0],[10633,6,1],[31657,1,0]],"4970":[[41206,3,0],[25431,3,0],[33575,3,0],[49683,0,0],[805,0,1]],"5004":[[947,0,0]],"5010":[[1999,2,0],[1999,3,0],[1440,3,0],[817758,2,0],[817758,1,0],[817758,3,0]],"5014":[[24134,3,1],[5767,3,0]],"5021":[[10269,8,0]],"5022":[[3175,8,1],[10269,8,0],[1213,8,0]],"5026":[[11645,1,0]],"5029":[[14638,1,0]],"5049":[[11327,0,0],[1955,0,0]],"5056":[[9443,6,0]],"5058":[[11,8,1],[348,8,0]],"5059":[[11,8,1],[348,8,0],[1891,8,0],[85,8,1],[2756,8,0]],"5061":[[11,7,1],[783,7,1]],"5064":[[11778,0,0],[12102,0,1],[12537,0,0],[15764,0,1],[12502,0,0],[606,0,0],[40962,0,0],[35119,0,0],[22414,0,0],[688,0,0],[53113,0,0],[26149,0,0],[2757,0,0],[350,0,0],[14359,0,0],[24803,0,0],[71688,0,1],[152737,0,0],[224141,0,0],[315664,0,0],[446354,0,0]],"5081":[[872585,0,0]],"5133":[[873,8,0],[19101,8,0],[11000,8,0],[607,8,0]],"5143":[[380,3,1]],"5144":[[380,3,1]],"5162":[[380,2,1],[10337,2,0],[840430,2,0]],"5165":[[68440,3,0]],"5166":[[20379,6,1],[380,6,0]],"5167":[[380,8,0]],"5181":[[567,3,0],[43236,3,0]],"5187":[[32558,9,1],[381,8,0],[39219,8,0],[11085,8,0],[2428,9,0],[17657,9,0]],"5188":[[43358,8,0],[804,8,0],[6620,8,0],[2438,8,0],[156566,8,0],[65550,8,1],[381,8,0],[60525,8,0],[6844,8,0],[13320,8,0],[426,8,0],[216859,8,0],[88376,8,0],[38151,8,0],[164,8,0],[94917,8,0],[170195,8,0],[24748,8,0],[39495,8,0],[33729,8,0],[51054,8,0],[13580,8,0],[56168,8,0]],"5216":[[489,1,0],[10139,1,0]],"5231":[[387,1,0],[387,3,0]],"5241":[[387,4,0]],"5242":[[387,6,0]],"5246":[[389,2,0],[389,3,0]],"5248":[[654,0,0],[43138,0,0]],"5251":[[31121,0,0],[12185,0,0]],"5261":[[654,4,1],[40478,4,0]],"5281":[[925,3,0],[487558,2,0],[487558,1,0],[487558,3,1]],"5287":[[487558,5,0],[581859,5,0]],"5288":[[12405,5,1],[12405,5,0],[12405,5,1],[44115,5,0],[44115,5,0]],"5289":[[487558,6,0]],"5292":[[12506,0,0],[9665,0,1],[1883,0,0],[10400,0,0],[2034,0,1],[87502,0,0],[393457,2,0],[393457,0,0],[413362,0,0],[591538,0,0]],"5293":[[792,0,0],[10873,0,0],[394117,0,0],[491472,0,0]],"5294":[[76203,0,0]],"5306":[[8816,1,0],[8816,3,0],[1715,1,0]],"5308":[[392,3,0]],"5309":[[17589,0,0],[1934,0,1],[392,0,0],[11889,0,0],[10773,0,0],[1259,0,0],[205220,0,0],[777270,0,0]],"5313":[[116014,0,0]],"5320":[[43350,0,0],[76000,0,0]],"5322":[[578,2,0],[24226,2,0],[881,2,0],[392,2,0]],"5324":[[392,2,0]],"5325":[[392,2,0]],"5327":[[745,6,0]],"5329":[[1715,8,0],[87827,8,0]],"5331":[[671,8,0],[674,8,0],[12444,8,0]],"5335":[[118340,10,0]],"5341":[[94529,0,0],[29912,0,0],[15421,0,0],[13580,0,0],[396,0,0],[22522,0,0],[37258,0,0]],"5342":[[396,1,0],[37247,1,1],[12502,1,0],[3525,1,0],[1245,2,0]],"5345":[[398,1,0],[87492,1,0]],"5346":[[398,3,0],[87492,3,0]],"5356":[[398,2,0]],"5357":[[398,2,0]],"5358":[[398,2,0]],"5359":[[87827,5,0],[87827,5,1]],"5361":[[60308,6,0]],"5371":[[39781,2,0]],"5381":[[12560,2,0],[462,2,0]],"5382":[[462,2,0],[68718,2,0]],"5387":[[475557,4,0]],"5388":[[537116,6,0],[402431,6,0]],"5389":[[168672,8,0],[549509,8,0]],"5391":[[168672,8,0]],"5392":[[168672,7,0]],"5396":[[405,3,0],[12548,3,0],[439,3,0],[422,3,0]],"5397":[[12548,3,0],[439,3,0],[422,3,0]],"5401":[[1810,0,1],[29592,0,1],[93528,0,0],[10604,0,0]],"5466":[[408,5,0],[11360,5,0],[11360,5,1],[3170,5,0],[3170,5,0]],"5467":[[408,5,0],[10895,5,1],[10895,5,1],[19140,5,0],[43787,5,0],[114186,5,0],[43515,5,0],[28367,5,0]],"5469":[[424,0,0],[409,0,0],[974576,0,0]],"5470":[[409,0,0]],"5472":[[34653,0,0],[45269,0,1]],"5488":[[409,5,1],[1213,5,0],[2289,5,0]],"5491":[[1955,8,0],[783,8,1],[11416,8,0],[859,8,1],[10435,8,0],[409,8,1],[671,8,0],[674,8,0],[12444,8,0],[12445,8,0],[259316,8,0]],"5493":[[13681,7,0],[409,7,1],[1213,7,0],[590,7,0],[615667,7,1]],"5547":[[9598,8,0]],"5548":[[9598,8,0]],"5563":[[31662,0,1]],"5575":[[453,3,1]],"5581":[[628,5,0],[1770,5,0],[1360,5,0],[1360,5,1]],"5582":[[10333,4,0],[414,4,0]],"5584":[[1669,6,0],[5503,6,0]],"5585":[[466272,8,1]],"5602":[[1955,1,0],[1955,3,0],[793,1,0],[1018,1,0]],"5605":[[42201,0,0],[404,0,0]],"5606":[[7340,0,0],[16769,0,1],[15600,0,0],[38557,0,0],[48259,0,0],[1999,0,0]],"5629":[[53939,4,1],[9665,4,1]],"5632":[[7345,8,0],[281957,8,0],[466420,8,0],[1317288,8,0]],"5634":[[16642,7,0],[1955,7,0],[12614,7,0],[4437,7,0],[38560,7,0],[76203,7,0]],"5643":[[49046,8,1]],"5655":[[9428,3,0],[83666,3,0],[120467,2,0],[120467,1,0],[120467,3,0]],"5656":[[10707,3,0],[492188,2,0],[492188,3,0],[346698,3,0]],"5657":[[2075,0,1],[116014,0,0],[18129,0,0]],"5664":[[745,2,0],[612,2,0]],"5667":[[120467,4,0]],"5671":[[3175,7,1],[9443,7,1],[606,7,0],[28176,7,0],[8592,7,0],[12524,7,0],[19076,7,0],[1887,7,1],[120467,7,1]],"5676":[[20271,0,0],[42229,0,0],[44658,0,0]],"5678":[[439,3,0],[422,3,0]],"5681":[[439,8,0],[439,7,1],[422,8,0],[422,7,1],[19120,8,0],[19120,7,0]],"5682":[[42726,0,0]],"5694":[[184,0,0]],"5696":[[13783,3,0],[42121,1,0]],"5697":[[403,3,1]],"5698":[[403,0,1],[1633,0,0]],"5707":[[403,2,1]],"5709":[[403,8,0]],"5710":[[403,7,0]],"5730":[[43442,0,0]],"5735":[[43354,3,0]],"5736":[[6620,3,0]],"5738":[[43442,0,0]],"5763":[[778,3,0]],"5779":[[313369,8,1]],"5788":[[13696,0,0],[3087,0,1],[40633,0,0]],"5805":[[42767,5,0],[34857,5,0],[17640,5,0],[17281,5,1],[1940,5,1],[82792,5,0],[22013,5,0],[43029,5,0],[76344,5,0],[2690,5,1],[11113,5,1],[32489,5,0],[12545,5,0]],"5806":[[77960,4,0],[17677,4,0],[430,4,0],[1725,4,1],[42797,4,0],[17657,4,0],[40140,4,0]],"5811":[[51092,3,0],[3520,3,0]],"5812":[[51092,3,0],[3520,3,0],[11010,3,0]],"5820":[[3131,2,0]],"5823":[[433,0,1],[15121,0,0],[12614,0,0]],"5826":[[43047,0,0]],"5827":[[43103,0,0]],"5833":[[2576,0,0]],"5834":[[433,1,0]],"5836":[[433,2,0],[433,3,0]],"5837":[[433,3,0]],"5838":[[433,5,1],[433,5,1],[11708,5,0],[12335,5,0],[12335,5,0],[42473,5,0],[16176,5,0],[16176,5,0],[88203,5,0]],"5839":[[433,5,1],[433,5,1],[11708,5,0],[12335,5,0],[12335,5,0],[42473,5,0],[16176,5,0],[16176,5,0],[88203,5,0]],"5840":[[17984,4,0],[433,4,0]],"5841":[[216887,6,0],[433,6,1]],"5842":[[433,8,0],[10514,8,0]],"5887":[[436,0,0]],"5950":[[753,0,0]],"5953":[[492,1,0],[152601,2,0],[152601,3,1],[152601,5,0]],"5957":[[152601,8,0],[274870,8,0]],"5996":[[5961,8,1]],"6011":[[86837,1,0],[86837,3,0]],"6027":[[37903,4,0]],"6033":[[61891,7,0],[974576,7,0]],"6048":[[857,2,0]],"6051":[[2604,6,1]],"6053":[[329865,8,0]],"6055":[[4922,8,1]],"6060":[[98,9,1],[1452,9,0],[58595,9,0],[49047,9,1],[330459,9,0],[575264,9,0],[753342,9,0],[670292,9,0],[1234821,9,0]],"6097":[[49046,8,1]],"6098":[[86837,2,0]],"6100":[[86837,2,0]],"6101":[[86837,2,0]],"6111":[[451,1,0],[451,3,0]],"6159":[[453,2,1],[453,1,1],[11499,2,0],[11499,1,0]],"6161":[[453,0,1]],"6167":[[16619,0,0],[804095,0,0]],"6189":[[568,6,1],[453,6,0],[921,6,0],[11499,6,0]],"6190":[[568,6,1],[453,6,0],[921,6,0],[11499,6,0]],"6191":[[1247,8,0]],"6192":[[8871,7,0]],"6193":[[1587,0,0],[2567,0,0],[1372,0,0],[106646,2,0],[106646,0,0],[281957,0,1],[466272,0,0],[1054867,0,0]],"6201":[[824,2,0],[614934,2,0]],"6203":[[454,8,0],[824,8,1],[824,7,1],[6972,7,0],[64682,8,1],[64682,7,1],[614934,2,0],[614934,8,0],[614934,7,0]],"6204":[[824,2,0]],"6208":[[454,8,0],[824,8,1]],"6241":[[119764,3,0]],"6340":[[462,3,0]],"6345":[[10712,4,0],[258480,4,0],[991708,4,0],[1038263,4,0]],"6346":[[947,6,1],[15421,6,0],[1955,6,0],[9386,6,0],[1389,6,0]],"6348":[[11382,7,0]],"6349":[[595,2,0],[891,1,0],[15764,3,0]],"6350":[[466,3,0]],"6352":[[28145,0,0],[466,0,1],[42222,0,0],[31657,0,1],[988,0,0],[11816,0,0],[31924,0,0]],"6355":[[1051,0,0],[16858,0,0]],"6358":[[891,8,1],[988,8,0]],"6379":[[46435,8,0],[45269,8,0],[82695,8,0],[306819,8,0]],"6410":[[1233413,11,0]],"6431":[[44214,1,0]],"6446":[[297761,10,1]],"6448":[[1162,1,0],[475,1,0],[5638,1,0]],"6449":[[475,0,0],[475,2,0],[31121,3,0],[12185,0,0],[12185,1,0],[12185,2,0],[12185,3,0],[18254,0,0],[18254,1,1],[18254,2,0],[18254,3,0],[10337,0,0],[10337,2,0],[9452,3,0]],"6450":[[475,0,0],[829,0,0],[10774,0,1]],"6451":[[475,0,0]],"6452":[[11426,4,1],[28528,4,0],[898,4,0],[29586,4,0],[475,4,1]],"6453":[[968,6,0],[18254,6,0],[11004,6,0]],"6455":[[475,7,0],[240,7,0],[10013,7,0]],"6457":[[27686,5,0]],"6461":[[475,0,1],[42635,0,0]],"6467":[[614934,8,0]],"6482":[[650,1,0],[650,3,0]],"6483":[[1051,3,1]],"6491":[[12537,6,0],[783,6,1],[1816,6,0]],"6494":[[25566,8,0],[279,8,1],[117,8,0]],"6542":[[482,5,0],[482,5,1]],"6553":[[1829,0,0],[11709,0,0]],"6571":[[3116,6,0]],"6577":[[31623,0,0],[174713,0,0]],"6581":[[278,6,0],[807,6,0],[9772,6,0]],"6584":[[907,8,1],[17917,8,1],[13765,8,0],[46067,8,0]],"6587":[[16153,0,0],[483,0,0],[32221,0,0]],"6588":[[974576,0,0]],"6593":[[88192,3,0],[16442,3,0],[963,3,0],[3090,1,1],[3090,3,1],[16958,1,0],[16958,3,0],[488,1,0],[488,3,0],[10910,1,0],[37103,3,0],[3010,0,0],[983,3,0],[2075,1,0]],"6594":[[654,2,1],[826,2,1],[947,2,1],[38646,2,0]],"6596":[[488,3,0]],"6598":[[31777,0,1],[43886,0,0],[981,0,0],[20640,0,0],[488,0,0],[50363,0,0],[43542,0,0],[14698,0,0],[43004,0,0],[1879,0,1],[18988,0,1],[11816,0,1]],"6599":[[43847,0,0]],"6601":[[43103,2,0],[17917,2,1]],"6603":[[16391,4,1],[11706,4,0],[53939,1,0],[84050,4,0]],"6604":[[10910,6,0],[17917,6,0],[4909,6,0]],"6605":[[14320,8,1]],"6609":[[11414,0,0]],"6613":[[489,0,0]],"6624":[[82693,2,0],[168672,2,0]],"6627":[[334541,2,0]],"6631":[[489,5,0]],"6637":[[44006,0,0]],"6648":[[614,3,0],[11602,3,0],[10238,1,0],[10238,2,0],[10238,3,0],[29454,1,0],[12761,3,0],[5961,1,0],[5961,3,0]],"6688":[[424,7,0],[423,7,0],[102651,7,0]],"6721":[[990,0,0],[7340,0,0],[1890,0,0]],"6725":[[43236,0,0]],"6728":[[475,3,0]],"6729":[[475,3,0],[42228,3,0],[12102,1,1],[12102,3,1],[13681,1,0],[13681,3,1],[11593,3,0]],"6730":[[496,3,0],[556984,0,0],[740985,3,0]],"6731":[[496,3,0],[740985,3,0]],"6732":[[496,3,0],[740985,3,0]],"6733":[[496,3,0],[740985,3,0]],"6748":[[10784,0,1]],"6779":[[10633,3,1]],"6789":[[4708,4,0]],"6793":[[947,8,1]],"6801":[[18254,8,0],[783,8,1]],"6804":[[581,0,0]],"6807":[[359940,0,1],[429197,0,0]],"6832":[[10183,0,0],[45317,0,1]],"6835":[[1723,3,0]],"6836":[[54979,0,0]],"6837":[[1888,0,1],[76002,0,0],[16561,0,0]],"6851":[[238,7,0],[25566,7,0]],"6855":[[19140,3,0]],"6870":[[8619,2,0]],"6875":[[2118,6,0]],"6877":[[8619,8,0]],"6880":[[8619,8,0],[74643,8,0]],"6883":[[76600,12,0]],"6885":[[504,0,1],[9701,0,0],[525661,0,0]],"6905":[[31657,0,0],[129670,0,0]],"6928":[[10784,3,0],[32047,3,0]],"6934":[[539,8,0],[821,8,0],[12708,8,0]],"6944":[[50014,0,1],[381284,0,0],[399055,0,0]],"6949":[[13681,0,0],[9386,0,0]],"6955":[[152601,2,0]],"6968":[[82695,0,0]],"6993":[[703,2,1]],"7018":[[712,3,0]],"7019":[[712,2,0]],"7021":[[4584,4,0]],"7022":[[31174,7,0]],"7050":[[14506,9,0]],"7056":[[8293,0,1],[1245,0,0],[7984,0,0],[4584,0,0],[4584,3,1]],"7065":[[510,3,1]],"7066":[[510,5,0],[2623,5,0],[2623,5,1]],"7067":[[396,4,1],[510,4,0],[42232,4,1],[24276,4,0],[22711,4,0]],"7068":[[510,6,0],[606,6,0]],"7071":[[510,0,1]],"7087":[[9806,3,0],[2062,3,0]],"7124":[[28580,0,1]],"7126":[[2075,6,0]],"7127":[[34233,8,0],[72354,8,0],[18978,8,1]],"7152":[[915935,0,0]],"7163":[[769,3,0]],"7182":[[541,5,0],[966,5,0],[94917,5,0],[60792,5,0],[595,5,0],[14689,5,0],[14689,5,0],[12639,5,0],[32489,5,1],[17529,5,0],[47737,5,0],[1621,5,0],[10436,5,0],[10712,5,0]],"7191":[[33,3,0]],"7202":[[28,4,1],[18254,4,1],[746,4,1],[8592,4,0]],"7211":[[9602,7,0]],"7229":[[5176,5,0],[12162,5,0]],"7231":[[581,6,1]],"7237":[[2118,8,0],[2657,8,0],[284054,8,1]],"7238":[[9359,7,0]],"7262":[[713,4,0]],"7270":[[10998,1,0]],"7301":[[43258,0,0]],"7302":[[539,0,0]],"7305":[[539,4,0]],"7306":[[539,8,0],[12708,8,0],[30080,8,1],[49683,8,0],[1879,8,0]],"7307":[[539,8,0]],"7310":[[25105,12,0],[12708,12,0],[33728,12,0],[30295,12,0],[21027,12,0],[28270,12,0]],"7331":[[29381,0,0],[20853,0,0],[43318,0,0]],"7335":[[25364,3,0],[11694,3,0],[114096,3,0]],"7337":[[204604,8,0],[43810,8,0],[44399,8,0],[110628,8,1],[109933,8,1],[67967,8,0],[120481,8,0],[29577,8,0],[541,8,0],[4825,8,0],[25105,8,0],[32488,8,0]],"7338":[[15,8,0],[965,8,0],[162110,8,0],[43503,8,0],[30574,8,0],[541,8,0],[42345,8,0]],"7339":[[29376,7,0],[3111,7,0]],"7347":[[632,0,0]],"7381":[[43266,0,0]],"7396":[[490132,2,1],[490132,3,1]],"7407":[[466420,2,0]],"7408":[[490132,2,1]],"7414":[[14,6,0]],"7418":[[44264,7,0],[313369,7,0],[537996,7,0],[615777,7,0]],"7422":[[20283,5,0]],"7427":[[546,0,0]],"7441":[[10139,7,0]],"7447":[[10744,0,0]],"7462":[[548,8,0]],"7467":[[4922,1,0],[37799,1,0],[614560,1,0]],"7475":[[4922,2,0],[37799,2,0],[614560,2,0]],"7479":[[37799,4,0],[65754,4,0]],"7482":[[2013,1,0]],"7499":[[152532,0,1]],"7501":[[43780,9,0],[851,3,0],[14320,3,0]],"7502":[[15919,0,1]],"7503":[[40885,0,1]],"7506":[[5919,2,0]],"7509":[[551,4,0]],"7510":[[3022,6,0],[27367,6,0],[19049,6,0],[11897,6,1],[551,6,0],[5919,6,1]],"7512":[[2428,8,0],[551,8,0],[5919,8,0]],"7513":[[10299,8,0],[14030,8,1],[551,8,0],[5919,8,0]],"7514":[[551,7,0],[46878,7,0],[47942,7,0]],"7529":[[547,5,0]],"7533":[[547,5,0]],"7537":[[152747,12,0],[284054,12,0],[284054,12,0],[1233413,12,0]],"7570":[[25189,0,0]],"7630":[[11293,3,0],[42222,3,1],[16619,3,1]],"7632":[[25673,0,0],[2576,0,1],[33364,0,1],[551,0,0]],"7640":[[82101,0,0]],"7641":[[43516,0,0],[17641,0,1],[33667,0,0]],"7642":[[43807,0,0]],"7646":[[8095,2,0]],"7647":[[12232,5,0],[56151,5,0],[94241,5,0],[23033,5,0],[996,5,0],[218087,5,0],[4174,5,1],[119764,5,0],[28580,5,0],[14638,5,0],[41206,5,1],[11620,5,0],[26175,5,0],[18019,5,0],[665,5,1],[16638,5,0],[16638,5,0]],"7648":[[965,4,0],[42401,4,0]],"7649":[[14638,6,0]],"7650":[[35262,8,0]],"7651":[[28270,8,0]],"7654":[[217187,12,0],[99492,12,0],[109258,12,0],[189885,12,0],[17729,12,1],[84079,12,0]],"7662":[[43471,3,0]],"7663":[[43802,0,0],[19140,0,0],[27367,0,1]],"7666":[[27367,0,0]],"7667":[[43802,0,0]],"7668":[[85574,0,0]],"7681":[[2323,2,0]],"7684":[[705,0,0],[108232,0,0],[65787,0,0],[25955,0,0],[4952,0,0],[898,0,0]],"7687":[[51395,8,0],[121010,8,0],[32120,8,0],[109881,8,0],[131764,8,1],[106882,8,0],[599,8,1],[29993,8,1],[6620,8,0],[2438,8,0],[156566,8,0],[65550,8,1],[381,8,0],[60525,8,0],[6844,8,0],[13320,8,0],[426,8,0],[216859,8,0],[88376,8,0],[38151,8,0],[164,8,0],[94917,8,0],[170195,8,0],[24748,8,0],[39495,8,0],[33729,8,0]],"7688":[[120801,8,0],[109881,8,0],[106882,8,0],[599,8,1],[29993,8,1],[6620,8,0],[156566,8,0],[6844,8,0],[13320,8,0],[164,8,0],[8095,8,1],[2428,8,0]],"7712":[[12162,6,1]],"7714":[[8367,5,0],[1909,5,0]],"7715":[[5548,6,0],[562,6,0],[402,6,0]],"7719":[[117,7,0]],"7726":[[11327,2,0]],"7727":[[848,9,0],[847,9,0],[329,9,1],[8840,9,0],[563,9,0]],"7735":[[872585,7,0]],"7757":[[5183,8,0],[783,8,1]],"7763":[[550,12,0],[4922,12,0],[37799,12,0],[65754,12,0],[65754,12,0],[181808,12,0],[181808,12,0],[614560,12,0],[508442,12,0]],"7764":[[847,12,0],[89,12,1],[2924,12,0],[329,12,1],[857,12,1],[550,12,0],[180,12,0],[57212,12,0],[152747,12,0]],"7765":[[576,3,0]],"7766":[[576,3,0]],"7767":[[576,3,0]],"7769":[[576,5,0],[994,5,0],[10747,5,0]],"7783":[[1541,4,0]],"7788":[[25566,8,0]],"7795":[[37247,3,0],[12185,1,0]],"7844":[[581,3,1]],"7847":[[581,2,1]],"7848":[[581,8,0]],"7849":[[581,8,0],[857,8,0]],"7850":[[581,7,0]],"7854":[[568,3,0]],"7855":[[568,8,0],[8871,8,0]],"7857":[[568,8,0],[8871,8,0]],"7859":[[568,9,0]],"7878":[[10193,2,0]],"7879":[[862,3,0],[10193,3,0]],"7885":[[25566,5,0],[25566,5,0],[11393,5,0],[1552,5,0],[2302,5,0],[12280,5,0],[862,5,0],[862,5,0],[10539,5,0],[2657,5,0],[9487,5,0],[9447,5,0],[863,5,0],[1597,5,0],[585,5,1],[585,5,0],[920,5,0],[10198,5,0],[10198,5,0],[10193,5,1],[492188,5,0],[301528,5,0]],"7888":[[2614,9,1],[879,9,0]],"7906":[[11382,0,0]],"7911":[[862,3,0]],"7930":[[2062,3,0]],"7940":[[14160,2,0]],"8157":[[10020,12,0],[812,12,0],[9806,12,0],[2062,12,0]],"8158":[[585,12,0],[12,12,0],[9806,12,1],[2062,12,0],[14160,12,0],[10193,12,0]],"8183":[[568,0,0]],"8215":[[14,2,1],[10139,2,0],[82693,2,0]],"8216":[[14,2,1],[10139,2,0]],"8217":[[42737,4,0],[22383,4,0],[18900,4,0],[642,4,1],[5122,4,0],[10396,4,0],[14291,4,0],[9422,4,0],[14,4,1],[4147,4,1]],"8219":[[14,6,0],[45269,6,0]],"8222":[[63,7,0],[1360,7,0]],"8237":[[4952,0,0]],"8243":[[185197,8,0],[43350,8,0],[130424,8,0],[65550,8,1],[381,8,0],[216859,8,0],[88376,8,0],[94917,8,0]],"8246":[[17443,3,0],[13776,3,0],[380,1,1],[2302,3,0],[10337,1,0],[10337,2,0]],"8251":[[586,3,0]],"8252":[[599,0,0],[632,0,1],[10774,0,0]],"8253":[[28120,0,0]],"8254":[[34689,0,1],[23518,0,0]],"8258":[[25188,0,1]],"8261":[[22288,5,0]],"8293":[[1407,0,1],[221902,0,0]],"8297":[[680,3,1]],"8307":[[590,6,0]],"8308":[[66775,8,0],[25566,8,0]],"8328":[[28,3,0]],"8330":[[28,2,0]],"8339":[[240,8,1],[24429,8,0],[28,8,0],[9549,8,0]],"8351":[[16323,0,0]],"8376":[[168,12,0],[812,12,0],[18,12,0],[76341,12,1],[335984,12,0],[438631,12,1]],"8383":[[68,8,0],[18320,8,0]],"8384":[[5279,8,0],[2268,8,0],[87827,8,0],[120467,8,1],[224141,8,0],[259316,8,0]],"8401":[[286217,2,0]],"8403":[[590,3,0],[8055,3,0]],"8406":[[1245,2,0]],"8412":[[420809,10,0]],"8422":[[40842,5,1],[109251,5,0]],"8424":[[185,6,0]],"8425":[[510,6,0],[11,6,1]],"8428":[[873,7,0]],"8436":[[11012,0,0],[46797,0,0]],"8437":[[9576,0,0]],"8448":[[590,2,0]],"8482":[[595,1,0]],"8483":[[595,3,1],[42121,3,1],[47908,3,0]],"8487":[[18050,0,0],[19049,0,0],[33667,0,0],[15497,0,0],[595,0,1]],"8488":[[595,0,0]],"8500":[[43896,1,1],[995,1,0],[596,1,1],[43266,1,1],[3109,1,1],[3109,2,0]],"8501":[[596,3,0],[180114,3,0]],"8502":[[26718,3,0],[705,2,1],[9289,2,0]],"8503":[[77250,5,0],[43867,5,0],[112674,5,0],[43839,5,1],[43854,5,0],[115109,5,0],[3084,5,0],[31685,5,0],[130841,5,0],[32093,5,0],[108222,5,1],[29884,5,0],[43266,5,0],[29882,5,0],[109933,5,0],[43516,5,1],[69204,5,0],[84084,5,0],[218092,5,0],[18050,5,0],[27686,5,0],[118908,5,0],[44534,5,0],[106825,5,1],[62694,5,0],[201074,5,0],[120481,5,0],[705,5,0],[42567,5,0],[29577,5,0],[65787,5,1],[46011,5,1],[21468,5,0],[53879,5,1],[33218,5,0],[38171,5,0],[16520,5,1],[17352,5,0],[57103,5,0],[2576,5,0],[25105,5,0],[11897,5,0],[2428,5,0],[18978,5,1],[10671,5,0]],"8504":[[43893,4,0],[27973,4,0],[3084,4,1],[52859,4,0],[15,4,0]],"8505":[[596,6,0]],"8506":[[108224,8,0],[84298,8,0],[112951,8,0],[120977,8,1],[31507,8,1],[27973,8,0],[43854,8,0],[204604,8,0],[43810,8,0],[43266,8,1],[44399,8,0],[110628,8,1],[109933,8,1],[56135,8,0],[43443,8,0],[702,8,1],[16618,8,0],[654,8,1],[2428,8,0],[11165,8,0]],"8507":[[41463,8,0],[35262,8,0],[42401,8,0]],"8508":[[43266,8,1],[44399,8,0],[110628,8,1],[109933,8,1],[43516,8,1],[67967,8,0],[1939,8,0],[84084,8,1],[18050,8,0],[17645,8,0],[43471,8,1],[56135,8,0],[217155,8,0],[120481,8,0],[705,8,0],[54139,8,0],[28434,8,0],[42567,8,0],[29577,8,0],[1810,8,0],[4460,8,0]],"8509":[[29993,7,1]],"8511":[[29882,9,0],[74012,9,1],[84084,9,0],[188116,9,0],[36336,9,0]],"8512":[[29882,9,0]],"8513":[[84095,12,0],[142142,12,0],[149991,12,0],[78734,12,0],[148675,12,0],[115109,9,1],[115109,12,0],[60400,9,0],[596,12,0],[49609,9,0],[43266,12,0],[110628,12,0],[43516,12,0],[84084,12,1]],"8514":[[17487,6,1],[25430,6,0]],"8515":[[596,0,1]],"8523":[[597,4,1]],"8524":[[14811,8,0],[691,8,0],[679,8,0],[597,8,1]],"8526":[[1891,8,0],[85,8,1],[1892,8,0],[597,8,1]],"8527":[[597,7,1],[83533,7,0]],"8528":[[8741,2,0],[8967,2,0]],"8529":[[597,2,1],[19995,2,0],[76600,2,0]],"8534":[[1700,0,1],[9440,0,0],[2755,0,0],[292011,0,0]],"8535":[[597,0,0]],"8556":[[838,6,0],[578,6,1]],"8557":[[598,1,0]],"8558":[[840,8,0]],"8561":[[598,3,0]],"8577":[[598,4,0]],"8578":[[598,6,0]],"8582":[[578,12,1]],"8586":[[17984,9,0]],"8606":[[874,0,0]],"8617":[[1859,3,0],[51395,3,0],[28580,3,1],[54568,3,0],[61650,3,0],[599,2,0],[599,3,1],[16535,3,1],[16520,2,0]],"8618":[[599,3,1]],"8619":[[38023,5,0],[38023,5,0],[223,5,0],[3022,5,0],[11462,5,0],[43490,5,0],[26701,5,0],[599,5,1],[25673,5,1],[65212,5,0],[27029,5,0],[43012,5,0]],"8620":[[104214,4,0],[60216,4,0],[996,4,0],[28580,4,0],[599,4,0],[16380,4,0],[30036,4,0]],"8621":[[599,6,0],[40885,6,0]],"8622":[[83990,8,0],[51759,8,0],[173668,8,0],[42641,8,0],[22649,8,0],[43898,8,0],[43419,8,0],[126777,8,0],[36851,8,0],[131770,8,0],[83360,8,0],[51395,8,0],[121010,8,0],[63617,8,0],[60216,8,0],[27854,8,0],[32120,8,0],[120801,8,0],[109881,8,0],[131764,8,1],[106882,8,0],[599,8,1],[29993,8,1]],"8623":[[28571,8,1],[599,8,1],[173,8,1]],"8629":[[42538,0,0],[53796,0,0],[599,0,0]],"8630":[[599,0,0]],"8631":[[599,0,0]],"8636":[[27191,1,0],[27191,2,1],[6844,2,0]],"8640":[[217163,5,0],[17804,5,1],[129529,5,1],[574,5,1],[43240,5,0],[1377,5,0],[101226,5,0]],"8641":[[217163,5,0],[17804,5,1],[129529,5,1],[574,5,1],[43240,5,0],[1377,5,0],[101226,5,0]],"8642":[[600,3,0]],"8643":[[600,3,0]],"8680":[[7345,8,0],[72976,8,1]],"8685":[[37165,3,0]],"8691":[[974950,0,1]],"8706":[[2756,8,0]],"8708":[[1551,12,0]],"8713":[[22301,4,0],[37658,4,1],[17801,4,0],[177751,4,0],[119764,4,0]],"8714":[[16902,4,0],[16442,4,0],[32921,4,0]],"8715":[[19075,6,1],[37658,6,1],[10907,6,1],[17761,6,0]],"8725":[[770,0,0],[51395,0,0],[54568,0,1],[62694,0,0],[28571,0,1]],"8727":[[43879,0,0],[126777,0,0]],"8750":[[9549,4,0],[11393,4,0],[11076,4,0],[2024,4,0],[615,4,0],[423612,4,0]],"8752":[[1669,6,0],[1637,6,0]],"8756":[[198469,7,0],[10264,7,0]],"8780":[[612,3,0],[72976,3,0],[804095,2,0],[804095,3,0]],"8785":[[777270,0,0]],"8795":[[59436,8,0]],"8828":[[32275,0,0]],"8841":[[43266,0,1]],"8844":[[12560,3,0],[31052,2,0],[31052,3,0],[13697,3,0]],"8845":[[619,5,0],[7300,5,0]],"8847":[[9326,6,0]],"8857":[[42797,0,0]],"8858":[[22947,2,0]],"8863":[[42158,6,0]],"8867":[[16561,8,0],[61280,8,0],[26686,8,0],[15739,8,0],[2758,8,0]],"8868":[[11034,7,1]],"8883":[[42473,8,0]],"8884":[[10935,8,0]],"8885":[[16858,7,1],[15764,7,0],[35144,7,0],[10337,7,1],[11597,7,0],[4688,7,0],[4148,7,0]],"8889":[[61280,12,0]],"8891":[[11009,0,0],[680,0,0]],"8893":[[23210,0,0]],"8921":[[8818,8,0]],"8922":[[5183,7,1],[4192,7,1],[11121,7,1],[11483,7,0],[879,7,0],[10481,7,0]],"8924":[[11499,0,0]],"8929":[[623,1,0],[623,3,0]],"8930":[[623,3,0]],"8939":[[11002,10,0],[3036,10,0]],"8941":[[783,12,0]],"8943":[[87,9,1],[856,9,1],[8077,9,0]],"8944":[[545611,0,1]],"8945":[[623,0,1]],"8949":[[624,3,0],[55306,0,0]],"8950":[[935,3,0],[624,3,0]],"8963":[[26617,0,0]],"8965":[[625,1,0],[11416,1,0]],"8966":[[625,3,0]],"8967":[[11327,2,0],[9443,2,1],[625,2,0],[11416,2,0]],"8969":[[625,4,1],[11416,4,1],[1770,4,0],[8055,4,0]],"8970":[[625,6,1],[11416,6,0]],"8974":[[42175,7,0],[15927,7,0]],"8975":[[625,0,0]],"8976":[[625,0,1]],"8999":[[627,3,0]],"9021":[[11386,2,0]],"9022":[[8055,2,0]],"9026":[[14506,8,0],[10264,8,0],[628,8,0],[9746,8,0],[3131,8,0],[2567,8,1],[13885,8,1],[44826,8,1]],"9027":[[9300,7,0],[45609,7,0],[1934,7,1],[1808,7,0],[3131,7,0],[2567,7,1],[10773,7,0],[18320,7,1],[44638,7,0],[44826,7,0],[258480,7,0],[150689,7,0],[400650,7,0],[375262,7,0],[398978,7,0]],"9029":[[11386,0,0]],"9033":[[629,3,1],[361743,2,0],[361743,3,0]],"9039":[[424694,6,1]],"9046":[[11382,0,0]],"9049":[[770,1,1]],"9054":[[22387,1,0]],"9055":[[2769,2,1],[17281,2,1]],"9056":[[630,5,1],[25862,5,0],[59964,5,0],[108220,5,0],[43515,5,0],[113757,5,0],[43500,5,0],[45628,5,0],[3111,5,0]],"9057":[[55604,4,0],[18770,4,0],[16958,4,0],[42196,4,0]],"9059":[[28575,8,0],[28000,8,1]],"9060":[[30630,8,0],[630,8,0],[11620,8,0],[43232,8,0],[65488,8,0],[17281,8,1],[665,8,1],[213,8,0]],"9061":[[45184,8,0],[94257,8,0],[8095,8,1],[23574,8,0],[36815,8,0],[2161,8,1],[16081,8,0],[14030,8,1],[11165,8,0]],"9062":[[173582,8,1],[175035,8,0],[43689,8,1],[43879,8,0],[43277,8,0],[30630,8,0],[43847,8,0],[630,8,0],[43818,8,1],[121695,8,0],[54635,8,0],[84087,8,1],[22387,8,0],[37631,8,0],[43518,8,0],[13528,8,1],[43501,8,0],[16559,8,0],[17641,8,0],[19049,8,1],[45184,8,0],[43436,8,1],[36633,8,0],[25209,8,0],[103934,8,0],[2769,8,1],[11620,8,0],[32499,8,1],[185197,8,0],[18019,8,1],[43350,8,0],[130424,8,0],[44711,8,0],[43336,8,0],[18283,8,0],[26516,8,0],[28575,8,0],[28000,8,1],[29592,8,0]],"9063":[[43879,8,0],[43277,8,0],[54635,8,0],[84087,8,1],[22387,8,0],[37631,8,0],[43518,8,0],[13528,8,1],[43501,8,0],[16559,8,0],[17641,8,0],[19049,8,1],[45184,8,0],[43436,8,1],[36633,8,0],[25209,8,0],[103934,8,0],[2769,8,1],[32499,8,1],[185197,8,0],[18019,8,1],[43350,8,0],[130424,8,0],[44711,8,0],[43336,8,0],[18283,8,0],[26516,8,0],[28575,8,0],[28000,8,1],[29592,8,0],[43232,8,0],[65488,8,0]],"9066":[[3111,0,0],[821,0,0]],"9067":[[112951,0,0],[79372,0,0]],"9071":[[111315,0,0]],"9079":[[218341,5,0]],"9080":[[631,4,1],[112951,4,0],[43501,4,0],[19049,4,1],[25209,4,0],[17820,4,0]],"9081":[[631,4,1],[3019,4,0],[50070,4,0],[183632,4,0]],"9083":[[631,8,0]],"9088":[[82474,0,1],[22692,0,0]],"9103":[[1908,4,0],[821,4,0],[11576,4,0],[30080,4,1],[2161,4,0],[52959,4,0],[10671,4,0],[10803,4,0]],"9104":[[11571,8,0]],"9136":[[348,9,1]],"9137":[[634,0,0],[1574,0,0],[2289,0,1],[491283,0,1]],"9150":[[82695,2,0]],"9152":[[4584,5,0],[10549,5,0]],"9153":[[866,8,0]],"9154":[[1574,6,1]],"9163":[[11327,6,0],[3537,6,0],[1632,6,0],[11663,6,0],[7984,6,0],[8818,6,0]],"9168":[[11327,1,0],[1632,1,0]],"9178":[[2898,2,0],[4148,8,0]],"9179":[[10436,8,0]],"9181":[[1934,2,1],[1900,2,0]],"9182":[[1900,2,0]],"9199":[[4476,8,0],[616,8,0]],"9217":[[903,5,0],[74896,5,0],[75641,5,0],[11449,5,0],[42158,5,0],[36912,5,0]],"9232":[[637,2,0]],"9233":[[637,2,0]],"9234":[[637,3,0]],"9244":[[637,6,0]],"9245":[[637,5,1]],"9247":[[74216,7,0],[24192,7,0],[25560,7,0],[6003,7,1],[42236,7,1]],"9248":[[12502,3,0],[639,3,0],[858,3,0]],"9251":[[858,5,0],[9087,5,0],[2925,5,0],[10312,5,0],[9473,5,0],[400650,5,0],[400650,5,0]],"9255":[[2302,7,0]],"9269":[[2118,8,0],[2657,8,0],[4464,8,0],[1247,8,0]],"9273":[[1444,0,0],[14359,0,0],[45317,0,0],[68722,0,0],[168672,0,0],[429197,0,0]],"9349":[[603,12,1]],"9358":[[4708,8,0],[11121,8,1]],"9402":[[348,9,1],[848,9,0]],"9424":[[13475,10,1]],"9432":[[10137,9,0]],"9560":[[25188,0,0],[9552,0,0],[16153,0,1],[37672,0,0],[98864,0,0],[641,0,0]],"9577":[[642,1,0],[9277,1,1]],"9578":[[642,2,0],[2075,2,0]],"9580":[[3681,5,0],[15598,5,0],[12208,5,0],[642,5,1],[642,5,1],[13665,5,1]],"9582":[[11072,6,0]],"9587":[[705,8,0],[29577,8,0],[94529,8,0],[29912,8,1],[43333,8,0],[33218,8,0],[53879,8,0],[94257,8,0],[16520,8,1],[98508,8,0],[2576,8,1],[11571,8,0],[8095,8,1],[23574,8,0],[15121,8,0],[2161,8,1],[5923,8,0],[16081,8,0],[52959,8,0],[14030,8,1],[11165,8,0]],"9591":[[642,12,0]],"9592":[[642,12,0]],"9593":[[603,9,1]],"9594":[[37247,0,0]],"9599":[[25188,0,1]],"9614":[[535,4,0],[168,4,0]],"9615":[[1538,6,0]],"9619":[[6977,12,0],[6977,12,0],[44264,12,0],[44264,12,0],[49047,12,1],[86829,12,0],[426426,12,0],[426426,12,0]],"9622":[[879,9,0],[676,9,0]],"9626":[[115332,0,0]],"9640":[[745,0,0]],"9642":[[1213,0,0],[2289,0,0]],"9646":[[9829,6,0]],"9651":[[6977,12,0],[44264,12,0],[44264,12,0]],"9737":[[38646,7,1]],"9747":[[4593,3,0],[5781,3,0],[10644,3,0]],"9777":[[9390,0,1]],"9780":[[15765,0,0],[505642,0,0]],"9788":[[465914,0,1]],"9789":[[651,1,0],[3121,1,0],[3121,2,0],[10403,1,0],[695,1,0],[5279,2,0],[5279,1,0]],"9791":[[20640,3,1],[651,3,1]],"9793":[[651,2,0]],"9796":[[77915,5,1],[131861,5,0]],"9797":[[651,6,0],[11072,6,0]],"9798":[[56168,8,0]],"9799":[[16535,8,0],[94257,8,0],[2576,8,1],[23574,8,0],[2161,8,1],[16081,8,0]],"9805":[[651,0,0]],"9820":[[49047,8,0]],"9823":[[268,8,1],[2668,8,1]],"9827":[[1160360,0,0]],"9850":[[654,3,1]],"9851":[[654,5,0]],"9852":[[84097,6,0],[3598,6,1],[654,6,1]],"9857":[[702,0,1],[654,0,0]],"9867":[[874,4,1]],"9869":[[2897,8,0],[3175,8,1],[691,8,0],[2758,8,0],[11318,8,1]],"9880":[[9549,0,0]],"9898":[[36731,0,0]],"9905":[[42724,7,0]],"9916":[[46932,3,1],[4176,3,0]],"9949":[[387,12,0]],"9955":[[66775,7,0],[147362,7,0]],"9964":[[601,3,0]],"9965":[[601,4,0],[873,4,0],[10110,4,0],[2302,4,0],[10337,4,0]],"9966":[[601,6,0]],"9967":[[3291,8,0]],"9971":[[601,12,1],[105,12,1],[856,12,1],[1551,12,0]],"9987":[[857,2,0]],"9994":[[2898,0,1],[113947,0,0]],"10001":[[31507,1,0],[3084,1,0],[17801,1,0],[43802,1,0],[27367,1,1],[887,1,1],[28571,1,0],[20853,1,0],[804,1,0],[804,2,0],[43258,1,0],[43258,2,0],[665,1,1],[42740,1,0]],"10003":[[94251,3,0],[665,3,0]],"10004":[[43388,2,0],[11620,2,0],[665,2,1]],"10005":[[18770,4,0],[43388,4,1],[11620,4,0],[32499,4,1],[13936,4,0],[665,4,1],[11085,4,0],[16081,4,0],[37247,4,0],[41357,4,0],[25188,4,0],[9277,4,0],[17599,4,0],[19610,4,0],[61280,4,0],[37672,4,0]],"10006":[[31623,6,0],[665,6,1]],"10007":[[43388,6,1],[11620,6,0],[16563,6,0],[665,6,1],[11575,6,0],[76002,6,0]],"10009":[[11620,8,0],[32499,8,1],[18019,8,1],[130424,8,0],[43336,8,0],[665,8,1],[43007,8,0],[28367,8,0],[17665,8,0],[17599,8,0]],"10010":[[37631,8,0],[16559,8,0],[36633,8,0],[11620,8,0],[18019,8,1],[28575,8,0],[65488,8,0],[665,8,1],[46623,8,0],[11085,8,0],[138990,8,0],[42797,8,0],[207681,8,0]],"10011":[[665,7,1],[874,7,1]],"10017":[[665,0,1]],"10021":[[665,0,1],[5769,0,0]],"10022":[[23283,0,0]],"10024":[[16958,0,0]],"10055":[[666,0,0]],"10076":[[15598,2,0]],"10077":[[20442,3,0]],"10079":[[26175,4,0],[947,4,1],[907,4,1],[38953,4,1],[38646,4,0]],"10083":[[10774,0,1]],"10092":[[70447,3,0]],"10127":[[3116,0,0],[31657,0,1],[11893,0,0],[8489,0,0]],"10134":[[5923,0,0]],"10150":[[43442,4,0]],"10151":[[9289,6,0],[16081,6,0]],"10153":[[126596,7,0],[42567,7,0],[39219,7,1]],"10155":[[147357,12,0]],"10158":[[46614,0,0]],"10169":[[898,0,0]],"10186":[[10514,6,0]],"10188":[[38646,8,1]],"10189":[[32488,7,0],[28145,7,0],[42473,7,0],[2075,7,0]],"10197":[[1892,8,0]],"10199":[[11976,10,0]],"10205":[[679,0,0],[10130,0,0],[3525,0,0]],"10214":[[704,5,0]],"10215":[[20556,5,1],[253,5,0],[1903,5,0]],"10221":[[24134,7,1]],"10231":[[817758,4,0]],"10297":[[152532,0,1]],"10339":[[17917,4,0],[14811,4,1],[24961,4,0]],"10393":[[168672,6,0],[556984,6,0]],"10400":[[16085,0,1],[10236,0,0],[19610,5,1],[10333,2,0],[25189,5,0]],"10407":[[783,10,0]],"10417":[[5279,2,0]],"10420":[[5279,8,0]],"10427":[[10998,0,0]],"10431":[[273248,0,0]],"10437":[[3121,0,0]],"10439":[[703,3,1],[696,3,0]],"10440":[[5143,6,0]],"10441":[[15867,8,0],[11393,8,0],[177,8,0]],"10442":[[24961,8,0]],"10447":[[696,0,0]],"10468":[[76002,5,0],[10236,5,1],[10236,5,1],[9277,5,1],[691,5,0],[691,5,0],[37672,5,0],[50541,5,0],[15764,5,0],[1816,5,0],[18683,5,0],[25189,5,0]],"10487":[[69605,0,1]],"10494":[[1366,5,0],[699,5,0],[9549,5,1]],"10498":[[17917,8,1],[38646,8,1],[3175,8,1]],"10501":[[14811,0,0]],"10521":[[43837,9,0],[3593,9,0],[188127,9,0],[131766,9,1],[183632,9,0],[63617,9,1],[150778,9,0],[92399,9,0],[72241,9,0]],"10535":[[702,2,0]],"10536":[[702,5,0],[104394,5,0],[1810,5,0],[216876,5,0],[65550,5,0],[43542,5,0],[967,5,0],[8095,5,0],[36815,5,0],[396,5,0],[17665,5,0],[29399,5,0],[32617,5,0],[848,5,0],[41089,5,0]],"10537":[[48993,4,0],[16559,4,1],[29885,4,0],[702,4,0],[16618,4,0],[4825,4,0],[43199,4,0],[16347,4,0],[43111,4,0],[158800,4,0],[39391,4,0],[11113,4,1],[16085,4,0],[14030,4,0]],"10538":[[770,0,1],[702,0,1]],"10539":[[702,0,1]],"10551":[[50356,5,0]],"10556":[[42257,0,0]],"10557":[[14317,5,0]],"10575":[[44264,8,0],[270487,8,0]],"10577":[[350,7,0]],"10587":[[704,3,0]],"10592":[[20556,5,1]],"10593":[[20556,5,1]],"10594":[[20556,5,1]],"10601":[[84295,3,0],[45578,1,1],[45578,3,1],[705,1,1],[705,3,1],[28433,3,0],[59087,1,0],[34689,3,0],[993,1,0]],"10602":[[60488,4,0],[705,4,0],[41503,4,1],[8356,4,0],[39495,4,0],[11897,4,0],[102286,4,0]],"10603":[[43893,6,0],[81687,6,0],[43839,6,0],[115109,6,0],[43516,6,0],[84084,6,1],[705,6,0]],"10604":[[705,8,0],[42567,8,0],[29912,8,1],[53879,8,0],[13320,8,0],[2576,8,1],[46623,8,0],[43007,8,0],[11085,8,0],[28367,8,0],[138990,8,0],[11897,8,0],[42791,8,0],[42797,8,0],[33364,8,0],[207681,8,0],[17665,8,0]],"10606":[[56135,0,1],[705,0,0]],"10607":[[33667,0,1],[120481,0,0],[705,0,0]],"10613":[[11893,6,0]],"10614":[[11121,8,1],[11416,8,0]],"10631":[[664,9,0],[95,9,0],[2133,9,0],[676,9,0],[557,9,0],[558,9,1],[503,9,0],[285,9,0],[1858,9,0],[38356,9,0],[57201,9,0]],"10637":[[19429,3,0],[606,3,1]],"10639":[[606,4,1]],"10640":[[20379,6,1],[28145,6,0],[11963,6,0],[9576,6,0],[606,6,0]],"10641":[[14703,8,0],[10236,8,0],[606,8,1]],"10644":[[5769,8,0],[13580,8,0],[606,8,1]],"10647":[[606,0,0]],"10685":[[9390,2,0]],"10690":[[713,0,1]],"10704":[[1985,3,0]],"10714":[[46435,7,1]],"10717":[[1632,4,1]],"10721":[[14506,9,0]],"10724":[[3469,5,0],[38646,5,0],[4176,5,0]],"10725":[[359940,6,0]],"10747":[[5279,3,1]],"10757":[[713,1,0],[713,3,1],[600583,2,0],[600583,1,1],[600583,3,0]],"10758":[[713,2,0]],"10762":[[713,6,0]],"10764":[[792,2,1],[5503,2,0]],"10766":[[11,6,1],[1677,6,0]],"10767":[[36758,0,0]],"10769":[[37247,3,0]],"10770":[[37247,2,0]],"10771":[[12185,5,0],[30547,5,0],[11816,5,0],[9576,5,0],[13482,5,1],[10875,5,0],[22189,5,0],[37233,5,0]],"10774":[[1162,0,1],[69557,0,0],[37247,0,0],[61280,0,0],[24735,0,0]],"10790":[[42852,1,0],[77744,1,0],[53779,1,0]],"10792":[[13562,3,0],[43864,3,0]],"10816":[[9008,6,0],[1538,6,0]],"10823":[[69722,5,0]],"10828":[[1417,3,0],[399055,2,1],[399055,1,1],[399055,3,0],[597208,2,0],[1062722,2,0],[1062722,3,0]],"10829":[[26522,2,0],[1890,2,0],[2039,2,0]],"10850":[[284054,2,0]],"10876":[[530915,2,0]],"10880":[[1891,8,0]],"10882":[[210577,0,0]],"10908":[[600354,8,0]],"10911":[[42160,3,0]],"10918":[[43802,8,0],[19140,8,0],[48127,8,0],[30506,8,0],[16618,8,0],[4825,8,0],[25105,8,0],[32489,8,0],[52959,8,0]],"10921":[[43122,0,1],[12311,0,0],[37257,0,0]],"10934":[[5967,5,0],[5967,5,0],[5967,5,0],[912,5,0],[912,5,1],[2433,5,0],[94608,5,0],[94468,5,0],[41357,5,1],[45840,5,0],[10269,5,0],[10269,5,0],[10269,5,1]],"10958":[[27205,8,0]],"10965":[[50014,2,0]],"10967":[[11004,3,0]],"10968":[[49047,2,0],[492188,2,0],[466272,2,0],[346698,2,0]],"10970":[[2657,7,0],[671,7,0],[4464,7,0]],"10974":[[411,9,0]],"10978":[[44006,0,0],[5179,0,1],[5183,0,0],[26686,0,1],[11257,0,0],[5279,0,0]],"11002":[[4518,8,0],[1574,8,1],[1904,8,1],[1125,8,0],[10197,8,0],[400650,8,0]],"11004":[[597208,8,0],[1062722,8,1]],"11017":[[10139,6,0]],"11018":[[27205,8,0],[274870,8,0]],"11025":[[965,0,0],[50066,0,0],[62000,0,0],[10299,0,0]],"11036":[[28288,8,0],[3080,8,0],[29872,8,0],[43739,8,0],[41463,8,0],[15,8,0]],"11057":[[14886,3,0],[829,3,1],[31121,3,0],[11002,3,0]],"11058":[[4584,2,0]],"11064":[[3291,0,0]],"11066":[[5915,0,0]],"11079":[[177,8,0],[12159,8,0]],"11083":[[24748,8,0],[42791,8,0],[51054,8,0],[56168,8,0]],"11092":[[286217,2,0]],"11098":[[10191,5,0],[402431,5,0]],"11099":[[2118,4,0],[9008,4,0]],"11114":[[12405,6,1]],"11127":[[37222,0,1]],"11128":[[25918,0,0],[109258,0,0],[114083,0,0],[43236,0,0],[38724,0,0]],"11140":[[753,0,0]],"11147":[[1654,0,0],[753,3,0],[29845,1,0]],"11148":[[10858,0,0],[20539,0,0],[6521,0,0]],"11169":[[43801,0,0],[80616,0,1],[99351,0,0]],"11173":[[12445,10,0]],"11174":[[5255,12,0]],"11181":[[10705,0,0],[10705,1,0],[10549,3,0],[75900,0,0],[777270,2,0],[777270,1,0],[777270,3,1]],"11218":[[1391,3,0],[9693,3,0],[9693,6,0],[49047,2,0],[49047,1,1],[49047,6,1],[426426,2,0],[426426,1,1],[426426,3,0],[426426,4,1]],"11269":[[4348,5,0],[4347,5,1],[96724,5,0]],"11286":[[2007,3,0]],"11298":[[12445,10,0]],"11300":[[57201,9,0]],"11302":[[9281,2,0]],"11351":[[777270,12,0],[361743,12,1],[575264,12,0]],"11356":[[11109,0,0]],"11370":[[8587,5,1],[8587,5,0],[8587,5,0],[504608,5,1],[977326,5,0]],"11379":[[746,3,1]],"11382":[[746,5,1]],"11383":[[746,6,1]],"11384":[[746,12,1]],"11385":[[746,12,1],[3536,12,0],[3131,12,0],[1372,12,0]],"11386":[[746,7,1],[859,7,1],[35196,7,1]],"11388":[[746,8,1],[1213,8,0]],"11390":[[947,0,0],[15421,0,0],[18988,0,0],[42607,0,0],[30892,0,0],[42160,0,0],[31044,0,0],[13771,0,0]],"11405":[[324786,2,0]],"11413":[[15592,8,0],[9665,8,0],[879,8,0],[6114,8,0]],"11424":[[1360,8,0]],"11429":[[433,9,1]],"11435":[[16442,1,0]],"11438":[[41503,2,0]],"11439":[[37309,5,0],[27629,5,1]],"11440":[[29682,5,0],[188520,5,0]],"11441":[[112674,5,0],[217185,5,0],[188520,5,0],[21468,5,0],[121899,5,0],[169922,5,0],[111031,5,0],[24014,5,0],[95358,5,0],[16081,5,0],[14030,5,1]],"11442":[[197578,4,0]],"11443":[[11202,6,1]],"11444":[[43503,8,0],[30574,8,0],[1810,8,0]],"11445":[[34233,7,1],[10297,7,0],[21468,7,0],[170343,7,0]],"11456":[[1934,8,1],[10876,8,0]],"11460":[[1934,8,1],[10876,8,0]],"11472":[[1366,2,1],[1578,2,0],[9549,2,0],[769,2,0]],"11478":[[769,0,0]],"11488":[[84298,3,0],[31507,3,0],[770,3,1]],"11489":[[79757,8,1],[79760,8,1],[13847,8,0],[259361,8,0],[81829,8,0]],"11491":[[101653,7,0],[43187,7,0],[193547,7,0],[2769,7,1],[98364,7,0],[44711,7,0],[65488,7,0],[38724,7,0],[248,7,0],[11897,7,0]],"11492":[[3078,0,1],[12311,0,0],[770,0,0]],"11493":[[104211,0,0],[25016,0,0]],"11498":[[770,0,1]],"11528":[[45219,1,0]],"11558":[[51104,9,0]],"11593":[[25670,4,0],[43798,4,0],[19140,4,0],[18783,4,0],[21622,4,0]],"11614":[[745,1,0],[745,3,0]],"11625":[[1715,6,0]],"11632":[[22178,5,0],[52362,5,0]],"11649":[[9390,2,0],[9390,3,0],[786,3,1]],"11650":[[9598,6,0]],"11651":[[9598,2,0],[76341,2,0]],"11657":[[8741,6,0],[786,6,0]],"11661":[[786,0,0],[1371185,0,0]],"11696":[[776503,2,1]],"11701":[[3558,0,1],[3580,0,0]],"11714":[[1407,7,0]],"11783":[[18019,2,0],[14328,0,1]],"11801":[[313369,8,1]],"11823":[[8054,7,0]],"11836":[[22638,8,0],[23383,8,1]],"11845":[[783,3,1]],"11847":[[783,4,1]],"11848":[[66027,4,0],[11816,4,0],[783,4,1]],"11850":[[54663,0,0]],"11856":[[10161,0,1],[7984,0,0],[3131,0,0],[7345,0,1],[72976,0,1],[400617,0,0]],"11857":[[15421,0,0],[13665,0,1]],"11859":[[38953,0,1]],"11880":[[792,6,1]],"11905":[[10238,4,1],[5961,4,1],[10644,4,0]],"11916":[[40732,0,0],[29454,0,0]],"11959":[[10269,8,0]],"11968":[[14703,4,0]],"11988":[[11121,4,1]],"11993":[[77744,3,0],[804,3,1],[107443,3,1]],"11994":[[804,3,0]],"11995":[[32568,3,0],[804,3,0]],"11996":[[20853,3,0]],"11997":[[804,6,0],[16085,6,0],[16241,6,0]],"11998":[[804,0,0],[40687,0,0]],"12007":[[802,3,0]],"12009":[[18988,1,0]],"12015":[[396,6,0],[829,6,0],[12502,6,0]],"12017":[[396,8,1],[829,8,0],[31121,8,0],[18254,8,0],[2148,8,0],[8592,8,1]],"12020":[[829,7,0],[42222,7,0]],"12052":[[1934,0,1]],"12061":[[808,3,0]],"12074":[[11307,0,0],[11050,0,0]],"12083":[[808,3,0]],"12111":[[136799,5,0]],"12112":[[840,9,0],[152,9,0],[78,9,0]],"12113":[[11778,3,0]],"12114":[[11778,1,1],[11778,2,1],[11778,3,0]],"12119":[[11165,4,0]],"12130":[[820,3,0]],"12133":[[391713,0,0]],"12134":[[107285,0,0]],"12140":[[821,3,1],[30080,3,0]],"12142":[[35412,5,0],[1941,5,1],[11576,5,0],[11576,5,0],[30298,5,0]],"12143":[[32684,6,0],[11414,6,0],[35412,6,0],[1908,6,0],[821,6,0],[11576,6,0]],"12145":[[24481,7,0],[61430,7,0],[11426,7,0],[20127,7,0],[3111,7,0],[28296,7,0],[78331,7,1],[33734,7,0],[2006,7,0],[821,7,0],[43017,7,0],[30080,7,0],[28270,7,0],[32489,7,0]],"12147":[[43881,0,0],[16515,0,1],[42390,0,1],[20758,0,0],[14554,0,0],[11331,0,0],[1908,0,0],[821,0,0],[1879,0,0]],"12149":[[21454,0,0]],"12150":[[821,0,1],[48364,0,0],[42222,0,0]],"12151":[[41131,0,0],[25673,0,0],[11426,0,0],[821,0,0]],"12201":[[824,2,0]],"12205":[[824,7,1]],"12235":[[840,4,1],[11778,4,0],[38557,4,0],[9676,4,0]],"12238":[[851,1,0],[851,3,0],[14320,1,0],[14320,3,0],[50363,1,0],[826,1,1],[947,1,1],[907,1,0],[15927,1,0],[15927,6,0],[15927,3,0]],"12240":[[826,3,1]],"12241":[[826,5,1]],"12242":[[826,4,1]],"12243":[[66775,8,0]],"12246":[[10911,12,0],[947,12,1],[15421,12,0]],"12247":[[681,12,0],[15927,12,0]],"12248":[[32961,0,0],[826,0,1],[43139,3,0],[11,0,0],[47282,0,0]],"12249":[[826,0,0]],"12258":[[1715,8,0],[4982,8,0]],"12264":[[9289,8,0]],"12266":[[43103,0,1],[30080,0,0]],"12277":[[11202,3,1]],"12279":[[51395,4,0],[28571,4,0]],"12280":[[46623,8,0],[11897,8,0]],"12288":[[829,2,0]],"12291":[[829,8,0],[31121,8,0],[9549,8,0]],"12292":[[4952,8,0],[15121,8,0],[10514,8,0],[829,8,0]],"12307":[[174116,4,0],[111310,4,0],[112284,4,0],[43518,4,0],[52440,4,0],[909,4,0],[99351,4,0],[108994,4,0],[43189,4,0],[91419,4,0],[43336,4,0],[16563,4,0],[134288,4,0]],"12308":[[27367,0,0],[37631,0,0]],"12329":[[80255,0,0]],"12330":[[43469,3,0],[5156,3,0],[833,3,0]],"12342":[[3482,3,0]],"12346":[[25670,8,0],[94241,8,0],[60488,8,0],[15855,8,1],[39407,8,0],[967,8,1],[25105,8,0],[595,8,1],[12708,8,0],[28270,8,0],[32489,8,0],[42618,8,0],[10671,8,0],[11123,8,0]],"12347":[[4952,8,0]],"12348":[[61109,8,0],[43785,8,0],[60488,8,0],[15855,8,1],[39407,8,0],[4952,8,0],[967,8,1]],"12349":[[43798,8,0],[23033,8,0],[81751,8,0],[193733,8,0],[967,8,1]],"12362":[[1859,3,0],[32194,3,0],[13528,3,0],[16535,3,1]],"12401":[[838,2,0],[11,2,0]],"12407":[[838,0,0]],"12419":[[6341,6,0],[9326,6,0]],"12432":[[9277,2,1],[103,2,0]],"12433":[[9277,2,1],[103,2,0]],"12436":[[840,8,0]],"12437":[[840,8,0]],"12438":[[5279,2,0]],"12446":[[935,0,0],[10322,0,0]],"12493":[[996,3,0],[16090,3,0]],"12495":[[15919,8,0],[40885,8,1],[239,8,0],[82792,8,0],[9289,8,0],[23574,8,0]],"12510":[[62,8,0]],"12515":[[43443,0,0],[43386,0,1],[10910,0,0]],"12516":[[11541,0,1]],"12519":[[9675,0,0]],"12529":[[1391,3,0]],"12533":[[68734,12,0],[426426,12,0],[1054867,12,0]],"12614":[[9426,10,1]],"12618":[[73873,10,0]],"12647":[[7863,0,0]],"12651":[[12614,8,0]],"12653":[[19995,8,1]],"12689":[[28571,0,0],[11002,0,0]],"12718":[[28093,3,0]],"12719":[[851,3,0],[14320,3,0],[6003,2,0]],"12720":[[1092,4,1]],"12725":[[851,0,0]],"12726":[[53939,0,0]],"12727":[[11113,0,0]],"12758":[[2383,6,0]],"12787":[[753342,8,0]],"12804":[[20283,1,0],[20283,2,0],[42122,1,0],[42122,2,0]],"12824":[[10020,2,0]],"12832":[[857,3,0]],"12841":[[860,3,0],[11005,2,0]],"12846":[[37749,4,0],[12185,4,0],[11519,4,0],[11519,9,0],[860,4,0],[34322,4,0]],"12848":[[9552,8,0],[37774,8,0]],"12862":[[9570,9,0]],"12869":[[12335,8,0],[42453,8,0]],"12870":[[42453,8,0]],"12890":[[862,3,0],[10681,3,0],[14160,3,0],[150540,3,0]],"12891":[[862,3,0]],"12892":[[862,3,0]],"12893":[[862,3,0]],"12920":[[9277,3,1],[858,3,0]],"12921":[[858,3,0]],"12924":[[95949,5,0]],"12950":[[903,0,1]],"12952":[[859,3,1],[4347,3,0],[600354,3,1]],"12954":[[859,2,0]],"12955":[[859,2,0]],"12961":[[859,8,1]],"12969":[[17887,0,0]],"12996":[[866,3,0],[87827,3,0]],"12997":[[1715,2,0],[866,2,0]],"12998":[[866,2,0]],"13005":[[866,6,0]],"13008":[[866,8,0]],"13009":[[10549,7,0],[4518,7,0],[866,7,0],[4517,7,1],[457136,7,0],[556678,7,0]],"13022":[[792,0,0]],"13026":[[43336,0,0]],"13152":[[152532,10,1]],"13179":[[16869,12,0]],"13227":[[5915,6,0],[82693,6,0],[168672,6,0]],"13235":[[9451,3,0],[9675,1,0],[9675,3,1],[65057,2,0],[65057,1,0],[65057,3,1],[129670,1,0]],"13240":[[1422,0,0],[45317,2,0]],"13242":[[921,0,0],[840430,0,0]],"13265":[[11202,1,1]],"13267":[[25673,3,1],[59087,3,0],[43258,3,0],[826,3,1],[947,3,0]],"13269":[[16081,2,0]],"13270":[[38023,4,0],[43810,4,0],[218302,4,0],[29882,4,1],[84084,4,1],[17645,4,1],[44533,4,0],[42567,4,0],[4460,4,0],[29912,4,0],[24973,4,0],[53879,4,0],[16520,4,0],[17352,4,0],[1940,4,0],[8095,4,1],[3010,4,0],[36815,4,0]],"13286":[[29376,3,0],[17640,3,0]],"13288":[[32610,5,0],[43819,5,0],[43819,5,0],[27017,5,0],[31513,5,0],[29380,5,1],[31516,5,1],[25209,5,1]],"13289":[[2769,6,0],[17281,6,1]],"13290":[[54635,8,0],[22387,8,0],[26516,8,0]],"13292":[[27367,9,0],[18770,9,1],[108994,9,1]],"13293":[[830,9,0]],"13294":[[17889,0,0]],"13296":[[872,0,0]],"13299":[[1725,0,1]],"13301":[[18900,5,0],[84511,5,0],[70591,5,0],[24961,5,0],[873,5,0],[873,5,0],[873,2,0]],"13304":[[873,8,0]],"13306":[[188927,10,0]],"13307":[[873,0,0]],"13309":[[873,0,0],[273895,2,0]],"13313":[[26522,0,0]],"13317":[[947,3,0],[907,3,1],[874,3,1]],"13321":[[947,8,1],[907,8,1],[17917,8,1],[38646,8,1],[5183,8,0],[15927,8,0]],"13323":[[46067,12,0]],"13324":[[874,0,1],[11450,0,0]],"13325":[[25016,0,0],[43136,0,1],[874,0,0]],"13326":[[28145,0,0]],"13333":[[42724,0,0],[42626,0,0],[46067,0,0],[42222,0,1],[40775,0,0],[8293,0,0]],"13336":[[995,5,1],[218086,5,0]],"13338":[[42641,4,0],[875,4,1],[42401,4,0],[193733,4,0]],"13350":[[93313,6,0]],"13352":[[113207,0,0],[29740,0,0],[92667,0,0],[74469,0,1],[43278,0,0],[126781,0,0]],"13410":[[840,9,0]],"13457":[[36955,9,0],[597,9,1]],"13520":[[37799,3,1],[60308,3,0],[396371,3,0],[556984,3,0]],"13555":[[27456,0,0]],"13556":[[85634,0,0]],"13563":[[31918,2,0],[10633,1,0],[14811,1,0],[14811,2,0],[26522,2,0],[2039,1,0],[2039,2,0]],"13565":[[5923,0,0]],"13567":[[36492,0,0],[11326,0,0]],"13568":[[114081,0,0]],"13571":[[17136,5,0],[887,5,1],[19490,5,0],[43443,5,0],[80806,5,0],[84567,5,0],[8356,5,0],[37596,5,0],[40739,5,0]],"13572":[[87445,8,0],[15,8,0],[19140,8,0],[48127,8,0],[81751,8,0]],"13574":[[2769,7,1],[46011,7,0],[3111,8,0],[3111,7,0],[18283,7,0],[4825,7,0],[16520,7,1],[1940,7,0],[33726,7,0],[1725,7,1],[25105,7,0],[8095,7,1],[396,7,1],[25560,7,0],[14030,7,0],[80844,7,0]],"13576":[[104209,0,0],[3019,0,1],[22692,0,0],[887,0,1],[104394,0,0]],"13580":[[887,0,1]],"13589":[[97,7,0]],"13626":[[3291,8,0],[614560,8,1]],"13652":[[3121,0,0]],"13718":[[891,2,0]],"13721":[[891,6,0],[16323,6,0],[11816,6,0]],"13723":[[31121,8,0],[891,8,1],[12185,8,1],[2148,8,0]],"13724":[[17978,0,0],[891,0,0],[12102,0,0],[21259,0,0]],"13726":[[10774,0,0]],"13745":[[783,5,0]],"13778":[[43188,3,0]],"13780":[[15919,2,1],[43136,2,0]],"13782":[[20139,8,0]],"13784":[[11426,0,0],[22013,0,1],[898,0,0],[23954,0,0]],"13789":[[102541,0,0],[113167,0,0]],"13802":[[43896,3,1],[52859,3,0],[15807,3,0],[30054,3,0]],"13809":[[967,4,1],[25105,4,0]],"13816":[[43130,0,0]],"13820":[[17661,0,0],[17661,0,1]],"13838":[[7093,8,0]],"13839":[[194,8,0],[2841,8,0]],"13848":[[914,0,0],[914,3,0],[30588,3,0],[28971,5,1]],"13860":[[903,3,0]],"13861":[[11694,3,0],[903,3,0],[968,3,1]],"13864":[[21622,8,0],[2006,8,0],[23518,8,0]],"13866":[[43111,7,0],[43046,7,0],[129165,7,0],[212713,7,0],[104759,7,0]],"13867":[[42470,12,0],[14328,12,0],[829,12,0]],"13944":[[20416,12,0]],"13957":[[61647,5,1],[61646,5,0],[61645,5,0],[218312,5,0],[29601,5,0],[33112,5,0],[218098,5,0]],"13958":[[218367,8,0],[218347,8,0],[61646,8,0],[61645,8,0],[188123,8,0],[61109,8,0],[43785,8,0],[60488,8,0]],"13960":[[61649,12,0],[165917,12,1],[188123,9,0],[28421,9,0],[218312,12,0],[95320,12,0],[28426,9,0],[60488,12,0],[15855,12,0],[64145,12,0],[30022,12,0]],"13963":[[94917,0,0]],"13973":[[3089,6,0]],"13974":[[16442,8,0],[120747,8,0],[2428,8,0]],"13980":[[2769,1,0],[17281,1,1]],"13981":[[909,3,0]],"13982":[[909,3,0]],"13983":[[32610,5,0],[43819,5,0],[43819,5,0],[27017,5,0],[909,5,0],[17889,5,1],[40633,5,0],[131504,5,0],[42991,5,0]],"13984":[[28000,6,0]],"13992":[[43705,0,1]],"13996":[[42342,0,0]],"14001":[[11209,0,0]],"14004":[[907,6,0]],"14005":[[11202,8,1],[38646,8,1],[5183,8,0]],"14006":[[947,8,1],[907,8,1],[36815,8,0],[25560,8,0]],"14007":[[907,7,1],[17917,7,0],[10705,7,1]],"14011":[[907,0,0],[42122,0,0]],"14027":[[150778,0,0]],"14028":[[914,0,0]],"14054":[[1051,2,1]],"14060":[[43111,0,0]],"14094":[[14902,4,0],[10236,4,0]],"14097":[[12614,8,0]],"14098":[[147357,8,0],[11165,8,0]],"14192":[[62204,10,1],[13853,10,0],[11673,10,0],[6114,10,1],[817,10,0],[8843,10,0]],"14227":[[43039,1,0],[43039,3,0]],"14229":[[143065,3,0]],"14237":[[27030,7,0]],"14250":[[935,3,0]],"14255":[[4952,3,1],[9660,3,0]],"14257":[[23148,8,0]],"14258":[[38151,8,0]],"14261":[[43136,0,1]],"14282":[[939,3,0]],"14283":[[84097,5,1],[78734,5,0],[148675,5,0],[118328,5,0]],"14284":[[19075,4,1],[15855,4,1],[204294,4,0]],"14299":[[91727,0,0],[27367,0,0]],"14353":[[50030,3,0],[43360,8,0]],"14356":[[130374,5,0],[13850,5,0]],"14371":[[22522,0,0]],"14386":[[614917,5,0]],"14392":[[12162,2,1],[12162,1,1],[97630,2,0]],"14393":[[10436,3,0],[3131,3,0],[661539,3,0]],"14411":[[72241,9,0]],"14431":[[10299,4,0],[5919,4,1]],"14433":[[5919,8,0]],"14444":[[11,9,1]],"14446":[[27029,2,0]],"14448":[[41465,8,0],[62000,8,0]],"14450":[[114057,0,0]],"14459":[[1654,9,1]],"14460":[[10776,9,0]],"14477":[[149258,4,0]],"14490":[[15600,2,0]],"14491":[[967,6,0]],"14492":[[967,8,1]],"14493":[[64605,7,0],[967,7,1],[32611,7,0],[103709,7,0],[108869,7,0],[30080,7,0],[49683,7,0],[25445,7,0],[85290,7,0],[12335,7,0]],"14494":[[43187,7,0],[967,7,1]],"14499":[[10671,12,0],[9277,12,0],[11123,12,1]],"14500":[[23383,0,0],[94608,0,0]],"14501":[[11620,0,0],[967,0,1],[5052,0,1],[26186,3,0]],"14502":[[25430,0,0]],"14504":[[43492,0,0]],"14513":[[99674,9,0],[62749,9,0],[96366,9,0],[32558,9,1]],"14520":[[14554,1,0]],"14523":[[10633,2,1]],"14526":[[13,10,0],[857,10,0]],"14528":[[16520,0,1]],"14535":[[968,2,0]],"14541":[[968,0,0]],"14563":[[42814,0,0]],"14566":[[32568,3,0]],"14569":[[22657,4,0],[43806,4,0],[53779,4,0],[15807,4,0],[48127,4,0],[65550,4,1],[11331,4,0],[24748,4,1],[20620,4,0],[39282,4,0]],"14588":[[10333,3,0]],"14590":[[11416,7,0]],"14639":[[30197,3,1],[11072,5,0],[3034,3,0]],"14643":[[22692,1,0],[22692,3,1],[31623,1,0],[17761,1,0]],"14646":[[43838,3,0],[84084,3,1],[21468,3,0]],"14647":[[4825,5,0]],"14648":[[60400,4,0],[43266,4,1],[110628,4,0],[43516,4,1],[18050,4,0],[43471,4,1]],"14653":[[21291,10,0],[38722,10,0],[1233413,10,0]],"14674":[[39938,1,0],[981,1,0],[41206,1,0],[24481,1,0],[11113,1,1]],"14676":[[166010,3,0],[981,3,1]],"14677":[[3116,3,1],[9040,3,0],[31657,3,1]],"14678":[[62567,4,1],[43824,4,0],[3022,4,0],[27367,4,1],[37631,4,0],[13528,4,0],[18019,4,0],[28000,4,1],[17281,4,1],[23724,4,0]],"14679":[[43443,6,0]],"14683":[[981,0,0]],"14685":[[23101,0,0]],"14701":[[40478,0,0]],"14702":[[1578,0,0]],"14713":[[873,10,0]],"14724":[[2075,3,0]],"14726":[[17661,4,0],[2897,4,1],[28577,4,0]],"14727":[[1712,7,0],[23574,7,0],[42737,7,0],[10236,7,0]],"14729":[[43103,0,0]],"14730":[[13528,0,0],[16559,0,0],[982,0,0]],"14743":[[983,3,0]],"14745":[[983,6,0]],"14747":[[983,8,0]],"14765":[[197,12,1],[754,12,0],[2503,12,1],[37724,12,1]],"14767":[[2924,9,0],[602,9,1]],"14779":[[2161,8,1],[10803,8,0],[15739,8,0]],"14780":[[42473,8,0],[10803,8,0]],"14824":[[43132,3,0],[37089,3,1],[3084,3,0]],"14826":[[33729,8,0],[56168,8,0],[9277,8,1]],"14827":[[7227,7,0]],"14828":[[147357,12,0]],"14829":[[578,12,1]],"14830":[[42459,0,0],[2039,0,0]],"14838":[[14328,3,0],[988,3,0]],"14839":[[988,3,0]],"14840":[[988,3,0]],"14841":[[11816,2,0]],"14843":[[31603,4,0]],"14846":[[12584,8,0],[988,8,0]],"14855":[[82474,1,1],[84299,1,1]],"14857":[[27367,3,1],[22387,3,0]],"14859":[[42852,3,0],[27367,3,1],[22387,3,0]],"14861":[[94209,5,0],[43350,5,1],[11085,5,0],[11085,5,0]],"14864":[[111470,4,0],[2202,4,0],[17641,4,0],[19049,4,1]],"14865":[[16515,6,0]],"14867":[[38804,7,0],[28571,7,1],[29993,7,1],[193547,7,0],[98328,7,0],[185197,7,0]],"14869":[[109970,0,0]],"14870":[[54569,0,0]],"14873":[[31507,0,0],[43739,0,0]],"14875":[[25430,1,0],[25430,3,0],[990,1,0],[990,2,0],[990,3,0]],"14876":[[990,3,0]],"14878":[[28571,8,1],[990,8,1],[28145,8,0]],"14879":[[990,8,1],[47249,8,1],[3010,8,0],[37774,8,0]],"14880":[[18254,12,0]],"14882":[[990,0,0]],"14895":[[11778,2,1]],"14897":[[11778,2,1]],"14915":[[1574,8,1],[10197,8,0],[400650,8,0]],"14930":[[5769,5,1],[993,5,0]],"14932":[[19957,8,0]],"14933":[[4703,7,0]],"14941":[[42593,3,0]],"14957":[[9443,3,1]],"14959":[[68094,5,0]],"14960":[[995,4,0],[65587,4,0]],"14961":[[995,6,0]],"14962":[[995,6,0],[4461,6,0],[8095,6,0],[11123,6,0]],"14963":[[151914,8,0],[22657,8,0],[995,8,0]],"14965":[[27973,0,0],[11016,0,1],[17761,0,0]],"14972":[[43739,5,0]],"14973":[[60216,8,0],[27854,8,0]],"14974":[[43865,0,0],[29884,0,0],[996,0,0],[21635,0,0]],"15005":[[31657,6,0]],"15017":[[11774,10,1],[9339,10,0],[87492,10,0]],"15020":[[10681,3,0]],"15127":[[41876,3,0]],"15131":[[16858,4,0]],"15152":[[17978,0,0]],"15175":[[1051,1,1],[9552,1,0]],"15189":[[1052,1,0],[1052,3,0]],"15191":[[3520,3,0],[1052,3,0],[7857,3,0]],"15193":[[14670,5,1]],"15197":[[38953,0,0]],"15205":[[1052,3,0]],"15226":[[4147,12,0]],"15244":[[361743,3,0]],"15293":[[1088,0,0]],"15316":[[13155,9,0]],"15327":[[1124,8,0],[155,8,0],[157336,8,0],[374720,8,0],[369972,8,0],[577922,8,0],[402431,8,1]],"15329":[[2759,7,1]],"15330":[[197,10,1]],"15332":[[754,12,0],[13475,12,0],[44048,12,0]],"15347":[[2062,5,0],[14160,5,1]],"15349":[[140607,6,0]],"15350":[[140607,6,0]],"15356":[[8619,9,0],[74,9,0],[1726,9,0],[10138,9,0],[24428,9,0],[68721,9,0],[100402,9,0],[283995,9,0],[299536,9,0],[299534,9,0],[550988,9,0],[634649,9,0],[505642,9,0]],"15378":[[21631,1,0],[1092,1,0],[17917,1,1]],"15379":[[21631,3,0]],"15384":[[1092,6,0]],"15389":[[42501,3,0],[23954,1,0],[1786,3,0]],"15425":[[9800,5,0]],"15436":[[854,9,0]],"15493":[[12162,4,0]],"15524":[[1883,7,0],[11831,7,0],[284054,7,1],[505642,7,1],[1233413,7,0]],"15532":[[4982,0,0]],"15557":[[3033,3,1],[1574,3,0]],"15565":[[1125,0,1]],"15571":[[1125,5,0],[1125,5,0],[1125,5,0]],"15573":[[1677,7,0],[1125,7,0]],"15670":[[1162,3,0]],"15671":[[42731,2,0]],"15726":[[1165,2,0]],"15727":[[1165,2,0],[205220,2,0]],"15728":[[1165,2,0]],"15730":[[1165,3,0],[11499,3,0]],"15734":[[1165,7,0],[315664,7,0],[423899,7,0]],"15735":[[11318,0,0],[5279,0,0],[1165,0,1],[36811,0,0]],"15758":[[1574,0,0]],"15788":[[11318,0,0]],"15813":[[10776,5,0],[10144,5,1],[10144,5,1],[10144,5,0],[10020,5,1],[10020,5,1],[10020,5,0],[10020,5,0],[812,5,1],[812,5,1],[812,5,0],[10530,5,1],[10530,5,1],[10545,5,0],[11970,5,0],[4523,5,0],[4523,5,0],[4523,5,0],[38757,5,0]],"15841":[[9008,6,0],[4464,6,0],[68734,6,1],[97630,6,0],[205596,6,0]],"15842":[[5503,6,0]],"15845":[[8592,10,1],[155,10,0]],"15847":[[22,9,0]],"15849":[[4437,9,0],[9350,9,0]],"15877":[[11257,8,1]],"15894":[[10681,12,0],[14160,12,0],[10193,12,0]],"15901":[[1955,2,0]],"16085":[[30080,0,0]],"16176":[[9281,8,0]],"16177":[[87827,12,0],[335984,12,0],[438631,12,1],[693134,12,1]],"16178":[[814,10,1],[11002,10,0],[8989,10,1],[9602,10,0],[522,10,1],[9327,10,1],[607,10,1],[9822,9,0],[6522,10,0],[8871,10,1],[9757,10,0],[7978,10,1]],"16294":[[274,1,1]],"16296":[[274,2,1]],"16297":[[274,2,1]],"16298":[[274,2,1]],"16327":[[16619,0,1]],"16329":[[31052,2,0]],"16331":[[1051,4,0],[9552,4,0],[10774,4,0],[9576,4,0],[12160,4,0]],"16363":[[858024,11,0]],"16364":[[12783,8,0]],"16368":[[49047,5,1]],"16391":[[1360,5,0]],"16395":[[17435,3,0]],"16396":[[17435,3,0]],"16398":[[8967,2,0]],"16403":[[2721,6,1]],"16405":[[1360,8,0]],"16431":[[332562,0,0]],"16447":[[1365,3,0]],"16448":[[1365,3,0]],"16475":[[4995,0,0]],"16483":[[1366,0,0],[1366,3,0],[312221,0,0]],"16513":[[1366,1,1]],"16514":[[1366,2,1],[1578,2,0],[9549,2,0]],"16515":[[1366,6,1]],"16519":[[4437,10,0],[11177,10,1],[13853,10,0],[199,10,0]],"16521":[[14815,12,0],[10730,12,0],[1366,12,0]],"16523":[[5122,0,0],[1366,0,0]],"16552":[[1369,12,0]],"16675":[[11386,6,0]],"16683":[[370172,12,0]],"16729":[[2567,2,0],[1422,2,1],[44826,2,0],[424694,2,0]],"16732":[[45609,4,0],[3635,4,0]],"16736":[[197,12,1],[1372,12,0],[64690,12,0],[281957,12,0]],"16745":[[25893,3,0],[1377,3,0]],"16747":[[25893,3,0],[1377,3,0],[42458,3,0]],"16748":[[43435,5,0],[179057,5,0],[11426,5,0],[39940,5,0],[43199,5,0]],"16750":[[84298,4,0],[76499,4,0],[13320,4,0]],"16751":[[11356,6,0]],"16753":[[126777,8,0],[43785,8,0],[15855,8,1],[39407,8,0]],"16755":[[2438,8,0],[39495,8,0]],"16757":[[24167,0,1],[49687,0,0]],"16759":[[38724,0,0]],"16851":[[10139,0,0]],"16861":[[39013,0,0]],"16862":[[42726,1,0],[42726,3,1],[139851,3,0]],"16863":[[10712,3,0]],"16888":[[38805,2,0]],"16893":[[42401,8,0],[1725,8,1]],"16896":[[34322,0,0]],"16897":[[11414,0,0],[38805,0,1]],"16927":[[11673,0,0]],"16935":[[31052,0,1],[1541,0,0]],"16939":[[10403,3,0]],"16940":[[38718,0,1]],"16961":[[773,3,1],[10193,3,0]],"16985":[[1417,8,1],[426426,8,0]],"16995":[[1417,8,1]],"17004":[[1417,5,0]],"17016":[[11386,1,0],[11386,3,1]],"17018":[[339419,0,0]],"17051":[[44115,0,0]],"17115":[[1164,6,0]],"17140":[[773,0,0]],"17141":[[2898,0,0]],"17144":[[773,2,0]],"17147":[[45317,6,0],[614917,6,0]],"17165":[[8293,8,1],[1245,8,0],[1439,8,0]],"17166":[[40775,7,0],[11257,7,1],[26371,7,0],[8293,7,0],[1245,7,0],[4584,7,0],[1439,7,0],[5279,7,0],[45269,7,0],[76341,7,1],[337404,7,1],[754609,7,0]],"17169":[[40082,5,0]],"17171":[[1440,3,0]],"17172":[[129670,2,0]],"17173":[[129670,2,0]],"17183":[[1440,0,0]],"17221":[[11382,8,0]],"17288":[[76203,0,0],[321697,0,0]],"17315":[[438631,2,0],[693134,2,0]],"17352":[[11159,0,0]],"17397":[[1541,3,1]],"17399":[[9281,6,1],[1541,6,0]],"17419":[[294016,0,0]],"17427":[[329865,12,0]],"17428":[[502033,12,1]],"17439":[[342737,3,0]],"17447":[[1548,3,0]],"17448":[[1548,3,0]],"17451":[[1640,2,1]],"17455":[[4922,6,0],[37799,6,1],[65754,6,1]],"17496":[[974950,2,0],[974950,1,0],[974950,3,0],[974950,5,1]],"17558":[[43039,5,1]],"17604":[[12162,0,0],[23168,0,0]],"17633":[[1574,1,0]],"17634":[[1574,2,1]],"17665":[[61280,2,0],[61280,3,0]],"17668":[[43805,4,0],[111470,4,0],[60488,4,0],[63617,4,0],[58035,4,0],[41465,4,0],[43443,4,1],[11620,4,0],[65212,4,0]],"17669":[[97226,4,0],[61646,4,0],[218312,4,0],[43443,4,1]],"17670":[[110306,8,0],[28571,8,1],[43358,8,0],[43336,8,0],[173,8,1],[17984,8,0],[433,8,0],[12335,8,0]],"17675":[[515001,7,0]],"17698":[[10765,3,0]],"17714":[[49046,12,0]],"17752":[[11426,0,1]],"17753":[[39075,1,0],[50600,0,1]],"17755":[[112284,0,0],[122884,0,0]],"17761":[[34106,4,0],[38914,4,0],[31206,4,0]],"17762":[[1585,6,0],[25673,6,1],[1712,6,0],[28577,6,0]],"17763":[[134914,8,0],[30574,8,0]],"17785":[[10858,3,0]],"17786":[[10858,3,0]],"17814":[[38714,3,0],[75641,3,0]],"17816":[[9008,6,0]],"17825":[[329865,2,0]],"17828":[[50014,2,0]],"17838":[[424694,0,1]],"17843":[[215302,3,0]],"17867":[[14160,3,0],[314365,1,0],[314365,3,1]],"17882":[[337674,0,0]],"17883":[[45317,1,0],[82693,1,0],[82693,3,0],[168672,1,0],[168672,3,0]],"17915":[[16905,5,0],[37658,5,1],[43884,5,0],[43278,5,0]],"17949":[[2148,6,0]],"17951":[[4148,8,0]],"17992":[[2604,12,0],[820,12,0],[4464,12,0],[475557,12,0],[511809,12,0],[661539,12,0]],"18050":[[1124566,0,0]],"18054":[[1164,0,0]],"18156":[[10328,0,1]],"18173":[[25566,8,0],[30890,8,0]],"18174":[[25566,8,0]],"18179":[[1623,3,0]],"18213":[[39543,3,0]],"18216":[[30080,0,0]],"18249":[[42489,0,0]],"18251":[[1633,3,0]],"18253":[[1633,3,0]],"18265":[[19995,4,1]],"18267":[[24032,3,0],[9576,3,0]],"18269":[[785084,0,1]],"18277":[[22881,0,1],[49047,0,0]],"18288":[[10476,0,0]],"18293":[[1640,5,0]],"18345":[[10161,0,1]],"18349":[[2118,2,0]],"18364":[[396,0,0]],"18365":[[396,0,1]],"18371":[[173713,12,0],[40885,12,1],[27029,12,0],[72354,12,0],[13671,12,0],[11113,12,1],[11575,12,0],[396,12,0]],"18378":[[61280,1,0],[61280,2,0]],"18387":[[5503,6,0]],"18391":[[11694,0,1]],"18492":[[1653,3,0]],"18558":[[1675,3,0]],"18574":[[77650,3,0]],"18588":[[42146,0,0]],"18593":[[104720,5,0],[43136,5,0]],"18595":[[17801,6,0],[84214,6,0],[65550,6,0],[22201,6,0]],"18596":[[1677,2,0],[1677,1,0]],"18638":[[11571,9,0],[16081,9,1],[11165,9,1]],"18639":[[2161,9,1],[9570,9,0]],"18646":[[18871,0,0]],"18656":[[47921,12,0],[1051,12,0],[551,12,0],[5919,12,0],[61280,12,0],[16323,12,0]],"18664":[[16081,6,0]],"18666":[[24010,0,0]],"18669":[[10911,1,0]],"18686":[[12626,0,0],[713,0,1],[37233,0,0],[11023,0,0]],"18735":[[1712,0,0]],"18737":[[25430,0,1],[1712,0,0]],"18738":[[80616,1,0],[25673,1,1],[25673,2,0],[3110,1,0],[3110,2,0],[1712,1,1],[1712,2,0],[2576,1,0],[2576,2,0]],"18740":[[1712,3,0]],"18741":[[1712,3,0]],"18742":[[1712,2,0]],"18744":[[25673,4,1],[43236,4,0],[2576,4,1],[2428,4,0]],"18746":[[5968,5,1]],"18749":[[9665,12,1],[581,12,1]],"18755":[[433,7,0],[4176,7,0],[24961,8,0],[24961,7,0],[16858,8,1]],"18776":[[1715,3,1]],"18778":[[4484,3,0]],"18792":[[1233413,0,0]],"18793":[[1013850,0,1]],"18794":[[10333,0,0]],"18800":[[3087,6,0],[15807,6,1],[43490,6,0]],"18803":[[41495,0,1]],"18824":[[497828,2,0]],"18844":[[1934,1,0]],"18854":[[24748,1,0]],"18868":[[1725,1,1]],"18892":[[28289,0,1],[10765,0,0]],"18953":[[168672,2,0]],"18986":[[32054,8,0],[9833,8,0]],"18998":[[46797,0,0]],"18999":[[244786,0,1],[517088,0,0]],"19019":[[43130,3,0],[3078,3,1],[24807,3,0],[34106,3,0],[27629,3,0]],"19020":[[31507,0,0],[29451,0,0],[3087,0,0],[3090,0,1]],"19043":[[42458,5,0]],"19045":[[12185,8,1],[10333,8,0]],"19057":[[4708,8,0]],"19058":[[11156,7,0]],"19070":[[2528,7,0]],"19094":[[33668,3,1]],"19102":[[11202,4,0],[5919,4,1],[70926,4,0]],"19103":[[218096,5,0],[14117,5,1],[53879,5,1],[43258,5,0],[106833,5,0],[98508,5,0],[33731,5,0],[11209,5,0],[16638,5,0],[11085,5,0],[121903,5,0],[27759,5,0],[77915,5,1],[131861,5,0],[87886,5,0],[216458,5,0]],"19109":[[185263,0,0]],"19112":[[974950,2,0]],"19131":[[84847,0,0],[14741,0,0],[42168,0,0],[42146,0,0]],"19153":[[29146,0,1]],"19157":[[4464,8,0]],"19159":[[9675,0,0]],"19242":[[4566,1,0],[4566,3,0]],"19249":[[39495,3,0],[42604,3,0]],"19250":[[218330,5,0],[218323,5,0],[218313,5,0],[218304,5,0],[218307,5,0],[10784,2,0]],"19282":[[1062722,2,0]],"19304":[[24134,1,0],[3116,1,1],[45938,1,0]],"19310":[[2907,7,0],[3573,7,0]],"19327":[[43865,0,0]],"19333":[[9576,2,0]],"19334":[[110628,6,0],[27029,6,0]],"19335":[[3116,0,0],[1835,0,0]],"19406":[[91727,0,0],[38914,0,0]],"19408":[[22871,3,0]],"19409":[[13936,6,0],[2897,6,1]],"19414":[[10178,0,0]],"19425":[[39282,5,0]],"19450":[[26617,2,0],[26617,3,0]],"19457":[[43236,1,0],[37451,1,0]],"19459":[[28577,3,0]],"19492":[[14359,0,0],[50014,0,0],[393457,0,1],[615667,0,0]],"19549":[[77412,0,0],[42812,0,0],[43874,0,0],[1859,0,0]],"19550":[[24748,0,1],[92283,0,0],[10322,0,1]],"19573":[[43136,3,0]],"19606":[[62000,1,0]],"19607":[[9062,5,1]],"19640":[[48003,5,0]],"19658":[[12162,2,1]],"19665":[[10669,1,0],[10669,2,0],[32054,1,0],[32054,2,0],[32054,3,0]],"19778":[[1888,8,0]],"19797":[[1890,0,1]],"19799":[[1890,3,0]],"19839":[[54087,0,0]],"19852":[[4922,3,0]],"20019":[[25793,2,0],[25793,1,0]],"20030":[[2721,2,0]],"20061":[[1934,2,1],[1934,3,1]],"20062":[[1934,2,1],[600354,2,0]],"20063":[[1934,2,1],[8055,2,0],[82693,2,0],[381284,2,0]],"20065":[[1934,4,0]],"20066":[[1934,6,0]],"20075":[[11121,5,0]],"20109":[[20416,12,0],[10540,12,0]],"20110":[[679,12,1]],"20124":[[17645,0,0]],"20125":[[1939,0,0],[56135,0,0],[76211,0,0]],"20136":[[12232,4,1]],"20138":[[23383,8,1],[23383,7,1]],"20140":[[14811,12,1],[10784,12,1]],"20141":[[94959,0,0],[11426,0,0],[16520,0,0],[37103,0,0],[43136,0,0],[43047,0,0]],"20152":[[16520,5,1],[17352,5,0],[1940,5,1],[25105,5,0],[11897,5,0],[18978,5,1]],"20153":[[31530,5,0]],"20154":[[4825,8,0]],"20155":[[51044,0,0]],"20158":[[55909,0,0]],"20206":[[44214,2,0]],"20209":[[4922,8,1],[614560,8,1]],"20213":[[38718,3,0]],"20292":[[9300,8,0],[782,8,0]],"20362":[[38731,0,0],[54663,0,0]],"20366":[[123452,0,0],[1976,0,1],[20139,0,0]],"20369":[[34106,0,0]],"20371":[[3087,3,0]],"20391":[[19049,0,0],[62000,0,1],[114081,0,0],[13457,0,0]],"20393":[[74286,0,0]],"20412":[[2897,1,0]],"20418":[[17761,0,0]],"20423":[[11159,2,0]],"20458":[[8967,2,0],[76203,2,1],[273895,2,0],[318846,2,0],[376867,2,1],[429197,2,0],[777245,2,0],[1028196,2,0],[911430,2,0]],"20500":[[32574,3,0],[80941,3,0]],"20504":[[348,9,1],[601,9,1]],"20537":[[1999,2,0]],"20585":[[11873,8,0],[12155,8,1],[615667,8,0],[804095,8,0]],"20593":[[74643,4,0]],"20599":[[13528,3,0]],"20600":[[11426,3,1]],"20601":[[119764,6,0],[39940,6,1],[11694,6,0]],"20629":[[2007,3,0],[9598,2,0],[9598,3,0],[76341,2,0],[76341,1,0]],"20649":[[1640,6,1]],"20674":[[74643,2,1]],"20718":[[11121,2,0]],"20766":[[401847,0,0]],"20897":[[11509,5,0],[243794,5,0]],"20925":[[11,9,1],[152,9,0],[10137,9,0],[557,9,0],[558,9,1]],"20959":[[2623,0,1]],"20968":[[24961,8,0],[16858,8,1]],"21007":[[60308,0,0],[106646,0,0]],"21008":[[43346,3,0],[5506,3,0],[31918,3,0],[1879,3,1]],"21011":[[4952,5,0],[10299,5,0],[10299,5,0],[11694,5,0],[1879,5,0]],"21012":[[11576,6,0],[1879,6,0],[42232,6,0],[31657,3,1]],"21037":[[13763,5,1]],"21041":[[11093,0,0]],"21067":[[11050,8,0]],"21151":[[95402,0,0],[10671,0,0],[15867,0,0],[18254,0,1]],"21204":[[9693,3,0]],"21244":[[9549,6,1]],"21267":[[314365,6,0]],"21277":[[16619,0,0]],"21278":[[2567,0,0]],"21279":[[2075,3,0]],"21281":[[2075,6,0]],"21282":[[2075,0,0]],"21311":[[42861,1,0]],"21315":[[11893,0,0]],"21378":[[4347,2,0]],"21379":[[5143,8,0]],"21456":[[106882,8,0],[29993,8,1],[804,8,0],[6620,8,0],[6844,8,0],[216859,8,0],[88376,8,0],[94917,8,0],[42453,8,0]],"21507":[[16563,2,0]],"21508":[[11085,6,0]],"21510":[[31206,0,0]],"21512":[[46691,3,0],[9040,3,0]],"21514":[[873,5,0]],"21516":[[11527,4,0]],"21548":[[11,9,1],[85,9,1],[609,9,0],[4437,9,0],[620,9,0],[11133,9,0],[562,9,0],[8077,9,0]],"21601":[[23069,5,0]],"21616":[[10435,8,0]],"21644":[[535,5,1],[96,5,0]],"21645":[[16769,8,0]],"21657":[[22947,0,0]],"21672":[[18129,3,0]],"21684":[[496243,2,1],[496243,1,1],[496243,3,1]],"21706":[[1900,2,0]],"21731":[[13370,5,0]],"21736":[[9552,0,0]],"21768":[[9662,5,0]],"21781":[[10299,6,0],[10243,6,0],[1654,6,0],[4985,6,0]],"21786":[[66775,8,0]],"21787":[[665,12,1],[46623,12,0],[11897,12,1],[42797,12,0],[907,12,0],[20379,12,1]],"21806":[[42160,1,0],[42160,3,0]],"21807":[[109424,3,0]],"21813":[[1892,8,0]],"21818":[[12614,0,0]],"21821":[[5919,6,1]],"21846":[[296098,8,0]],"21872":[[13528,8,1],[11897,8,0]],"21873":[[2769,8,1],[32499,8,1],[130424,8,0],[18283,8,0],[28000,8,1],[29592,8,0],[17281,8,1]],"21907":[[11645,7,1]],"21958":[[11816,1,0]],"21964":[[38646,7,1],[12310,7,0]],"21984":[[27205,8,0]],"22031":[[42586,7,0]],"22085":[[43443,4,1],[13909,4,1],[3109,4,1]],"22086":[[13936,6,0]],"22087":[[52362,6,0]],"22088":[[11571,8,0],[8095,8,1],[14030,8,1]],"22089":[[5923,8,0]],"22096":[[2161,6,0]],"22109":[[37258,0,0]],"22483":[[399055,6,0]],"22498":[[286217,2,0]],"22596":[[43811,3,0]],"22598":[[42390,3,1],[42390,3,0],[43811,3,0]],"22600":[[11881,0,1],[102144,0,0]],"22680":[[866,5,1]],"23227":[[3472,3,0]],"23352":[[4011,10,1]],"23393":[[38718,1,0]],"23401":[[9693,6,0]],"23485":[[296098,2,0],[313369,2,0],[556984,2,0],[402431,2,0]],"23550":[[11774,10,1]],"23606":[[1259,3,0]],"23655":[[32054,8,0],[49047,8,0]],"23709":[[26561,0,0]],"23782":[[9374,9,1]],"23787":[[31908,10,0]],"23788":[[6114,10,1],[424,10,0],[31908,10,0],[73873,10,0],[592984,10,0]],"23882":[[123049,0,0],[1078605,0,1]],"23913":[[535,6,0]],"23914":[[9552,6,0],[535,6,0]],"23915":[[1885,0,0]],"23931":[[11448,0,1]],"23964":[[2280,3,0],[11566,3,0],[4464,2,0],[4464,3,0]],"23965":[[2280,3,0]],"23966":[[11030,7,0],[30890,8,0],[11382,8,0]],"23968":[[2323,3,0]],"24006":[[194,12,0]],"24137":[[2493,5,0]],"24178":[[49046,2,0]],"24315":[[54494,5,0],[42593,5,1],[146121,5,0],[216484,5,0]],"24380":[[4484,1,0],[4484,3,0]],"24393":[[5618,0,0]],"24455":[[42726,3,1],[139851,3,0]],"24499":[[1675,0,0]],"24577":[[42451,3,0]],"24657":[[6003,1,0],[48561,8,0]],"24658":[[3520,3,0]],"24662":[[5000,3,0]],"24667":[[19542,6,0]],"24668":[[2587,8,0],[48561,8,0],[11257,8,1]],"24680":[[783,12,0],[1816,12,0]],"24681":[[18254,12,0],[783,12,0],[792,12,1],[9361,12,1]],"24793":[[3110,4,1],[6844,4,0],[37921,4,0],[2428,4,0]],"24797":[[44533,7,0],[8095,7,1],[36815,7,0],[2428,7,0],[31675,7,1]],"24804":[[43869,8,0],[2428,8,0]],"24811":[[10242,0,0]],"24815":[[33667,0,0]],"24820":[[43278,0,1]],"24880":[[1725,0,1]],"24882":[[5967,5,0],[5967,5,0],[5967,3,0],[2433,5,0]],"24937":[[17661,0,1],[32430,0,0],[2438,0,0]],"24939":[[43516,3,0],[11881,3,1],[2438,1,0],[2438,3,1],[10671,3,0]],"25063":[[335984,8,0]],"25162":[[2457,3,0]],"25169":[[71243,6,0]],"25171":[[61645,8,0],[61109,8,0]],"25172":[[43785,8,0]],"25173":[[37658,0,1],[43471,0,0]],"25184":[[1890,2,0]],"25211":[[8367,5,0],[1909,5,0],[25189,5,0]],"25212":[[16769,4,0]],"25316":[[20271,3,1]],"25453":[[664,9,0],[2133,9,0],[8619,9,0]],"25455":[[22881,2,0],[87827,2,0]],"25459":[[87,9,1],[847,9,0]],"25536":[[83995,3,0]],"25550":[[74643,8,0]],"25598":[[9829,1,0]],"25630":[[43103,1,0]],"25633":[[10669,6,0]],"25787":[[25009,0,0]],"25795":[[4789,3,0]],"25800":[[2525,5,0]],"25802":[[16081,8,0]],"25805":[[11706,7,0]],"25950":[[4034,3,0]],"26024":[[2438,2,0]],"26025":[[43898,6,0]],"26026":[[197578,5,0],[91818,5,0],[43529,5,0],[42518,5,0],[192939,5,0],[151857,5,0],[35561,5,0],[40639,5,0],[83360,5,0],[131770,5,0],[51395,5,0],[29372,5,0],[110306,5,0],[121010,5,0],[27854,5,0],[109881,5,0],[109881,5,0],[38804,5,0],[109887,5,0],[29993,5,0],[69605,5,0],[2897,5,1]],"26095":[[2039,3,1],[14359,3,0]],"26157":[[12537,3,0],[139383,3,0]],"26159":[[3529,3,0],[14588,3,0],[20758,3,0],[16563,3,0]],"26160":[[3529,3,0],[14588,3,0],[20758,3,0],[16563,3,0]],"26172":[[705,7,1],[132094,7,0],[42567,7,0],[94529,7,0],[65787,7,0],[89158,7,0],[29912,7,1],[10297,7,0],[43333,7,0],[21468,7,0],[53879,7,1],[43327,7,0],[94257,7,0],[8356,7,0],[98508,7,0],[2576,7,0]],"26174":[[16618,7,0],[43327,7,0],[94257,7,0],[98508,7,0],[2576,7,0],[28367,7,1],[152256,7,0]],"26265":[[37550,1,0],[37550,3,0]],"26268":[[25560,8,0],[2587,8,0]],"26471":[[2604,3,0]],"26483":[[27094,0,0]],"26511":[[2619,3,0]],"26513":[[2623,0,0],[11050,0,0],[10445,0,0]],"26872":[[15421,8,0],[13765,8,0],[46067,8,0],[1955,8,0]],"26984":[[115332,7,0],[9085,7,0]],"27014":[[40732,1,0],[40732,3,0]],"27100":[[602,9,1]],"27319":[[16869,0,1],[68718,0,1]],"27436":[[2721,1,0],[2721,3,0],[15600,3,1]],"27438":[[4781,3,0],[2721,3,0]],"27446":[[1162,0,1]],"27486":[[9479,9,0]],"27518":[[2619,3,0]],"27519":[[2619,3,0]],"27538":[[2623,3,0]],"27554":[[87267,0,0]],"27563":[[10269,0,0]],"27566":[[31657,0,0]],"27578":[[7326,0,0]],"27679":[[9675,2,0]],"27732":[[188116,9,0]],"27920":[[42852,6,0]],"27937":[[16391,8,1],[19957,8,0]],"27952":[[602,9,1]],"27968":[[18646,5,0],[2769,3,1],[17281,5,1],[17281,3,1],[11113,3,0],[37627,5,0],[37627,5,0]],"27969":[[47250,12,1],[43604,12,0],[43894,12,1],[43881,12,1],[43862,12,0],[43849,12,0],[630,9,0],[127570,12,0],[55604,9,0],[43819,12,1],[100010,9,0],[94209,12,0],[27367,9,0],[27367,12,0],[37631,12,0],[18770,9,1],[43501,12,0],[18771,12,0],[108994,9,1],[108994,12,0],[98328,12,1]],"28401":[[556984,2,0]],"28615":[[48831,3,0]],"28633":[[12473,0,0],[399055,0,0]],"28641":[[5334,0,0]],"28642":[[146,3,0]],"28778":[[114875,0,0],[33632,0,0]],"28780":[[2898,3,0]],"28898":[[11010,1,0],[11010,3,0]],"29098":[[43236,2,0],[53939,2,0]],"29137":[[25670,0,0]],"29227":[[359940,2,0],[674324,2,0]],"29233":[[17589,10,0],[1934,10,0]],"29258":[[65203,0,0]],"29259":[[83990,0,0]],"29260":[[47250,0,0],[42816,0,1]],"29279":[[15919,8,0]],"29280":[[126759,8,0],[43443,8,0],[11571,8,0],[30080,8,1],[51054,8,0]],"29313":[[15497,0,1]],"29324":[[17487,6,1]],"29330":[[129553,5,1],[84050,5,0],[49863,5,0]],"29345":[[90395,8,0],[3598,8,1],[16274,8,0],[43802,8,0],[90984,8,0]],"29369":[[3525,0,0]],"29405":[[9829,6,0],[2503,6,1],[109424,6,0]],"29519":[[30630,0,0],[22657,0,0],[13528,0,0],[84050,0,0]],"29522":[[104208,0,0],[81829,0,0],[22387,0,0],[41206,0,1]],"29525":[[190859,2,0]],"29596":[[3019,3,0],[1939,3,0]],"29597":[[3019,3,0]],"29611":[[118340,9,0],[284052,9,0],[402431,9,0]],"29618":[[16515,3,0],[37103,3,0]],"29623":[[43236,0,0]],"29637":[[43839,8,0]],"29654":[[279,10,1],[21291,10,0]],"29655":[[11620,0,0]],"29661":[[43442,0,0]],"29706":[[10765,3,0]],"29707":[[94225,5,0]],"29727":[[129105,5,0],[42294,5,0]],"29737":[[31514,8,0]],"29756":[[43898,3,0]],"29758":[[189005,5,0]],"29791":[[42719,0,0],[3033,0,0]],"29800":[[43443,7,1],[29993,7,1],[94529,7,0],[27191,7,0],[6844,7,0],[20139,7,0],[13671,7,0],[14703,7,1],[15121,7,0],[14689,7,0],[10236,7,0],[39507,7,0]],"29803":[[11293,0,0],[11072,0,0]],"29806":[[27899,3,0]],"29857":[[10549,8,0]],"29891":[[80216,8,0]],"29894":[[139204,7,0]],"29902":[[43039,0,0]],"29903":[[45938,0,0],[10774,0,1]],"29905":[[5544,3,0]],"29962":[[3061,1,0],[72856,1,0],[42816,1,0],[84090,1,0],[11706,1,0]],"29984":[[630,9,0],[55604,9,0],[100010,9,0],[27367,9,0],[98399,9,0],[18770,9,1],[18771,9,0],[108994,9,1],[830,9,0],[69977,9,0],[665,9,1],[11085,9,0]],"29999":[[83989,0,1]],"30003":[[77744,0,1]],"30008":[[14675,1,1],[43739,3,0],[41463,3,0],[17661,1,1],[17661,3,1],[32430,1,0],[52991,3,0],[8356,5,0]],"30009":[[95949,5,0]],"30012":[[15,3,1],[19140,3,0]],"30013":[[17661,6,0]],"30104":[[61646,5,0],[28373,5,0],[109016,5,0],[60488,5,0],[45216,5,0]],"30106":[[8095,8,1]],"30107":[[595,8,1]],"30123":[[20853,0,0],[64828,0,0],[31121,0,1],[75641,0,0]],"30124":[[48994,0,0],[109887,0,0],[65787,0,0],[28575,0,0],[28577,0,1]],"30126":[[46563,0,0]],"30130":[[33112,5,0],[45216,5,0],[26530,5,0],[218095,5,0],[217160,5,0],[50155,5,0]],"30137":[[46932,3,1]],"30149":[[2756,4,0],[2924,9,0]],"30154":[[3598,6,1],[34106,6,0],[3083,6,0]],"30155":[[3078,0,1],[107876,0,0],[42401,0,0]],"30174":[[20758,2,0],[26175,2,0]],"30175":[[5769,8,0],[13580,8,0]],"30176":[[3080,5,0],[43839,5,0],[29872,5,0],[43839,3,0],[43835,5,0],[13485,5,1],[13485,3,0],[53446,5,0],[13368,5,0]],"30181":[[5919,0,0]],"30207":[[3083,3,1],[80616,3,0]],"30208":[[3083,3,0],[38914,3,1],[23159,3,0],[43435,3,0]],"30210":[[80616,0,0]],"30212":[[3083,0,0]],"30225":[[120977,0,0]],"30226":[[3084,0,0]],"30228":[[112705,0,0],[1879,0,0]],"30233":[[33052,0,0],[51571,0,0],[82101,0,0],[16347,0,0]],"30234":[[22657,0,0]],"30249":[[36495,3,1],[36498,3,0],[42879,3,0]],"30253":[[218321,5,0],[90799,5,0]],"30256":[[995,5,1]],"30257":[[995,5,1],[42797,5,0]],"30258":[[51759,4,0],[43902,4,1],[58905,4,0],[113916,4,0],[115425,4,0],[83360,4,0],[63617,4,0],[28304,4,0]],"30259":[[11209,6,0],[10671,6,0],[10514,6,0]],"30267":[[3087,5,1],[43517,5,1],[38697,5,0],[113757,5,0],[17818,5,0],[43491,5,0],[34127,5,0],[43485,5,0],[217153,5,0],[43449,5,0],[94615,5,0],[52848,5,0],[216925,5,0],[14117,5,0],[3111,5,0],[41253,5,0],[13671,5,1],[42622,5,0]],"30268":[[76465,5,0],[3087,5,1]],"30284":[[14710,3,0]],"30288":[[40739,4,0],[82792,4,0],[5923,4,0]],"30294":[[3089,3,0]],"30295":[[32499,3,1]],"30383":[[31052,2,0]],"30491":[[3109,3,0]],"30495":[[43896,0,1],[3109,0,0]],"30507":[[3110,3,0]],"30511":[[3110,0,0]],"30520":[[22692,3,0],[48994,3,0]],"30521":[[22692,3,0]],"30522":[[22692,3,1],[22692,3,0]],"30523":[[43890,3,0],[33667,3,0]],"30526":[[3111,8,0],[43232,8,0],[11113,8,1]],"30527":[[43516,0,0],[43466,0,0],[62000,0,0]],"30537":[[38914,0,0]],"30545":[[4483,7,0]],"30571":[[3116,2,1],[31657,2,0]],"30585":[[97831,0,0]],"30613":[[3121,5,1]],"30614":[[7859,0,0],[313369,0,0],[346698,0,0]],"30618":[[91607,0,0]],"30686":[[18783,0,0],[114077,0,0]],"30711":[[14295,3,0],[3131,3,0],[334541,1,0],[334541,3,1]],"30715":[[8741,1,0],[8741,3,0],[8967,1,0]],"30719":[[113916,0,0],[27854,0,0]],"30723":[[27437,3,1]],"30777":[[12501,5,0]],"30780":[[71839,0,0]],"30919":[[39940,2,0]],"30924":[[10911,6,0]],"30926":[[66775,8,0]],"31021":[[3170,5,0],[22779,5,0],[14906,5,0],[15947,5,0]],"31027":[[8619,4,1]],"31066":[[16085,6,0]],"31067":[[90984,8,0],[29586,8,0],[1879,8,0]],"31068":[[43350,3,0]],"31069":[[16563,3,0]],"31070":[[9062,0,0]],"31114":[[38805,0,0]],"31204":[[126781,8,0],[23148,8,0]],"31270":[[60308,2,0]],"31439":[[83995,3,0]],"31440":[[3092,0,0],[3526,0,0]],"31498":[[15919,3,1],[3081,3,0],[32082,3,1],[10774,3,1]],"31511":[[3291,2,0],[3291,3,0],[10316,3,0],[68734,2,1]],"31550":[[3309,0,1],[20849,0,0],[19171,0,0]],"31604":[[65048,3,0]],"31710":[[45317,2,0]],"31843":[[3309,3,0]],"31844":[[3309,0,0]],"31892":[[47848,3,0]],"31930":[[24134,2,0]],"31933":[[66775,8,0],[983,8,0]],"31934":[[29578,7,0]],"31969":[[16274,8,0],[3083,8,0],[35561,8,0],[42066,8,0],[23159,8,0],[126759,8,0],[21622,8,0]],"31970":[[63617,8,0],[25392,8,0]],"32017":[[1407,10,1]],"32048":[[41876,3,0]],"32055":[[1040,7,0],[6619,7,0],[3478,7,0],[4484,7,0],[48561,7,0]],"32097":[[9289,4,1]],"32107":[[30177,3,0],[3482,3,0]],"32186":[[218345,8,0],[192939,8,0],[40639,8,0]],"32225":[[13681,0,0]],"32293":[[9289,4,1]],"32309":[[11010,2,0]],"32327":[[66027,1,0]],"32355":[[11177,10,1]],"32362":[[9086,5,0]],"32375":[[51092,3,0],[3520,3,0]],"32376":[[3520,3,0]],"32383":[[3537,3,0]],"32385":[[535,5,1]],"32398":[[3537,5,1],[3537,5,1],[3537,5,0],[11050,5,0]],"32403":[[9549,8,0]],"32427":[[3529,1,0],[43881,1,0]],"32428":[[3529,0,0],[13562,0,0],[41465,0,0]],"32439":[[43899,6,0],[17641,6,1]],"32477":[[1955,3,0]],"32478":[[1955,3,0]],"32490":[[9800,10,0]],"32491":[[71688,10,1]],"32533":[[89154,8,0]],"32535":[[2062,3,0]],"32570":[[42719,4,0]],"32636":[[3543,5,0]],"32715":[[23148,0,0]],"32765":[[5769,1,1],[5769,2,1]],"32768":[[16085,5,0]],"32770":[[3554,5,0]],"32774":[[1879,0,0]],"32790":[[16085,2,0],[14741,2,0]],"32795":[[10130,3,0]],"32796":[[65057,6,0],[840430,6,0]],"32797":[[69,7,0],[80591,7,0],[466272,7,0],[661539,7,0]],"32923":[[78318,0,0]],"32983":[[11382,3,0]],"32996":[[770,4,1],[43810,4,0],[60400,4,0],[44399,4,1],[97818,4,0],[27854,4,0],[120801,4,0]],"32999":[[45803,8,0],[37658,8,0],[43278,8,0],[16902,8,0],[26201,8,0]],"33003":[[37315,0,0]],"33028":[[17687,3,0]],"33064":[[19490,1,0]],"33085":[[25016,3,1]],"33103":[[197,10,1]],"33132":[[11878,7,0],[11165,8,0],[11953,8,0],[11645,8,0]],"33173":[[218312,5,0],[3589,5,0]],"33174":[[3109,4,1]],"33176":[[43333,7,0],[151138,7,0]],"33225":[[111315,4,0],[44890,4,0]],"33238":[[110,4,0]],"33247":[[16515,3,0]],"33249":[[42066,5,0],[126759,5,0]],"33261":[[12232,8,1],[43798,8,0],[23033,8,0],[9289,8,0]],"33273":[[27367,3,1]],"33278":[[3598,0,0]],"33303":[[254,8,0],[49051,8,0]],"33323":[[5769,3,1]],"33364":[[52844,3,0]],"33388":[[10161,3,0]],"33390":[[10161,2,0]],"33413":[[33630,4,0]],"33433":[[7863,1,0],[7863,3,0]],"33438":[[7863,6,0]],"33444":[[9300,8,0],[3635,8,0]],"33446":[[3635,8,0]],"33447":[[3635,7,0]],"33514":[[1251,3,0]],"33684":[[3131,5,0],[192136,5,0]],"33685":[[389015,6,0]],"33716":[[84214,0,0]],"33804":[[32688,5,0],[216603,5,0]],"33847":[[16633,7,0]],"33960":[[188132,9,0]],"34001":[[24684,2,0],[167073,2,0]],"34016":[[43497,5,0]],"34075":[[218342,5,0]],"34082":[[46623,8,0]],"34110":[[28089,3,0]],"34171":[[80616,3,0]],"34173":[[235422,5,0]],"34224":[[33734,6,0],[82792,6,0]],"34227":[[3598,5,0],[235645,5,0],[42066,5,0],[28658,5,0],[23159,5,0],[98482,5,0],[120588,5,0],[126759,5,0],[21622,5,1],[119764,5,0],[43497,5,0],[31206,5,1],[43435,5,0],[11426,5,0],[33743,5,0],[43199,5,0],[129553,5,1],[84050,5,0]],"34231":[[235645,5,0]],"34232":[[52429,6,0],[23159,6,0]],"34282":[[42390,3,1]],"34293":[[83633,0,0]],"34310":[[42797,5,0]],"34316":[[31206,0,0]],"34338":[[974576,2,0]],"34344":[[126759,8,0],[33734,8,0]],"34359":[[2769,5,1],[34857,5,0],[16563,5,1],[11424,5,0],[1725,5,1]],"34362":[[23159,8,0],[21622,8,0]],"34380":[[11645,4,0]],"34402":[[193435,3,0]],"34428":[[10178,6,0]],"34436":[[78331,8,0],[33734,8,0],[126781,8,0],[82792,8,0],[5923,8,0],[10236,8,0]],"34439":[[33734,6,0]],"34440":[[78331,8,0],[33734,8,0],[2006,8,0]],"34484":[[9549,6,1]],"34510":[[1422,3,1]],"34517":[[9473,5,0]],"34569":[[76372,3,0]],"34580":[[74810,3,0]],"34590":[[4024,3,0]],"34597":[[104394,0,0]],"34613":[[4034,3,0]],"34614":[[4034,3,0]],"34693":[[12102,2,1],[10998,2,0]],"34695":[[10998,2,0]],"34741":[[47250,3,1],[42816,3,1],[95854,3,0]],"34752":[[17966,3,0],[91961,3,0]],"34754":[[13847,0,0]],"34855":[[11673,8,0]],"34885":[[530915,2,0],[858024,2,0]],"35012":[[12783,7,1],[38684,7,0],[111473,7,0]],"35040":[[84847,5,0],[27327,5,0],[19610,5,1],[8446,5,0],[11176,5,0],[11176,5,0]],"35073":[[5528,5,0]],"35154":[[84087,8,1],[17641,8,0],[44711,8,0],[65488,8,0],[33364,8,0],[11202,8,1]],"35193":[[4174,0,0]],"35314":[[15598,0,0]],"35318":[[10338,3,0]],"35320":[[119764,0,0]],"35321":[[8095,0,0],[11113,0,1]],"35341":[[22522,0,0]],"35496":[[3537,5,1],[1788,5,0],[1788,5,0],[3064,5,0]],"35497":[[23283,8,0]],"35515":[[129670,0,0]],"35658":[[34148,0,0]],"35835":[[17917,3,0]],"35836":[[4708,8,0]],"35850":[[6003,2,0],[15927,2,0]],"35851":[[15927,2,0]],"36016":[[6003,4,1]],"36207":[[65283,3,0]],"36208":[[20539,3,0]],"36402":[[49046,10,0]],"36427":[[381284,2,0],[359724,2,0]],"36591":[[4348,7,0],[4347,7,0],[96724,7,1],[245700,7,0],[321612,7,0],[399404,7,0],[331482,7,1],[730047,7,0],[346698,7,0]],"36592":[[4347,0,0],[167073,0,0],[391713,0,0],[331482,0,0]],"36656":[[4348,8,0],[4347,8,0],[10528,8,0],[96724,8,0],[321612,8,0],[399404,8,0],[346698,8,0]],"36658":[[4348,8,0],[4347,8,0],[10528,8,0],[96724,8,0],[321612,8,0],[399404,8,0],[346698,8,0]],"36662":[[24684,0,0],[582014,0,0],[523607,0,0]],"36696":[[8054,8,0]],"36859":[[776503,2,1]],"36942":[[192980,0,0]],"36967":[[10604,4,1]],"37268":[[334543,3,0]],"37270":[[45269,2,1],[334543,2,0],[600583,2,0]],"37276":[[45269,2,1],[334543,2,0],[600583,2,0]],"37335":[[817758,2,0]],"37360":[[43898,1,0]],"37361":[[62694,1,0],[4461,2,0]],"37362":[[43516,1,0],[84084,1,0]],"37366":[[9552,0,0]],"37429":[[4476,8,0]],"37441":[[5769,0,0],[44006,0,0]],"37447":[[43495,3,1]],"37625":[[324786,0,0],[537116,0,0]],"37632":[[266856,0,1],[306819,0,0]],"37756":[[4518,2,0]],"37757":[[7863,5,0],[4518,5,0]],"37846":[[43780,3,0],[21735,3,1],[21735,3,0],[19542,3,0]],"37880":[[1725,6,1]],"37917":[[716612,0,0]],"37958":[[10784,8,1]],"38061":[[43495,3,1]],"38082":[[4566,2,0]],"38085":[[21887,0,0]],"38225":[[12502,0,0],[2039,0,1]],"38227":[[62694,3,0]],"38229":[[132094,7,0],[89158,7,0],[193733,7,0],[8095,7,1],[41317,7,0]],"38242":[[4461,2,0],[11202,2,1]],"38247":[[27629,3,0]],"38250":[[43266,6,0]],"38369":[[778,3,0]],"38507":[[4484,3,0]],"38508":[[4484,3,0]],"38509":[[4484,7,0]],"38516":[[11042,3,0]],"38517":[[600583,2,0]],"38646":[[37627,5,0]],"38761":[[153652,0,0]],"38803":[[83666,3,0]],"38805":[[44214,6,0],[537116,6,0]],"39012":[[25188,1,0],[25188,3,0]],"39015":[[10765,0,0]],"39117":[[24735,0,0]],"39187":[[375262,0,1],[600354,0,0],[554230,0,0]],"39388":[[4771,0,0]],"39454":[[329865,2,0]],"39516":[[1241983,5,0]],"39554":[[43516,0,1],[42401,0,0],[109881,0,0],[32275,0,0],[53879,0,0]],"39624":[[10681,5,0]],"39658":[[160588,0,0],[399055,0,0]],"39801":[[13562,0,0]],"39815":[[31200,7,0],[18254,7,0]],"39816":[[33632,0,1]],"39996":[[389,1,0],[968,1,0],[10774,1,0],[32047,3,0],[24226,1,0]],"40036":[[4922,0,0]],"40054":[[45726,3,0]],"40055":[[194820,4,0]],"40170":[[2769,8,1],[130424,8,0],[18283,8,0],[29592,8,0],[17281,8,1],[42797,8,0],[10671,8,0],[11123,8,0]],"40172":[[30295,3,1]],"40176":[[42448,0,1]],"40183":[[11209,4,0],[40630,4,0]],"40192":[[16515,3,0]],"40202":[[12614,0,0]],"40246":[[19049,4,1],[28575,4,0]],"40268":[[399055,4,0],[597208,4,0],[1062722,4,0]],"40277":[[39781,3,0]],"40399":[[24014,5,0]],"40403":[[26520,0,0],[12185,0,0]],"40460":[[45726,5,0],[17677,5,0],[42798,5,0]],"40461":[[45136,4,0]],"40471":[[74643,7,1],[171274,7,0],[400617,7,1],[475557,7,0]],"40529":[[84084,0,0]],"40542":[[11703,1,0]],"40618":[[42196,0,0],[55106,0,1]],"40802":[[491283,10,0]],"40810":[[12405,12,0],[49047,12,1]],"40811":[[12405,12,0]],"40819":[[12405,12,1]],"40835":[[399055,8,1]],"40900":[[296098,0,1]],"40945":[[42719,5,0]],"41011":[[50030,8,0]],"41091":[[55721,3,0]],"41156":[[24961,8,0],[16858,8,1]],"41220":[[42146,0,0]],"41236":[[17917,0,0]],"41249":[[48259,0,0]],"41283":[[6529,0,0],[94917,0,0],[33632,0,0],[42728,0,0],[107774,0,0],[15867,0,0],[32081,0,0],[47908,0,1]],"41285":[[10511,3,0]],"41329":[[281957,2,0]],"41331":[[314365,2,1]],"41408":[[10671,2,0]],"41410":[[30506,5,0],[34127,5,0]],"41416":[[16914,3,0]],"41551":[[332562,2,0]],"41634":[[31058,3,0]],"41709":[[183632,4,0],[43455,4,0],[43435,4,0]],"41712":[[30295,3,1]],"41747":[[175288,5,0],[43514,5,0],[149687,5,0],[43437,5,1],[16618,5,0]],"41751":[[102091,3,0],[14554,3,0]],"41754":[[16559,8,0],[36633,8,0],[19957,8,0],[29592,8,0],[42791,8,0]],"41755":[[36851,0,0]],"41831":[[53939,8,0],[22522,8,0]],"42027":[[824,10,0],[1579,10,0],[8832,10,0],[614934,10,0]],"42028":[[1579,10,0],[8832,10,0]],"42030":[[615,10,0]],"42034":[[4105,12,0],[9802,12,0],[1701,12,0],[95,12,0],[9342,12,0],[2024,12,0],[676,12,0],[557,12,0],[558,12,0],[1904,12,0],[1579,12,0],[1858,12,0],[8373,12,0],[27576,12,0],[38356,12,0],[37724,12,0],[300671,12,0]],"42035":[[1579,12,0]],"42036":[[1579,12,0]],"42060":[[36652,1,0]],"42063":[[83990,3,1],[246292,3,0],[61647,3,0]],"42065":[[113638,6,1],[17831,6,0],[43388,6,1]],"42261":[[10137,9,0]],"42262":[[5255,5,0]],"42267":[[9549,12,1],[14280,12,0],[1892,12,0],[2924,12,0],[13,12,0],[13,12,0],[686,12,0],[8358,12,0],[9806,12,0],[5255,12,0],[9806,12,1],[5255,12,0],[2062,12,0],[2062,12,0],[281957,12,0],[1184918,12,0]],"42269":[[848,9,0],[10328,9,1],[856,9,1],[165,9,0],[9374,9,1],[13,9,1],[12155,9,0]],"42270":[[12155,9,0]],"42275":[[447365,9,0]],"42406":[[5143,8,0],[30890,8,0]],"42736":[[87827,2,0]],"42910":[[10530,5,1],[10530,5,1],[10545,5,0],[9837,5,0],[9837,5,1],[4523,5,0],[4523,5,0],[4523,5,0],[402431,5,0]],"43144":[[792307,2,0],[701387,2,0]],"43147":[[264644,2,0],[375262,2,0],[792307,2,0],[701387,2,0]],"43652":[[940721,9,1]],"43993":[[5528,5,0]],"44079":[[311291,0,0]],"44138":[[399055,2,1],[597208,2,0],[1062722,2,0]],"44591":[[27854,6,0]],"44735":[[37799,0,0],[1013850,3,0]],"44831":[[31677,0,0]],"44878":[[43266,8,1],[56135,8,0]],"45124":[[5723,5,1]],"45127":[[5723,5,1]],"45400":[[391713,1,0],[391713,3,0],[331482,3,0],[346698,3,0]],"45465":[[5769,0,0],[66022,0,0],[70635,0,0]],"45467":[[5769,0,0]],"45523":[[10604,0,1]],"45543":[[11450,3,0],[9366,3,0]],"45648":[[106646,2,0],[475557,2,0],[398978,2,0]],"45730":[[628534,3,0]],"45818":[[44865,7,0]],"46008":[[16323,6,0]],"46266":[[858024,5,0]],"46588":[[8967,2,0]],"46597":[[9062,0,0]],"46610":[[27029,3,0],[92283,3,0]],"46620":[[24748,3,0],[40842,3,0]],"46621":[[24748,3,0],[40842,3,0]],"46775":[[74585,7,0]],"46780":[[42740,0,0]],"46853":[[191550,0,0]],"46876":[[11656,7,0],[10238,7,0],[5961,7,1]],"46877":[[5961,8,1]],"46946":[[42593,3,0]],"46993":[[41463,3,0]],"46994":[[41463,3,0]],"47077":[[22649,8,0],[43898,8,0],[43419,8,0],[83360,8,0],[121010,8,0],[63617,8,0],[109881,8,0],[43358,8,0],[2438,8,0],[156566,8,0],[38151,8,0],[164,8,0],[170195,8,0],[39495,8,0],[33729,8,0]],"47098":[[11326,5,0]],"47114":[[2438,4,0]],"47275":[[10867,4,0]],"47285":[[22881,2,0]],"47286":[[22881,2,0]],"47373":[[16858,2,0],[16858,3,0]],"47415":[[14811,8,0]],"47439":[[85504,0,1],[10671,0,1]],"47506":[[286217,3,0]],"47627":[[55123,0,0],[73873,0,0]],"47773":[[26520,3,0],[42448,3,0],[38731,2,0],[38731,3,0],[116014,3,0]],"47815":[[376866,7,0]],"47846":[[15927,4,0]],"47889":[[6106,3,0]],"47990":[[2289,5,0]],"49214":[[43278,1,0]],"49809":[[361743,6,0]],"49823":[[21454,3,0]],"49944":[[11896,0,0]],"50239":[[86233,5,0],[15659,5,0]],"50300":[[43786,1,0],[2897,3,1]],"50301":[[6529,3,0]],"50302":[[76568,3,0]],"50516":[[600354,2,0]],"50567":[[29021,3,0],[55859,3,0],[39219,3,0],[42458,2,0],[42458,3,0]],"50570":[[37292,0,0]],"50577":[[29021,3,0],[55859,3,0],[39219,3,0]],"50578":[[8974,6,0]],"50726":[[879,10,0],[6114,10,1],[10410,10,0],[788,10,1],[161495,10,0],[597,10,0],[2277,10,0],[453,10,0],[4922,10,1],[429197,10,1]],"50759":[[29710,3,0]],"50768":[[6615,3,0]],"50933":[[41876,3,0]],"50961":[[16958,3,0]],"50971":[[43367,0,0]],"51000":[[16902,9,0],[26201,9,0],[33931,9,0],[55236,9,0]],"51228":[[6341,6,0]],"51311":[[43902,6,0],[83360,6,1],[27191,6,0],[6844,6,0]],"51329":[[82693,0,0],[168672,0,0],[190859,2,0],[190859,0,0],[332562,2,0],[332562,0,0],[332562,3,0],[475557,2,0],[597208,2,0],[523607,2,0],[523607,0,0],[523607,3,0]],"51333":[[4922,4,0],[87827,4,1]],"51378":[[6883,6,0],[11006,6,0]],"51379":[[42688,6,0],[6883,6,0]],"51544":[[97406,0,0]],"51612":[[393457,2,0]],"51627":[[16769,3,0]],"51667":[[88,5,1]],"51675":[[24684,2,0],[167073,2,0]],"51679":[[76203,3,1]],"51686":[[12162,2,1],[12162,3,1],[97630,2,0],[97630,3,0]],"51728":[[53939,3,0],[66092,3,0]],"51767":[[11576,6,0]],"52025":[[15421,5,0],[45793,5,0]],"52029":[[42797,5,0]],"52139":[[72105,5,0]],"52154":[[8592,5,1]],"52164":[[122,10,1],[49051,10,0]],"52165":[[49051,10,0]],"52374":[[39934,0,0]],"52443":[[7326,1,0],[22947,2,0],[22947,1,0],[22947,3,0]],"52444":[[7326,3,1]],"52445":[[7326,2,0]],"52446":[[7326,2,0]],"52448":[[22947,2,0]],"52515":[[1056360,5,0]],"52583":[[1220564,0,0]],"52897":[[7326,2,0]],"53073":[[332562,2,0]],"53114":[[399055,8,1],[597208,8,0],[693134,8,0],[1062722,8,1]],"53176":[[87502,3,0]],"53182":[[782,8,0]],"53240":[[502033,0,0]],"53273":[[619,5,0],[7300,5,0]],"53277":[[39781,2,0]],"53291":[[5503,6,0]],"53299":[[1677,2,0]],"53334":[[10161,1,0],[10161,3,0],[7984,1,0],[7984,2,0],[7984,3,0],[10511,3,0]],"53657":[[65048,3,0]],"53683":[[8741,6,0]],"53714":[[314365,0,0]],"53810":[[16153,3,0],[42232,3,0]],"53923":[[614917,0,0]],"54110":[[49046,12,0]],"54240":[[8272,3,0]],"54242":[[65057,2,0],[490132,2,1]],"54272":[[106,9,0],[12159,9,1]],"54349":[[17450,3,0]],"54417":[[37799,2,0],[109424,2,0]],"54421":[[8291,5,0]],"54441":[[11257,1,0],[8293,1,0],[1245,1,0],[398818,3,1]],"54443":[[11257,3,1],[8293,3,1],[1245,3,0]],"54448":[[11257,2,0],[8293,2,0],[1245,2,0]],"54449":[[8293,5,0],[1245,5,0]],"54472":[[8321,3,0],[359940,2,0],[359940,3,0],[674324,2,0],[674324,1,0],[674324,3,0]],"54474":[[359940,2,0],[674324,2,0]],"54604":[[8291,5,0]],"54605":[[8291,5,0]],"54645":[[8346,3,0]],"54693":[[194662,0,0],[313369,0,1],[375262,0,0],[792307,2,0],[792307,0,1],[701387,2,0],[701387,0,0]],"54905":[[27854,0,1]],"54926":[[583406,4,0]],"54963":[[49046,12,0]],"55227":[[105,12,0],[744,12,0],[13,12,0],[8963,12,0],[686,12,0],[8358,12,0],[5255,12,0]],"55229":[[1891,12,1],[85,12,1],[841,12,0],[105,12,0]],"55278":[[84295,0,0]],"55477":[[11318,3,0]],"55491":[[817758,6,0]],"55493":[[549509,2,0],[549509,1,0],[549509,3,0]],"55536":[[55721,0,0],[401847,0,0]],"55613":[[399055,7,0],[597208,7,0]],"55694":[[38417,5,0],[71839,5,0],[51044,5,0]],"55710":[[318846,1,0],[318846,3,1],[429197,2,0],[429197,1,0],[429197,3,0],[646380,2,0],[646380,3,0]],"55869":[[8741,2,0]],"55870":[[8741,2,0]],"55921":[[600354,2,0]],"55934":[[515001,2,0],[515001,3,1]],"56021":[[45269,4,0]],"56024":[[74643,0,1]],"56105":[[42593,3,0]],"56106":[[10765,3,0]],"56108":[[15598,3,0]],"56205":[[10217,1,0],[10217,3,0]],"56338":[[2048,9,0],[19995,9,1],[278927,9,1],[420818,9,0]],"56370":[[497828,1,0],[497828,3,0]],"56381":[[10337,3,0]],"56395":[[8816,3,0]],"56396":[[8816,3,0]],"56397":[[8816,3,0]],"56461":[[429197,2,0],[646380,2,0]],"56539":[[401847,3,0]],"56683":[[8367,5,0],[1909,5,0],[25189,5,0]],"56765":[[564,12,0]],"56819":[[13665,0,0]],"56872":[[40082,5,0]],"56873":[[9062,3,0]],"56960":[[45609,3,0]],"57049":[[44214,2,0]],"57113":[[242582,3,0]],"57122":[[9281,3,1]],"57123":[[9281,3,1]],"57130":[[496,3,0],[475557,2,0],[475557,1,0],[475557,3,0]],"57138":[[9277,2,1]],"57147":[[9671,3,0]],"57301":[[11010,2,0]],"57336":[[22947,3,0]],"57337":[[10882,5,0],[32611,5,0],[9078,5,0],[11886,5,0]],"57427":[[666277,2,0]],"57465":[[614934,2,0]],"57546":[[9386,3,0]],"57561":[[28089,3,0]],"57570":[[2898,2,0]],"57572":[[9390,2,0]],"57583":[[12405,2,1],[44115,2,0],[273895,2,0]],"57594":[[9671,3,0]],"57596":[[7863,2,0]],"57624":[[43234,3,0]],"57625":[[43234,3,0]],"57630":[[9427,1,0]],"57631":[[9427,3,0],[12405,3,1],[44115,3,0]],"57632":[[9427,2,0]],"57641":[[47848,3,0]],"57684":[[51802,5,0],[51802,5,0],[23283,5,0],[23283,5,0],[48127,5,0],[28571,5,1]],"57755":[[1630,0,0],[28089,0,0],[359940,0,0]],"57849":[[614934,4,0]],"57862":[[274,3,1]],"57892":[[17768,5,1]],"57902":[[1358554,5,0]],"57913":[[9550,4,0]],"57922":[[9552,2,0],[9552,3,1]],"57924":[[9552,6,0]],"57925":[[9552,6,0]],"57950":[[9549,6,1]],"58007":[[9570,4,0]],"58028":[[9452,3,0]],"58066":[[9598,6,0]],"58067":[[76341,6,1]],"58093":[[9576,3,0]],"58103":[[40842,2,0]],"58137":[[9598,1,0],[9598,3,0]],"58140":[[9598,2,0]],"58180":[[42740,3,0]],"58208":[[5503,6,0]],"58220":[[9443,1,0]],"58251":[[12185,3,0],[9440,3,0]],"58302":[[40732,2,0],[40732,3,0]],"58338":[[620,9,0],[11133,9,0],[2756,9,1],[364,9,0],[9350,9,0],[36955,9,0]],"58415":[[4952,3,1],[9660,3,0],[40894,3,0],[12708,3,0]],"58423":[[40083,0,0]],"58433":[[361743,2,0]],"58454":[[9671,3,0]],"58588":[[9693,3,0]],"58697":[[600583,2,0]],"58861":[[29112,3,0],[4952,3,1]],"58862":[[29112,3,0],[4952,3,1]],"58871":[[19995,6,0]],"59174":[[346698,0,0]],"59330":[[9800,3,0]],"59369":[[16993,0,0]],"59429":[[615667,8,0]],"59446":[[9662,5,0]],"59680":[[9829,6,0]],"59700":[[152532,2,0],[346698,2,0]],"59812":[[620,9,0]],"59839":[[1934,2,1],[3131,2,0]],"59906":[[15600,3,1]],"60073":[[264644,0,1]],"60085":[[1491,4,0],[245700,4,0]],"60156":[[872585,8,0]],"60158":[[22013,0,1]],"60187":[[76203,2,1],[1317288,2,0]],"60193":[[615667,8,0]],"60207":[[854,9,0]],"60220":[[13155,9,0]],"60261":[[73247,10,0],[679,9,1],[106,9,0],[162,10,0],[280,9,1],[280,10,1],[364,10,0],[329,9,1],[330,9,0],[644,9,0]],"60561":[[25793,0,1]],"60714":[[155,8,0]],"60790":[[77078,5,1]],"60864":[[244786,2,0]],"60898":[[1182047,0,0]],"61485":[[76341,8,1]],"61950":[[10130,3,0]],"61981":[[497,0,0]],"61996":[[615,10,0]],"62049":[[10776,5,0],[10144,5,1],[10144,5,0],[10020,5,1],[10020,5,0],[10020,5,0],[812,5,0]],"62053":[[8856,5,0],[619,5,0],[18937,5,0]],"62105":[[674324,0,0]],"62120":[[8054,8,0]],"62144":[[369972,8,0],[577922,8,0]],"62434":[[582014,6,0]],"62635":[[106646,3,0]],"62758":[[45317,2,0]],"62907":[[17654,6,0]],"62946":[[19833,3,0]],"63010":[[792307,8,1]],"63422":[[44865,4,0]],"63963":[[40894,3,0]],"63989":[[338766,2,0]],"64114":[[28120,1,0]],"64116":[[10178,3,0]],"64118":[[31206,6,0],[11426,6,1],[10178,6,0],[39940,6,1],[39435,6,0],[30298,6,0]],"64131":[[10183,3,0]],"64194":[[440298,1,0]],"64709":[[10223,3,0]],"64814":[[49517,3,0],[974576,3,1]],"64817":[[10316,3,0]],"64839":[[10333,3,0]],"64841":[[10333,2,0]],"64860":[[10338,3,0]],"64868":[[11360,5,1],[22779,5,0],[11224,5,0],[12092,5,0],[114503,5,0]],"64870":[[43321,0,0]],"64875":[[9426,10,1]],"64929":[[38714,0,0]],"64954":[[502033,6,1],[674324,6,0]],"65043":[[8619,2,0]],"65357":[[146,2,0]],"65360":[[12545,5,0],[8818,5,1],[9833,5,0]],"65452":[[11159,1,0],[11159,3,0],[46435,3,0],[11109,1,0],[11109,3,0],[10503,3,0],[44009,3,0]],"65481":[[11881,3,1],[88288,3,0],[17729,3,0]],"65484":[[10511,3,0]],"65613":[[39781,2,0]],"65617":[[42618,5,0]],"65637":[[16769,2,0]],"65681":[[24153,5,1]],"65711":[[242,8,0],[3580,8,0],[157336,8,0],[374720,8,0]],"65843":[[10604,1,0],[10604,2,0],[10604,3,0]],"65854":[[42852,3,0]],"65856":[[9479,9,0]],"65891":[[10604,8,1]],"66082":[[25188,2,0]],"66169":[[10997,4,0]],"66223":[[22176,0,0]],"66552":[[46435,8,0]],"66670":[[11040,0,0]],"66675":[[24192,5,0],[11010,5,1]],"66714":[[10774,2,0]],"66728":[[467244,1,0],[467244,3,0]],"66776":[[54494,0,0],[10784,0,1]],"66777":[[10784,1,1],[27094,1,0],[16858,1,0],[16858,3,0]],"66780":[[39282,5,0],[1574,5,0]],"66787":[[18988,3,1]],"67026":[[38646,0,0]],"67111":[[614917,2,0]],"67113":[[334543,4,0],[438631,4,1],[693134,4,0]],"67204":[[82695,8,0]],"67274":[[19494,5,0],[546,5,0]],"67367":[[546554,3,0],[661374,3,0]],"67427":[[43278,3,1]],"67428":[[42815,3,0],[38914,3,1]],"67429":[[10907,5,1],[16902,5,0],[26201,5,0]],"67447":[[43864,3,0],[14638,3,0]],"67451":[[15919,1,1]],"67610":[[42486,5,0]],"67619":[[14320,4,1]],"67628":[[9570,9,0]],"67687":[[1623,3,0]],"67717":[[74643,1,1],[74643,3,0],[74643,6,0]],"67752":[[10998,3,0]],"67756":[[11002,3,0]],"67772":[[11006,6,0]],"67790":[[11010,3,0]],"67791":[[11010,2,0]],"67792":[[11010,0,0],[11010,3,0]],"67807":[[143,3,0]],"67837":[[44629,0,0],[82693,0,0]],"67884":[[42236,3,0]],"67887":[[7863,3,0]],"67916":[[53939,0,0]],"68083":[[11085,2,0]],"68128":[[17281,5,1],[37627,5,0],[37627,5,0]],"68135":[[551,5,1],[5919,5,1],[11114,5,0],[11114,5,0]],"68136":[[551,5,1],[5919,5,1],[11114,5,0],[11114,5,0]],"68137":[[1725,5,1],[433,5,0],[15121,5,1],[12335,5,0],[11114,5,0]],"68215":[[68718,2,0]],"68392":[[25793,6,0]],"68416":[[11165,6,0]],"68417":[[770,6,1],[42401,6,0],[25209,6,0],[11165,6,0]],"68424":[[43780,3,0]],"68427":[[19542,5,1]],"68437":[[9591,5,0]],"68493":[[27094,2,0]],"68542":[[44115,2,0]],"68602":[[70,2,1]],"68642":[[104394,0,0],[40478,0,0]],"68645":[[35580,6,0]],"68720":[[11240,3,0]],"68890":[[11293,0,1]],"68928":[[87492,3,0]],"69002":[[20283,3,1]],"69028":[[37853,2,0]],"69104":[[11897,3,1]],"69138":[[11450,2,0]],"69227":[[324786,2,0]],"69315":[[29263,3,0]],"69319":[[11414,3,1],[1908,3,0]],"69320":[[11414,3,1],[1908,3,0]],"69332":[[11416,2,0]],"69343":[[10784,5,1],[16858,5,1],[15739,5,0]],"69371":[[152532,6,0]],"69392":[[43350,1,0]],"69394":[[43872,5,0],[28658,5,0],[120588,5,0],[11424,5,0]],"69513":[[25670,3,0],[223,3,0]],"69517":[[43048,3,0]],"69670":[[490132,6,0]],"69792":[[11542,5,0],[14283,5,1]],"69813":[[21622,5,1]],"69814":[[40885,4,0]],"69932":[[10476,5,1]],"69948":[[17409,3,0],[76568,3,0]],"70045":[[52517,3,0],[43318,3,1]],"70129":[[11645,4,0]],"70130":[[11645,4,0]],"70172":[[17443,3,0]],"70190":[[13681,2,0]],"70244":[[31657,3,1]],"70258":[[43739,3,0]],"70259":[[18988,2,0]],"70280":[[11703,3,0]],"70282":[[11703,2,0]],"70286":[[33364,0,0]],"70296":[[22522,3,0]],"70495":[[17729,3,0]],"70496":[[215299,3,0]],"70500":[[45269,1,1]],"70568":[[107443,6,0]],"70570":[[11816,3,1]],"70667":[[37627,5,0],[16176,5,0]],"70821":[[42062,4,0],[31770,4,0],[18985,4,0],[217190,4,0]],"70846":[[12560,3,0]],"70863":[[22013,2,0],[11897,2,0]],"70940":[[52337,3,0],[37292,3,0]],"70980":[[31623,3,1],[37214,3,0]],"70981":[[100528,3,0]],"70985":[[150808,0,0],[43137,0,0],[28145,0,1]],"70997":[[32078,3,1],[25551,3,0],[15421,3,1]],"71010":[[31944,0,0]],"71070":[[614560,0,0]],"71086":[[375262,4,0],[792307,4,0]],"71097":[[23954,2,0]],"71115":[[11963,6,0]],"71241":[[12102,0,0]],"71263":[[1632,2,0]],"71416":[[17295,3,0]],"71425":[[1781,5,1]],"71534":[[120467,6,0]],"71536":[[7345,12,0],[10681,12,0],[140607,12,0],[181808,12,0],[181812,12,0]],"71580":[[205596,0,0],[600583,0,0]],"71609":[[660120,3,0],[1124566,1,0],[1124566,3,0]],"71622":[[1124566,6,0]],"71789":[[52679,3,0]],"72059":[[12311,0,0]],"72061":[[104214,1,1],[116269,1,0],[171446,1,0],[56164,1,1],[12311,1,0]],"72062":[[12311,3,0],[43471,3,0]],"72063":[[12311,3,0]],"72066":[[43847,5,0],[43849,5,0],[630,5,1],[43824,5,0],[94209,5,0],[22387,5,0],[37631,5,0],[43518,5,0],[43501,5,0],[43610,5,0]],"72067":[[12311,6,0]],"72129":[[39013,0,0],[82693,0,1],[168672,0,0],[274479,0,0]],"72204":[[37557,4,0]],"72205":[[2771,3,0]],"72206":[[2771,3,0]],"72305":[[400617,0,0]],"72466":[[674324,0,0]],"72525":[[375262,6,0],[792307,6,0]],"72554":[[12502,3,0]],"72565":[[12506,5,0],[12506,5,0]],"72584":[[523607,2,0]],"72743":[[812,5,1],[8587,5,1],[8587,5,0],[8587,5,0],[8818,5,1]],"72757":[[76203,2,1],[76203,1,0]],"72835":[[38914,3,1]],"72855":[[266856,0,0],[549509,0,0]],"72861":[[466420,5,0]],"73246":[[32568,3,0]],"73421":[[98,0,0],[69,0,0],[68722,0,0],[475557,0,1]],"73463":[[205220,2,0]],"73931":[[16323,0,0],[25221,0,0]],"73944":[[12708,3,0]],"74042":[[122,5,1]],"74319":[[190859,6,0]],"74333":[[400617,5,0],[600583,5,0],[1054867,5,0]],"74342":[[152532,3,0]],"74401":[[374720,4,0],[872585,4,1]],"74659":[[13562,1,0],[43864,1,0]],"74660":[[13562,3,0]],"74692":[[65550,8,1],[24748,8,0],[13580,8,0],[42345,8,0],[10935,8,0]],"74778":[[39282,12,0],[11,12,1],[840,12,0],[16214,12,0],[11519,12,0]],"74779":[[592,12,0],[6069,12,0],[9331,12,0],[1701,12,0],[8619,12,0]],"74781":[[32617,12,0],[11558,12,0],[38985,12,0],[17450,12,0]],"74811":[[9459,12,0],[19610,12,0]],"74874":[[123665,0,0]],"74879":[[13634,3,1],[42683,3,0]],"74973":[[193756,12,0]],"74975":[[168,12,0],[10020,12,0],[812,12,0]],"74976":[[168,12,0],[10020,12,0],[812,12,0]],"74978":[[168,12,0],[10020,12,0],[812,12,0],[411,12,0]],"74980":[[4922,9,1],[13475,9,0],[54138,9,0],[296524,9,0]],"75040":[[817758,2,0]],"75083":[[423899,10,0]],"75127":[[921,10,0]],"75242":[[11778,12,1]],"75243":[[606,12,1]],"75301":[[120,12,0]],"75375":[[13475,10,1],[57201,10,0],[188927,10,0],[505642,10,0]],"75428":[[13783,3,0]],"75429":[[13783,3,0]],"75430":[[16659,7,0]],"75479":[[713,7,0],[36758,7,0],[39780,7,0],[29963,7,0]],"75699":[[39781,3,0]],"75801":[[12537,7,0]],"75803":[[12445,10,0]],"76142":[[777270,5,0]],"76152":[[873,5,0]],"76159":[[11050,8,0]],"76788":[[334543,0,0]],"76961":[[55720,0,0]],"77071":[[332562,5,1],[346698,5,0]],"77081":[[28120,0,0],[32499,0,1]],"77133":[[18446,0,0]],"77135":[[14670,0,0]],"77158":[[42861,0,0],[52429,0,0],[14675,0,0],[43739,0,0],[43442,0,0]],"77224":[[14741,0,0]],"77697":[[26561,7,0]],"77723":[[375262,3,0],[792307,3,0]],"77895":[[15121,0,0]],"77950":[[371638,3,0]],"77951":[[371638,3,0]],"77965":[[205596,1,0]],"78160":[[398818,2,0]],"78185":[[15265,3,1]],"78188":[[15389,3,0]],"78336":[[490132,2,1],[490132,3,1]],"78428":[[361743,3,0]],"78791":[[16442,0,0]],"78795":[[15794,3,0],[29381,3,0]],"78883":[[426426,0,0]],"78934":[[15919,0,0]],"78937":[[15919,0,0]],"79185":[[46829,10,0],[785084,10,1]],"79207":[[9693,3,0]],"79209":[[9693,3,0]],"79246":[[43786,0,0]],"79952":[[61280,0,0]],"80255":[[36194,0,0]],"80570":[[16520,1,0]],"80601":[[61650,3,0],[16535,3,1],[33728,3,0]],"80625":[[16561,0,1]],"80728":[[43786,3,0]],"81409":[[252,5,0]],"81506":[[26561,3,0]],"81518":[[42232,2,0]],"81799":[[17409,3,0]],"81970":[[67880,0,0],[17487,0,0]],"81976":[[17487,3,0]],"82129":[[201074,0,0]],"82170":[[62727,0,0]],"82172":[[19140,3,0]],"82194":[[17654,3,0]],"82195":[[17654,3,0]],"82382":[[17801,0,0]],"82412":[[73194,0,0]],"82426":[[3131,5,0],[192136,5,0]],"82427":[[3131,5,0],[192136,5,0]],"82428":[[3131,5,0],[192136,5,0]],"82492":[[43306,3,0]],"82495":[[18774,0,0]],"82800":[[84295,1,1],[42390,1,0]],"82862":[[86769,3,0]],"82923":[[74643,0,0]],"83002":[[50014,0,0],[97630,0,0],[601470,0,1]],"83091":[[411,12,0],[332562,12,0],[475557,12,0],[523607,12,0],[670292,12,0]],"83235":[[80054,0,0],[133119,0,0]],"83260":[[68440,0,0]],"83281":[[264644,1,0]],"83437":[[18683,0,0]],"83664":[[760099,3,0]],"83904":[[11414,0,0]],"83905":[[18926,3,0],[36554,3,0]],"83908":[[52959,0,0]],"83986":[[102057,3,0]],"84034":[[77412,1,0],[42812,1,0],[50600,1,0],[48993,1,0],[17641,1,0],[19049,1,0]],"84223":[[22947,0,0]],"84235":[[19170,3,0]],"84237":[[67880,3,0]],"84348":[[244786,2,0],[419430,2,0],[487558,2,0]],"84496":[[150540,3,0]],"84534":[[44115,5,0]],"84635":[[22387,0,0]],"84642":[[16442,3,0]],"84643":[[40633,3,1],[40633,3,0]],"84657":[[66092,3,0]],"84851":[[2756,9,1],[9822,9,0]],"84911":[[11176,5,0],[11176,5,0]],"84912":[[19610,5,0]],"84933":[[414425,0,0],[414425,5,0]],"85449":[[29381,0,0]],"85453":[[28115,3,0],[20853,3,0],[42328,3,1]],"85651":[[24481,0,1]],"85692":[[43802,3,0],[48127,3,0]],"85848":[[43466,0,1],[120481,0,0]],"85849":[[20246,3,0]],"85855":[[16902,4,0],[83360,4,0],[84087,4,0],[60488,4,0],[23033,4,0],[15855,4,1],[16380,4,0]],"85856":[[6844,8,0]],"85895":[[25430,0,1]],"85948":[[43440,3,1]],"86000":[[31713,3,0]],"86051":[[39940,1,0],[40885,1,0],[84050,2,0]],"86110":[[285689,5,0]],"86134":[[20442,3,0]],"86190":[[20482,3,0]],"86270":[[911430,2,0]],"86357":[[44890,3,0]],"86358":[[32574,3,0]],"86525":[[45317,3,0]],"86654":[[614934,0,0]],"86659":[[15421,1,0]],"87025":[[23954,3,0]],"87214":[[20813,3,0]],"87335":[[1000837,0,0]],"87373":[[26699,3,0],[13696,3,0]],"87393":[[1939,3,0]],"87394":[[29381,3,0]],"87516":[[16347,0,0]],"87521":[[13671,2,0]],"87668":[[8429,3,0],[217948,3,0]],"87685":[[49815,0,0]],"87697":[[95046,0,0]],"88124":[[600583,0,0]],"88140":[[12405,5,1]],"88579":[[169326,3,0],[42861,3,1]],"88646":[[962,5,0]],"88664":[[43470,9,0]],"88671":[[42861,0,0]],"88673":[[126777,5,0],[995,5,1],[52360,5,0],[52859,5,0],[94835,5,0],[42678,5,0]],"88867":[[80708,0,1],[99767,0,0],[50600,0,0],[43693,0,0],[43879,0,0],[43847,0,0]],"88872":[[120481,3,0]],"88873":[[56724,3,0]],"88896":[[22522,3,0]],"88897":[[22522,3,0]],"88926":[[19833,3,0]],"89045":[[82474,3,1],[131770,3,1]],"89084":[[151911,3,0]],"89218":[[42861,4,0],[43797,4,0],[84085,4,0],[58035,4,0],[18727,4,0],[218105,4,0],[22734,4,0]],"89220":[[873,5,0]],"89230":[[147862,5,0]],"89532":[[12232,9,1],[43798,9,0],[23033,9,0],[90984,9,0]],"89535":[[111623,3,0],[14615,3,0],[43801,3,0],[33039,3,1]],"89610":[[85505,0,1],[104221,0,0]],"89628":[[974950,3,0]],"89738":[[25599,5,0],[43841,5,0],[80771,5,0]],"89803":[[32078,3,1],[25551,3,0]],"89809":[[33728,0,0]],"89816":[[23159,3,0]],"89841":[[16085,0,0]],"89905":[[54570,3,0],[31805,3,0]],"90071":[[216554,5,0]],"90371":[[86604,3,0]],"90378":[[113916,5,0],[43419,5,0],[218331,5,0]],"90379":[[23627,5,0],[23627,5,0]],"90694":[[17295,1,0],[17295,3,0]],"91051":[[161495,10,0],[453,10,0]],"91085":[[16642,12,0],[10540,12,0]],"91092":[[1632,12,0]],"91144":[[89,12,0],[329,12,1],[1893,12,0],[511809,12,0]],"91231":[[147357,7,0],[23148,7,0],[39282,7,0]],"91240":[[8095,9,1]],"91371":[[11778,3,0]],"91585":[[487558,3,1]],"91671":[[898713,0,0],[1155828,0,0]],"91875":[[1366,12,0],[526,12,0]],"92178":[[23148,7,0],[39282,7,0],[17450,7,0]],"92330":[[484718,10,0]],"92371":[[60308,12,0]],"92784":[[376867,1,0],[376867,3,1],[465914,3,0]],"93123":[[84085,0,0],[42401,0,0]],"93188":[[549509,4,1]],"93258":[[165,9,0],[879,9,0],[329,9,1],[330,9,0],[644,9,0]],"93399":[[644495,10,0]],"93494":[[19833,3,0]],"93631":[[28433,3,0],[25364,3,0]],"93805":[[42852,0,0],[84087,0,0],[27367,0,1],[37631,0,0],[50066,0,0],[43610,0,0],[72354,0,0]],"93906":[[80708,1,0],[43277,1,0]],"93959":[[826,6,1]],"93961":[[25560,8,0]],"93962":[[8095,8,1],[25560,8,0]],"94011":[[15374,5,0]],"94036":[[42196,0,0]],"94166":[[87306,8,1]],"94167":[[43492,0,0]],"94762":[[20640,3,1],[43137,3,0]],"94817":[[26186,3,0]],"95015":[[218326,5,0],[109481,5,0],[117250,5,0]],"95040":[[20271,1,0],[20271,3,1]],"95227":[[42212,5,1]],"95237":[[24192,8,0]],"95332":[[15421,8,0],[22522,8,0]],"95456":[[26451,3,0]],"95605":[[26520,3,0]],"95621":[[25566,0,0]],"95665":[[28907,5,0],[35032,5,0],[31516,5,1],[872,5,0],[52959,5,0],[14030,5,1]],"95782":[[26617,3,0]],"96052":[[45803,4,0]],"96251":[[31868,5,0],[113757,5,0],[43489,5,0],[34127,5,0],[98017,5,0]],"96252":[[2769,4,1]],"96427":[[31623,4,1],[28367,4,0]],"96732":[[89154,4,0]],"96801":[[16672,1,0]],"96819":[[17687,3,0]],"96849":[[40716,5,0]],"96924":[[27094,3,0]],"97183":[[27191,3,1]],"97184":[[27191,3,1]],"97777":[[52362,0,1],[27452,0,0],[31667,0,0],[62727,0,0]],"97832":[[32489,0,0]],"97986":[[84274,3,0]],"98005":[[173568,3,0],[173569,3,0],[173570,3,0],[173572,3,0]],"98217":[[31713,3,0]],"98442":[[17889,4,0],[41609,4,0],[43436,4,0],[43350,4,0]],"98501":[[148675,4,0],[41465,4,0]],"98570":[[62727,0,0]],"98751":[[235422,5,0],[43792,5,1],[27686,5,1],[118908,5,0],[95949,5,0]],"99667":[[38914,1,0]],"99726":[[42688,6,0]],"100047":[[85507,0,1]],"100131":[[41206,3,0],[25431,3,0],[33575,3,0]],"100250":[[48259,3,0]],"100388":[[18197,3,0]],"100579":[[218321,5,0],[50001,5,0],[81751,5,0],[17136,5,0],[44323,5,0]],"100580":[[43797,5,0]],"100583":[[27899,3,0]],"100762":[[188123,9,0],[28421,9,0],[28423,9,0],[28426,9,0],[34127,9,1],[6844,9,1]],"100981":[[42740,3,0]],"100983":[[12537,8,0]],"101427":[[9647,10,0]],"101498":[[71839,6,0]],"101608":[[11976,10,0]],"101711":[[33025,5,0],[142876,5,0],[96134,5,0],[96139,5,0],[110189,5,0],[110189,5,0],[15855,5,0]],"102344":[[679,9,1],[280,9,1]],"102365":[[218365,5,0],[218313,5,0]],"102434":[[4011,10,1]],"102445":[[41768,3,0],[26748,3,0]],"102503":[[81847,3,1]],"102504":[[22301,4,0]],"102586":[[42232,7,0],[37598,7,0],[34599,7,0]],"102783":[[217163,5,0]],"102873":[[18320,8,0],[329865,8,0],[438631,8,1],[693134,8,0]],"102935":[[46614,3,0]],"103020":[[32558,4,0]],"103049":[[42615,3,0],[173573,3,0]],"103085":[[29112,6,0]],"103355":[[143841,3,0]],"103441":[[104219,0,0]],"103446":[[131770,8,0],[51395,8,0],[32120,8,0]],"103496":[[197578,4,0]],"103507":[[131773,8,0],[84084,8,1],[75888,8,1]],"103668":[[43504,3,0]],"103676":[[188132,9,0],[29372,9,0]],"104767":[[31675,5,0]],"104796":[[143841,3,0]],"105108":[[603,9,1]],"105511":[[13321,4,0]],"105570":[[36488,3,0]],"105584":[[64328,5,1]],"105648":[[65057,3,1]],"105735":[[193435,3,0]],"105780":[[564,12,0],[855,12,1],[49047,12,1],[109424,12,0],[575264,12,0]],"105993":[[30295,3,1]],"106012":[[78331,8,0]],"106179":[[37086,0,0]],"106200":[[16,5,0]],"106321":[[1241983,2,0]],"106607":[[23159,3,0]],"107201":[[14275,6,0]],"107372":[[411,10,1],[112336,10,0]],"107441":[[9281,3,1]],"107455":[[30095,3,0],[32961,3,1],[53939,3,0]],"107683":[[16442,6,1]],"107778":[[16442,3,0]],"108143":[[1669,12,0]],"108625":[[182756,3,1]],"108810":[[17281,7,1],[11113,8,1],[11113,7,1]],"108906":[[29884,3,0],[192938,3,0]],"108914":[[173580,8,0]],"108916":[[65754,0,0],[258480,0,0]],"109001":[[29263,3,0]],"109410":[[28285,0,1],[42635,0,0],[92311,0,0],[111815,0,0]],"109413":[[96700,5,0],[13485,5,0],[108220,5,0],[120801,5,0],[32430,5,0],[116500,5,0],[53446,5,0],[31980,5,0]],"109414":[[32430,6,0]],"109456":[[17984,9,0],[433,9,1],[12335,9,1],[9570,9,0]],"109556":[[32688,5,0]],"109560":[[25793,0,0]],"109870":[[9374,9,1],[8077,9,0]],"110001":[[22160,5,0],[24782,5,0],[37135,5,1]],"111486":[[43234,3,0]],"111987":[[72241,9,0]],"112253":[[14811,0,0]],"112630":[[411,9,0]],"112923":[[253,5,0]],"112972":[[51759,0,0],[111754,0,0]],"113046":[[5176,12,0],[60308,12,0],[359724,12,0],[661539,12,0]],"113055":[[313369,12,0],[369972,12,0]],"113073":[[4476,12,0],[9772,12,0],[8619,12,0],[69,12,0],[58,12,0],[5176,12,0],[286217,12,0],[424694,12,1],[359724,12,0],[370172,12,0],[661539,12,0]],"113284":[[84214,0,1]],"113461":[[273895,5,1]],"113505":[[600583,0,0]],"113509":[[44041,3,0]],"113515":[[205220,3,0]],"113526":[[399404,2,0],[614560,2,0]],"113702":[[35806,3,0]],"113725":[[40885,2,0]],"113799":[[109667,1,0]],"114269":[[56150,4,0]],"114367":[[43278,3,0],[43278,3,1],[88192,3,0]],"114408":[[281957,2,0],[438631,2,0],[693134,2,0]],"115033":[[329865,3,0]],"115334":[[43236,0,0]],"115554":[[48989,3,0]],"115573":[[66027,0,1],[45938,0,0],[42458,0,1],[42256,0,0]],"115849":[[27367,3,1],[22387,3,0]],"115869":[[64142,3,0]],"116100":[[856,9,1]],"116263":[[1062722,12,0]],"116326":[[43266,3,0],[42567,3,0]],"116723":[[43277,8,0]],"116842":[[42815,3,0]],"116849":[[11426,2,1],[53879,2,0]],"117092":[[667869,5,0]],"117206":[[475557,10,0],[523607,10,0]],"117499":[[56164,0,0]],"117617":[[65550,0,0]],"117708":[[55106,12,0]],"117720":[[43318,3,1]],"117773":[[24481,2,0]],"117774":[[14675,6,0],[3083,6,0],[25430,6,0],[39435,6,0],[82792,6,0]],"117850":[[43490,3,0]],"117854":[[151911,5,0],[76382,5,0],[15401,5,0],[42288,5,0],[45219,5,0]],"117992":[[266856,5,0],[273481,5,0]],"118217":[[23104,5,0],[218289,5,0],[218094,5,0],[217159,5,0],[217165,5,0]],"118227":[[129105,5,0],[191478,5,0]],"118290":[[2897,8,0]],"118313":[[188132,9,0]],"118415":[[1064213,2,1],[1064213,1,1],[1064213,3,1],[1064213,6,1]],"118442":[[218096,5,0]],"119323":[[22638,8,0],[10910,8,1]],"119339":[[22638,5,0],[23383,5,0]],"119397":[[770,6,1],[223,6,0],[42401,6,0]],"119400":[[35262,8,0],[32921,8,0],[43443,8,0]],"119462":[[74469,3,1],[74469,3,1]],"119537":[[15807,9,0]],"119538":[[38697,5,0],[17818,5,0]],"119788":[[42448,3,0]],"120030":[[34662,5,0]],"120032":[[20482,6,1],[2897,6,1]],"120164":[[107443,12,0]],"120229":[[1456349,3,0]],"120312":[[78734,3,0]],"120313":[[43805,4,0],[123665,4,0]],"120314":[[108994,6,0]],"120450":[[60525,8,0]],"120518":[[18712,6,0]],"120530":[[118910,3,0]],"120546":[[69847,3,0]],"120929":[[126596,7,0],[15421,7,0],[18988,7,0],[22522,7,1],[13765,7,0],[46067,7,0]],"121202":[[15807,9,0]],"121235":[[218096,5,0]],"121315":[[173715,12,0]],"121316":[[76464,5,0],[26533,5,0],[52362,5,0],[43511,5,0]],"121676":[[54570,3,0]],"121680":[[348,8,0],[8293,8,1],[1245,8,0],[1439,8,0]],"121873":[[39013,3,0]],"122016":[[31058,3,0]],"122081":[[16642,12,0]],"122423":[[254320,3,0],[375262,2,0],[375262,1,0],[792307,2,0],[792307,1,0],[701387,2,0]],"122449":[[14275,6,0]],"122944":[[13665,3,0]],"122953":[[28569,3,1]],"122963":[[33728,3,0]],"122964":[[33728,3,0]],"123192":[[571,9,0]],"123773":[[43461,6,0]],"123777":[[19542,8,1]],"123868":[[11165,4,0]],"123997":[[10139,3,1]],"124022":[[15374,5,0]],"124309":[[84274,0,1],[113430,0,0]],"124377":[[40687,0,0]],"124457":[[10784,8,1]],"124697":[[49046,12,0]],"124933":[[40885,0,1]],"125026":[[42196,0,0]],"125363":[[14675,3,0]],"125482":[[43277,0,1],[36652,0,1]],"125561":[[205685,3,1],[41131,3,1],[41131,3,0]],"125815":[[94225,5,0]],"125841":[[13562,0,0],[78734,0,1]],"126028":[[82792,12,0],[25167,12,0]],"127018":[[41597,3,0]],"127200":[[60216,8,0],[30506,8,0],[131764,8,1],[25392,8,0]],"127523":[[121695,4,0]],"127558":[[823147,0,0]],"127575":[[42295,3,1]],"127576":[[63617,9,1]],"127627":[[52859,6,0],[27854,6,0]],"127678":[[33667,6,0]],"127779":[[106825,4,0]],"128357":[[17966,3,0]],"128616":[[502033,2,0]],"129422":[[83989,1,0]],"129561":[[1317288,2,0],[1317288,1,0],[1317288,3,0],[1317288,6,0]],"129889":[[10674,5,0]],"130185":[[43514,5,0],[150433,5,0]],"130186":[[121695,4,0],[31770,4,0],[21622,4,0],[119764,4,0]],"130214":[[13155,9,0]],"130385":[[39075,0,0],[104216,0,0]],"130640":[[44264,0,0]],"131121":[[23051,3,0]],"131399":[[701387,2,0]],"131408":[[31805,3,0],[43786,3,0],[17661,3,1]],"131519":[[505642,5,0]],"131618":[[30177,0,1]],"131680":[[68734,3,1]],"131742":[[34148,0,0]],"132251":[[17645,8,0],[217155,8,0],[16535,8,0]],"132577":[[28120,3,0]],"132608":[[411,12,0],[19995,12,0],[57158,12,0]],"132832":[[45269,3,1]],"132841":[[11010,3,0]],"132983":[[45317,3,0]],"132984":[[45317,3,0]],"133237":[[25016,3,1],[84090,3,0]],"133259":[[9062,1,0]],"133580":[[13697,3,0]],"134121":[[14275,6,0]],"134331":[[218093,5,0]],"134774":[[1233413,0,0]],"134806":[[81030,5,0],[217157,5,0]],"134932":[[399055,12,0]],"135161":[[413518,7,0],[730047,7,0]],"135166":[[218315,5,0],[218305,5,0],[98482,5,0]],"135362":[[43155,3,0],[84090,3,0]],"135363":[[43234,3,0]],"135392":[[61646,3,0]],"135651":[[1233413,0,1]],"135844":[[40633,3,0],[43047,3,0]],"136427":[[254320,3,0]],"136495":[[244786,3,0],[313369,1,1],[313369,3,0]],"136543":[[18513,3,0]],"137064":[[1640,3,1]],"137125":[[4476,12,0]],"137220":[[334543,2,0]],"137427":[[329865,1,0],[438631,2,0],[438631,3,0],[693134,2,0]],"137476":[[42451,3,0]],"137885":[[171624,4,0],[28391,4,0],[44399,4,1],[37292,4,0]],"137992":[[51619,3,0],[43136,3,0]],"138156":[[43836,5,0]],"138330":[[47282,3,0]],"138407":[[37257,2,0]],"138410":[[38291,3,0]],"138618":[[9806,12,0],[155,12,0],[27205,12,1],[157336,12,0],[374720,12,1],[872585,12,0],[1184918,12,0]],"138693":[[126381,3,0]],"139098":[[502033,3,0]],"139317":[[35806,3,0]],"139930":[[28577,3,0]],"140029":[[17917,0,0]],"140037":[[31515,5,0]],"141609":[[48989,3,0]],"141611":[[17661,3,1],[48994,3,0],[27191,3,1]],"142391":[[37799,5,1],[508442,5,1],[614560,5,0]],"143163":[[99185,3,0]],"143286":[[46592,3,0]],"143558":[[22595,1,0]],"143921":[[581,12,1]],"143925":[[61280,12,0],[16323,12,0]],"144063":[[39938,3,1]],"144066":[[2897,3,1]],"144256":[[42731,3,0]],"144300":[[43898,3,0]],"145605":[[65203,1,0]],"145830":[[42614,3,0]],"145831":[[104215,0,0]],"145870":[[80616,3,0],[80616,3,0],[29912,2,0]],"146141":[[104212,0,0]],"146672":[[218313,5,0],[218298,5,0],[112492,5,0],[27628,5,0],[17889,5,0],[43497,5,0],[43449,5,0],[32552,5,0],[41503,5,1],[16085,5,0]],"146708":[[38731,2,0]],"146712":[[92285,3,0]],"146951":[[14689,0,0]],"147010":[[171354,3,0]],"148516":[[43881,3,0]],"148560":[[29592,3,0]],"148737":[[376867,6,0]],"148849":[[84097,1,0]],"148855":[[28293,5,0]],"148862":[[151914,5,0]],"148863":[[31798,5,0],[20325,5,1]],"149016":[[56724,3,0]],"149117":[[43277,3,0]],"149130":[[28564,3,1]],"149379":[[11575,9,1]],"150432":[[1999,3,0]],"154865":[[776503,3,1]],"156483":[[398818,2,0],[581734,2,1]],"157211":[[5928,0,0]],"157395":[[37672,3,0]],"158916":[[614934,12,0]],"159503":[[24481,3,0]],"160124":[[8447,7,0]],"161932":[[65057,3,1]],"163297":[[45726,5,0]],"164730":[[84090,3,0]],"164972":[[30054,3,0]],"168041":[[30054,3,0]],"168702":[[105,5,0]],"168846":[[1064213,2,1]],"170497":[[102057,3,0]],"172069":[[615667,0,0]],"172365":[[1788,5,0]],"174514":[[55721,3,0]],"174875":[[3525,5,1]],"175505":[[43968,5,0],[29380,5,1],[2769,5,1],[98328,5,0],[11424,5,0],[131504,5,0],[65488,5,0],[82792,5,0],[1725,5,1],[25167,5,0],[17917,5,1],[28145,5,0]],"176489":[[399055,3,0]],"178107":[[5179,5,0],[15374,5,0]],"181891":[[19114,5,0],[16082,5,1],[873,5,0]],"182778":[[61280,0,0]],"187067":[[82247,9,0],[11904,9,0]],"191937":[[263115,3,0]],"192700":[[620,5,0]],"197796":[[29376,3,0],[17640,3,0]],"206919":[[419430,0,0],[583406,0,1]],"208693":[[467244,2,0]],"210193":[[5618,3,0]],"211197":[[277216,3,0]],"211980":[[381284,3,0]],"213644":[[1062722,7,1]],"215055":[[615643,0,0]],"217638":[[18254,3,0]],"218277":[[110502,3,0]],"218437":[[13320,3,0]],"221522":[[49046,3,0]],"221850":[[205596,3,1]],"222668":[[131770,3,1]],"223115":[[173749,3,0],[43898,3,0]],"223210":[[43100,3,0]],"223211":[[43100,3,0]],"223239":[[69,12,0],[6977,12,0],[44264,12,0],[86829,12,0]],"223247":[[339403,12,0],[339403,12,0]],"223264":[[43504,3,0]],"223516":[[84175,1,0],[84175,3,0]],"223803":[[80806,3,0],[61880,3,0]],"224249":[[12405,5,0]],"224385":[[332562,3,0]],"224395":[[2897,8,0],[39219,8,0]],"224402":[[36851,8,0]],"224513":[[301502,0,0]],"224960":[[16081,8,0]],"225318":[[579974,5,1]],"225633":[[361743,3,0]],"225697":[[21711,3,1]],"226001":[[402431,0,0]],"226366":[[595586,0,0]],"227027":[[80941,3,0]],"227094":[[49517,3,0]],"227311":[[65048,3,0]],"227454":[[306819,0,1]],"227557":[[698,9,0]],"227565":[[1317288,2,0],[1317288,3,0],[1317288,6,0]],"228173":[[11386,0,0]],"229373":[[119183,3,0]],"229801":[[429197,10,1]],"229811":[[406997,10,0],[420809,10,0]],"229931":[[60243,3,0]],"231234":[[17889,4,0]],"231264":[[115109,9,1],[60400,9,0],[49609,9,0],[29882,9,0],[74012,9,1],[84084,9,0],[188116,9,0],[36336,9,0]],"231355":[[783,7,1]],"231414":[[46592,3,0]],"231709":[[82695,5,0]],"231710":[[82695,5,0]],"231713":[[82695,2,0]],"231716":[[82695,5,0]],"232058":[[74810,3,0]],"232198":[[43278,3,0],[43278,3,1]],"233130":[[334543,5,0]],"233172":[[43469,3,0]],"233221":[[43199,3,0]],"233289":[[25905,0,0]],"234352":[[389015,0,0],[525661,0,0],[346698,2,0]],"234675":[[62000,3,0]],"235356":[[42797,5,0]],"235544":[[62567,0,0]],"236446":[[21735,3,0]],"236465":[[14703,0,0]],"237405":[[319091,5,0],[332562,0,0],[332562,5,1],[361743,5,0]],"239247":[[218097,5,0]],"239271":[[1182047,0,0]],"239295":[[64318,3,0]],"239794":[[5123,5,0]],"239917":[[4789,3,0],[26451,3,0]],"240293":[[65048,3,0]],"240294":[[65048,3,0]],"254234":[[119183,3,0]],"256928":[[155,9,0],[508570,9,0]],"266920":[[381284,2,0],[359724,2,0]],"267962":[[86837,0,0]],"291263":[[419430,2,0],[419430,1,0],[419430,3,1],[487558,2,0]],"293939":[[25016,3,1]],"342032":[[17729,5,0],[32489,5,0]],"342158":[[776503,2,1]],"343201":[[54615,3,0]],"346617":[[76372,3,0]],"352394":[[9281,8,0]],"363761":[[858024,2,0]],"406204":[[4011,10,1],[162,10,0],[364,10,0],[10410,10,0],[788,10,1],[522,10,1],[22,10,0],[285,10,0]],"409198":[[21734,3,0]],"418836":[[53161,4,1]],"420075":[[3175,7,1]],"421542":[[15867,8,0]],"424103":[[914,5,0],[43802,5,0]],"442956":[[120,5,0]],"444892":[[660120,3,0],[1124566,3,0]],"449538":[[37724,5,1]],"466505":[[416477,3,0]],"472101":[[74643,5,1]],"472630":[[414425,3,0]],"475380":[[582014,2,0]],"491282":[[43001,3,0]],"522463":[[48993,3,1]],"543094":[[2721,2,0]],"543194":[[1213,7,0]],"543922":[[46614,3,0]],"544496":[[66027,3,0]],"544755":[[183632,4,0]],"548412":[[364,10,0]],"548444":[[11228,12,0]],"549480":[[1317288,11,0]],"550956":[[1494,7,0]],"552346":[[213,8,0]],"553920":[[313297,9,0]],"554823":[[17820,5,0]],"554887":[[609,12,0],[562,12,0],[861,12,0],[1637,12,1]],"555329":[[49009,10,0]],"556172":[[50839,3,0]],"556356":[[641662,0,0]],"556501":[[3086,3,0]],"556858":[[94251,3,0]],"558227":[[1062722,10,1]],"558267":[[93456,5,0],[381284,2,0]],"558338":[[109667,3,0]],"559155":[[1284120,10,0]],"559910":[[51104,9,0],[11202,9,0]],"560044":[[15457,5,0]],"562946":[[11133,9,0]],"563074":[[44398,7,0]],"563826":[[46195,5,0]],"564042":[[3170,5,0],[29682,5,0]],"564940":[[438631,3,0]],"567200":[[62694,3,0]],"567214":[[218094,5,0]],"568692":[[1211472,3,0]],"568911":[[11,8,1]],"570728":[[31918,6,0]],"572396":[[74810,3,0]],"572622":[[597,12,1],[1893,12,0]],"575926":[[75641,3,0]],"577468":[[614934,12,0]],"579405":[[193756,12,0],[516486,12,0]],"582417":[[77650,3,0]],"582807":[[398978,7,0]],"582922":[[556984,5,0]],"584069":[[10476,5,1]],"584535":[[11356,3,0],[16561,3,0],[14741,3,0],[26686,3,0]],"587802":[[661539,2,0]],"589494":[[297761,10,1]],"589598":[[43103,3,1]],"589936":[[12537,8,0]],"590542":[[41357,3,0]],"591344":[[84097,0,0]],"592459":[[30177,3,0]],"605481":[[43001,3,0]],"661870":[[194662,3,1]],"801564":[[82247,9,0]],"927618":[[82247,9,0]],"927619":[[82247,9,0]],"927620":[[82247,9,0]],"927850":[[414425,5,0],[1233413,5,0]],"928158":[[284054,5,1],[505642,5,0],[872585,5,1],[1233413,5,1],[1233413,5,0]],"928942":[[1891,12,1],[85,12,1],[841,12,0],[1637,12,1],[9804,12,0],[664,12,0],[3536,12,0]],"930394":[[83989,3,0],[113207,3,0]],"930791":[[183587,1,0]],"931140":[[1241983,5,0]],"931310":[[27686,5,1]],"931800":[[194662,3,1]],"931948":[[85350,2,0]],"931952":[[615643,1,0],[615643,3,0]],"932556":[[497828,2,0]],"932923":[[116014,3,0]],"932967":[[376867,0,1],[490132,0,1]],"935104":[[46614,5,0]],"936187":[[39282,5,0],[1574,5,0]],"936194":[[879,10,0],[424,10,0]],"937652":[[74643,6,0]],"938558":[[16082,5,0]],"938721":[[20271,3,1]],"939928":[[691,5,0],[50541,5,0],[13665,5,1],[10438,5,0],[6280,5,0],[18937,5,0]],"939990":[[76341,8,1]],"940188":[[9325,5,0]],"941022":[[2623,5,1]],"942536":[[537996,5,0]],"943043":[[95004,0,0]],"943044":[[95004,0,0]],"947929":[[40842,2,0]],"948648":[[266856,2,0],[399404,2,0]],"951475":[[43346,5,0]],"957031":[[245700,5,0]],"957046":[[279,7,1],[37606,7,0]],"957314":[[11202,8,1]],"957523":[[35070,5,0]],"957661":[[398978,8,0]],"957666":[[9833,8,0],[286217,8,0]],"957815":[[11202,8,1]],"957889":[[591538,8,0]],"957928":[[14280,12,0],[279,12,1]],"957990":[[879,10,0]],"958171":[[874,7,1]],"958242":[[426063,8,0]],"958383":[[11393,8,0]],"958487":[[433,9,1],[12335,8,0],[42453,8,0],[9570,9,0]],"958488":[[10876,7,0],[4922,7,0],[281957,7,0],[438631,7,0],[466420,7,0]],"958533":[[2769,4,1]],"958540":[[8077,9,0],[563,9,0]],"958722":[[6114,7,1],[62764,7,0]],"958903":[[10873,10,0]],"958921":[[581032,8,0]],"959007":[[10299,8,0]],"959193":[[15,8,0],[965,8,0],[75888,8,1]],"959496":[[20379,6,1]],"960058":[[12310,7,0]],"960161":[[549509,8,0]],"960261":[[209274,4,0]],"960350":[[376867,4,0]],"960362":[[57103,7,0]],"960585":[[290,7,0]],"960711":[[11620,7,0],[52365,7,0]],"960844":[[42852,12,0],[19957,12,0],[79180,12,0],[907,12,0]],"960971":[[9549,8,0]],"961143":[[76341,10,1]],"961347":[[39013,2,0],[39013,3,0]],"961533":[[35196,8,1],[12159,8,0]],"961610":[[475557,6,0]],"961612":[[11673,8,0]],"963406":[[400650,5,0]],"963669":[[466272,2,0]],"964679":[[1054867,0,0]],"964726":[[4922,6,0],[37799,6,1],[65754,6,1]],"966022":[[614934,6,0]],"966188":[[25793,2,0]],"967387":[[76203,2,1],[273895,2,0],[318846,2,0],[376867,2,1],[429197,2,0],[777245,2,0],[1028196,2,0],[911430,2,0]],"968818":[[1653,5,1]],"969171":[[313369,4,1]],"969704":[[339403,6,0]],"969705":[[339403,6,0]],"969845":[[376867,2,1]],"970192":[[296098,8,0],[511809,8,0]],"974456":[[31530,5,0],[21622,5,0],[3111,5,0]],"975566":[[31798,5,0],[20325,5,1],[43792,5,1],[43787,5,0],[21622,5,0],[50155,5,0],[50155,5,0],[118908,5,0]],"978127":[[193756,12,0]],"978148":[[12783,8,0]],"978515":[[110306,8,0]],"980431":[[60488,8,0],[15855,8,1],[39407,8,0]],"981164":[[9459,12,0]],"982902":[[4437,9,0],[120,9,1],[1452,9,0]],"984113":[[414425,4,0]],"984533":[[466420,8,0],[1317288,8,0]],"985375":[[1579,12,0]],"986346":[[62,8,0],[38646,8,1]],"988821":[[43103,2,0]],"989083":[[14698,8,0]],"989084":[[80216,8,0],[14698,8,0]],"989154":[[16638,8,0]],"989235":[[277216,3,0]],"990139":[[284054,8,1],[1233413,8,0]],"991827":[[1056360,2,0]],"992097":[[120467,3,0]],"993210":[[61647,6,0]],"995644":[[76600,8,0]],"997661":[[145247,10,0],[348678,10,0],[438631,10,0]],"998190":[[111582,5,0],[60562,5,1],[42518,5,0]],"999556":[[17589,10,0],[1934,10,0],[82695,10,1]],"999565":[[76203,6,0],[329865,6,0],[438631,6,1]],"999608":[[18513,3,0]],"1000433":[[8095,8,1]],"1001672":[[915935,2,0]],"1002919":[[614560,7,0]],"1003189":[[68718,2,0]],"1004835":[[120467,2,0]],"1004836":[[120467,2,0]],"1005573":[[8095,8,1]],"1005626":[[3109,8,0]],"1005639":[[50030,3,0]],"1008292":[[284054,5,0]],"1008413":[[50014,2,0]],"1008623":[[104219,3,0]],"1009004":[[52847,5,0],[131781,5,0],[184802,5,0],[111625,5,0],[40633,5,0]],"1009150":[[43469,3,0]],"1009388":[[42861,8,1]],"1010130":[[15807,4,0]],"1010740":[[3109,8,0],[28270,8,0]],"1011851":[[80616,3,0],[80616,3,0]],"1012037":[[39938,3,1]],"1012323":[[151914,5,0],[14117,5,1],[53879,5,1],[106833,5,0],[98508,5,0],[33731,5,0],[121903,5,0],[87886,5,0],[216458,5,0],[11319,5,0]],"1012324":[[38697,5,0],[113757,5,0]],"1012327":[[43518,8,0],[43501,8,0]],"1012329":[[83838,7,0],[12617,7,0]],"1014937":[[12162,5,0]],"1015599":[[114063,0,0]],"1015668":[[31798,5,0],[61649,5,0],[80720,5,0],[218113,5,0],[43511,5,0]],"1016227":[[1220564,2,0]],"1017262":[[38757,5,0]],"1018096":[[426426,8,0]],"1019068":[[11778,3,0]],"1020669":[[43818,8,1],[37631,8,0],[19049,8,1],[43436,8,1],[25209,8,0],[103934,8,0],[185197,8,0],[43350,8,0],[13671,8,0],[138990,8,0],[207681,8,0]],"1023139":[[487558,0,0],[492188,0,0]],"1023711":[[76203,8,0],[120467,8,1],[296098,8,0],[511809,8,0]],"1023809":[[334543,5,0],[49046,5,1],[974576,5,0]],"1024844":[[245700,8,0]],"1025726":[[39940,8,1]],"1025729":[[97818,8,0]],"1027025":[[97630,2,0],[168672,2,0],[152601,2,0],[400617,2,0]],"1027081":[[1939,8,0],[54139,8,0],[29577,8,0],[1810,8,0],[89158,8,0],[43333,8,0]],"1027224":[[101383,4,1]],"1027225":[[101383,4,1]],"1027339":[[43837,9,0],[3593,9,0],[188127,9,0],[131766,9,1],[183632,9,0],[63617,9,1],[150778,9,0],[92399,9,0],[72241,9,0]],"1027550":[[106646,2,0]],"1027806":[[14241,9,0],[35002,9,0]],"1031200":[[12162,2,1]],"1031219":[[43864,0,0]],"1031530":[[89154,8,0]],"1031811":[[227306,12,0]],"1032070":[[503,9,0]],"1032536":[[8619,9,0],[19995,8,1],[12155,8,1]],"1033779":[[614934,2,0]],"1034086":[[258480,3,0]],"1034665":[[277216,3,0]],"1037857":[[549509,6,0]],"1038667":[[590223,9,0]],"1040471":[[38726,5,0],[23018,5,0]],"1040861":[[76203,8,0]],"1041066":[[2134,9,1]],"1041089":[[1028196,2,0],[1028196,3,0]],"1041394":[[266856,2,0],[266856,3,0],[399404,2,0],[551332,3,0]],"1042211":[[88192,3,0]],"1042213":[[19995,9,1],[76600,9,1],[83533,9,1]],"1045774":[[13320,7,0]],"1046160":[[391713,2,0],[1317288,2,0]],"1046612":[[329865,4,0]],"1048633":[[51054,8,0]],"1049272":[[278927,9,1],[420818,9,0]],"1049456":[[244786,12,1]],"1049695":[[691,8,0],[1955,8,0],[15927,8,0]],"1050728":[[9552,6,0]],"1052763":[[9552,8,0]],"1052766":[[10784,12,1],[9552,12,1],[19610,12,0],[840,12,0],[38985,12,0],[16214,12,0],[11519,12,0],[601,12,1],[10110,12,0],[856,12,0]],"1053821":[[17654,9,0]],"1054643":[[104214,0,0]],"1055231":[[84175,3,0]],"1055232":[[84175,2,0]],"1055233":[[84175,2,0],[581734,2,1]],"1055234":[[84175,2,0]],"1055235":[[84175,0,0]],"1055287":[[90358,12,0],[23101,12,0],[111315,12,0],[51802,12,0],[3592,9,0],[151970,12,0],[44875,9,0],[44875,12,0]],"1056121":[[583406,2,0],[505642,5,0],[1233413,2,0],[1233413,1,0],[1233413,3,1]],"1056657":[[9350,12,0]],"1056755":[[42489,2,0]],"1059118":[[25793,3,1]],"1060367":[[630,5,1],[59964,5,0],[50155,5,0]],"1060877":[[27854,8,0]],"1064549":[[14506,10,0]],"1065675":[[56402,3,0]],"1067439":[[43155,6,0],[62567,6,0]],"1070138":[[475557,10,0]],"1071607":[[72105,5,0]],"1071724":[[27191,7,0],[21468,7,0],[2897,7,0]],"1072336":[[52620,3,0]],"1072337":[[52620,3,0]],"1072338":[[52620,3,0]],"1075037":[[558915,0,0]],"1076281":[[746,5,1]],"1076793":[[502033,3,0]],"1077076":[[15807,4,0]],"1077876":[[332562,5,1],[346698,5,0]],"1080589":[[205596,2,0],[1241983,2,0]],"1080929":[[424,8,1]],"1080935":[[615643,0,1]],"1081073":[[155,9,0],[27205,9,1],[140607,9,0],[181808,9,0],[420814,9,0],[370172,9,0]],"1082918":[[150778,3,0]],"1083910":[[130424,8,0]],"1084741":[[49047,6,1]],"1085085":[[42852,3,0]],"1085298":[[369972,9,1]],"1087907":[[152601,5,0]],"1089521":[[858024,2,0]],"1091341":[[152601,5,0]],"1092564":[[52517,3,0]],"1095253":[[194662,2,1]],"1095271":[[525661,10,1]],"1095994":[[329,12,1],[424,12,0],[857,12,1],[74,12,0],[72976,12,0]],"1096002":[[43436,4,0]],"1096786":[[56164,8,1],[81687,8,0],[43869,8,0],[115109,8,0],[43516,8,1],[18050,8,0],[43471,8,1]],"1098701":[[285689,5,0]],"1099045":[[12162,6,1]],"1099886":[[335984,12,0],[438631,12,1]],"1100808":[[38953,12,0],[14811,12,1],[681,12,0],[1924,12,0]],"1102140":[[718032,2,0],[1054867,2,1]],"1103587":[[49046,4,1]],"1104829":[[19610,12,0],[840,12,0],[38985,12,0],[16214,12,0],[11519,12,0],[601,12,1]],"1105079":[[334541,0,0]],"1107369":[[147846,0,0]],"1108963":[[568124,5,0]],"1109054":[[39013,2,0]],"1109565":[[19072,9,1],[56931,9,1]],"1110377":[[29586,8,0]],"1110466":[[398818,2,0]],"1113553":[[872585,6,1]],"1115092":[[22414,5,0]],"1115473":[[45938,3,0]],"1115736":[[8845,12,0],[5503,12,0],[9331,12,0],[414,12,0],[10586,12,1]],"1116091":[[44214,2,0]],"1116427":[[3109,8,0],[33364,8,0]],"1117303":[[14280,12,0]],"1118257":[[28434,8,0],[94529,8,0],[4460,8,0],[33218,8,0],[16520,8,1],[98508,8,0],[193733,8,0],[8095,8,1],[36815,8,0],[25560,8,0],[14030,8,1]],"1118402":[[562,9,0]],"1120513":[[27327,5,0]],"1120518":[[31561,8,0],[14320,8,1],[15421,8,0]],"1120794":[[2587,8,0]],"1121299":[[42231,5,1]],"1125548":[[62,8,0],[1891,8,0]],"1125663":[[18978,8,1],[18978,7,1]],"1128245":[[80086,8,0]],"1128330":[[99185,3,0]],"1128331":[[99185,3,0]],"1128336":[[94241,8,0]],"1128883":[[62000,3,0]],"1129208":[[286217,9,0]],"1130432":[[32921,8,0],[17818,8,0]],"1132111":[[174150,8,0]],"1132129":[[16442,8,0],[43517,8,0],[120747,8,0]],"1133292":[[82693,6,0],[168672,6,0]],"1133294":[[152532,3,0]],"1133921":[[43306,3,0]],"1135102":[[503919,4,0],[426063,4,0]],"1137341":[[62000,8,0]],"1140231":[[583406,2,0],[583406,3,0]],"1141683":[[381284,2,0],[381284,3,0]],"1141734":[[1233413,6,0]],"1144738":[[46021,7,0]],"1146292":[[46614,3,0]],"1147115":[[43892,5,1],[218343,5,0],[45240,5,0],[43810,5,0],[43797,5,0],[43781,5,0],[31770,5,1],[28907,5,1],[46014,5,0],[44747,5,0],[8356,5,0]],"1147355":[[28270,8,0],[32489,8,0],[42618,8,0],[7227,8,0]],"1147553":[[166010,3,0]],"1149584":[[37724,5,1]],"1150548":[[600354,3,1]],"1151457":[[59436,8,0]],"1151862":[[218332,5,0],[13936,5,1]],"1155165":[[974576,6,0]],"1155688":[[16858,8,1]],"1156888":[[244786,6,1],[313369,6,0]],"1157975":[[911430,9,0]],"1158010":[[603,9,1],[1452,9,0]],"1159503":[[16638,8,0]],"1159587":[[792307,7,1]],"1160002":[[1939,3,0]],"1160631":[[296098,2,0],[446354,2,0],[511809,2,0],[804095,2,0],[523607,2,0]],"1162965":[[84299,3,1]],"1163670":[[11571,9,0]],"1164689":[[1299655,3,0]],"1167084":[[43277,6,0]],"1167728":[[118910,3,0]],"1170238":[[74469,3,1],[74469,3,1]],"1172324":[[300792,5,0]],"1172514":[[375262,8,0],[858024,8,0]],"1172565":[[3537,5,0]],"1173151":[[28966,9,1]],"1173843":[[18937,5,0]],"1173967":[[216863,5,0]],"1174558":[[194290,5,0]],"1174596":[[20379,6,1]],"1174632":[[35561,8,0]],"1175620":[[915935,1,0],[915935,3,1]],"1175622":[[915935,3,1]],"1177365":[[41110,7,0]],"1178828":[[475557,5,1]],"1179273":[[858024,7,0]],"1179651":[[277834,5,0],[568124,5,0]],"1180099":[[840430,0,1]],"1180805":[[1284120,10,0]],"1182098":[[43896,6,0]],"1182551":[[974576,8,0]],"1182556":[[824,10,0]],"1183917":[[466420,0,0]],"1187023":[[152601,5,0]],"1187538":[[1890,3,0]],"1188046":[[824,12,0]],"1188380":[[329865,2,0]],"1188667":[[1712,6,0]],"1189043":[[10776,9,0]],"1190481":[[26522,3,0]],"1190635":[[10910,0,0]],"1190668":[[398818,0,0],[661539,0,0],[1317288,2,0],[1317288,0,0]],"1192281":[[28145,3,0]],"1192580":[[1241983,2,0]],"1194364":[[152,9,0]],"1195602":[[165,9,0]],"1196264":[[398818,2,0]],"1200864":[[583406,0,0]],"1201896":[[487558,2,0]],"1202850":[[817,10,0]],"1202928":[[310593,5,0]],"1202999":[[12405,12,1]],"1204854":[[11165,4,0]],"1206190":[[199,10,0]],"1206211":[[35002,9,0]],"1206239":[[84295,3,0]],"1208374":[[218298,5,0],[27628,5,0],[17889,5,0],[43497,5,0],[43449,5,0],[32552,5,0],[52847,5,0],[131781,5,0],[184802,5,0],[41503,5,1],[40633,5,0],[43326,5,0],[69605,5,0],[133792,5,1],[38724,5,0],[33725,5,1],[57103,5,0],[104602,5,0],[248,5,0],[74088,5,1],[17696,5,0],[73348,5,0],[32489,5,0],[52959,5,0],[42458,5,0],[180929,5,0]],"1209689":[[11257,8,1]],"1211781":[[447365,9,0]],"1212070":[[98864,0,0]],"1215399":[[338766,3,0]],"1216195":[[502033,0,0]],"1216876":[[20283,0,0]],"1216966":[[198277,5,0]],"1217131":[[217150,5,0]],"1217469":[[619,5,0]],"1219336":[[191227,3,0]],"1219529":[[314365,3,1],[523607,3,0]],"1220666":[[19833,3,0]],"1224468":[[840430,3,0]],"1225953":[[1056360,0,0]],"1226286":[[11897,8,0]],"1226665":[[110502,3,0]],"1227278":[[1125,5,0],[46195,5,0]],"1228404":[[873,5,0]],"1228470":[[414425,3,0]],"1229796":[[740985,3,0]],"1229800":[[109445,5,1],[354912,5,1],[330457,5,0]],"1229970":[[96,5,0]],"1230605":[[38096,0,0]],"1230729":[[23148,3,0]],"1231780":[[46195,5,0]],"1233046":[[13665,5,1]],"1234404":[[24782,5,0]],"1234405":[[10019,5,0],[9302,5,0],[1701,5,0],[95,5,0],[26149,5,0],[676,5,0],[241771,5,0],[319091,5,0],[392982,5,0],[493099,5,0],[514439,5,0],[667869,5,0],[641960,5,0],[822124,5,0],[626332,5,0],[1061699,5,0],[826338,5,0]],"1235005":[[15347,5,1],[17529,5,0],[42476,5,0],[47737,5,0],[12268,5,0]],"1235786":[[140607,12,0],[181812,12,0]],"1236222":[[718032,2,0],[1054867,2,1]],"1236458":[[150540,3,0]],"1236846":[[1125,5,0]],"1237020":[[43137,3,0]],"1237144":[[583406,3,0]],"1238222":[[393457,3,0]],"1240219":[[9660,3,0]],"1242031":[[1062722,10,1]],"1242110":[[334541,2,0]],"1242315":[[71839,5,0],[17677,5,0]],"1242428":[[9444,5,0],[9444,5,0]],"1242722":[[398818,5,0]],"1242746":[[6280,5,0]],"1242766":[[218299,5,0]],"1244595":[[9576,3,0]],"1244627":[[40633,5,0]],"1244630":[[9051,5,0]],"1244929":[[912,5,1],[94608,5,0],[94468,5,0],[40083,5,0],[33638,5,0],[10236,5,1],[37672,5,0],[109251,5,0],[45840,5,0],[9576,5,0],[88451,5,0],[10269,5,0],[10269,5,0],[10269,5,1],[18683,5,0]],"1246014":[[1371,5,0]],"1246314":[[10438,5,0],[6280,5,0]],"1247088":[[37309,5,0],[30801,5,0],[44747,5,0]],"1247139":[[11450,2,0]],"1249768":[[660,9,1],[11,9,1]],"1249772":[[2759,7,1]],"1249773":[[197,10,1],[857,10,0]],"1250547":[[14689,9,0]],"1252934":[[582014,2,0],[582014,1,0],[582014,3,1]],"1253595":[[10015,12,0],[941,12,0]],"1254614":[[661914,0,0],[661914,5,0]],"1260756":[[98328,5,0]],"1261694":[[109424,0,0]],"1266686":[[1064213,0,0]],"1267329":[[76203,0,1]],"1271102":[[11,9,1],[152,9,0]],"1271107":[[87,9,1]],"1271429":[[42489,3,0]],"1271932":[[13,9,1],[19995,9,1],[293167,9,0]],"1273046":[[614911,9,0]],"1273306":[[11165,4,0]],"1273514":[[600354,6,0]],"1276935":[[52844,3,0]],"1277673":[[502033,12,1]],"1277674":[[502033,12,1]],"1279644":[[168672,3,0],[361743,3,0]],"1280031":[[549509,3,0]],"1281196":[[194662,3,1]],"1281409":[[467244,12,1]],"1283798":[[97818,4,0]],"1283803":[[217162,5,0]],"1283999":[[61646,3,0]],"1286377":[[31052,3,0]],"1287613":[[152532,2,0]],"1287614":[[152532,6,0]],"1287739":[[39254,9,0]],"1287961":[[244786,2,0]],"1288175":[[76094,5,0]],"1288283":[[82792,5,0],[76344,5,0],[54494,5,0]],"1289015":[[76600,8,0]],"1289047":[[601470,10,1]],"1289624":[[29372,9,0],[29372,12,0],[40719,12,0],[218090,12,0],[40716,12,0],[28392,12,0],[18712,12,0],[3109,12,0]],"1289625":[[197578,12,0],[192939,12,0],[218310,12,0],[165745,12,0]],"1290466":[[674324,0,0]],"1290679":[[568,9,0]],"1290687":[[36955,9,0],[95,9,0]],"1292104":[[581734,2,1]],"1292186":[[824,12,0]],"1294674":[[329865,12,1]],"1295620":[[25566,3,0]],"1299194":[[872585,8,0]],"1300796":[[1000837,2,0]],"1300979":[[166010,3,0]],"1301927":[[114077,3,0]],"1302182":[[6069,12,0]],"1309322":[[54139,8,0]],"1310031":[[264644,3,0]],"1313001":[[87445,5,0]],"1313359":[[313369,2,0]],"1313754":[[581734,4,0]],"1314116":[[25016,3,1]],"1314457":[[281957,10,0]],"1314532":[[19542,8,1],[44334,8,0],[44334,7,0]],"1315700":[[438631,10,0]],"1315936":[[399055,8,1]],"1316341":[[25385,9,0]],"1316504":[[601470,10,1]],"1316599":[[87492,10,0]],"1316996":[[242,5,0]],"1317305":[[46435,10,1]],"1317643":[[746,8,1]],"1317730":[[545611,2,1],[545611,1,1],[545611,3,1]],"1318806":[[403,10,1]],"1318830":[[264660,9,1]],"1318874":[[297761,10,1]],"1319490":[[403,10,1]],"1319625":[[556678,10,0]],"1319743":[[13475,10,1]],"1321897":[[194,8,0]],"1322015":[[872585,10,0]],"1322016":[[438631,7,0]],"1322087":[[2135,10,0]],"1323076":[[1360,10,1]],"1323090":[[8843,10,0],[8619,10,0],[49009,10,0]],"1323533":[[296098,3,0]],"1323935":[[42121,2,0]],"1324461":[[753342,7,0],[558449,7,0]],"1324651":[[60308,3,0]],"1325212":[[57212,8,0],[530915,8,0],[402431,8,1]],"1325276":[[17917,8,1]],"1327025":[[118340,9,0],[284052,9,0],[447365,9,0]],"1327026":[[12444,9,0],[118340,9,0]],"1327027":[[284052,9,0]],"1327028":[[118340,9,0],[283995,9,0],[370172,9,0],[402431,9,0]],"1327029":[[82695,12,1],[370172,12,0],[402431,12,0]],"1327030":[[155,12,0],[27205,12,1]],"1327149":[[13,10,0]],"1327762":[[45269,8,0]],"1327909":[[199,10,0]],"1328732":[[80216,8,0]],"1329385":[[989662,10,0]],"1329417":[[10410,10,0]],"1331557":[[25385,9,0]],"1331648":[[2135,10,0]],"1332196":[[60525,8,0],[426,8,0],[213,8,0],[170195,8,0],[28145,8,0],[11123,8,0],[17599,8,0]],"1333223":[[44826,12,1],[87827,12,0]],"1333241":[[46067,8,0],[25566,8,0],[856,8,0],[4518,8,0]],"1334182":[[281957,8,0]],"1334485":[[13475,12,0]],"1334537":[[906126,10,0]],"1335121":[[194662,12,0]],"1335146":[[12162,12,1]],"1335159":[[245700,8,0],[974576,8,0]],"1335496":[[839369,3,0]],"1335564":[[58595,9,0]],"1335568":[[49047,12,1]],"1335586":[[56135,8,0],[217155,8,0],[120481,8,0],[28434,8,0],[42567,8,0],[4460,8,0],[89158,8,0],[29912,8,1],[43333,8,0],[33218,8,0],[16520,8,1],[98508,8,0],[8095,8,1]],"1336164":[[3036,10,0]],"1336275":[[13765,5,0],[12545,5,0]],"1336475":[[18978,8,1]],"1337169":[[162110,8,0]],"1337411":[[424694,12,1]],"1337418":[[8619,9,0]],"1337458":[[87827,12,0],[296098,12,0],[614560,12,0]],"1337464":[[1574,12,1]],"1338227":[[264660,9,1]],"1338374":[[2604,12,0],[581,12,1],[8963,12,0]],"1338830":[[11202,12,1],[562,12,0],[2756,12,0],[1669,12,0]],"1338832":[[562,12,0],[2756,12,0],[1669,12,0]],"1338969":[[49047,12,1],[777270,12,0]],"1338976":[[10130,12,0],[424,12,0],[197,12,0],[8818,12,0],[2118,12,0],[857,12,1],[8741,12,0],[9008,12,0],[824,12,0],[4464,12,0],[616,12,0],[74,12,0],[1372,12,0],[19995,12,0],[13475,12,0],[57212,12,0],[82695,12,1],[72976,12,0],[296098,12,0],[140607,12,0],[313369,12,0],[511809,12,0],[614934,12,0],[414906,12,0],[402431,12,0]],"1339446":[[1726,12,0]],"1339450":[[673,9,0],[13475,9,0],[54138,9,0],[140607,9,0],[333339,9,0],[181812,9,0]],"1340005":[[44826,9,1],[54138,9,0]],"1340116":[[45269,12,0]],"1340118":[[15927,12,0],[679,12,0]],"1340197":[[1725,5,1]],"1340345":[[426426,12,0]],"1341040":[[36336,9,0]],"1341138":[[558,12,0],[27576,12,0],[38356,12,0],[300671,12,0]],"1341403":[[8619,12,1],[74,12,0],[155,12,1],[27205,12,1],[157336,12,0],[374720,12,1],[523607,12,0],[872585,12,0],[693134,12,1]],"1341534":[[84185,5,0],[300792,5,0],[373441,5,0]],"1341726":[[376866,5,0]],"1341735":[[467244,12,1]],"1341781":[[1891,12,1],[85,12,1],[820,12,0],[1637,12,1],[9804,12,0],[664,12,0],[3536,12,0],[157336,12,0],[374720,12,1]],"1341848":[[8871,10,1]],"1341854":[[8592,12,0],[4476,12,0],[603,12,1],[2133,12,0],[22,12,0],[3683,12,0]],"1341858":[[9665,12,1],[603,12,1],[2133,12,0],[3683,12,0],[68734,12,0],[190859,12,0],[76341,12,1]],"1342601":[[12159,9,1]],"1342626":[[16642,12,0],[603,12,1],[2133,12,0],[3683,12,0],[68734,12,0],[190859,12,0]],"1342656":[[402431,12,0]],"1342669":[[530915,2,0]],"1343387":[[218299,5,0],[218096,5,0]],"1343898":[[45269,12,0]],"1343967":[[3010,7,0],[52959,7,0],[42586,7,0]],"1344001":[[43779,12,0],[45220,12,1],[218100,12,0],[32430,12,1]],"1344868":[[43798,9,0],[23033,9,0]],"1345594":[[402431,12,0]],"1345595":[[424,12,0],[568,12,1],[197,12,0],[98,12,1],[4147,12,0],[1677,12,1],[2503,12,1],[27576,12,0],[37724,12,0]],"1346114":[[809,5,0]],"1346934":[[8054,8,0]],"1346943":[[348,9,1]],"1347722":[[785084,10,1]],"1348060":[[43689,8,1],[43879,8,0]],"1348280":[[28421,9,0]],"1351566":[[31515,5,0]],"1351956":[[5769,8,0]],"1352424":[[284054,12,0],[1233413,12,0]],"1352668":[[103930,7,0]],"1352969":[[2604,12,0],[9350,12,0],[1904,12,0],[8909,12,0],[16869,12,0],[68718,12,0],[193756,12,0],[296524,12,0],[466272,12,0]],"1353178":[[42066,8,0]],"1353255":[[338766,6,0]],"1354554":[[52859,9,0],[19140,9,0],[48127,9,0]],"1355977":[[131766,9,1],[183632,9,0],[63617,9,1]],"1357062":[[157336,9,1],[577922,9,1],[361743,9,0]],"1360103":[[20526,12,0]],"1360317":[[785084,0,0]],"1360848":[[49046,12,0]],"1363079":[[346698,2,0]],"1363758":[[600583,6,0]],"1363919":[[218413,3,0]],"1363962":[[198277,5,0]],"1364417":[[466272,12,0]],"1365899":[[1124566,2,0]],"1366120":[[109445,5,1],[354912,5,1],[330457,5,0]],"1367494":[[313369,12,0],[313369,12,0],[369972,12,0],[369972,12,0]],"1367505":[[661539,12,0]],"1367815":[[974950,12,0]],"1367818":[[284052,9,0]],"1367961":[[28288,5,1]],"1368085":[[104439,12,0],[31507,12,0]],"1368864":[[606,12,1],[8592,12,0],[9361,12,1],[8909,12,0],[76341,12,1]],"1368865":[[526,12,0],[942,12,0],[9268,12,0],[5551,12,0],[1251,12,1],[3683,12,0],[190859,12,1],[273481,12,0],[363676,12,0],[475557,12,0]],"1368866":[[332562,12,0],[475557,12,0],[523607,12,0],[670292,12,0]],"1368867":[[2924,9,0],[13,9,1],[9822,9,0],[58,9,1]],"1368871":[[70981,9,0],[753342,9,0]],"1369390":[[19490,6,0]],"1369449":[[16618,8,0],[16618,7,0]],"1370944":[[9549,8,0]],"1371401":[[277216,3,0]],"1372903":[[792307,8,1]],"1373238":[[29993,7,1],[97,7,0]],"1373716":[[57201,9,0]],"1373723":[[614911,9,0]],"1373737":[[331482,0,0]],"1374561":[[115109,8,0]],"1376136":[[11645,8,0]],"1376819":[[856,12,1]],"1376902":[[19995,12,0],[20526,12,0],[76600,12,0],[911430,12,1]],"1377128":[[38356,9,0],[333339,9,0]],"1377130":[[44603,9,0]],"1377220":[[8592,12,0],[9361,12,1],[35588,12,0],[9772,12,0],[9008,12,0],[8619,12,0],[69,12,0],[87827,12,0],[335984,12,0],[438631,12,1],[693134,12,1]],"1377225":[[1894,9,0],[74,9,0],[398978,9,0],[402431,9,0]],"1377422":[[4105,12,0]],"1377835":[[502033,12,1]],"1378068":[[10553,10,0],[9800,10,0]],"1378166":[[744,12,0],[1669,12,1]],"1378168":[[744,12,0],[1669,12,1],[174,12,0],[8963,12,0],[95,12,0],[676,12,1],[22,12,0],[58,12,0]],"1378169":[[11050,12,0],[11509,12,0],[744,12,0],[1632,12,0],[2119,12,0],[881,12,0],[8963,12,0],[9772,12,0],[564,12,0],[3536,12,0],[1904,12,0]],"1378170":[[14328,12,0],[11558,12,0],[1578,12,0],[11050,12,0],[1816,12,0],[11509,12,0],[744,12,0],[9665,12,1],[4105,12,0],[2119,12,0],[8845,12,0],[5503,12,0],[9331,12,0],[414,12,0]],"1378171":[[11050,12,0],[841,12,0],[11509,12,0],[744,12,0],[4105,12,0],[2119,12,0],[881,12,0],[8963,12,0],[9802,12,0],[664,12,0],[1701,12,0],[95,12,0],[9342,12,0],[2024,12,0],[676,12,0],[557,12,0],[558,12,0],[1904,12,0],[1579,12,0],[1858,12,0],[324786,12,1],[872585,12,0]],"1378199":[[20379,9,1]],"1378226":[[5503,12,0],[9331,12,0],[278,12,0],[414,12,0],[497,12,0]],"1378228":[[424,12,0],[568,12,1]],"1378236":[[10328,9,1],[2924,9,0],[644,9,0],[411,9,0],[1858,9,0],[38356,9,0]],"1378695":[[38356,12,0],[68734,12,0],[447332,12,0],[670292,12,0]],"1378696":[[121,12,1],[254,12,1],[1858,12,0],[38356,12,0],[68734,12,0],[447332,12,0],[670292,12,0]],"1378701":[[281338,9,0]],"1378828":[[120,12,0],[121,12,0],[122,12,1],[254,12,1],[2062,12,0],[4922,12,0],[10681,12,0],[37799,12,0],[65754,12,0],[57158,12,0],[181808,12,0]],"1378829":[[676,9,0]],"1379990":[[1858,9,0],[13475,9,0],[100402,9,0],[299536,9,0],[299534,9,0],[414906,9,0]],"1380470":[[88288,3,0]],"1381186":[[545611,0,0]],"1383415":[[53879,8,0]],"1383455":[[11897,8,0]],"1383612":[[545611,2,1],[545611,1,1],[545611,3,1]],"1384061":[[9289,8,0]],"1384144":[[11165,8,0]],"1384145":[[2428,8,0],[11165,8,0]],"1384146":[[8095,12,0],[15121,12,1],[36815,12,0],[5923,12,0]],"1384147":[[11165,12,0],[551,12,0],[5919,12,0]],"1384149":[[11202,12,1],[11558,12,0],[61280,12,0],[16323,12,0]],"1384373":[[127585,9,0]],"1384386":[[70981,9,0],[127585,9,0],[286217,9,0]],"1384723":[[205596,2,0]],"1384724":[[205596,2,0]],"1385904":[[1233413,4,1]],"1386912":[[330459,9,0]],"1387271":[[614934,2,0]],"1387483":[[188116,9,0]],"1389133":[[414906,12,0]],"1389134":[[414906,12,0]],"1389537":[[2268,9,1]],"1390353":[[64690,12,0]],"1390362":[[70981,9,0]],"1391110":[[38953,12,0]],"1391571":[[9350,12,0],[1637,12,1],[602,12,0],[98,12,1],[4147,12,0],[1677,12,1],[1125,12,1]],"1391572":[[581,12,1],[35588,12,0],[602,12,0]],"1391695":[[61791,9,0],[49051,9,0],[505642,9,0]],"1392095":[[157336,9,1],[369972,9,1]],"1392609":[[109424,12,0],[361743,12,1],[575264,12,0]],"1393119":[[109424,12,0],[286217,12,0],[530915,12,1],[370172,12,0],[361743,12,1],[575264,12,0]],"1393326":[[9822,9,0]],"1393490":[[426063,10,0]],"1394004":[[12405,12,1]],"1394070":[[61791,9,0],[119450,9,0],[278927,9,1],[281338,9,0],[414906,9,0]],"1394130":[[8845,12,0],[5503,12,0],[9331,12,0],[414,12,0],[8909,12,0],[194662,12,0],[227306,12,0],[281957,12,0],[369972,12,0]],"1394131":[[194662,12,0],[227306,12,0],[281957,12,0],[369972,12,0]],"1394284":[[12444,9,0]],"1394755":[[57201,9,0]],"1394921":[[860,12,0],[4437,12,0],[5548,12,0],[861,12,0]],"1394922":[[40160,12,0],[3537,12,0],[17450,12,0],[860,12,0],[4437,12,0],[5548,12,0],[861,12,0]],"1394924":[[14815,12,0],[10730,12,0],[11778,12,1],[40160,12,0],[3537,12,0],[860,12,0],[4437,12,0],[5548,12,0],[861,12,0]],"1394950":[[558,12,0],[12162,12,1],[12162,12,1],[97630,12,1]],"1394952":[[127585,9,0],[281957,9,0]],"1395024":[[109424,12,0],[581032,12,0]],"1395183":[[581734,2,1],[581734,1,1],[581734,3,0],[581734,6,0],[858024,1,0],[858024,3,0]],"1395255":[[1677,12,1],[6977,12,0],[44264,12,0],[86829,12,0]],"1395258":[[602,9,1]],"1395266":[[2133,9,0]],"1395446":[[60308,12,0]],"1395458":[[44826,9,1]],"1395597":[[977326,5,0]],"1395709":[[82695,12,1]],"1395713":[[1893,12,0],[45269,12,0],[44826,12,1]],"1395729":[[1892,12,0],[10110,12,0],[856,12,0],[89,12,0]],"1396191":[[13765,5,0]],"1396403":[[370172,5,1],[346698,5,1]],"1396479":[[666277,2,0]],"1397310":[[601,12,1],[10110,12,0],[856,12,0]],"1397822":[[3536,12,1]],"1397846":[[364,9,0],[4922,9,1]],"1398855":[[562,12,0],[2756,12,0],[1669,12,0]],"1399030":[[14815,12,0],[1924,12,0],[85,12,1],[679,12,0]],"1399032":[[2756,9,1],[364,9,0]],"1399140":[[40140,12,0],[11293,12,0],[32617,12,0],[891,12,1],[11145,12,0],[11542,12,0],[9576,12,0],[526,12,0],[10015,12,0],[941,12,0],[24679,12,1],[33,12,0]],"1399141":[[11145,12,0],[11542,12,0],[97,12,0],[1816,12,0],[2604,12,0],[820,12,0],[9350,12,0],[855,12,1],[1574,12,1],[1125,12,1],[16869,12,0],[466272,12,0],[516486,12,0]],"1399142":[[40140,12,0],[55106,12,0],[32617,12,0],[891,12,1],[11145,12,0],[11542,12,0],[9576,12,0]],"1399303":[[44603,9,0],[566525,9,0]],"1399635":[[9479,9,0]],"1399996":[[1632,12,0],[278,12,0],[497,12,0]],"1399997":[[1632,12,0],[9665,12,1],[278,12,0],[497,12,0]],"1400072":[[18254,12,0],[274,12,0],[3131,12,0],[2567,12,0],[44826,12,1]],"1400160":[[504608,5,1],[977326,5,0]],"1400369":[[568,12,1]],"1400560":[[2048,9,0],[39254,9,0],[68721,9,0]],"1400561":[[85,9,1],[609,9,0]],"1400741":[[788,10,1],[522,10,1],[8619,10,0],[49009,10,0]],"1400906":[[7345,12,0],[140607,12,0],[330459,12,0]],"1401106":[[664,9,0]],"1401114":[[121,9,1],[122,9,1]],"1401259":[[526,12,0],[942,12,0]],"1401288":[[399055,12,0],[1062722,12,0]],"1401606":[[523607,10,0]],"1401687":[[197,12,0],[8818,12,0],[2118,12,0],[8741,12,0],[824,12,0],[4464,12,0],[616,12,0],[74,12,0],[1372,12,0],[13475,12,0]],"1401788":[[337401,9,0]],"1401796":[[1893,9,0],[1894,9,0],[22,9,0],[58,9,1],[285,9,0],[330459,9,0]],"1401799":[[49051,9,0],[57158,9,0],[76600,9,1],[83533,9,1]],"1401803":[[24428,9,0],[68721,9,0],[283995,9,0],[447365,9,0]],"1401965":[[44603,9,0],[100402,9,0],[550988,9,0]],"1401968":[[603,9,1],[10138,9,0],[24428,9,0]],"1401971":[[24428,9,0],[293167,9,0]],"1402031":[[568,9,0],[597,9,1],[44826,9,1],[278927,9,1],[420818,9,0]],"1403399":[[9383,9,0]],"1403458":[[333339,9,0]],"1403468":[[44603,9,0]],"1403490":[[374720,12,1]],"1403525":[[12159,9,1]],"1403576":[[17589,10,0]],"1404200":[[14506,10,0]],"1404212":[[2503,12,1],[37724,12,1]],"1404218":[[855,12,1]],"1404221":[[98,9,1],[673,9,0],[12444,9,0],[12445,9,0]],"1404224":[[43810,5,0],[43797,5,0],[43781,5,0],[31770,5,1],[162236,5,0],[107973,5,0],[106825,5,0],[120481,5,0],[110669,5,0]],"1404529":[[9383,9,0]],"1404716":[[194662,12,0]],"1404763":[[121,12,1],[254,12,1],[1858,12,0]],"1404853":[[337404,10,0],[792307,10,1]],"1404903":[[227306,12,0]],"1405313":[[530915,10,0]],"1405343":[[10911,9,1]],"1405703":[[9647,10,0]],"1405780":[[600354,8,0]],"1405795":[[339403,12,0],[424694,12,1]],"1405871":[[375262,2,0]],"1405872":[[375262,2,0]],"1406069":[[121,12,0],[122,12,1],[254,12,1],[57158,12,0],[76600,12,0]],"1406189":[[424694,12,1]],"1406614":[[14280,12,0],[409,12,1],[22,12,0],[2503,12,1],[4922,12,0],[37799,12,0],[65754,12,0],[330459,12,0],[181808,12,0],[614560,12,0],[508442,12,0]],"1406825":[[244786,12,1]],"1406922":[[364,9,0],[2268,9,1]],"1407213":[[974950,12,0]],"1407849":[[73873,10,0]],"1408337":[[68721,9,0],[283995,9,0],[566525,9,0]],"1408347":[[27205,9,1]],"1408373":[[109424,12,0],[286217,12,0],[530915,12,0],[581032,12,0],[370172,12,0]],"1408378":[[777270,12,0]],"1408384":[[370172,9,0],[1236470,9,0]],"1408666":[[1062722,10,1]],"1408718":[[12159,9,1]],"1409259":[[909,5,0],[31513,5,0]],"1409262":[[909,5,0],[31513,5,0]],"1409485":[[562,12,0]],"1409486":[[515001,2,0]],"1409489":[[515001,6,0]],"1409491":[[49051,8,0],[515001,8,0]],"1409817":[[57201,10,0]],"1409821":[[530915,10,0],[337404,10,0],[414906,10,0]],"1410149":[[279,10,1]],"1410188":[[155,9,0],[49047,9,1]],"1410193":[[420814,9,0]],"1410551":[[324786,12,1],[324786,12,0],[600583,12,0]],"1411066":[[62204,10,1]],"1411068":[[337404,10,0]],"1411075":[[120,10,1]],"1411090":[[98,9,1]],"1411245":[[1924,12,0],[15927,12,0],[679,12,0]],"1411259":[[174,10,0]],"1411385":[[740985,3,0]],"1411533":[[12445,9,0],[1234821,9,0]],"1411835":[[9383,9,0],[557,9,0],[558,9,1]],"1412188":[[424,10,0],[13,10,0]],"1412741":[[8741,12,0]],"1413169":[[13,12,0],[686,12,0],[8358,12,0],[5255,12,0]],"1413175":[[17654,9,0],[299534,9,0]],"1413451":[[8845,12,0],[5503,12,0],[9331,12,0],[414,12,0]],"1413509":[[280,9,1]],"1414090":[[597,10,0]],"1414179":[[1054867,12,0]],"1414984":[[152532,10,1]],"1415087":[[1233413,9,0]],"1415328":[[1360,10,1]],"1415341":[[9339,10,0],[9757,10,0],[399404,10,1],[525661,10,1],[523607,10,0],[760329,10,0]],"1415487":[[4922,9,1],[945961,9,0]],"1415490":[[4922,9,1]],"1416153":[[359724,12,1],[661539,12,0]],"1416171":[[87827,9,1]],"1416446":[[597,10,0]],"1416947":[[693134,12,1],[911430,12,1]],"1417399":[[429197,10,1],[592984,10,0]],"1417675":[[174150,8,0],[17818,8,0]],"1417826":[[155,9,0],[27205,9,1],[157336,9,1]],"1417828":[[27205,9,1],[157336,9,1],[577922,9,1]],"1417979":[[49046,9,0]],"1418022":[[10540,12,0],[38557,12,0],[105,12,0]],"1418382":[[945961,9,0]],"1418384":[[653346,9,0]],"1418395":[[121,9,1],[122,9,1],[2048,9,0],[254,9,1],[19995,9,1],[61791,9,0],[49051,9,0],[57158,9,0],[119450,9,0],[281338,9,0],[76600,9,1],[83533,9,1]],"1418397":[[119450,9,0],[653346,9,0]],"1418464":[[337401,9,0]],"1418481":[[39254,9,0]],"1418825":[[14815,12,0],[10730,12,0],[1366,12,0],[11778,12,1],[40160,12,0]],"1419012":[[324786,12,1],[324786,12,0]],"1419579":[[254,9,1]],"1419631":[[313369,5,1],[313369,5,1],[313369,5,0],[615777,5,0]],"1419678":[[43892,5,1],[218343,5,0],[38726,5,0]],"1420154":[[296524,12,0]],"1420157":[[361743,9,0],[911430,9,0]],"1421706":[[6069,12,0]],"1421850":[[1124566,0,0]],"1422068":[[36955,9,0]],"1422411":[[361743,12,1],[911430,12,1]],"1422795":[[281957,10,0]],"1423863":[[6114,12,1]],"1423864":[[562,9,0]],"1424606":[[57158,12,0]],"1424621":[[57158,9,0]],"1424894":[[505642,10,0]],"1425395":[[332562,12,0],[523607,12,0]],"1425616":[[446354,2,0],[331482,2,0]],"1425978":[[1892,12,0],[89,12,0],[280,12,1],[2924,12,0],[329,12,1],[597,12,1],[857,12,1],[19995,12,0],[8373,12,0],[38356,12,0],[300671,12,0],[76600,12,0]],"1426773":[[22,9,0],[58,9,1],[285,9,0],[330459,9,0]],"1427553":[[1934,12,0]],"1427554":[[783,12,0],[1934,12,0]],"1427843":[[71688,10,1],[120467,10,1],[413518,10,0],[614934,10,0],[792307,10,1]],"1427869":[[74810,3,0]],"1428201":[[120,9,1],[121,9,1],[122,9,1]],"1428470":[[46435,10,1]],"1428521":[[644495,10,0]],"1428914":[[457136,10,0]],"1429321":[[399055,12,0],[1062722,12,0]],"1430076":[[792307,10,1]],"1430231":[[398978,8,0]],"1430237":[[9598,9,1],[563,9,0],[9383,9,0]],"1430408":[[120467,10,1],[402431,10,0]],"1430474":[[399404,10,1]],"1431067":[[17654,9,0]],"1431628":[[792,12,1]],"1433021":[[35588,12,0],[602,12,0],[564,12,0]],"1433182":[[34233,7,1]],"1433199":[[3036,10,0]],"1433208":[[387,12,0],[387,12,0]],"1433981":[[12614,8,0]],"1435048":[[217150,5,0]],"1435071":[[174,10,0]],"1435657":[[1054867,4,0]],"1437482":[[401847,3,0]],"1437491":[[511809,0,1]],"1437621":[[402431,10,0]],"1438419":[[502033,12,1]],"1438644":[[76341,12,1]],"1438649":[[1895,10,0],[7978,10,1]],"1439056":[[670292,9,0]],"1439094":[[87827,9,1],[530915,9,1]],"1439679":[[83995,3,0]],"1441034":[[147357,8,0]],"1441176":[[592984,10,0]],"1441250":[[9342,12,0]],"1442148":[[9598,9,1],[22,9,0],[58,9,1],[285,9,0]],"1442566":[[620,9,0]],"1443032":[[614560,10,0]],"1443695":[[15374,5,0]],"1443945":[[614560,10,0]],"1445370":[[399055,12,0],[1062722,12,0]],"1445426":[[1893,9,0],[1894,9,0]],"1445838":[[1184918,12,0]],"1445972":[[44826,9,1]],"1446434":[[43780,9,0]],"1446531":[[11,12,1],[97,12,0]],"1446533":[[11,12,1]],"1446684":[[12155,9,0]],"1447969":[[52358,5,0],[61649,5,0],[112492,5,0],[43511,5,0],[8356,5,0]],"1449178":[[411,9,0],[2268,9,1],[87827,9,1]],"1449499":[[11257,8,1]],"1452721":[[120,9,1],[121,9,1],[122,9,1]],"1453624":[[313297,9,0]],"1453989":[[590223,9,0]],"1454884":[[58595,9,0]],"1454928":[[1895,10,0]],"1454930":[[614934,10,0]],"1454936":[[590223,9,0]],"1455302":[[145247,10,0],[348678,10,0],[438631,10,0]],"1455401":[[578,12,1],[16769,12,0]],"1456366":[[1913,10,0]],"1456374":[[98,9,1],[2048,9,0],[1726,9,0],[335984,9,1]],"1456432":[[82474,8,0],[28391,8,0]],"1456906":[[313369,5,1],[313369,5,0],[316029,5,0]],"1457025":[[150540,3,0]],"1457324":[[122917,12,0]],"1457326":[[799766,9,0]],"1457835":[[614560,10,0]],"1458040":[[39219,8,0]],"1458095":[[799766,9,0]],"1458272":[[26617,2,0]],"1458341":[[13155,9,0]],"1458579":[[3683,12,0],[190859,12,0]],"1458580":[[299536,9,0],[634649,9,0]],"1459321":[[206647,5,1]],"1459440":[[192938,3,0]],"1459875":[[530915,12,0]],"1461547":[[34233,8,0]],"1461600":[[49047,8,0]],"1461611":[[614911,9,0]],"1461612":[[49047,9,1],[333339,9,0],[402431,9,0]],"1461613":[[49047,9,1],[286217,9,0],[420814,9,0],[614911,9,0]],"1461632":[[281957,9,0]],"1462065":[[4518,10,1],[18320,10,0],[457136,10,0]],"1462448":[[19171,7,0]],"1462845":[[194662,12,0],[281957,12,0]],"1463140":[[22,10,0],[285,10,0],[112336,10,0]],"1463387":[[284054,12,0],[1233413,12,0]],"1463390":[[2118,12,0],[2503,12,1]],"1463400":[[1233413,12,0]],"1463422":[[293167,9,0]],"1463450":[[296524,9,0]],"1463855":[[72241,9,0]],"1464366":[[13528,8,1]],"1464564":[[43501,8,0],[45184,8,0],[25209,8,0],[43232,8,0],[43007,8,0],[28367,8,0]],"1464774":[[23724,4,0]],"1465095":[[43517,8,0]],"1466245":[[313369,12,0],[332562,12,0],[359724,12,0],[523607,12,0]],"1466973":[[121695,8,0]],"1466996":[[82695,10,1]],"1466997":[[281957,10,0]],"1467258":[[10242,7,1],[10299,7,0],[23148,7,0]],"1468112":[[9598,9,1],[140607,9,0],[181808,9,0],[348350,9,0],[181812,9,0]],"1470158":[[423899,10,0]],"1470161":[[42797,7,0],[871,7,0],[42530,7,0]],"1472787":[[12445,9,0],[530915,9,1]],"1473164":[[264660,9,1]],"1473396":[[426426,2,0]],"1474332":[[318846,3,1]],"1475773":[[14698,8,0]],"1475873":[[600583,12,0]],"1478124":[[42121,5,0]],"1482130":[[1913,10,0]],"1483863":[[12444,9,0]],"1484176":[[8909,12,0]],"1484191":[[13475,9,0]],"1484209":[[296524,9,0],[505642,9,0]],"1484966":[[525661,10,1]],"1484993":[[40775,7,0],[11257,7,1],[26371,7,0],[8293,7,0],[1245,7,0],[4584,7,0]],"1485316":[[873,5,0]],"1485319":[[11253,10,0]],"1486063":[[97818,8,0],[120801,8,0]],"1487492":[[758866,1,0],[758866,3,0]],"1489133":[[17599,12,0]],"1492920":[[873,5,0],[873,5,0]],"1493346":[[8592,10,1]],"1495606":[[42232,2,0]],"1496217":[[581032,8,0]],"1497556":[[974950,12,0]],"1498158":[[554230,0,0],[858024,0,1]],"1501240":[[1056360,2,0]],"1505938":[[974950,0,0]],"1506044":[[90395,8,0],[36336,9,0]],"1506377":[[61791,9,0],[119450,9,0],[281338,9,0],[76600,9,1],[83533,9,1]],"1507551":[[37605,9,0]],"1511311":[[962,12,0],[94207,12,0]],"1511682":[[133781,10,0],[161495,10,0]],"1511706":[[2119,12,0]],"1511710":[[602,12,0],[616,12,0]],"1511737":[[664,12,0],[8373,12,0]],"1512019":[[9350,9,0]],"1513636":[[11,12,1]],"1513639":[[679,9,1],[9350,9,0],[563,9,0],[12445,9,0]],"1513801":[[1124,8,0]],"1513913":[[548,8,0],[346,8,0]],"1513968":[[508442,5,1],[1171816,5,0]],"1517110":[[426063,7,0]],"1517940":[[1054867,6,1]],"1518623":[[39940,8,1]],"1518636":[[46614,5,0],[46614,5,0]],"1519399":[[614560,4,1]],"1523497":[[27030,7,0]],"1525043":[[661539,0,0]],"1525886":[[601470,10,1]],"1525888":[[1407,10,1]],"1525893":[[530915,10,0]],"1525925":[[208134,10,0]],"1527438":[[516486,12,0]],"1527453":[[615667,10,1]],"1527896":[[785084,10,1]],"1529358":[[375262,8,0],[858024,8,0]],"1529487":[[12232,9,1],[43798,12,1],[98195,12,0],[22178,12,0],[3589,12,0],[45219,12,0],[26174,12,0]],"1529488":[[52360,12,0]],"1530231":[[335984,9,1],[438631,9,1],[693134,9,1]],"1530530":[[190859,3,0]],"1530889":[[28293,5,0]],"1531026":[[3062,12,0],[31511,12,0],[29740,12,0],[84100,12,0],[16905,12,0],[43884,12,0],[43278,12,0],[67880,12,0],[16902,9,0],[16902,12,0],[26201,9,0],[26201,12,0],[33931,9,0],[16442,12,0],[55236,9,0],[3087,12,1],[15807,9,0],[43517,12,0],[120747,9,0],[38697,12,0],[43491,12,0],[43470,9,0],[62000,12,0],[702,12,0]],"1531095":[[600583,8,0]],"1531503":[[1858,9,0],[38356,9,0],[293167,9,0]],"1531575":[[1934,12,0]],"1532202":[[279,8,1]],"1532477":[[229,12,0]],"1532478":[[188123,9,0]],"1532753":[[508570,9,0]],"1532757":[[484718,10,0]],"1532774":[[42797,5,0],[873,5,0]],"1533060":[[359724,6,1]],"1533174":[[974950,10,0]],"1533516":[[376867,5,0],[465914,5,0],[646380,5,0]],"1533794":[[95,9,0],[1452,9,0],[335984,9,1]],"1534172":[[22387,8,0],[43436,8,1],[103934,8,0],[130424,8,0],[44711,8,0],[42618,8,0],[10671,8,0]],"1535098":[[873,5,0]],"1535849":[[12185,8,1]],"1536092":[[112336,10,0]],"1536196":[[194,12,0]],"1536575":[[2268,9,1],[70981,9,0]],"1536880":[[174,12,0]],"1537411":[[940721,9,1]],"1537964":[[403,10,1]],"1538366":[[129670,3,0]],"1538705":[[8592,12,0]],"1538974":[[10019,5,0]],"1539086":[[45269,2,1]],"1539854":[[74810,3,0]],"1542808":[[409,8,1],[12445,8,0]],"1543109":[[15600,2,0]],"1544356":[[426063,8,0]],"1544638":[[9361,12,1]],"1544697":[[105,12,1]],"1545460":[[5176,12,0]],"1545540":[[2756,12,0],[280,12,1],[35588,12,0],[9008,12,0],[2024,12,0],[22,12,0],[58,12,0]],"1545917":[[25793,2,0]],"1545987":[[693134,9,1]],"1545988":[[348350,9,0],[530915,9,1],[181812,9,0],[414906,9,0]],"1546115":[[24153,12,0],[11542,12,0],[860,12,0],[24679,12,1],[278,12,0],[497,12,0],[1125,12,1],[872585,12,0]],"1546237":[[42294,12,0]],"1546442":[[4147,12,0],[1904,12,0],[581032,12,0]],"1546668":[[108213,8,1]],"1546810":[[87827,9,1]],"1547309":[[597,12,1],[16869,12,0],[419704,12,0],[466272,12,0]],"1547427":[[338766,2,0]],"1547897":[[4105,12,0],[9804,12,0],[9802,12,0],[9772,12,0],[2133,12,0]],"1548067":[[314365,2,1]],"1548068":[[314365,2,1]],"1548962":[[286217,9,0],[337401,9,0],[414906,9,0]],"1549008":[[216015,5,0]],"1550166":[[339403,12,0],[369972,12,0]],"1550316":[[526,12,0],[10015,12,0],[941,12,0],[24679,12,1],[33,12,0]],"1550344":[[1574,12,1]],"1550399":[[33,12,0]],"1550516":[[515001,2,0]],"1550832":[[557,12,0],[155,12,0],[27205,12,1],[60308,12,0]],"1551041":[[27576,12,0]],"1551213":[[11816,12,0],[38557,12,0],[11509,12,0]],"1551705":[[281957,12,0]],"1551727":[[1677,12,1]],"1551853":[[8845,12,0],[5503,12,0]],"1551870":[[9350,12,0]],"1551918":[[402431,12,0]],"1551930":[[1677,2,0]],"1552027":[[414,12,0],[2567,12,0]],"1552062":[[676,12,0],[1858,12,0],[13475,12,0],[38356,12,0],[284054,12,0]],"1555021":[[1233413,8,0]],"1555637":[[4922,12,0],[37799,12,0],[157336,12,0],[374720,12,1],[361743,12,1]],"1556401":[[375262,3,0]],"1556556":[[22522,12,0],[46067,12,0]],"1557015":[[23148,3,0]],"1557019":[[23148,3,0]],"1557102":[[84097,12,1],[234207,12,0],[24807,12,0],[3598,12,0],[34106,12,0],[3083,12,0],[120109,12,0],[96695,12,0],[43787,12,0],[18783,12,0],[21622,12,0],[119764,12,0],[31206,12,1],[11426,12,1],[10178,12,0],[43199,12,0],[33734,12,0]],"1557103":[[43832,9,0]],"1557939":[[490132,2,1],[490132,3,1]],"1558256":[[8845,12,0]],"1559022":[[12614,8,0],[10110,8,0]],"1559479":[[21711,12,0],[3034,12,0],[11519,12,0],[601,12,1]],"1560423":[[799766,9,0]],"1561352":[[281957,9,0]],"1561360":[[511809,12,0],[1184918,12,0]],"1561557":[[516486,12,0]],"1561880":[[1924,12,0],[15927,12,0],[679,12,0]],"1562054":[[16769,12,0],[11050,12,0]],"1562476":[[399055,12,0]],"1562587":[[1578,12,0],[9576,12,0]],"1563428":[[558,12,0]],"1566640":[[9570,9,0]],"1568475":[[76341,9,0]],"1568519":[[57212,12,0],[37724,12,0],[140607,12,0],[330459,12,0],[181808,12,0],[530915,12,1],[414906,12,0]],"1568551":[[457136,10,0]],"1570605":[[329865,12,0]],"1571003":[[615777,8,0],[1054867,8,0]],"1571661":[[776503,0,1]],"1572120":[[1155828,3,0],[1241983,3,0]],"1572468":[[10776,9,0]],"1572550":[[10328,9,1]],"1574035":[[306819,8,0]],"1575769":[[634649,9,0]],"1576382":[[19610,12,0]],"1576786":[[1124566,0,0]],"1579645":[[29601,5,0],[19136,5,0]],"1580317":[[18771,9,0],[665,9,1],[9289,9,1]],"1580410":[[54430,9,0],[3592,9,0],[44875,9,0]],"1581754":[[43443,7,1],[16618,7,0]],"1582124":[[10911,9,1]],"1582185":[[43790,5,0]],"1582741":[[1151272,12,0]],"1582778":[[49046,10,0]],"1583007":[[1585,12,0]],"1583610":[[9549,8,0]],"1583629":[[136799,5,0]],"1584984":[[29266,8,0]],"1585448":[[1417,10,1],[906126,10,0]],"1585484":[[51759,12,0],[22649,12,1],[43902,12,0],[43898,12,0],[50104,12,0]],"1585730":[[324786,12,1]],"1585744":[[76341,10,1]],"1586342":[[49046,9,0]],"1586974":[[218389,12,0]],"1588033":[[32558,9,1]],"1590194":[[1155828,3,0],[1241983,3,0]],"1590413":[[100402,9,0],[299536,9,0],[299534,9,0]],"1591301":[[921,10,0]],"1592416":[[3681,5,0]],"1594191":[[517839,10,0]],"1595460":[[165,9,0]],"1600049":[[57412,5,0]],"1600624":[[1726,9,0],[945961,9,0]],"1602137":[[545611,2,1]],"1605934":[[25560,8,0]],"1606670":[[1236470,9,0]],"1607016":[[933260,2,0],[933260,1,0],[933260,3,0]],"1609221":[[209274,4,0],[440298,4,0]],"1611816":[[681,12,0]],"1615123":[[600583,4,0]],"1615801":[[13850,5,1]],"1616357":[[915935,6,0]],"1617585":[[1417,10,1],[906126,10,0]],"1619090":[[670292,9,0]],"1620075":[[10452,7,0]],"1620101":[[38985,12,0]],"1620820":[[933260,10,1]],"1621772":[[281957,9,0]],"1623922":[[41131,3,1],[41131,3,0]],"1630908":[[337401,9,0]],"1630960":[[974950,10,0]],"1632590":[[9062,2,0]],"1633109":[[11576,9,1]],"1633636":[[12311,5,0],[43862,5,0]],"1635034":[[296524,9,0]],"1635458":[[9549,12,1],[1637,12,1],[568,12,1]],"1635482":[[989662,10,0]],"1636656":[[411,10,1],[49051,10,0]],"1638257":[[857,10,0],[155,10,0]],"1638298":[[313369,2,0],[661539,2,0]],"1639084":[[1233413,2,0]],"1640416":[[65754,12,0]],"1640439":[[1064213,0,1]],"1643383":[[530915,3,0]],"1643717":[[615777,8,0],[1054867,8,0]],"1644442":[[545611,6,1]],"1645436":[[118340,10,0],[420809,10,0],[426063,10,0]],"1647681":[[840,9,0],[78,9,0]],"1652832":[[426063,10,0]],"1653450":[[30298,6,0]],"1654393":[[5503,6,0]],"1657806":[[545611,7,0]],"1658802":[[566076,0,0]],"1658881":[[58595,9,0]],"1659551":[[600583,12,0]],"1660384":[[180929,5,0]],"1661944":[[76341,9,0],[577922,9,1]],"1664278":[[97,12,0]],"1665518":[[974950,4,0]],"1672758":[[891,12,1],[16323,12,0]],"1673684":[[614917,2,0]],"1674161":[[25196,5,1]],"1674268":[[496243,6,0]],"1674269":[[496243,8,0]],"1674271":[[496243,8,0]],"1675333":[[391713,2,0]],"1680198":[[29266,8,0]],"1680227":[[106,9,0]],"1680840":[[416477,3,0]],"1681304":[[376867,6,0]],"1684737":[[49046,3,0]],"1684738":[[49046,3,0]],"1685991":[[424694,12,1]],"1686530":[[10910,8,1],[10910,7,1]],"1686766":[[11123,12,1]],"1687185":[[313297,9,0]],"1687187":[[254,9,1]],"1691976":[[505642,9,0]],"1696096":[[740985,3,0]],"1702466":[[974950,3,0]],"1704679":[[511809,7,0],[402431,7,1]],"1708712":[[858,5,0]],"1710243":[[16642,12,0],[10540,12,0],[792,12,1]],"1711289":[[549509,5,1]],"1711549":[[603,12,1],[227306,12,0],[614934,12,0]],"1713005":[[606,12,1],[10130,12,0]],"1715665":[[854,9,0],[8840,9,0],[1893,9,0]],"1715666":[[676,9,0],[1894,9,0],[1726,9,0],[10138,9,0]],"1720297":[[974950,12,0]],"1720783":[[361743,9,0]],"1724191":[[1233413,9,0]],"1724280":[[653346,9,0]],"1725178":[[5548,12,0]],"1725639":[[197,12,0]],"1726478":[[11224,5,0],[43008,5,0],[52841,5,0],[60792,5,0],[11576,5,0],[10299,5,0],[11694,5,0],[14689,5,0]],"1726479":[[11224,5,0],[43008,5,0],[11694,5,0]],"1726480":[[11224,5,0]],"1728539":[[12155,9,0]],"1728544":[[348350,9,0]],"1729100":[[1317288,7,0]],"1731486":[[583406,2,0]],"1734656":[[670292,12,0]],"1737811":[[398978,9,0],[945961,9,0]],"1737913":[[218090,5,0]],"1738865":[[974950,12,0]],"1739435":[[740985,3,0]],"1746449":[[76341,9,0]],"1751470":[[503,9,0]],"1752656":[[4476,12,0]],"1752929":[[881,12,0]],"1756519":[[614560,12,0]],"1757688":[[40140,9,1]],"1759289":[[111582,5,0],[180004,5,0],[60562,5,1],[42518,5,0],[34127,5,0],[150433,5,0],[45628,5,0],[52278,5,0],[46014,5,0],[111625,5,0]],"1761303":[[11673,10,0]],"1765068":[[506528,0,0],[506528,5,0],[402431,0,0]],"1767602":[[13,9,1]],"1769785":[[334541,2,0]],"1769787":[[334541,2,0]],"1771489":[[466420,2,0]],"1773119":[[22522,8,0]],"1774880":[[575264,9,0]],"1775557":[[426426,0,0]],"1776717":[[9660,3,0]],"1776967":[[1379266,10,0]],"1777376":[[313369,5,1],[313369,5,0],[316029,5,0]],"1778308":[[9444,5,0],[9444,5,0]],"1780427":[[376867,3,1]],"1782996":[[1985,6,0]],"1784639":[[286217,12,0],[300671,12,0],[335984,12,0],[438631,12,1]],"1784812":[[18050,8,0],[43471,8,1]],"1785342":[[4978,5,0]],"1795140":[[583406,3,0]],"1795141":[[583406,3,0]],"1795273":[[915935,2,0]],"1797253":[[1062722,12,0]],"1800171":[[29912,7,1]],"1800678":[[23148,5,0]],"1802871":[[1184918,5,0]],"1806958":[[18320,10,0]],"1811901":[[46059,6,0]],"1817246":[[1233413,10,0]],"1819678":[[76341,9,0]],"1827747":[[899524,10,0]],"1833707":[[10197,5,0]],"1840038":[[70447,3,0]],"1849327":[[1640,5,0]],"1850874":[[27033,3,0]],"1857900":[[1151272,12,0]],"1859513":[[16085,6,0]],"1859985":[[503,9,0]],"1864229":[[6114,12,1]],"1877120":[[106,9,0]],"1883451":[[549509,2,0]],"1883491":[[11673,7,1]],"1887252":[[839369,3,0]],"1889722":[[8840,9,0]],"1893777":[[1056360,2,0],[1056360,3,1]],"1896957":[[1241983,4,0]],"1897470":[[42222,6,0]],"1900227":[[740985,3,0]],"1900728":[[13936,12,1],[17352,12,1],[11209,12,1]],"1903121":[[43790,5,0],[18646,5,0]],"1905550":[[56150,6,0]],"1905971":[[693134,2,0]],"1908039":[[582014,2,0]],"1908660":[[10333,8,0]],"1912330":[[10895,5,1],[10895,5,1],[11360,5,0],[14906,5,0],[218090,5,0],[44140,5,0]],"1918002":[[6844,7,0]],"1918003":[[6844,7,0]],"1918004":[[6844,7,0]],"1925067":[[487558,3,1]],"1925068":[[487558,3,1]],"1927762":[[1220564,11,0]],"1928587":[[634649,9,0]],"1928605":[[127585,9,0]],"1929766":[[120,12,0],[121,12,0],[122,12,1],[254,12,1]],"1931171":[[26973,5,0]],"1934875":[[1028196,3,0]],"1938904":[[545611,5,0]],"1942773":[[777270,12,0]],"1943253":[[10873,10,0]],"1946490":[[43836,5,0]],"1954397":[[17654,9,0]],"1955042":[[399404,10,1]],"1967860":[[9549,12,1]],"1976191":[[508442,12,0]],"1977653":[[8818,12,0],[98,12,1]],"1980730":[[24153,12,0]],"1980734":[[78,9,0]],"1982162":[[335984,9,1],[369972,9,1],[438631,9,1],[693134,9,1]],"1982175":[[181808,9,0]],"1987502":[[38557,12,0]],"1988036":[[549509,2,0]],"1989226":[[9549,12,1],[279,12,1]],"1990728":[[420814,9,0]],"1993083":[[348,9,1]],"1993856":[[933260,10,1]],"1999290":[[879,9,0]],"1999629":[[80708,3,0],[42390,3,0]],"2001193":[[614934,6,0]],"2006056":[[974950,5,0],[974950,5,1],[974950,5,0]],"2008872":[[49051,9,0],[57158,9,0],[799766,9,0]],"2010181":[[502033,2,0]],"2011281":[[11688,5,0]],"2011870":[[614560,12,0]],"2014531":[[39254,9,0],[550988,9,0]],"2016242":[[4978,5,0]],"2020333":[[54138,9,0],[140607,9,0],[348350,9,0],[181812,9,0]],"2022555":[[76341,10,1]],"2032981":[[313297,9,0]],"2034418":[[1062722,0,0]],"2040358":[[523607,2,0]],"2040550":[[4105,12,0]],"2040594":[[517839,10,0]],"2041440":[[76341,12,1]],"2042617":[[136799,5,0]],"2043642":[[887,12,0],[11209,12,1],[284,12,0]],"2044072":[[44140,5,0]],"2045768":[[264660,9,1]],"2047034":[[758866,2,0]],"2052395":[[244786,12,1]],"2052630":[[110189,5,0]],"2052631":[[110189,5,0]],"2064905":[[109881,5,0]],"2065773":[[10138,9,0]],"2066653":[[438631,9,1]],"2066709":[[398978,9,0]],"2069054":[[39391,5,0]],"2071378":[[2133,9,0]],"2072121":[[97767,5,0],[218098,5,0],[217169,5,0]],"2072737":[[98399,9,0],[18770,9,1],[18771,9,0]],"2083691":[[19136,5,0]],"2096524":[[1236470,9,0]],"2103373":[[466,3,0]],"2105063":[[44864,7,0]],"2117031":[[911430,9,0]],"2124103":[[1233413,9,0]],"2138761":[[1233413,9,0]],"2143124":[[217169,5,0]],"2144533":[[76600,8,0]],"2147888":[[508570,9,0]],"2150611":[[369972,9,1],[438631,9,1]],"2167388":[[1151272,12,0]],"2168146":[[194,12,0]],"2173229":[[181808,9,0]],"2187912":[[496243,2,1]],"2188183":[[615643,5,0]],"2209004":[[387,12,0]],"2209419":[[502033,3,0]],"2211578":[[974576,2,0]],"2213707":[[1241983,2,0]],"2217262":[[413518,10,0]],"2225280":[[13765,8,0]],"2231128":[[87827,5,0]],"2234128":[[615643,2,0]],"2236947":[[48127,9,0],[32558,9,1]],"2241239":[[1124566,2,0]],"2246303":[[1233413,2,0]],"2248353":[[11253,10,0]],"2257426":[[9277,12,0]],"2260827":[[912,5,1],[94608,5,0],[94468,5,0],[40083,5,0],[33638,5,0],[10236,5,1],[37672,5,0],[109251,5,0],[45840,5,0],[9576,5,0],[88451,5,0]],"2265787":[[53879,12,0],[16520,12,1],[40739,12,0],[11571,9,0],[11571,12,0]],"2275927":[[120747,9,0]],"2277465":[[13936,5,1],[4825,5,0]],"2287273":[[758866,3,0]],"2288299":[[64682,8,1],[614934,8,0]],"2317182":[[111997,12,0],[126777,12,0],[43837,9,0],[218321,12,0],[188127,9,0],[83360,12,0],[96175,12,0],[31805,12,0],[218116,12,0],[996,12,0],[44001,12,0],[8974,12,0],[567,12,0],[6844,12,0]],"2320121":[[496243,3,1]],"2320763":[[583406,5,1]],"2325919":[[1064213,2,1]],"2326151":[[965150,0,0]],"2333715":[[989662,10,0]],"2336105":[[64142,12,0],[61647,12,0]],"2337560":[[933260,10,1]],"2349366":[[77078,7,0]],"2350022":[[11145,12,0]],"2350735":[[11165,9,1],[11519,9,0]],"2356073":[[702,7,0]],"2360102":[[614917,3,0]],"2363851":[[150778,9,0],[92399,9,0],[72241,9,0],[22201,12,0],[426,12,0]],"2366683":[[198469,7,0]],"2367841":[[105,12,0]],"2373362":[[701387,3,0]],"2375712":[[143065,3,0]],"2384712":[[515001,8,0]],"2384736":[[977326,5,0]],"2390085":[[673,9,0]],"2408703":[[740985,0,0]],"2413513":[[370172,5,1],[346698,5,1]],"2414778":[[402431,10,0]],"2416824":[[974950,5,0],[974950,5,1],[974950,5,0]],"2421308":[[673,9,0]],"2423196":[[28288,5,1]],"2423663":[[28293,5,0]],"2424045":[[29872,5,0]],"2440123":[[9833,5,0]],"2442423":[[10671,12,0]],"2450182":[[579974,5,1]],"2451598":[[661914,3,0]],"2453012":[[777270,2,0]],"2453013":[[777270,2,0]],"2453014":[[777270,2,0]],"2464199":[[974950,3,0]],"2492432":[[29601,5,0]],"2492578":[[1578,12,0]],"2492815":[[1155828,5,0]],"2493381":[[581032,12,0]],"2503473":[[398978,9,0]],"2503474":[[420818,9,0]],"2504167":[[615667,10,1]],"2518227":[[666277,3,0]],"2519213":[[44864,7,0]],"2522903":[[17599,12,0]],"2530871":[[29266,8,0]],"2538064":[[582014,2,0]],"2538557":[[549509,2,0]],"2538766":[[575264,9,0]],"2541804":[[438631,8,1]],"2572046":[[873,5,0]],"2589340":[[1233413,12,0]],"2623987":[[556678,10,0]],"2637574":[[190859,2,0]],"2674668":[[49046,9,0]],"2710966":[[1211472,3,0]],"2856871":[[535,5,0]],"2896532":[[577922,9,1]],"2922313":[[426426,12,0]],"3042719":[[531454,5,0]],"3042720":[[531454,5,0]],"3042721":[[531454,5,0]],"3062599":[[38722,10,0]],"3069660":[[803796,5,1]],"3070339":[[16559,8,0]],"3076572":[[646380,3,0]],"3079958":[[14900,5,0]],"3118386":[[15457,5,0]],"3132841":[[653346,9,0]],"3135538":[[792307,8,1]],"3148018":[[693134,9,1]],"3152246":[[11318,8,1]],"3155251":[[549509,2,0]],"3170125":[[556984,5,0]],"3186844":[[243794,5,0]],"3289714":[[217173,12,0]],"3332816":[[17599,12,0]],"3375284":[[17661,5,1]],"3381598":[[11558,12,0]],"3397759":[[644495,10,0]],"3442046":[[45272,5,0]],"3469777":[[545611,5,0]],"3483179":[[112674,5,0]],"3652886":[[899524,10,0]],"3708932":[[10137,9,0]],"3783295":[[505642,5,0]],"3812390":[[1056360,2,0]],"3836194":[[621,5,0]],"3890906":[[13850,5,1]],"3936283":[[49046,9,0]],"3936288":[[361743,9,0]],"3966014":[[11899,5,0]],"3967628":[[858024,3,0]],"3986967":[[11886,5,0]],"3986969":[[1366,5,0],[11319,5,0]],"3986972":[[11319,5,0]],"3986977":[[11970,5,0],[10674,5,0]],"3990071":[[12335,9,1]],"3990073":[[10269,5,0],[10269,5,0],[10269,5,1],[18683,5,0],[11860,5,0]],"3990077":[[11860,5,0]],"3994907":[[658,9,1]],"3994918":[[42593,5,1]],"3994922":[[42593,5,1]],"3994930":[[28971,5,1]],"3994938":[[2897,2,1]],"3996559":[[74130,5,1]],"3997294":[[12335,9,1]],"3997308":[[28971,5,1]],"3997423":[[40842,5,1]],"3997531":[[1891,12,1]],"3997535":[[13665,5,1]],"3997537":[[597,5,1]],"3997565":[[606,12,1]],"3997569":[[10328,9,1]],"3997570":[[744,5,1]],"3997579":[[88,5,1]],"3997581":[[88,5,1]],"3997623":[[856,9,1]],"3997722":[[597,9,1]],"3997741":[[65,5,1]],"3997743":[[65,5,1]],"3997779":[[332562,5,1]],"3997940":[[1816,5,0]],"4009234":[[106825,5,0]],"4027149":[[9479,9,0]],"4031328":[[39507,3,0]],"4085912":[[37853,12,0]],"4091704":[[792307,5,0],[701387,5,0]],"4104790":[[43039,7,0]],"4104800":[[48110,7,0]],"4178063":[[1155828,3,0]],"4178065":[[1155828,3,0]],"4330768":[[466420,5,0]],"4347623":[[97,12,0]],"4361767":[[29266,8,0]],"4369969":[[15374,5,0]],"4393960":[[216863,5,0]],"4498774":[[899524,10,0]],"4499989":[[940721,9,1]],"4500020":[[753342,9,0]],"4500037":[[1171816,5,0]],"4524079":[[1241983,2,0]],"4550262":[[216603,5,0]],"4550283":[[3554,5,0]],"4550555":[[216876,5,0]],"4550558":[[18776,9,0]],"4550601":[[111315,5,0]],"4550605":[[42719,5,0]],"4550607":[[15876,9,1],[21876,9,0],[2161,9,0]],"4725532":[[974950,10,0]],"4909629":[[1236470,9,0]],"5019593":[[1211472,3,0]],"5171118":[[1155828,5,0]],"5227920":[[1234821,9,0]],"5456157":[[911430,9,0]],"5496906":[[911430,12,1]],"5519743":[[803796,5,1]],"5955653":[[1379266,10,0]],"5955654":[[1379266,10,0]]};

  // Inquire only sends public catalogue parameters through the existing TMDB gateway.
  // Nothing in this queue reads or updates account or library records.
  const directoryCache=new Map(),directoryPending=new Map();
  let cooldown=0;
  async function basherApi(action,args={},force=false){
    if(!['universal','profile','facets','guide','season','details','discover','availability','entry','imdb'].includes(action))throw Error('Unknown catalogue operation.');
    const key=JSON.stringify([action,args]), old=directoryCache.get(key);
    if(old&&!force&&Date.now()-old.at<300000)return old.value;
    if(directoryPending.has(key))return directoryPending.get(key);
    if(!navigator.onLine)throw Error('Connect to find more titles.');
    if(cooldown>Date.now())throw Error('Please wait a moment before searching again.');
    const epoch=metadataCacheEpoch;
    const task=(async()=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),24000);
      try{
        const apiKey=publicApiKey;
        const session=await cloud.session?.().catch(()=>null);
        const r=await fetch('https://dmwxmyoowfdljjbupgni.supabase.co/functions/v1/tmdb-basher',{method:'POST',signal:controller.signal,cache:'no-store',credentials:'omit',
          headers:{apikey:apiKey,Authorization:'Bearer '+(session?.access_token||apiKey),'Content-Type':'application/json'},body:JSON.stringify({...args,action})});
        if(r.status===429){cooldown=Date.now()+1000*Math.min(120,Math.max(2,Number(r.headers.get('retry-after'))||15));throw Error('Too many requests. Please wait a moment.');}
        if(!r.ok)throw Error('Catalogue unavailable ('+r.status+'). Try again shortly.');
        const value=await r.json();
        if(!isObject(value)||value.error)throw Error('Unable to read this entry.');
        if(epoch===metadataCacheEpoch){
          directoryCache.set(key,{at:Date.now(),value});
          while(directoryCache.size>42)directoryCache.delete(directoryCache.keys().next().value);
        }
        return value;
      }finally{clearTimeout(timer);}
    })();
    directoryPending.set(key,task);
    try{return await task;}finally{if(directoryPending.get(key)===task)directoryPending.delete(key);}
  }
  function ledgerAwards(id){
    const rows=oscarIndex[Number(id)]||[];
    return {wins:rows.filter(e=>e[2]).length,nominations:rows.length};
  }
  function ledgerAward(id,title,role=''){
    if(title?.type==='tv')return '';
    const film=Number(title?.tmdbId||title?.id||title), index=awardCategories.indexOf(role);
    const matches=(oscarIndex[Number(id)]||[]).filter(e=>e[0]===film&&(index>=0?e[1]===index:!role||role==='All'));
    return matches.some(e=>e[2])?'winner':matches.length?'nominee':'';
  }
  function dirButton(label,action,cls=''){
    return el('button',{type:'button',class:'button quiet dl-action '+cls,onclick:()=>void perform(action)},label);
  }
  function quickButton(t,surprise=false){
    const b=dirButton('•••',()=>quickMenu(t,surprise),'dl-more');
    b.setAttribute('aria-label','Archive actions for '+t.title);b.title='Archive actions';return b;
  }
  function quickMenu(raw,surprise=false){
    const item=findItem(raw.key),t=normalizeTitle(raw,raw.type);
    if(!t||transition)return;
    const key=t.key,gen=state.generation;
    if(!item)state.runtimeCache.set(key,t);
    const choice=(name,action,cls='')=>dirButton(name,()=>{
      if(gen!==state.generation||transition)return;
      if(!findItem(key))addResult(key,'',surprise);
      if(findItem(key))action();
    },cls);
    openQuickModal(t.title,el('div',{class:'dl-stack'},
      !item?choice('Add to Watchlist',()=>{closeModal();offerUndoAdd(key);},'dl-gold'):null,
      item?.status!=='watched'&&!item?.television?.tracking?[
        item?.status==='watching'?choice('Return to Watchlist',()=>{closeModal();moveTitle(key,'watchlist');}):null,
        ...[['next','Up Next'],['now','Start watching']].map(([stage,label])=>item?.status==='watching'&&stage===item.watching?null:choice(label,()=>{closeModal();moveTitle(key,stage);})),
        t.type==='movie'?null:dirButton('Mark watched',()=>confirmAction('Mark watched?',t.title+' will move to Watched. This won’t mark individual episodes.','Mark watched',()=>{
          if(gen!==state.generation||transition)return;
          if(!findItem(key))addResult(key,'',surprise);
          if(updateItem(key,{status:'watched'})){closeModal();toast('Moved to Watched.');}
        }))]:null,
      dirButton(item?.rating!=null?'Edit rating':'Rate',()=>openRating(key,item?null:t,surprise),'dl-gold'),
      !isLean()?choice(item?'Edit folders':'Save to Watchlist and choose folders',()=>assignFolders(key)):null,
      dirButton('Details',()=>openDetails(key,false,surprise)),item?dirButton('Remove from Archive',()=>confirmRemoveTitle(key),'danger'):null));
  }
  function offerUndoAdd(key){
    const item=findItem(key);if(!item||!canUndo(item))return;
    const gen=state.generation;
    toast('Added to Watchlist');
    $('toast').append(dirButton('Undo',()=>{if(gen===state.generation&&canUndo(findItem(key)))undoAddition(key);},'dl-gold'));
  }

  // A bounded device journal is isolated by signed-in account or Explore.
  function journalKey(part){return KEYS.prefs+':'+(state.account?.id||'explore')+':'+part;}
  function journal(part){const items=read(journalKey(part),[]);return Array.isArray(items)?items.filter(isObject):[];}
  function entityRef(e,media){
    if(!e||!['person','company','collection'].includes(e.kind)||!Number.isSafeInteger(Number(e.id))||Number(e.id)<1||!str(e.name).trim())return null;
    return {kind:e.kind,id:Number(e.id),name:e.name.slice(0,200),image:validArtPath(e.image),media:media==='tv'?'tv':'movie',key:e.kind+':'+e.id+':'+media};
  }
  function recordHistory(record){
    if(!record||!record.name||transition)return;
    write(journalKey('history'),[record,...journal('history').filter(r=>r.key!==record.key)].slice(0,36));
  }
  function rememberProfile(entity,media=state.media){recordHistory(entityRef(entity,media));}
  function rememberQuery(input){
    const query=str(input).trim().slice(0,150);
    if(query)recordHistory({kind:'query',key:'query:'+state.media+':'+query.toLowerCase(),name:query,media:state.media});
  }
  function rememberFilm(t){
    recordHistory({kind:'title',key:t.key,name:t.title,media:t.type,title:{type:t.type,title:t.title,tmdbId:t.tmdbId,year:t.year,posterPath:t.posterPath}});
  }
  function journalOpen(r){
    modalFocus=null;closeModal();
    if(r.kind==='title'){
      const t=normalizeTitle(r.title);if(!t)return;
      state.runtimeCache.set(t.key,t);return openDetails(t.key);
    }
    if(r.kind==='query'){
      if(r.media!==state.media)switchMedia(r.media);
      return iqSelectQuery(r.name);
    }
    return openLedgerProfile(r,r.media);
  }
  function historyPanel(){
    const list=journal('history');
    openQuickModal('Recent activity',el('div',{class:'dl-stack'},list.length?list.map(r=>{
      const type=r.kind==='query'?'Search':r.kind==='title'?(r.media==='movie'?'Movie':'TV show'):r.kind==='company'?'Studio':r.kind==='collection'?'Collection':'Person';
      const remove=dirButton('×',()=>{write(journalKey('history'),journal('history').filter(v=>v.key!==r.key));renderJournalBar();historyPanel();});
      remove.setAttribute('aria-label','Forget '+r.name);
      return el('div',{class:'dl-row'},dirButton([r.kind==='person'?personInk(r.name,r.id,r.media):r.name,el('small',{},type)],()=>journalOpen(r)),remove);
    }):el('p',{class:'muted'},'Search in Inquire or open a title to see it here. Recent activity stays on this device.'),
    list.length?dirButton('Clear recent activity',()=>{write(journalKey('history'),[]);renderJournalBar();historyPanel();},'dl-gold'):null));
  }
  // Personal name colors are derived from this account's follows and explicit
  // favorites. Never persist a level, change a rating, or award a War point.
  function nameFinish(followed,n){
    return !followed?'ivory':n>=10?'marble':n>=5?'onyx':n>=3?'tyrian':n>=1?'crimson':'gold';
  }
  function movieFavorite(active,save){
    const ns='http://www.w3.org/2000/svg',heart=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,'path');
    heart.setAttribute('viewBox','0 0 24 24');heart.setAttribute('aria-hidden','true');
    shape.setAttribute('d','M12 21C10 19 2 13 2 7.7c0-5 6.5-7.4 10-2.4 3.5-5 10-2.6 10 2.4 0 5.3-8 11.3-10 13.3Z');
    heart.append(shape);
    const button=el('button',{type:'button',class:'ty-quick movie-favorite','aria-pressed':String(active),
      'data-focus-key':'movie-favorite',onclick:()=>{
        const next=button.getAttribute('aria-pressed')!=='true';
        if(save(next)!==false)button.setAttribute('aria-pressed',String(next));
      }},heart,'Favorite');
    return button;
  }
  // Use the unfiltered public filmography so role and shared-credit filters
  // never change a name's color. The follow journal holds only catalog IDs.
  function creditIds(rows){
    return [...new Set(rows.filter(t=>t.type==='movie').map(t=>t.tmdbId))].sort((a,b)=>a-b);
  }
  let inkIndex;
  function favoriteIndex(){
    if(inkIndex?.data===state.data&&inkIndex.owner===state.account?.id)return inkIndex;
    const byId=new Map(),byName=new Map(),index={data:state.data,owner:state.account?.id,byId,byName};
    inkIndex=index;
    // A credits page can render hundreds of names. Scan the library once
    // during that render and never reuse results across turns or accounts.
    queueMicrotask(()=>{if(inkIndex===index)inkIndex=null;});
    for(const ref of journal('following')){
      if(ref.kind!=='person'||ref.media!=='movie')continue;
      const entry={ref,titles:new Map()};
      byId.set(+ref.id,entry);
      byName.set(ref.name,byName.has(ref.name)?null:entry);
    }
    if(!byId.size)return index;
    const hearts=new Map();
    for(const t of state.data.items){
      if(t.type!=='movie'||!t.favorite||t.status!=='watched'||t.rating==null)continue;
      hearts.set(t.tmdbId,t);
      const credits=ledgerCredits.get(t.key)?.credits;
      const cast=Array.isArray(credits?.cast)?credits.cast:[];
      const crew=Array.isArray(credits?.crew)?credits.crew:[];
      if(cast.length||crew.length){
        for(const p of [...cast,...crew]){
          byId.get(+p?.id)?.titles.set(t.tmdbId,t);
        }
      }else{
        // Legacy records have names only. Avoid assigning an ambiguous name
        // or overriding an ID-based filmography with a text match.
        for(const name of [t.actors,t.directors,t.composers].filter(Array.isArray).flat()){
          const matched=byName.get(name);
          if(matched&&!matched.ref.movieIds)matched.titles.set(t.tmdbId,t);
        }
      }
    }
    if(hearts.size)for(const entry of byId.values()){
      if(Array.isArray(entry.ref.movieIds))for(const id of entry.ref.movieIds){
        if(hearts.has(id))entry.titles.set(id,hearts.get(id));
      }
    }
    return index;
  }
  function personInk(name,id=0,media=state.media,profile=null){
    if(media!=='movie')return name;
    const index=favoriteIndex(),record=id?index.byId.get(+id):index.byName.get(name);
    const count=record?.titles.size||0,finish=nameFinish(!!record,count);
    const shine=profile?.ready&&profile.lastFinish!==finish&&count>0&&!isLean();
    if(profile?.ready)profile.lastFinish=finish;
    return el('span',{class:'person-ink'+(shine?' name-shine':''),'data-finish':finish,
      onanimationend:shine?event=>{if(event.animationName==='person-light')event.currentTarget.classList.remove('name-shine');}:null},name,
      record?el('span',{class:'sr-only'},', following, '+count+(count===1?' favorite movie':' favorite movies')):null);
  }
  function personFavorites(e,media){
    if(e.kind!=='person'||media!=='movie')return null;
    const entry=favoriteIndex().byId.get(+e.id);
    if(!entry)return null;
    const items=[...entry.titles.values()];
    if(!items.length)return el('p',{class:'fine'},'Favorite a watched movie with '+e.name+' to turn their name crimson.');
    const names={crimson:'Crimson',tyrian:'Tyrian',onyx:'Black Onyx',marble:'Marble'};
    return dirButton(names[nameFinish(true,items.length)]+' · '+items.length+(items.length===1?' favorite':' favorites')+' ›',
      ()=>openStatTitles(e.name+' · Favorites',items),'dl-gold');
  }

  function followButton(entity,media=state.media){
    const r=entityRef(entity,media);if(!r)return null;
    const followed=()=>journal('following').some(f=>f.key===r.key);
    function update(){
      button.textContent=followed()?'Following':'Follow';
      button.setAttribute('aria-pressed',String(followed()));
    }
    const button=dirButton('',()=>{
      const key=journalKey('following'),refs=journal('following');
      if(followed()){
        if(!write(key,refs.filter(f=>f.key!==r.key)))return;
      }else{
        const entry={...r,added:now()};
        if(r.kind==='person'&&media==='movie'&&iqCurrent?.entity?.id===r.id&&iqCurrent.movieIds)entry.movieIds=iqCurrent.movieIds;
        if(!write(key,[entry,...refs])){
          if(!entry.movieIds)return;
          // Keep the follow even if the optional filmography does not fit.
          delete entry.movieIds;
          if(!write(key,[entry,...refs]))return;
        }
      }
      inkIndex=null;
      update();renderJournalBar();toast((followed()?'Following ':'Unfollowed ')+r.name);
      if(state.page==='search'&&r.kind==='person'&&media==='movie')renderSearchResults();
    },'dl-follow');
    update();return button;
  }
  function renderJournalBar(){
    const host=$('dl-journal');if(!host)return;
    const recent=journal('history'),following=journal('following');
    const updates=following.filter(x=>x.alert).length;
    host.hidden=!recent.length&&!following.length;
    host.replaceChildren(...[
      recent.length?dirButton('Recent',historyPanel):null,
      following.length?dirButton(updates?'Following · '+updates:'Following',followingPanel,updates?'dl-gold':''):null
    ].filter(Boolean));
  }
  function followingPanel(){
    const list=journal('following');
    openQuickModal('Following',el('div',{class:'dl-stack'},
      list.length?dirButton('Check for new releases',()=>checkFollowing(true),'dl-gold'):el('p',{class:'muted'},'Open a person, studio or collection in Inquire and tap Follow to see new releases here.'),
      list.map(r=>el('section',{class:'dl-followed'},el('div',{class:'dl-row'},dirButton([r.kind==='person'?personInk(r.name,r.id,r.media):r.name,el('small',{},r.media==='tv'?'TV shows':'Movies')],()=>journalOpen(r),'dl-gold'),
        dirButton('Unfollow',()=>{if(!write(journalKey('following'),journal('following').filter(f=>f.key!==r.key)))return;inkIndex=null;renderJournalBar();followingPanel();if(state.page==='search')renderSearchResults();})),
        (r.releases||[]).map(t=>dirButton([t.title,el('small',{},new Date(t.releaseDate+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))],()=>journalOpen({kind:'title',title:t}))),
        r.error?el('small',{},'Could not refresh. Try again later.'):r.checked&&!r.releases?.length?el('small',{},'No upcoming releases or new releases in the last 30 days.'):null))));
    write(journalKey('following'),list.map(f=>({...f,alert:false})));renderJournalBar();
    if(list.some(f=>!f.checked))void checkFollowing(false);
  }
  let checkingFollowing=false;
  async function checkFollowing(force=false){
    if(checkingFollowing||transition||!navigator.onLine){if(force)toast(checkingFollowing?'Already checking releases.':'Connect to check releases.');return;}
    const gen=state.generation,today=new Date(),cutoff=new Date(+today-30*864e5).toISOString().slice(0,10);
    const refs=journal('following').filter(f=>force||!f.checked||Date.now()-f.checked>21600000);
    if(!refs.length)return;
    checkingFollowing=true;
    if(force)toast('Checking releases…');
    let updates=0;
    try{
      for(const r of refs){
        if(state.generation!==gen||transition||!navigator.onLine)break;
        let patch;
        try{
          const key=r.media==='tv'?'first_air_date':'primary_release_date';
          const data=await basherApi('profile',{kind:r.kind,id:r.id,media:r.media,...(r.kind==='company'?{titlesOnly:true,sort_by:key+'.asc',[key+'.gte']:cutoff}:{})},force);
          const releases=unique(normalizeResults(data,r.media)).filter(t=>t.releaseDate>=cutoff).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate)).slice(0,12)
            .map(({title,type,key,tmdbId,releaseDate,posterPath})=>({title,type,key,tmdbId,releaseDate,posterPath}));
          const alert=releases.some(t=>!r.releases?.some(p=>t.key===p.key&&(t.releaseDate>today.toISOString().slice(0,10))===(p.releaseDate>new Date(r.checked||0).toISOString().slice(0,10))));
          patch={releases,checked:Date.now(),alert:alert||r.alert,error:false};
          if(r.kind==='person'&&r.media==='movie'&&Array.isArray(data.results)&&iqPages(data)===1){
            patch.movieIds=creditIds(normalizeResults(data,'movie'));
          }
        }catch{patch={checked:Date.now(),error:true};}
        if(state.generation!==gen||transition)break;
        if(patch.alert)updates++;
        write(journalKey('following'),journal('following').map(f=>f.key===r.key?{...f,...patch}:f));
      }
      if(state.generation===gen){
        renderJournalBar();
        if($('modal').open&&$('modal-title').textContent==='Following')followingPanel();
        if(force||updates)toast(updates?'New releases in Inquire · Following':'Release check finished.');
      }
    }finally{checkingFollowing=false;}
  }


  const ledgerCredits=new Map();
  function keepCredits(key,data){
    FilmHonores.remember(key,data);honorUI.schedule();
    ledgerCredits.set(key,data);
    if(ledgerCredits.size>70)ledgerCredits.delete(ledgerCredits.keys().next().value);
  }
  function ledgerFacts(t){
    const data=ledgerCredits.get(t.key)||{}, c=data.credits||{},crew=Array.isArray(c.crew)?c.crew:[];
    const jobs=re=>crew.filter(p=>re.test(p?.job));
    const links=(label,source,role,legacy=[],kind='person')=>{
      const names=new Set(), nodes=[];
      const records=Array.isArray(source)&&source.length?source:legacy;
      for(const r of records){
        const name=str(typeof r==='string'?r:r?.name);
        if(!name||names.has(name))continue;
        names.add(name);
        const entry={id:Number(r?.id),name,kind,image:r?.profile_path||r?.logo_path||r?.poster_path};
        nodes.push(dirButton(kind==='person'?personInk(name,entry.id,t.type):name,()=>{
          if(entry.id)return openLedgerProfile(entry,t.type,role);
          modalFocus=null;closeModal();return iqSelectQuery(name);
        },'dl-credit'));
      }
      if(!nodes.length)return null;
      const join=arr=>arr.flatMap((b,i)=>i?[', ',b]:[b]);
      const count=isLean()?3:6;
      return detailFact(label,[join(nodes.slice(0,count)),nodes.length>count?el('details',{class:'dl-extra'},
        el('summary',{},'More '+label.toLowerCase()+' ('+(nodes.length-count)+')'),join(nodes.slice(count))):null]);
    };
    return [
      links('Creator',data.created_by,''),
      links('Director',jobs(/^Director$/i),'Directing',t.type==='tv'&&data.created_by?.length?[]:t.directors),
      links('Cast',c.cast,'Acting',t.actors),
      links('Writers',crew.filter(p=>p?.department==='Writing'||/screenplay|writer|story|author/i.test(p?.job)),'Writing'),
      links('Producers',jobs(/producer/i),'Producing'),
      links('Music',jobs(/composer|original music|music by/i),'Music',t.composers),
      links('Cinematography',jobs(/photography|cinematograph/i),'Cinematography'),
      links('Studios',data.production_companies,'',t.studios,'company'),
      links('Collection',data.belongs_to_collection?[data.belongs_to_collection]:[],'',[],'collection')];
  }
  function expandedStats(items,all){
    if(!items.length)return el('p',{class:'fine'},'Watch and rate a title to see your highlights.');
    const unit=state.media==='movie'?'Films':'Shows';
    function group(title,column,rows){
      const available=rows.filter(Boolean);
      if(!available.length)return null;
      return el('section',{class:'fl-stat-group'},el('div',{class:'fl-stat-heading'},
        el('h3',{},title),el('span',{},column)),available);
    }
    const best=(label,key)=>{
      const group=new Map();
      for(const t of items.filter(t=>t.rating!=null)){
        for(const entry of new Set(t[key]||[])){
          if(!group.has(entry))group.set(entry,[]);
          group.get(entry).push(t);
        }
      }
      let top;
      for(const [name,titles] of group){
        if(titles.length<2)continue;
        const value=average(titles);
        if(!top||value>top.value||value===top.value&&(titles.length>top.titles.length||
           titles.length===top.titles.length&&name.localeCompare(top.name)<0))top={name,titles,value};
      }
      if(!top)return null;
      return highlightRow(label,top.name,top.titles,formatRating(top.value),true);
    };
    const top=group(all?'Most common':'Most watched',unit,[
      favoriteStat(items,'Actor','actors'),favoriteStat(items,'Director','directors'),
      favoriteStat(items,'Genre','genres'),favoriteStat(items,'Studio','studios'),
      favoriteStat(items,'Composer','composers'),all?countryStat(items):null
    ]);
    const how=launchDisclosure('stats-counts','How these are counted',[
      el('p',{class:'fine'},all?'Full archive includes Watchlist, Watching and Watched.':'Only watched titles count here.'),
      el('p',{class:'fine'},'Each title counts once per credit, even after a rewatch. Tap a row to see the titles.'),
      all?null:el('p',{class:'fine'},'Highest rated uses your average rating for actors and directors with at least two rated titles.')
    ]);
    const empty=()=>el('p',{class:'fine fl-stat-empty'},'Highlights will appear as credit details become available.');
    if(all)return el('div',{},top,top.querySelector('.fl-highlight')?null:empty(),how);
    const winners=new Set();
    if(state.media==='movie')for(const row of Object.values(oscarIndex))for(const [film,role,won] of row)if(!role&&won)winners.add(film);
    const winning=items.filter(t=>winners.has(t.tmdbId));
    const high=group('Highest rated','Avg. rating',[best('Actor','actors'),best('Director','directors')]);
    const awards=winning.length?group('Awards',unit,[highlightRow('','Films with an acting Oscar',winning)]):null;
    return el('div',{},top,high,awards,top||high||awards?null:empty(),how);
  }

  // Ulysses episode ledger. Only personal records and a small schedule travel
  // with the title. Summaries and images stay out of the private snapshot.
  function tvInt(n,min=0){return Number.isSafeInteger(n)&&n>=min&&n<=99999;}
  function tvRef(r){
    if(!isObject(r))return null;
    const s=r.s??r.season_number,e=r.e??r.episode_number;
    return tvInt(s)&&tvInt(e,1)?{s,e,date:titleDate(r.date||r.air_date)}:null;
  }
  function tvGuide(raw){
    if(!isObject(raw)||!Array.isArray(raw.seasons))return null;
    const seasons=[...new Map(raw.seasons.map(r=>[r?.n??r?.season_number,r?.count??r?.episode_count]))
      .entries()].filter(([n,count])=>tvInt(n)&&tvInt(count)).sort((a,b)=>a[0]-b[0]).map(([n,count])=>({n,count}));
    if(!seasons.length)return null;
    const end=raw.ended===true||['Ended','Canceled','Cancelled'].includes(raw.status);
    return {seasons,ended:end,type:str(raw.show_type||raw.type).slice(0,50),last:tvRef(raw.last||raw.last_episode_to_air),
      next:tvRef(raw.next||raw.next_episode_to_air)};
  }
  function cleanTelevision(raw){
    // Called while bootstrapping before any module-level caches are ready.
    const v=isObject(raw)?raw:{};
    const tv={tracking:v.tracking===true,mode:valid(v.mode,['hold','dropped'],'active'),
      spoilers:v.spoilers===true,guide:tvGuide(v.guide),seasons:{},episodes:{}};
    for(const group of ['seasons','episodes']){
      const episode=group==='episodes';
      for(const [k,row] of Object.entries(isObject(v[group])?v[group]:{})){
        if(!(episode?/^(0|[1-9]\d{0,4})\.[1-9]\d{0,4}$/:/^(0|[1-9]\d{0,4})$/).test(k)||!isObject(row))continue;
        const clean={};
        if(number(row.rating)!==null&&row.rating>=0&&row.rating<=10)clean.rating=row.rating;
        if(str(row.note))clean.note=row.note.slice(0,4000);
        if(episode){
          const days=Array.isArray(row.days)?row.days.map(titleDate).filter(Boolean):[];
          if(days.length)clean.days=days;
          if(row.remind===true)clean.remind=true;
        }
        if(Object.keys(clean).length){
          if(episode&&tvInt(row.runtime,1))clean.runtime=row.runtime;
          if(episode&&titleDate(row.date))clean.date=row.date;
          tv[group][k]=clean;
        }
      }
    }
    return tv;
  }
  function mergeTelevision(base,ours,theirs){
    if(!theirs)return cleanTelevision(ours);
    if(!ours)return cleanTelevision(theirs);
    const before=cleanTelevision(base),a=cleanTelevision(ours),b=cleanTelevision(theirs);
    // Field-level reconciliation preserves parallel edits on different episodes,
    // including simultaneous rating and note changes on the same episode.
    for(const key of ['tracking','mode','spoilers','guide'])if(!equal(before[key],a[key]))b[key]=a[key];
    for(const group of ['seasons','episodes']){
      for(const key of new Set([...Object.keys(before[group]),...Object.keys(a[group])])){
        const prior=before[group][key]||{},local=a[group][key]||{},remote=b[group][key]||{};
        if(equal(prior,local))continue;
        for(const field of new Set([...Object.keys(prior),...Object.keys(local)])){
          if(equal(prior[field],local[field]))continue;
          if(field==='days'&&Array.isArray(local.days)&&Array.isArray(remote.days)){
            const priorDays=prior.days||[];
            if(equal(local.days.slice(0,priorDays.length),priorDays)&&equal(remote.days.slice(0,priorDays.length),priorDays)&&!equal(local.days,remote.days)){
              remote.days=remote.days.concat(local.days.slice(priorDays.length));continue;
            }
          }
          if(field in local)remote[field]=local[field];else delete remote[field];
        }
        b[group][key]=remote;
      }
    }
    return cleanTelevision(b);
  }
  function tvToday(){
    const day=new Date();
    return new Date(day.getTime()-day.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }
  const tvKey=(s,e)=>s+'.'+e;
  const tvLabel=(s,e)=>'S'+String(s).padStart(2,'0')+'E'+String(e).padStart(2,'0');
  const tvSeasonLabel=n=>n===0?'Specials':'Season '+n;
  const tvAir=date=>date?new Date(date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Air date pending';
  const tvSeen=(tv,s,e)=>!!tv?.episodes?.[tvKey(s,e)]?.days?.length;
  function tvProgress(tv,today=tvToday()){
    const g=tv?.guide;
    const last=g?.last,next=g?.next;
    let count=0,seen=0,first=null;
    const limits=new Map();
    // Specials and bonus episodes never block main-series completion.
    const pending=next?.s>0&&next.date&&next.date<=today;
    const through=pending?next:last?.s?last:null;
    for(const {n,count:size} of g?.seasons||[]){
      if(!n)continue;
      let released=size;
      if(through){
        if(n>through.s)released=0;
        if(n===through.s)released=through.e;
      }else if(next?.s&&n>=next.s)released=n===next.s?Math.max(next.e-1,0):0;
      count+=released;
      limits.set(n,released);
      if(!first)for(let e=1;e<=released;e++){
        if(!tvSeen(tv,n,e)){first={s:n,e};break;}
      }
    }
    for(const [k,r] of Object.entries(tv?.episodes||{})){
      if(!r.days?.length)continue;
      const [n,e]=k.split('.').map(Number);
      if(e<=limits.get(n))seen++;
    }
    const paused=tv?.mode==='hold'||tv?.mode==='dropped';
    const done=count>0&&seen===count;
    const label=paused?(tv.mode==='hold'?'On Hold':'Dropped'):done?(g?.ended?'Completed':'Caught Up'):first?'Next · '+tvLabel(first.s,first.e):'Episodes';
    return {count,seen,first,paused,done,label,upcoming:next&&!pending?next:null};
  }
  function tvReconcileStage(item){
    const tv=item.television;if(!tv?.tracking)return;
    const p=tvProgress(tv);
    if(p.done&&!p.paused)item.status='watched';
    else if(item.status==='watched'||p.paused){
      item.status='watching';item.watching='next';
    }
  }
  const tvGuides=new Map(),tvSeasonCache=new Map(),tvChecks=new Map();
  async function tvGetGuide(title,force=false){
    if(!force&&tvGuides.has(title.key)&&Date.now()-(tvChecks.get(title.key)||0)<900000)return tvGuides.get(title.key);
    const guide=tvGuide(await basherApi('guide',{id:title.tmdbId},force));
    if(!guide)throw new Error('No season guide is available for this series yet.');
    if(force||!equal(tvGuides.get(title.key),guide)){
      for(const key of tvSeasonCache.keys())if(key.startsWith(title.key+':'))tvSeasonCache.delete(key);
    }
    tvChecks.set(title.key,Date.now());tvGuides.set(title.key,guide);return guide;
  }
  async function tvGetSeason(title,s,force){
    const key=title.key+':'+s,previous=tvSeasonCache.get(key);
    if(!force&&previous&&(Date.now()-previous.time<900000||!navigator.onLine))return previous.episodes;
    const data=await basherApi('season',{id:title.tmdbId,season:s},!!force||!previous);
    if(!Array.isArray(data?.episodes)||Number(data.season_number)!==s)throw new Error('The season guide could not be loaded.');
    const episodes=[...new Map(data.episodes.filter(r=>tvInt(r?.episode_number,1)&&Number(r.season_number)===s)
      .map(r=>[r.episode_number,{id:r.id,s,e:r.episode_number,date:titleDate(r.air_date),runtime:tvInt(r.runtime,1)?r.runtime:null,
        name:str(r.name),overview:str(r.overview)}])).values()].sort((a,b)=>a.e-b.e);
    tvSeasonCache.set(key,{time:Date.now(),episodes});
    if(tvSeasonCache.size>24)tvSeasonCache.delete(tvSeasonCache.keys().next().value);
    return episodes;
  }
  function tvSave(key,guide,edit,{start=false,stage='now',render=true}={}){
    const item=findItem(key);
    if(transition||item?.type!=='tv')return false;
    const tv=cleanTelevision(item.television);
    if(guide)tv.guide=guide;
    if(start)tv.tracking=true;
    edit(tv);
    const changes={television:cleanTelevision(tv)};
    if(tv.tracking&&(start||item.television?.mode!==tv.mode)){
      const p=tvProgress(tv);
      changes.status=p.done&&!p.paused?'watched':'watching';
      changes.watching=p.paused?'next':stage;
    }
    if(equal(item.television,changes.television)&&(!changes.status||changes.status===item.status&&changes.watching===item.watching))return true;
    return updateItem(key,changes,{render});
  }
  function tvApplyGuide(item,guide,render=false){
    const old=item?.television;
    if(!old||!guide)return false;
    const p=tvProgress({...old,guide});
    const changed=old.tracking&&!p.paused&&((item.status==='watched')!==p.done);
    const calendarShift=Object.keys(old.episodes).some(k=>{
      const r=old.episodes[k];return r.remind&&guide.next&&k===tvKey(guide.next.s,guide.next.e)&&r.date!==guide.next.date;
    });
    if(equal(old.guide,guide)&&!changed&&!calendarShift)return false;
    return tvSave(item.key,guide,tv=>{
      for(const ref of [guide.next,guide.last]){
        if(!ref?.date)continue;
        const entry=tv.episodes[tvKey(ref.s,ref.e)];
        if(entry?.remind)entry.date=ref.date;
      }
    },{start:changed,stage:'next',render});
  }
  let tvPending=null;
  async function tvCheckReleases(force=false){
    if(transition||!navigator.onLine||!cloud.configured())return;
    const gen=state.generation;
    if(tvPending?.gen===gen)return tvPending.promise;
    const relevant=state.data.items.filter(item=>item.type==='tv'&&item.television&&
      item.television.mode==='active'&&(item.television.tracking||Object.values(item.television.episodes).some(ep=>ep.remind))&&
      (force||!item.television.guide?.ended&&(Date.now()-(tvChecks.get(item.key)||0)>3*3600000)));
    let changed=false,failures=0;
    const run=async()=>{
      while(relevant.length&&state.generation===gen&&!transition){
        const row=relevant.shift();
        try{
          const guide=await tvGetGuide(row,true);
          if(gen!==state.generation||transition)return;
          const live=findItem(row.key);
          if(!live||live.addedAt!==row.addedAt)continue;
          tvChecks.set(row.key,Date.now());
          if(tvApplyGuide(live,guide))changed=true;
        }catch{failures++;}
      }
    };
    const job={gen};tvPending=job;
    job.promise=Promise.all([run(),run()]).then(()=>{
      if(gen!==state.generation||transition)return;
      if(changed&&state.media==='tv'&&['library','profile'].includes(state.page))renderPage();
      if(force&&failures)toast('Some TV schedules could not be refreshed. Saved progress is unchanged.');
    }).finally(()=>{if(tvPending===job)tvPending=null;});
    return job.promise;
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tvCheckReleases();});
  function tvButton(label,action,kind='',attrs={}){
    return el('button',{type:'button',class:'tv-btn '+kind,onclick:action,...attrs},label);
  }
  // The date belongs to the unsaved episode form. Keep its editor inline so
  // month changes never replace a draft rating or note.
  function tvWatchDate(initial,today,caption){
    const date=tvButton('',toggle,'tv-watch-date',{'aria-expanded':'false'});
    const panel=el('div',{class:'tv-calendar',role:'group','aria-label':caption});
    const monthOf=iso=>Number(iso.slice(0,4))*12+Number(iso.slice(5,7))-1;
    const limit=monthOf(today);
    let month;
    function display(iso){
      date.value=iso;
      date.textContent=tvAir(iso);
      date.setAttribute('aria-label',caption+', '+date.textContent);
    }
    function close(){
      panel.remove();
      date.setAttribute('aria-expanded','false');
      date.focus({preventScroll:true});
      date.scrollIntoView({block:'nearest'});
    }
    function pick(iso){
      display(iso);
      date.dispatchEvent(new Event('input',{bubbles:true}));
      close();
    }
    function render(){
      const year=String(Math.floor(month/12)).padStart(4,'0');
      const prefix=year+'-'+String(month%12+1).padStart(2,'0')+'-';
      const first=new Date(prefix+'01T12:00:00');
      const heading=first.toLocaleDateString(undefined,{calendar:'gregory',month:'short',year:'numeric'});
      const step=(text,label,delta)=>tvButton(text,()=>{
        month+=delta;render();
        (panel.querySelector('[aria-label="'+label+'"]:enabled')||panel.querySelector('strong')).focus({preventScroll:true});
      },'',{'aria-label':label,disabled:month+delta<12||month+delta>limit});
      const nav=el('div',{class:'tv-calendar-nav'},
        step('«','Previous year',-12),step('‹','Previous month',-1),
        el('strong',{'aria-live':'polite',tabindex:-1},heading),
        step('›','Next month',1),step('»','Next year',12));
      const days=el('div',{class:'tv-calendar-days'},['Su','Mo','Tu','We','Th','Fr','Sa'].map(day=>el('small',{'aria-hidden':'true'},day)));
      const start=first.getDay();
      first.setMonth(first.getMonth()+1,0);
      for(let day=1;day<=first.getDate();day++){
        const iso=prefix+String(day).padStart(2,'0');
        const button=tvButton(day,()=>pick(iso),'',{'aria-label':tvAir(iso),'aria-pressed':String(iso===date.value),disabled:iso>today});
        if(day===1)button.style.gridColumnStart=start+1;
        days.append(button);
      }
      panel.replaceChildren(nav,days,tvButton('Today',()=>pick(today),'tv-accent'));
    }
    function toggle(){
      if(panel.isConnected){close();return;}
      month=Math.min(limit,monthOf(date.value));
      render();
      date.closest('.tv-fields').after(panel);
      date.setAttribute('aria-expanded','true');
      panel.scrollIntoView({block:'nearest'});
    }
    function escape(e){
      if(e.key==='Escape'&&panel.isConnected){e.preventDefault();e.stopPropagation();close();}
    }
    date.addEventListener('keydown',escape);
    panel.addEventListener('keydown',escape);
    display(titleDate(initial)||today);
    return date;
  }
  function tvDetailLink(t,item){
    const p=item?.television?.tracking?tvProgress(item.television):null;
    return tvButton([el('strong',{},'Seasons & episodes'),el('span',{},p?p.label+'  ›':'Browse  ›')],()=>tvOpen(t),'tv-detail');
  }
  function tvCardLink(item){
    const p=tvProgress(item.television);
    return tvButton(p.label,()=>tvOpen(item),'tv-card',{'aria-label':item.title+' · '+p.label+' · Episodes'});
  }
  function tvArchiveTools(){
    const count=tvCalendarEntries().filter(x=>x.ref.date&&x.ref.date<=tvToday()).length;
    return el('div',{class:'tv-archive'},tvButton('Episode calendar'+(count?' · '+count+' ready':''),()=>tvCalendar(),'tv-accent'));
  }
  // Expand in place so changing the search never replaces an unsaved episode edit.
  function tvWhereToWatch(title,ep){
    const code=tvLabel(ep.s,ep.e),panel=el('div',{class:'ty-watch-panel tv-watch-links'});
    const details=el('details',{class:'tv-options tv-where'},el('summary',{},'Where to watch · '+code),panel);
    const region=detailRegion();
    const fallback=()=>detailExternalLink(watchSearch(title,region),'Find series on JustWatch');
    function show(info,episode=true){
      const {groups}=providerGroups(title,{...info,episode:episode?code:'',episodeInfo:episode?ep:null});
      const links=el('div',{class:'tv-provider-groups'},groups);
      const flip=tvButton(episode?'Search series instead':'Search '+code+' instead',()=>{
        show(info,!episode);
        panel.querySelector('.tv-search-scope')?.focus({preventScroll:true});
      },'tv-accent tv-search-scope');
      panel.replaceChildren(
        el('p',{class:'fine'},(info.stale?'Saved series listings':'Series listings')+' · '+detailRegionName(region)+'. Episode availability varies.'),
        ...(!episode||links.querySelector('[data-destination="search"]')?[flip]:[]),
        groups.length?links:el('p',{class:'fine'},'No services listed for this series in your region.'),
        ...(groups.length?[]:[fallback()]),
        el('p',{class:'fine'},'Availability via TMDB / JustWatch.'));
    }
    async function load(force=false){
      panel.replaceChildren(loading('Checking services…'));
      try{
        const {info}=await cinemaMetadata(title,force);
        if(details.isConnected)show(info);
      }catch{
        if(details.isConnected)panel.replaceChildren(el('p',{class:'fine'},'Couldn’t load services for this series.'),
          el('div',{class:'tv-line'},fallback(),tvButton('Retry',()=>load(true),'tv-accent')));
      }
    }
    details.addEventListener('toggle',()=>{if(details.open&&!panel.hasChildNodes())void load();});
    return details;
  }
  function tvOpen(title,initial={},back=null){
    const {key}=title,gen=state.generation,body=el('section',{class:'tv-ledger'});
    const active=()=>gen===state.generation&&$('modal').open&&$('modal-body').contains(body);
    const live=()=>findItem(key);
    let guide=live()?.television?.guide||tvGuides.get(key),s=initial.s,episodes=[],request=0,expanded=null,reveal=false;
    const parent=()=>back?back():void perform(()=>openDetails(key));
    const head=()=>el('div',{class:'tv-line'},tvButton(back?'‹ Back':'‹ About',parent),tvButton([tycheIcon('refresh'),'Refresh'],()=>load(true),'tv-small'));
    openQuickModal(title.title,body);
    $('modal-body').scrollTop=0;
    function save(change,start=false){
      return active()&&tvSave(key,guide,change,{start});
    }
    async function load(force=false){
      const current=++request;
      const same=()=>active()&&request===current;
      body.replaceChildren(head(),loading('Loading episodes…'));
      try{
        if(force||!guide||!tvGuides.has(key)||Date.now()-(tvChecks.get(key)||0)>=900000){
          try{guide=await tvGetGuide(title,force);}
          catch(error){if(!guide||force)throw error;}
        }else guide=tvGuides.get(key);
        if(!same())return;
        if(live()?.television)tvApplyGuide(live(),guide,true);
        const p=tvProgress({...live()?.television,guide});
        if(!guide.seasons.some(r=>r.n===s))s=p.first?.s??p.upcoming?.s??guide.seasons.find(a=>a.n>0)?.n??0;
        const entries=await tvGetSeason(title,s,force);
        if(!same())return;
        episodes=entries;render();
        if(initial.e!=null){
          const n=initial.e;initial={};
          body.querySelector('[data-tv-row="'+n+'"]')?.scrollIntoView({block:'center'});
        }
      }catch(error){
        if(!same())return;
        const message=notice(safeError(error),'',tvButton('Retry',()=>load(true),'tv-accent'));
        if(guide&&live()?.television){
          const entries=Object.entries(live().television.episodes).map(([k,r])=>{
            const [season,e]=k.split('.').map(Number);return {s:season,e,date:r.date,runtime:r.runtime};
          }).filter(r=>r.s===s);
          if(entries.length){
            episodes=entries;render();body.append(message);return;
          }
        }
        body.replaceChildren(head(),message);
      }
    }
    const choose=(n,e)=>{s=n;expanded=null;initial={e};$('modal-body').scrollTop=0;void load();};
    const stamp=ep=>tvKey(ep.s,ep.e);
    const annotate=(r,ep)=>{if(ep.date)r.date=ep.date;if(ep.runtime)r.runtime=ep.runtime;};
    const watchOne=(tv,ep,day,individual=false)=>{
      const r=tv.episodes[stamp(ep)]??={};annotate(r,ep);
      if(individual&&day===tvToday())recordHonorWatch(live(),stamp(ep),!!r.days?.length,tv);
      (r.days??=[]).push(day);delete r.remind;
    };
    function paintWatch(ep){
      if(tvSeen(live()?.television,ep.s,ep.e)){render();return;}
      if(save(tv=>watchOne(tv,ep,tvToday(),true),true)){expanded=null;render();}
    }
    function editor(ep){
      const season=!ep,k=season?String(s):stamp(ep),id=season?'seasons':'episodes';
      const row=live()?.television?.[id]?.[k]||{},seen=!!row.days?.length,today=tvToday();
      const air=ep?.date,coming=air&&air>today;
      const form=el('form',{class:'tv-edit'});
      const rating=el('input',{type:'text',inputmode:'numeric',name:'score',placeholder:'Unrated',maxlength:4,value:ratingPercent(row.rating)});
      const note=el('textarea',{rows:2,maxlength:4000,placeholder:'Personal notes…'});note.value=row.note||'';
      const date=tvWatchDate(row.days?.at(-1),today,seen?'Last watch date':'Watch date');
      let dateTouched=false;date.addEventListener('input',()=>dateTouched=true);
      const err=el('p',{class:'tv-error',role:'alert'});
      const submit=el('button',{type:'submit',class:'tv-btn tv-accent'},'Save');
      const cancel=tvButton('Cancel',()=>{expanded=null;render();});
      const saveRecord=(op='save')=>{
        const value=rating.value.trim(),score=parseRating(value);
        if(value&&score==null){err.textContent='Use a whole percentage from 0 to 100.';rating.focus();return;}
        if((op==='add'||(seen&&op==='save'))&&(!titleDate(date.value)||date.value>today)){extra.open=true;err.textContent='Enter a valid watch date through today.';date.focus();return;}
        const day=seen&&!dateTouched?tvToday():date.value;
        if(ep&&op==='add'){
          if(!form.isConnected||!equal(live()?.television?.episodes?.[k]?.days,row.days)){
            err.textContent='Watch history changed. Reopen the episode to continue.';return;
          }
          if(seen&&day===tvToday()){
            const warning=honorRewatchWarning(key,k);
            if(warning){err.textContent=warning;return;}
          }
        }
        const valid=save(tv=>{
          const r=tv[id][k]??={};
          r.rating=score;r.note=note.value;
          if(ep){
            annotate(r,ep);
            if(op==='add')watchOne(tv,ep,day,true);
            if(op==='undo')r.days?.pop();
            if(op==='save'&&r.days?.length)r.days[r.days.length-1]=date.value;
            if(op==='remind')r.remind=!r.remind;
          }
        },op==='add'||op==='undo');
        if(valid){expanded=null;render();}
      };
      form.addEventListener('submit',event=>{event.preventDefault();saveRecord();});
      if(ep&&(!seen&&!live()?.television?.spoilers)&&!reveal){
        form.append(tvButton('Reveal episode details',()=>{reveal=true;const info=el('div',{},el('strong',{},ep.name),el('p',{},ep.overview||'Synopsis unavailable.'));form.firstChild.replaceWith(info);}));
      }else if(ep?.overview)form.append(el('p',{},ep.overview));
      if(seen&&row.days.length>1){
        const {tally,history}=rewatchDisclosure(row.days.slice(1));
        form.append(tally,el('p',{class:'fine'},'Watched '+row.days.length+'× · First watch '+tvAir(row.days[0])),history);
      }else if(seen)form.append(el('p',{class:'fine'},'Watched 1× · '+tvAir(row.days[0])));
      const extra=launchDisclosure('tv-edit:'+key+':'+id+':'+k,ep&&!coming?'Date & notes':'Notes',[
        ep&&!coming?field(seen?'Last watch date':'Watch date',date):null,field('Notes',note)]);
      form.append(field(season?'Season rating %':'Episode rating %',rating),extra,err);
      if(ep&&!coming){
        const add=tvButton(seen?'Log rewatch':'Mark watched',()=>saveRecord('add'),'tv-accent');
        form.append(el('div',{class:'tv-line'},add,seen?tvButton('Undo last watch',()=>saveRecord('undo')):null));
        form.append(el('p',{class:'fine'},seen?'Log rewatch uses today unless you pick another date. Backdated watches stay in history without medal credit.':'Tap Mark watched to count this episode. Saving a rating alone won’t log a watch.'));
      }
      if(ep&&coming)form.append(el('div',{class:'tv-line'},tvButton(row.remind?'Remove reminder':'Remind me',()=>saveRecord('remind'),'tv-accent'),tvExportButton(title,ep)));
      form.append(el('div',{class:'tv-line tv-end'},cancel,submit));
      return form;
    }
    const toggle=id=>{expanded=expanded===id?null:id;reveal=false;render();};
    function render(){
      if(!active())return;
      const holder=$('modal-body'),y=holder.scrollTop;
      const item=live(),tv=item?.television||cleanTelevision(),p=tvProgress({...tv,guide}),today=tvToday();
      const trackable=episodes.filter(ep=>ep.date&&ep.date<=today);
      const watched=episodes.filter(ep=>tvSeen(tv,s,ep.e)).length;
      const progress=el('div',{class:'tv-progress'},el('div',{class:'tv-line'},el('strong',{},p.label),
        el('span',{class:'fine'},p.seen+' / '+p.count+' aired')),
        el('progress',{value:p.seen,max:Math.max(1,p.count),'aria-label':'Episodes watched'}));
      const opts=guide.seasons.map(r=>[r.n,tvSeasonLabel(r.n)]);
      const list=el('div',{class:'tv-episodes'});
      for(const ep of episodes){
        const k=stamp(ep),record=tv.episodes[k],seen=!!record?.days?.length,coming=ep.date&&ep.date>today;
        const label=seen||tv.spoilers?ep.name||'Episode '+ep.e:'Episode '+ep.e;
        const info=[tvAir(ep.date),duration(ep.runtime),record?.rating!=null?formatRating(record.rating):'',record?.remind?'Reminder':''].filter(Boolean).join(' · ');
        const action=coming?'Remind me':seen?'✓ Watched':'Mark watched';
        list.append(el('article',{class:'tv-episode','data-tv-row':ep.e},
          el('div',{class:'tv-episode-row'},
            tvButton([el('span',{class:'tv-num'},String(ep.e).padStart(2,'0')),el('span',{},el('strong',{},label),el('small',{},info))],()=>toggle(k),'tv-title',{'aria-expanded':String(k===expanded),'aria-label':tvLabel(s,ep.e)+' · '+label+' · Details & rating'}),
            item?tvButton(coming&&record?.remind?'✓ Reminder':action,()=>seen||coming?toggle(k):paintWatch(ep),seen||record?.remind?'tv-accent':'',{'aria-label':(seen?'Edit watched episode':coming?'Reminder for':'Mark watched')+' '+tvLabel(s,ep.e)}):null),
          expanded===k&&!coming?tvWhereToWatch(title,ep):null,
          item&&expanded===k?editor(ep):!item&&expanded===k?el('p',{class:'fine'},'Add this show to your watchlist to track or rate it.'):null));
      }
      const bulk=trackable.filter(ep=>!tvSeen(tv,s,ep.e));
      const controls=el('div',{class:'tv-line tv-toolbar'},
        opts.length?iqPicker('season',['Season',opts],s,v=>choose(Number(v)),'row'):null,
        item?tvButton(tv.seasons[s]?.rating==null?'Rate season':formatRating(tv.seasons[s].rating)+' · Edit season',()=>toggle('season'),'tv-accent'):null);
      const details=el('details',{class:'tv-options'},el('summary',{},'Viewing options'),
        el('div',{class:'tv-line'},
          iqPicker('show-status',['Show status',[['active','Watching'],['hold','On Hold'],['dropped','Dropped']]],tv.mode,mode=>{
            if(save(data=>{data.mode=mode;},true))render();},'row'),
          tvButton(tv.spoilers?'Hide spoilers':'Show spoilers',()=>{if(save(data=>{data.spoilers=!tv.spoilers;}))render();},'',{'aria-pressed':String(tv.spoilers)})),
        el('p',{class:'fine'},'Rate seasons and episodes separately. To catch up, mark all aired episodes as watched. Specials are optional.'));
      body.replaceChildren(head());
      if(item)body.append(progress);
      else body.append(tvButton('Add to watchlist',()=>{if(!active())return;state.runtimeCache.set(key,title);addResult(key);render();},'tv-accent'));
      if(guide.type==='Miniseries'||guide.type==='Anthology')body.append(el('p',{class:'fine'},guide.type));
      if(p.first&&p.first.s!==s)body.append(tvButton('Go to '+tvLabel(p.first.s,p.first.e),()=>choose(p.first.s,p.first.e),'tv-accent'));
      if(p.upcoming)body.append(tvButton('Up next · '+tvLabel(p.upcoming.s,p.upcoming.e)+' · '+tvAir(p.upcoming.date),()=>choose(p.upcoming.s,p.upcoming.e),'tv-small'));
      body.append(controls);
      if(expanded==='season')body.append(editor(null));
      if(item&&episodes.length){
        const selected=s,seasonName=tvSeasonLabel(selected);
        if(bulk.length&&expanded!=='bulk'){
          body.append(tvButton('Mark all episodes as watched',()=>toggle('bulk'),'tv-accent tv-mark-season',
            {'aria-label':'Mark all episodes as watched · '+seasonName}));
        }else if(bulk.length){
          const question='Mark '+bulk.length+' aired '+(bulk.length===1?'episode':'episodes')+' in '+seasonName+' as watched today?';
          const confirm=tvButton('Mark watched',()=>{
            if(!body.contains(confirm)||s!==selected||live()?.addedAt!==item.addedAt)return;
            const day=tvToday();
            if(save(data=>{
              for(const ep of bulk){
                if(ep.s===selected&&ep.date&&ep.date<=day&&!tvSeen(data,selected,ep.e))watchOne(data,ep,day);
              }
            },true)){expanded=null;render();}
          },'tv-accent');
          body.append(el('div',{class:'tv-edit tv-confirm-season',role:'group','aria-label':question},
            el('p',{},question),el('p',{class:'fine'},'Existing watch dates, ratings and notes stay unchanged.'),
            el('div',{class:'tv-line'},tvButton('Cancel',()=>toggle('bulk')),confirm)));
        }else{
          const done=watched===episodes.length?'All episodes watched':trackable.length?'All aired episodes watched':'No aired episodes to mark';
          body.append(el('p',{class:'fine tv-season-done',role:'status'},done));
        }
      }
      if(item)body.append(details);
      body.append(el('p',{class:'fine'},watched+' of '+episodes.length+' watched · Select an episode for details'),list);
      if(!episodes.length)body.append(el('p',{},'No episodes listed for this season yet.'));
      holder.scrollTop=y;
    }
    void load();
  }
  function tvExportButton(title,ref){
    if(!ref.date)return null;
    return tvButton('Add to Calendar',()=>{
      const escape=value=>String(value).replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
      const id=tvLabel(ref.s,ref.e),day=ref.date.replace(/-/g,'');
      const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Film Ledger//TV//EN','BEGIN:VEVENT',
        'UID:filmledger-'+title.tmdbId+'-'+id+'@filmledger','DTSTAMP:'+now().replace(/[-:]/g,'').split('.')[0]+'Z',
        'DTSTART;VALUE=DATE:'+day,'SUMMARY:'+escape(title.title)+' · '+id,
        'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT4H','DESCRIPTION:Episode release','END:VALARM','END:VEVENT','END:VCALENDAR',''];
      const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
      const a=el('a',{href:url,download:'Film-Ledger-'+title.tmdbId+'-'+id+'.ics'});
      a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    },'tv-small');
  }
  function tvCalendarEntries(){
    const list=[],today=tvToday();
    for(const item of state.data.items){
      const tv=item.television;
      if(item.type!=='tv'||!tv)continue;
      const refs=new Map(),p=tvProgress(tv,today);
      if(tv.tracking&&!p.paused){
        if(tv.guide?.next)refs.set(tvKey(tv.guide.next.s,tv.guide.next.e),tv.guide.next);
        if(p.first&&!refs.has(tvKey(p.first.s,p.first.e)))refs.set(tvKey(p.first.s,p.first.e),{...p.first,date:tv.guide?.last?.s===p.first.s&&tv.guide.last.e===p.first.e?tv.guide.last.date:tv.episodes[tvKey(p.first.s,p.first.e)]?.date||''});
      }
      for(const [k,ep] of Object.entries(tv.episodes)){
        if(ep.remind){const [s,e]=k.split('.').map(Number);refs.set(k,{s,e,date:ep.date||'',remind:true});}
      }
      for(const ref of refs.values())if(!tvSeen(tv,ref.s,ref.e))list.push({item,ref});
    }
    return list.sort((a,b)=>a.ref.date.localeCompare(b.ref.date)||a.item.title.localeCompare(b.item.title));
  }
  function tvCalendar(){
    const today=tvToday(),rows=tvCalendarEntries(),gen=state.generation;
    const body=el('section',{class:'tv-ledger'});
    const refresh=tvButton([tycheIcon('refresh'),'Refresh'],async()=>{
      refresh.disabled=true;refresh.textContent='Refreshing…';await tvCheckReleases(true);
      if($('modal-body').contains(body)&&gen===state.generation&&$('modal').open)tvCalendar();
    },'tv-small');
    body.append(el('div',{class:'tv-line'},el('strong',{},'TV shows'),refresh),
      el('p',{class:'fine'},'Remind me saves an episode here. Use Add to Calendar to set an alert on your device.'));
    for(const [name,subset] of [['Up Next',rows.filter(x=>!x.ref.date||x.ref.date<=today)],['Upcoming',rows.filter(x=>x.ref.date>today)]]){
      if(!subset.length)continue;
      body.append(el('h3',{},name));
      for(const {item,ref} of subset){
        const meta=[tvLabel(ref.s,ref.e),ref.date?tvAir(ref.date):'',ref.remind?'Reminder':''].filter(Boolean).join(' · ');
        body.append(el('div',{class:'tv-line tv-event'},tvButton([el('strong',{},item.title),el('small',{},meta)],()=>tvOpen(item,ref,tvCalendar),'tv-target'),ref.date>today?tvExportButton(item,ref):null));
      }
    }
    if(!rows.length)body.append(el('p',{},'Track a series or set an episode reminder to see it here.'));
    for(const kind of ['hold','dropped']){
      const subset=state.data.items.filter(t=>t.type==='tv'&&t.television?.mode===kind);
      if(subset.length)body.append(el('h3',{},kind==='hold'?'On Hold':'Dropped'),...subset.map(t=>tvButton(t.title,()=>tvOpen(t,{},tvCalendar),'tv-target')));
    }
    openQuickModal('Episode calendar',body);$('modal-body').scrollTop=0;
  }
  function tvRecords(items,group){
    const records=[];
    for(const item of items){
      for(const [k,record] of Object.entries(item.television?.[group]||{})){
        const [s,e]=k.split('.').map(Number);
        records.push({item,record,s,e,label:e?tvLabel(s,e):tvSeasonLabel(s)});
      }
    }
    return records;
  }
  function tvRankings(){
    // Keep both button rows mounted while their selection changes. Only the
    // results need replacing, so native focus and in-flight transitions survive.
    const content=el('div',{class:'tv-rank-content'}),results=el('div',{class:'tv-rank-results'});
    const tabs=(name,labels,onChange)=>el('div',{class:'segmented tv-rank-tabs',role:'group','aria-label':name},
      labels.map((label,i)=>tvButton(label,()=>onChange(i),'',{'data-focus-key':name+':'+i})));
    const selectTab=(row,index)=>Array.from(row.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    let currentGroup, currentReverse;
    const switcher=tabs('TV ranking type',['Series','Seasons','Episodes'],i=>{if(i!==currentGroup)paint(i);});
    const controls=tabs('TV ranking order',['Top 10','Worst 10'],i=>{if(!!i!==currentReverse)paint(currentGroup,!!i);});
    const paint=(group,reverse=false)=>{
      currentGroup=state.tvRankGroup=group;
      currentReverse=reverse;
      selectTab(switcher,group);
      if(group===0){content.replaceChildren(renderRankings());return;}
      selectTab(controls,Number(reverse));
      if(controls.parentNode!==content)content.replaceChildren(controls,results);
      const rows=tvRecords(state.data.items.filter(i=>i.type==='tv'),group===1?'seasons':'episodes')
        .filter(r=>r.record.rating!=null).sort((a,b)=>(reverse?1:-1)*(a.record.rating-b.record.rating)||a.item.title.localeCompare(b.item.title)||a.s-b.s||a.e-b.e).slice(0,10);
      results.replaceChildren(...rows.map((r,i)=>stat((i+1)+'. '+r.item.title+' · '+r.label,formatRating(r.record.rating),()=>tvOpen(r.item,r))));
      controls.hidden=!rows.length;
      if(!rows.length)results.append(empty('No ratings yet','Open a saved show → Seasons & episodes. '+(group===1?'Choose a season and tap Rate season.':'Tap an episode and save its rating.')));
    };
    paint(state.tvRankGroup||0);
    return el('div',{class:'tv-rankings'},switcher,content);
  }
  function showEpisodeRewatches(entries){
    const rows=[];
    for(const entry of entries){
      const days=entry.record.days;
      for(let i=1;i<(days?.length||0);i++)rows.push({day:days[i],entry});
    }
    rows.sort((a,b)=>b.day.localeCompare(a.day));
    const name=({entry})=>entry.item.title+' · '+entry.label;
    showTitleList('Episode rewatches · '+rows.length,rows,name,row=>
      el('button',{type:'button',class:'basher-stat-link',onclick:()=>tvOpen(row.entry.item,row.entry)},
        el('span',{},name(row)),el('small',{},el('time',{datetime:row.day},tvAir(row.day)))));
  }
  function tvStatistics(items){
    const entries=tvRecords(items,'episodes'),seasons=tvRecords(items,'seasons');
    let count=0,minutes=0,repeat=0,missing=0;
    for(const {record:r,item} of entries){
      if(!r.days?.length)continue;
      count++;repeat+=r.days.length-1;minutes+=(r.runtime||item.runtime||0)*r.days.length;
      if(!r.runtime)missing++;
    }
    const rated=group=>group.map(r=>r.record).filter(r=>r.rating!=null);
    const rank=idx=>()=>{state.profileTab='rankings';state.tvRankGroup=idx;renderProfile();};
    const done=items.filter(t=>t.television?.tracking&&tvProgress(t.television).done&&t.television.mode==='active');
    const complete=done.filter(t=>t.television.guide?.ended),caught=done.filter(t=>!t.television.guide?.ended);
    return el('section',{class:'panel section-block tv-stats'},el('h2',{},'Episode ledger'),
      stat('Episodes watched',count),stat('Rewatches',rewatchTally(repeat,false),repeat?()=>showEpisodeRewatches(entries):null),
      stat('Logged runtime'+(missing?' · estimate':''),duration(minutes)||'—'),
      stat('Caught Up',caught.length,caught.length?()=>openStatTitles('Caught Up',caught):null),
      stat('Completed',complete.length,complete.length?()=>openStatTitles('Completed',complete):null),
      stat('Average season rating',formatRating(average(rated(seasons))),rank(1)),
      stat('Average episode rating',formatRating(average(rated(entries))),rank(2)),
      el('p',{class:'fine'},'Each episode counts once. Rewatches add to runtime. Caught Up means you’ve seen every aired episode of an ongoing show.'));
  }

  // Basher 2.0 · Inquire. Keep remote credit metadata separate from saved titles.
  let iqCurrent=null;
  const iqTrail=[], iqPageSize=20;
  const iqGroups={titles:'Titles',people:'People',companies:'Studios',collections:'Collections'};
  const iqKinds={person:'Person',company:'Studio',collection:'Collection'};
  const iqValid=e=>e&&Object.hasOwn(iqKinds,e.kind)&&Number.isSafeInteger(Number(e.id))&&Number(e.id)>0;
  const iqSame=(a,b)=>a.kind===b.kind&&Number(a.id)===Number(b.id);
  const iqButton=(label,onclick,attrs={})=>el('button',{type:'button',onclick:()=>void perform(onclick),...attrs},label);
  const iqExact=s=>str(s).normalize('NFKD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase();
  const iqPages=r=>Math.max(1,Math.min(500,Number(r?.total_pages)||1));
  const iqIsPerson=q=>q.entity?.kind==='person';
  const iqIsStudio=q=>q.entity?.kind==='company';
  const iqIsCollection=q=>q.entity?.kind==='collection';
  const iqProfileActive=()=>!!iqCurrent;
  const iqBaseSort=q=>iqIsCollection(q)?'oldest':iqIsStudio(q)?'popular':iqIsPerson(q)?'top':'match';
  const iqDefaults=q=>({sort:iqBaseSort(q),decade:'all',rating:'0',genre:'',status:'',billing:'',year:'',award:'',length:'',country:'',language:'',offer:''});
  const iqActive=q=>q.generation===state.generation&&q.media===state.media&&(q===iqCurrent||q===state.search.iq);
  function iqNew(data) {
    const q={page:1,media:state.media,generation:state.generation,ticket:0,rows:[],groups:{},shared:[],role:'',roles:[],...data};
    q.f=iqDefaults(q);
    return q;
  }
  function iqReset(){
    iqCurrent=null;iqTrail.length=0;
    if(state.search.iq){tycheRequests.search++;state.search={status:'idle',items:[]};state.query='';$('query').value='';syncClearQuery();}
    $('search').classList.remove('iq-profile','iq-results','iq-directory');$('iq-screen')?.remove();
  }
  function iqGoHome(){
    iqCurrent=null;iqTrail.length=0;renderSearch();window.scrollTo(0,0);
  }
  function iqSelectQuery(value){
    iqCurrent=null;iqTrail.length=0;state.query=str(value);$('query').value=state.query;syncClearQuery();
    if(state.page!=='search')navigate('search');
    window.scrollTo(0,0);
    return runSearch();
  }
  async function iqSearch(want=1,force=false,jump=false){
    state.searchNeedsRefresh=false;
    const query=state.query.trim(),media=state.media,token=++tycheRequests.search,gen=state.generation;
    const valid=()=>token===tycheRequests.search&&state.generation===gen&&media===state.media&&query===state.query.trim();
    if(sharedLink.test(query)){
      state.query='';$('query').value='';syncClearQuery();
      state.search={status:'idle',items:[]};renderSearchResults();
      return perform(()=>quickAdd([query]));
    }
    const old=state.search.iq;
    const q=iqNew({query});
    if(old?.query===query&&old.media===media) {
      q.f={...old.f};q.requested=old.group;
      if(force){q.restorePage=old.page;q.limit=old.limit;}
    }
    if(!force||!old)q.f.decade=isLean()?'all':state.searchDecade;
    q.searchGenres=force&&old?.searchGenres?[...old.searchGenres]:isLean()?[]:[...state.genres];
    if(!force&&(q.searchGenres.length||q.f.decade!=='all'))q.requested='titles';
    if(iqCurrent&&iqCurrent.media===media)q.requested=iqIsPerson(iqCurrent)?'people':iqIsStudio(iqCurrent)?'companies':'collections';
    state.search={status:'loading',items:[],iq:q,page:1};q.busy='Searching…';renderSearchResults();
    try {
      let response;
      try{
        response=await basherApi('universal',{media,query,page:1},force);
        if(!response?.titles?.results)throw Error('New search unavailable.');
      }catch(error){
        if(!valid())return;
        const titles=await cachedTMDB('/search/'+media,{include_adult:false,query,page:1},force);
        response={titles,missing:['people','companies','collections']};q.fallback=true;
      }
      if(!valid())return;
      rememberQuery(query);
      q.groups=Object.fromEntries(Object.keys(iqGroups).filter(k=>response[k]?.results?.length||k==='titles'&&q.requested==='titles').map(k=>[k,response[k]]));
      const exact=k=>q.groups[k]?.results.some(e=>iqExact(e.name||e.title)===iqExact(query));
      q.group=(q.groups[q.requested]&&q.requested)||['people','companies','collections','titles'].find(exact)||Object.keys(q.groups)[0]||'titles';
      q.missing=Array.isArray(response.missing)&&response.missing.length>0;
      q.busy='';state.search.status='ready';
      await iqFetch(q,q.restorePage||want,jump);
    } catch(error){
      if(!valid())return;
      q.busy='';q.error=safeError(error);state.search.status='error';renderSearchResults();
    }
  }
  function openLedgerProfile(entity,media=state.media,role=''){
    if(!iqValid(entity))return;
    const detail=state.detail?.key,offset=$('basher-detail-scroll')?.scrollTop||0;
    const previous={profile:iqCurrent,page:state.page,y:modalScroll?.y??window.scrollY,detail,offset,media:state.media};
    if($('modal').open){modalFocus=null;closeModal();}
    media=entity.kind==='collection'?'movie':media;
    if(media!==state.media)switchMedia(media);
    iqTrail.push(previous);if(iqTrail.length>16)iqTrail.shift();
    iqCurrent=iqNew({entity,role,busy:'Loading credits…'});
    navigate('search');window.scrollTo(0,0);
    return iqFetch(iqCurrent);
  }
  async function iqBack(){
    const p=iqTrail.pop();iqCurrent=null;
    if(!p){iqGoHome();return;}
    if(state.media!==p.media)switchMedia(p.media);
    iqCurrent=p.profile;
    navigate(p.page);window.scrollTo(0,p.y);
    if(iqCurrent?.busy)void iqFetch(iqCurrent,iqCurrent.page);
    if(p.detail){
      await openDetails(p.detail);
      if(state.detail?.key===p.detail&&$('basher-detail-scroll'))$('basher-detail-scroll').scrollTop=p.offset;
    }
  }
  function iqRefresh(){
    if(iqCurrent)return iqFetch(iqCurrent,iqCurrent.page,false,true);
    return iqSearch(1,true);
  }
  function iqRole(r){
    if(r.job==='Actor'||r.department==='Acting')return 'Acting';
    if(['Director','Co-Director','Series Director'].includes(r.job))return 'Directing';
    if(/Producer/.test(r.job))return 'Producing';
    if(r.department==='Writing'||/Screenplay|Writer|Story|Creator/.test(r.job))return 'Writing';
    if(/Director of Photography|Cinematograph/.test(r.job))return 'Cinematography';
    if(/Composer|^Music$/.test(r.job))return 'Music';
    if(/Casting/.test(r.job))return 'Casting';
    if(/Costume/.test(r.job))return 'Costume';
    if(/Makeup|Hair/.test(r.job))return 'Makeup';
    if(/Production Design|Art Direction|Set Decoration/.test(r.job))return 'Design';
    if(r.department==='Visual Effects')return 'Effects';
    if(r.department==='Sound')return 'Sound';
    if(r.department==='Editing')return 'Editing';
    return 'Other';
  }
  function iqRows(raw,media){
    const byId=new Map();
    for(const entry of raw||[]){
      if(!entry||entry.adult===true)continue;
      const t=normalizeTitle(entry,media);if(!t||t.type!==media)continue;
      const roles=(Array.isArray(entry.roles)?entry.roles:[]).filter(isObject);
      if(byId.has(t.key)){byId.get(t.key).roles.push(...roles);continue;}
      byId.set(t.key,{t,roles:[...roles],votes:Number(entry.vote_count)||0,rating:Number(entry.vote_average)||0,
        popularity:Number(entry.popularity)||0,original_title:str(entry.original_title||entry.original_name)});
    }
    return [...byId.values()];
  }
  function iqEnsureRoles(q){
    const set=new Set(q.rows.flatMap(r=>r.roles.map(iqRole)));
    const preferred={Production:'Producing',Camera:'Cinematography','Visual Effects':'Effects',Art:'Design'}[q.info?.known_for_department]||q.info?.known_for_department;
    q.roles=[...awardCategories,'Other'].filter(k=>set.has(k));
    if(!q.role)q.role=set.has(preferred)?preferred:'All';
    if(set.has(preferred))q.roles=[preferred,...q.roles.filter(k=>k!==preferred)];
  }
  const iqMatchesRole=(q,r)=>!q.role||q.role==='All'||r.roles.some(x=>iqRole(x)===q.role);
  // Story order is only offered for a complete set of mapped IDs. Disney+,
  // "How To Watch The Star Wars Movies In Order" (Skywalker saga).
  const iqSaga=[1893,1894,1895,11,1891,1892,140607,181808,181812];
  const iqHasOrder=q=>iqIsCollection(q)&&q.rows.length>1&&q.rows.every(r=>iqSaga.includes(r.t.tmdbId));
  const iqSavedStatus=(s,v)=>!v||v==='outside'&&!s||v==='unseen'&&s?.status!=='watched'||v==='saved'&&!!s||s?.status===v;
  function iqPrepare(q,r){
    const {t}=r;
    r.saved=findItem(t.key);
    if(!iqMatchesRole(q,r))return false;
    const roles=q.role&&q.role!=='All'?r.roles.filter(x=>iqRole(x)===q.role):r.roles;
    r.roleText=stringList(roles.map(x=>(str(x.character)||str(x.job))+(q.media==='tv'&&x.episode_count?' · '+x.episode_count+' ep.':''))).join(' / ');
    const orders=roles.filter(x=>Number.isInteger(x.order)&&x.order>=0).map(x=>x.order);
    r.order=orders.length?Math.min(...orders):null;
    r.award=iqIsPerson(q)&&q.media==='movie'?ledgerAward(q.entity.id,{...t,original_title:r.original_title},q.role,q.info?.name||q.entity.name):'';
    const f=q.f;
    if(!iqSavedStatus(r.saved,f.status)||f.award&&r.award!==f.award)return false;
    if(iqIsStudio(q))return true; // Runtime, availability and other Discover filters were applied server-side.
    if(f.billing&&(r.order==null||((r.order<3)!==(f.billing==='lead'))))return false;
    if(f.year&&Number(f.year)!==t.year||r.rating<Number(f.rating)||!genreMatches(t,[...(q.searchGenres||[]),...(f.genre?[f.genre]:[])],f.decade))return false;
    if(f.language&&t.language!==f.language)return false;
    if(f.country&&!(r.facets?.origin_country||t.countries).includes(f.country))return false;
    if(f.offer&&!r.facets?.availability?.includes(f.offer))return false;
    if(f.length){
      const n=r.facets?.runtime||r.saved?.runtime||t.runtime;
      if(!n||(f.length==='short'?n>=90:f.length==='medium'?n<90||n>=120:n<120))return false;
    }
    return true;
  }
  function iqRank(r){
    // Shrink tiny vote samples toward 6/10. Billing is a clue, not a verified role type.
    const reliable=(r.rating*r.votes+6*250)/(r.votes+250)/10;
    const prominence=r.order==null ? .5 : 1/(1+r.order*.20);
    const award=r.award==='winner'?1:r.award==='nominee' ? .65 : 0;
    const popularity=Math.min(1,Math.log1p(Math.max(0,r.popularity))/6);
    r.top=.35*reliable+.25*prominence+.20*award+.15*popularity+.05*((r.saved?.rating??5)/10);
    r.gem=reliable-.11*popularity-.05*Math.max(0,Math.log10(Math.max(r.votes,1))-3);
  }
  function iqSorted(q){
    const list=q.rows.filter(r=>iqPrepare(q,r)),sort=q.f.sort;
    if(iqIsStudio(q)&&!q.local)return list;
    if(sort==='match')return list.sort((a,b)=>Number(iqExact(b.t.title)===iqExact(q.query))-Number(iqExact(a.t.title)===iqExact(q.query)));
    if(sort==='top'||sort==='gems')list.forEach(iqRank);
    const number=(a,b,dir=1)=>a==null?b==null?0:1:b==null?-1:(a-b)*dir;
    const compare={
      top:(a,b)=>b.top-a.top,gems:(a,b)=>b.gem-a.gem,
      high:(a,b)=>number(a.votes?a.rating:null,b.votes?b.rating:null,-1),
      low:(a,b)=>number(a.votes?a.rating:null,b.votes?b.rating:null),
      newest:(a,b)=>(b.t.releaseDate||'').localeCompare(a.t.releaseDate||''),
      oldest:(a,b)=>(a.t.releaseDate||'9999').localeCompare(b.t.releaseDate||'9999'),
      story:(a,b)=>iqSaga.indexOf(a.t.tmdbId)-iqSaga.indexOf(b.t.tmdbId),
      title:(a,b)=>a.t.title.localeCompare(b.t.title),
      mine:(a,b)=>number(a.saved?.rating,b.saved?.rating,-1),
      popular:(a,b)=>b.popularity-a.popularity,rare:(a,b)=>a.popularity-b.popularity,
      longest:(a,b)=>number(a.facets?.runtime||a.t.runtime,b.facets?.runtime||b.t.runtime,-1),
      shortest:(a,b)=>number(a.facets?.runtime||a.t.runtime,b.facets?.runtime||b.t.runtime)
    };
    return list.sort((a,b)=>compare[sort]?.(a,b)||a.t.title.localeCompare(b.t.title)||a.t.tmdbId-b.t.tmdbId);
  }

  function iqRemoteArgs(q){
    const f=q.f,date=q.media==='movie'?'primary_release_date':'first_air_date';
    const sorts={popular:'popularity.desc',rare:'popularity.asc',high:'vote_average.desc',low:'vote_average.asc',newest:date+'.desc',oldest:date+'.asc',title:q.media==='movie'?'title.asc':'name.asc'};
    const args={sort_by:sorts[f.sort]||sorts.popular};
    if(f.decade!=='all')args.decade=Number(f.decade);
    if(f.year)args.year=Number(f.year);
    if(+f.rating)args['vote_average.gte']=+f.rating;
    if(f.genre)args.with_genres=String(genres.find(g=>g[0]===f.genre)?.[q.media==='movie'?1:2]);
    if(f.language||f.genre==='Anime')args.with_original_language=f.language||'ja';
    if(f.country)args.with_origin_country=f.country;
    if(f.offer){args.watch_region=detailRegion();args.with_watch_monetization_types=f.offer;}
    if(f.length){args['with_runtime.gte']=f.length==='short'?1:f.length==='medium'?90:120;if(f.length!=='long')args['with_runtime.lte']=f.length==='short'?89:119;}
    const ids=k=>q.shared.filter(e=>e.kind===k).map(e=>e.id).join(',');
    if(ids('company'))args.with_companies=ids('company');
    if(ids('person')&&q.media==='movie')args.with_people=ids('person');
    return {args,all:!sorts[f.sort]||!!f.status||!!(ids('person')&&q.media==='tv')};
  }
  async function iqFetch(q,want=1,jump=false,force=false){
    const ticket=++q.ticket,active=()=>iqActive(q)&&ticket===q.ticket;
    const progress=label=>{q.busy=label;if(state.page==='search')renderSearchResults();};
    const get=(action,args)=>basherApi(action,{media:q.media,...args},force);
    const profile=(e,page=1,extra={})=>get('profile',{id:e.id,kind:e.kind,page,...extra});
    const group=q.group,studio=iqIsStudio(q),remote=iqRemoteArgs(q),isEntity=!q.entity&&group!=='titles';
    const local=q.entity?!studio||remote.all:!isEntity&&(q.searchGenres.length>0||Object.entries(iqDefaults(q)).some(([k,v])=>q.f[k]!==v));
    const page=local?1:want;
    const loadPage=async n=>{
      if(q.entity)return profile(q.entity,n,studio?{...remote.args,...(n>1&&q.info?{titlesOnly:true}:{})}:{});
      if(n===1)return q.groups[group]||{results:[]};
      if(q.fallback)return cachedTMDB('/search/'+q.media,{include_adult:false,query:q.query,page:n},force);
      return (await get('universal',{query:q.query,kind:group,page:n}))[group];
    };
    q.error='';q.warning='';progress(q.entity?'Loading credits…':'Finding matches…');
    try{
      const first=await loadPage(page);
      if(!active())return;
      if(!Array.isArray(first?.results))throw Error('Could not load this page.');
      if(first.profile){
        if(Number(first.profile.id)!==Number(q.entity.id))throw Error('This profile could not be verified.');
        q.info={...q.entity,...first.profile};
        if(!q.recorded){q.recorded=true;rememberProfile(q.info,q.media);}
      }
      const pages=iqPages(first),raw=first.results.slice();
      if(first.total_pages>500)q.warning='The source offers up to 500 pages. Narrow your search for more precise results.';
      const limit=Math.min(pages,q.limit||10);
      if(local&&limit>1){
        for(let n=2;n<=limit;n+=2){
          progress('Checking pages '+n+' of '+limit+'…');
          const next=await Promise.all([n,n+1].filter(i=>i<=limit).map(loadPage));
          if(!active())return;
          for(const batch of next)raw.push(...batch.results);
        }
      }
      let rows=iqRows(isEntity?[]:raw,q.media);
      if(iqIsPerson(q)&&q.media==='movie'&&limit===pages){
        q.movieIds=creditIds(rows.map(r=>r.t));
        const refs=journal('following'),follow=refs.find(r=>r.kind==='person'&&r.media==='movie'&&r.id===Number(q.entity.id));
        if(follow&&!equal(follow.movieIds,q.movieIds)){
          follow.movieIds=q.movieIds;write(journalKey('following'),refs);inkIndex=null;
        }
      }
      for(const e of q.shared.filter(e=>e.kind==='person'&&(!studio||q.media==='tv'))){
        const data=await profile(e);
        if(!active())return;
        const ids=new Set(data.results.map(t=>Number(t.id)));
        rows=rows.filter(r=>ids.has(r.t.tmdbId));
      }
      const companies=q.shared.filter(e=>e.kind==='company'&&!studio);
      const usesRuntime=q.f.length||['shortest','longest'].includes(q.f.sort);
      if(!isEntity&&(studio?['shortest','longest'].includes(q.f.sort):companies.length||usesRuntime||q.f.offer||q.f.country)){
        const needed=rows.filter(r=>companies.length||q.f.offer||q.f.country&&!r.t.countries.length||usesRuntime&&!r.t.runtime);
        let missing=0;
        for(let i=0;i<needed.length;i+=5){
          if(i%20===0)progress('Checking details · '+i+' of '+needed.length+'…');
          const batch=needed.slice(i,i+5);
          const result=await get('facets',{ids:batch.map(r=>r.t.tmdbId),region:detailRegion()});
          if(!active())return;
          for(const r of batch){
            r.facets=result.results.find(v=>Number(v.id)===r.t.tmdbId);
            if(!r.facets)missing++;
          }
        }
        if(missing)q.warning=missing+' titles have missing details and may be hidden by filters.';
        if(companies.length)rows=rows.filter(r=>companies.every(c=>r.facets?.companies?.includes(+c.id)));
      }
      q.scanned=local&&limit<pages?limit:0;
      q.local=local;q.page=want;q.pages=pages;q.total=Number(first.total_results)||raw.length;
      q.entities=isEntity?raw.filter(iqValid):null;q.rows=rows;
      if(iqIsPerson(q))iqEnsureRoles(q);
      if(!q.entity){state.search.items=rows.map(r=>r.t);state.search.page=want;}
      q.ready=true;
    }catch(e){
      if(!active())return;
      q.error=safeError(e);
    }
    if(!active())return;
    progress('');
    if(jump&&state.page==='search'&&!$('modal').open)window.scrollTo(0,0);
  }
  function iqPage(q,n){
    if(!q.local)return iqFetch(q,n,true);
    q.page=n;renderSearchResults();window.scrollTo(0,0);
  }
  function iqApply(q,f){
    q.f=f;q.page=1;q.limit=0;
    if(q.entity&&!iqIsStudio(q)&&!q.busy&&!q.error&&!f.offer&&!f.country&&!f.length&&!['shortest','longest'].includes(f.sort)){
      renderSearchResults();return;
    }
    return iqFetch(q);
  }
  function iqPager(q,pages){
    if(pages<2)return null;
    return resultPages({id:'credits',label:'Results pages',page:q.page,total:pages,
      next:q.page<pages,go:n=>{if(iqActive(q))return iqPage(q,n)}});
  }
  function iqOptions(q){
    const genre=genres.filter(g=>g[q.media==='movie'?1:2]).map(g=>[g[0],g[0]]);
    const opts=(list,fn=v=>v)=>stringList(list).map(v=>[v,fn(v)]).sort((a,b)=>a[1].localeCompare(b[1]));
    const years=Array.from({length:new Date().getFullYear()+7-1870},(_,i)=>String(new Date().getFullYear()+6-i));
    const locale=iqIsStudio(q);
    const codes=type=>{
      const known=type==='language'?'en fr es de it ja ko zh pt hi ru ar nl sv tr ta te da pl fa th he no vi fi bn uk id ml hu el cs ro':'US GB DE ES FR IT CA AU JP IN CN KR NZ MX NO BR SE RU DK AR IR HK TW PH PL ID AT FI CH NL ZA BE TR';
      return locale?known.split(' '):type==='language'?q.rows.map(r=>r.t.language):q.rows.flatMap(r=>r.facets?.origin_country||r.t.countries);
    };
    const all={
      sort:['Sort by',[...(!q.entity?[['match','Relevance']]:[]),...(!iqIsStudio(q)?[['top','Top picks']]:[]),['high','Highest rated'],['low','Lowest rated'],['popular','Most popular'],['rare','Least popular'],['newest','Newest'],['oldest',iqIsCollection(q)?'Release order':'Oldest'],...(iqHasOrder(q)?[['story','Story order']]:[]),['title','Alphabetical'],['longest','Longest'],['shortest','Shortest'],['mine','My rating'],['gems','Hidden gems']]],
      decade:['Decade',searchDecadeOptions().reverse().sort(([a],[b])=>a==='all'?-1:b==='all'?1:0)],
      rating:['Minimum TMDB rating',[['0','Any rating'],...[9,8,7,6,5,4,3,2,1].map(v=>[String(v),v*10+'% or higher'])]],
      genre:['Genre',[['','All genres'],...genre]],
      status:['Archive',[['','Watch status'],['unseen','Unwatched'],['watched','Watched'],['watching','Watching'],['watchlist','Watchlist'],['outside','Outside Archive'],['saved','In Archive']]],
      year:['Release year',[['','All years'],...years.map(y=>[y,y])]],
      length:[q.media==='tv'?'Episode runtime':'Runtime',[['','Any runtime'],['short','Under 90 min'],['medium','90–119 min'],['long','120 min or more']]],
      country:['Origin',[['','All countries'],...opts(codes('country'),countryName)]],
      language:['Original language',[['','All languages'],...opts(codes('language'),languageName)]],
      offer:['Availability · '+detailRegion(),[['','All offers'],['flatrate','Subscription'],['ads','With ads'],['free','Free'],['rent','Rent'],['buy','Buy']]]
    };
    if(q.role==='Acting')all.billing=['Role · estimated by billing',[['','All roles'],['lead','Lead · first three billed'],['support','Supporting · later billing']]];
    if(q.media==='movie'&&iqIsPerson(q))all.award=['Academy Awards',[['','All credits'],['winner','Oscar winners'],['nominee','Oscar nominees']]];
    return all;
  }
  // All choice lists expand in the document flow. Fields include their own label,
  // rows expand under their controls, and a filter bar shares one panel below it.
  let iqOpenChoice=null;
  function iqDismissChoice(restore=false){
    if(!iqOpenChoice)return;
    const {trigger,panel}=iqOpenChoice;
    iqOpenChoice=null;
    trigger.setAttribute('aria-expanded','false');
    trigger.removeAttribute('aria-controls');
    panel.remove();
    if(restore&&trigger.isConnected)trigger.focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    if(iqOpenChoice&&!iqOpenChoice.panel.contains(e.target)&&!iqOpenChoice.trigger.contains(e.target))iqDismissChoice();
  },true);
  document.addEventListener('keydown',e=>{
    if(!iqOpenChoice)return;
    if(!iqOpenChoice.panel.isConnected){iqDismissChoice();return;}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();iqDismissChoice(true);}
    if(e.key==='Tab')iqDismissChoice(true);
  },true);
  $('modal').addEventListener('close',()=>{if(iqOpenChoice?.trigger.closest('#modal'))iqDismissChoice();});
  function iqPicker(key,[label,options],initial,onSelect,layout=onSelect?'bar':'field',openDialog=null){
    const compact=layout!=='field',caption=el('span',{class:'iq-caption'});
    const trigger=el('button',{type:'button',class:'iq-pick iq-'+key+(layout==='row'?' iq-inline':''),'aria-haspopup':openDialog?'dialog':'listbox','aria-expanded':'false',
      'data-focus-key':(compact?'iq-':'iq-field-')+key,onclick:()=>iqOpenChoice?.trigger===trigger?iqDismissChoice(true):open(),
      onkeydown:e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open();}}
    },compact?null:el('span',{class:'iq-label'},label),caption,el('i',{'aria-hidden':'true'}));
    trigger.setChoice=value=>{
      const choice=options.find(([v])=>String(v)===String(value))||options[0];
      trigger.value=String(choice[0]);
      if(key==='search-decade'&&compact)trigger.classList.toggle('ty-active-filter',trigger.value!=='all');
      trigger.setAttribute('aria-label',label+', '+choice[1]);
      caption.textContent=compact&&key==='rating'?(trigger.value==='0'?'Rating':trigger.value*10+'%+'):
        compact&&key==='decade'&&trigger.value==='all'?'Decade':choice[1];
    };
    trigger.setChoice(initial);
    function open(){
      iqDismissChoice();
      if(openDialog)return openDialog();
      trigger.classList.remove('iq-settling');
      const panel=el('div',{class:'iq-choices',role:'listbox','aria-label':label,id:'iq-open-options'});
      let at=options.findIndex(([v])=>String(v)===trigger.value),prefix='',typed=0;
      const items=options.map(([v,name],idx)=>el('button',{
        type:'button',role:'option',class:'iq-choice','aria-selected':String(idx===at),tabindex:idx===at?0:-1,
        'data-value':v,onclick:()=>{
          const changed=String(v)!==trigger.value;
          trigger.setChoice(v);iqDismissChoice(true);
          if(changed||(key==='recommendation'&&!trigger.value))onSelect?.(trigger.value);
          // A filter can immediately rebuild the results and its collapsed trigger.
          if(changed&&compact&&!trigger.isConnected){
            $('main').querySelector('[data-focus-key="iq-'+key+'"]')?.classList.add('iq-settling');
          }
        }
      },el('span',{},name),idx===at?el('span',{class:'iq-tick','aria-hidden':'true'},'✓'):null));
      function focus(idx){
        items[at].tabIndex=-1;
        at=Math.max(0,Math.min(items.length-1,idx));
        const item=items[at];item.tabIndex=0;item.focus({preventScroll:true});
        if(item.offsetTop<panel.scrollTop)panel.scrollTop=item.offsetTop;
        else if(item.offsetTop+item.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=item.offsetTop+item.offsetHeight-panel.clientHeight;
      }
      panel.addEventListener('keydown',e=>{
        const cols=items.filter(item=>item.offsetTop===items[0].offsetTop).length;
        const idx={ArrowDown:at+cols,ArrowUp:at-cols,ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:items.length-1}[e.key];
        if(typeof idx==='number'){e.preventDefault();focus(idx);}
        else if(e.key.length===1&&e.key!==' '&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
          e.preventDefault();
          prefix=(Date.now()-typed<700?prefix:'')+e.key.toLowerCase();typed=Date.now();
          const match=options.findIndex(([,text])=>String(text).toLowerCase().startsWith(prefix));
          if(match>=0)focus(match);
        }
      });
      panel.append(...items);
      iqOpenChoice={trigger,panel};
      trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',panel.id);
      if(layout==='row')trigger.parentElement.append(panel);
      else (layout==='bar'?trigger.parentElement:trigger).after(panel);
      focus(at);
      panel.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    return trigger;
  }
  function iqAdvanced(q,trigger){
    const form=el('form',{class:'basher-filter-form'}),fields=el('div',{class:'basher-sheet-fields iq-fields'}),inputs={};
    // Keep the user's latest choice when the two date filters conflict.
    const syncDates=key=>{
      const {year,decade}=inputs;
      if(!year.value||decade.value==='all'||Math.floor(+year.value/10)*10===+decade.value)return;
      if(key==='year')decade.setChoice('all');
      else year.setChoice('');
    };
    const multi=!q.entity;
    const draft=new Set([...(q.searchGenres||[]),...(multi&&q.f.genre?[q.f.genre]:[])]);
    const genreLabel=el('span',{});
    const updateGenres=()=>{genreLabel.textContent='Genres'+(draft.size>1?' · Match all '+draft.size:draft.size?' · 1 selected':'');};
    const chips=multi?genres.filter(g=>g[q.media==='movie'?1:2]).map(([name])=>el('button',{
      type:'button',class:'basher-sheet-chip','aria-pressed':String(draft.has(name)),onclick:e=>{
        draft.has(name)?draft.delete(name):draft.add(name);
        e.currentTarget.setAttribute('aria-pressed',String(draft.has(name)));updateGenres();
      }},name)):[];
    const genreDisclosure=multi?launchDisclosure('iq-genres',genreLabel,el('div',{class:'basher-sheet-genres',role:'group','aria-label':'Genres'},chips),{local:new Set()}):null;
    if(multi){form.classList.add('launch-combined-filter');updateGenres();}
    for(const [key,opts] of Object.entries(iqOptions(q))){
      if(multi&&key==='genre')continue;
      const onChange=key==='year'||key==='decade'?()=>syncDates(key):null;
      inputs[key]=iqPicker(key,opts,q.f[key],onChange,'field');fields.append(inputs[key]);
      if(key==='sort'&&genreDisclosure)fields.append(genreDisclosure);
    }
    form.style.setProperty("--iq-count",Object.keys(inputs).length);
    const clear=iqButton('Clear',()=>{const f=iqDefaults(q);for(const k of Object.keys(inputs))inputs[k].setChoice(f[k]);
      draft.clear();chips.forEach(b=>b.setAttribute('aria-pressed','false'));updateGenres();},{class:'button quiet'});
    form.append(fields,el('div',{class:'basher-sheet-actions'},clear,el('button',{type:'submit',class:'button primary'},'Apply filters')));
    form.addEventListener('submit',e=>{
      e.preventDefault();const f=iqDefaults(q);
      for(const k of Object.keys(inputs))f[k]=inputs[k].value;
      closeModal();trigger?.focus({preventScroll:true});if(!iqActive(q))return;
      if(multi){q.searchGenres=[...draft];state.genres=new Set(draft);state.searchDecade=f.decade;renderSearchFilters();}
      void iqApply(q,f);
    });
    openFilterSheet('Filters & sorting',form);
  }
  function iqFilters(q){
    const opts=iqOptions(q),defaults=iqDefaults(q);
    const active=Object.keys(defaults).filter(k=>q.f[k]!==defaults[k]);
    const controls=el('div',{class:'iq-controls'});
    for(const k of ['sort']){
      controls.append(iqPicker(k,opts[k],q.f[k],value=>void iqApply(q,{...q.f,[k]:value})));
    }
    const trigger=iqButton([tycheIcon('filters'),el('span',{},'Filters'),active.length?el('small',{},active.length):null],()=>iqAdvanced(q,trigger),{class:'iq-filter','aria-label':'Filters and sorting','data-focus-key':'iq-advanced'});
    // Person/studio/collection pages have no search field, so they retain
    // their own contextual filter button. Title results use the search bar.
    if(q.entity)controls.append(trigger);
    else if(active.length)controls.append(el('span',{class:'fine launch-filter-status'},active.length+' active filter'+(active.length===1?'':'s')));
    return el('div',{class:'iq-picker-bar launch-iq-picker-bar'},controls);
  }

  function iqArt(entity){
    const art=el('span',{class:'iq-art iq-'+entity.kind},tycheIcon(entity.kind==='person'?'imperator':entity.kind==='company'?'community':'clapper'));
    const path=validArtPath(entity.image||entity.profile_path||entity.poster_path||entity.logo_path);
    if(path){
      const img=el('img',{alt:'',loading:'lazy',decoding:'async',onerror:()=>img.remove()});
      img.src='https://image.tmdb.org/t/p/'+(entity.kind==='person'?'w185':'w342')+path;
      art.append(img);
    }
    return art;
  }
  function iqEntityCard(e,action){
    const known=stringList((e.known_for||[]).map(t=>t?.title||t?.name)).slice(0,3);
    const subtitle=stringList([iqKinds[e.kind],e.known_for_department,countryName(str(e.origin_country))]).join(' · ');
    return iqButton([iqArt(e),el('span',{class:'iq-entity-body'},el('strong',{},e.kind==='person'?personInk(e.name,e.id):e.name),el('span',{},subtitle),known.length?el('small',{},known.join(' · ')):null),el('span',{'aria-hidden':'true'},'›')],action,{class:'iq-entity','data-focus-key':e.kind+':'+e.id});
  }
  function iqSharedPicker(q){
    let request=0;
    const field=el('input',{type:'search','aria-label':'Search for people or studios',placeholder:'Find a person or studio…',required:true,maxlength:150});
    const host=el('div',{class:'iq-candidates','aria-live':'polite'});
    field.addEventListener('input',()=>{request++;host.replaceChildren();});
    const active=e=>iqSame(e,q.entity)||q.shared.some(c=>iqSame(c,e));
    async function search(n){
      const token=++request,query=field.value.trim();
      if(!query)return;
      host.replaceChildren(loading('Finding people and studios…'));
      try{
        const responses=await Promise.all(['people','companies'].map(async kind=>(await basherApi('universal',{query,kind,media:q.media,page:n}))[kind]));
        if(token!==request||!iqActive(q)||!field.isConnected)return;
        const candidates=responses.flatMap(r=>r?.results||[]).filter(e=>iqValid(e)&&!active(e));
        const total=Math.max(...responses.map(iqPages));
        const choose=e=>{
          if(!iqActive(q)||active(e))return;
          closeModal();q.shared.push(e);return iqFetch(q);
        };
        host.replaceChildren(...(candidates.length?candidates.map(e=>iqEntityCard(e,()=>choose(e))):[notice('No other matches here. Try a different name.')]));
        if(total>1)host.append(el('div',{class:'iq-pager'},iqButton('Previous',()=>search(n-1),{disabled:n<=1}),n+' / '+total,iqButton('Next',()=>search(n+1),{disabled:n>=total})));
      }catch(e){if(request===token&&host.isConnected)host.replaceChildren(notice(safeError(e),'error'));}
    }
    const form=el('form',{class:'iq-find',onsubmit:e=>{e.preventDefault();void search(1);}},field,el('button',{type:'submit',class:'primary'},'Find'));
    openQuickModal('Shared credits',form,host);field.focus();
  }
  function iqAbout(q){
    const e=q.info||q.entity;
    const fields=[['Born',e.birthday],['Birthplace',e.place_of_birth],['Died',e.deathday],['Headquarters',e.headquarters],['Origin',countryName(str(e.origin_country))],['Founded',e.founded||e.founding_date],['Parent studio',e.parent_company?.name]];
    const text=e.biography||e.description||e.overview;
    openQuickModal(e.name,el('div',{class:'iq-about'},personFavorites(e,q.media),fields.filter(x=>x[1]).map(([label,value])=>el('p',{},el('strong',{},label+' · '),value)),el('p',{},text||'No biography or background is listed for this profile.')));
  }
  function iqMode(q){
    if(!q.entity)return viewMode('search');
    if(q.mode)return q.mode;
    return matchMedia('(max-width: 700px)').matches||isLean()?'list':viewMode('search');
  }
  function creditViews(q){
    const views=viewControl('search');
    views.setAttribute('aria-label','Credits view mode');
    for(const btn of views.children){
      btn.removeAttribute('data-action');
      const mode=btn.dataset.value;
      btn.dataset.focusKey='credit-view:'+mode;
      btn.setAttribute('aria-pressed',String(iqMode(q)===mode));
      btn.addEventListener('click',()=>{q.mode=mode;renderSearchResults();});
    }
    return views;
  }
  function iqHeader(q){
    const info=q.info||q.entity,prev=iqTrail.at(-1);
    const label=prev?.detail?'Back to title':prev?.profile?'Back to profile':prev?.page==='library'?'Archive':prev?.page==='profile'?'Persona':state.search.iq?'Search results':'Inquire';
    const top=el('div',{class:'iq-top'},iqButton('‹ '+label,iqBack,{class:'primary'}));
    const jobs={Editing:'Editor',Sound:'Sound',Casting:'Casting',Makeup:'Makeup',Costume:'Costume',Design:'Production design',Effects:'Visual effects',Acting:'Actor',Directing:'Director',Writing:'Writer',Producing:'Producer',Cinematography:'Cinematographer',Music:'Composer'};
    const credits=stringList([info.known_for_department,...q.roles]).map(r=>jobs[r]).filter(Boolean).slice(0,3);
    const subtitle=iqIsPerson(q)?credits.join(' · ')||str(info.known_for_department)||'Person':iqIsCollection(q)?'Film collection':stringList(['Studio',countryName(str(info.origin_country))]).join(' · ');
    const awards=iqIsPerson(q)?ledgerAwards(info.id,info.name):null;
    const infoButton=iqButton([iqArt(info),el('span',{class:'iq-info-text'},el('strong',{},iqIsPerson(q)?personInk(info.name,info.id,q.media,q):info.name),el('span',{},subtitle),awards?.nominations?el('small',{class:'iq-wins'},awards.wins+' Oscar win'+(awards.wins===1?'':'s')+' · '+awards.nominations+' nomination'+(awards.nominations===1?'':'s')):null)],()=>iqAbout(q),{class:'iq-info','aria-label':'About '+info.name});
    const roleChoices=iqIsPerson(q)&&q.ready?[...new Set(['All',...q.roles,q.role])]:[];
    const roleButtons=roleChoices.length>1?roleChoices.map(role=>iqButton(role,()=>{
      q.role=role;q.f.billing='';q.f.award='';iqPage(q,1);
    },{'aria-label':role==='All'?'All credits':role,'aria-pressed':String(role===q.role),'data-focus-key':'role:'+role})):null;
    const links=el('div',{class:'iq-links'},iqButton('About',()=>iqAbout(q)),followButton(info,q.media),q.shared.length<4?iqButton('Shared credits',()=>iqSharedPicker(q)):null);
    const current=el('div',{class:'iq-shared'},q.shared.map(e=>iqButton(e.name+' ×',()=>{
      q.shared=q.shared.filter(v=>!iqSame(e,v));return iqFetch(q);
    },{class:'primary','aria-label':'Remove '+e.name})));
    return el('div',{class:'iq-head'},top,infoButton,links,roleButtons?el('div',{class:'iq-roles'},roleButtons):null,q.shared.length?current:null);
  }
  function iqTrophy(win){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 20 20');
    p.setAttribute('d','M4.5 2H15.5V6Q15.5 13 10 13Q4.5 13 4.5 6ZM4 4H1Q1 9 5.5 9.5M16 4H19Q19 9 14.5 9.5M10 13V17M5.5 18H14.5');
    p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.5');p.setAttribute('fill',win?'currentColor':'none');svg.append(p);return svg;
  }
  function iqTitleCard(q,r,mode){
    const {t,saved,roleText,award}=r,win=award==='winner';
    if(!state.runtimeCache.get(t.key)?.detailsLoaded)state.runtimeCache.set(t.key,t);
    const runtime=duration(r.facets?.runtime||saved?.runtime||state.runtimeCache.get(t.key)?.runtime||t.runtime);
    const scoreLine=[r.votes?'TMDB '+formatRating(r.rating):'',saved?.rating!=null?'You '+formatRating(saved.rating):''].filter(Boolean).join(' · ');
    const body=el('span',{class:'iq-copy'},el('strong',{},t.title),el('span',{class:'iq-credit'},[t.year,roleText,runtime].filter(Boolean).join(' · ')),
      award?el('span',{class:'iq-award'+(win?' iq-wins':'')},iqTrophy(win),win?'Oscar winner':'Oscar nominee'):null,
      scoreLine?el('small',{class:'iq-extra'},scoreLine):null);
    const open=iqButton([mode==='dots'?null:poster(t,true),body],()=>openDetails(t.key),{class:'iq-item','data-focus-key':'film:'+t.key});
    const more=quickButton(t),focusKey='iq-add:'+t.key;
    // After a save, restore keyboard focus to the same title's archive menu.
    if(saved)more.dataset.focusKey=focusKey;
    const action=saved
      ?el('span',{class:'iq-watch iq-saved'},'✓ '+(saved.status==='watchlist'&&isNewAddition(saved)?'Added':statuses[saved.status]))
      :iqButton('Add to watchlist',()=>{
        if(action.isConnected&&iqActive(q)&&!findItem(t.key))addResult(t.key);
      },{class:'iq-watch primary','aria-label':'Add '+t.title+' to watchlist','data-focus-key':focusKey});
    return el('article',{class:'iq-title'},open,action,more);
  }
  function iqGroupBar(q){
    const keys=Object.keys(q.groups);
    if(keys.length<2)return null;
    return el('div',{class:'iq-groups'},keys.map(k=>iqButton([iqGroups[k],el('small',{},q.groups[k].total_results||q.groups[k].results.length)],()=>{
      if(q.group===k)return;
      q.group=k;q.ready=false;q.rows=[];q.entities=null;return iqFetch(q,1);
    },{'aria-pressed':String(q.group===k),'data-focus-key':'category:'+k})));
  }
  function iqBody(q){
    const nodes=[];
    if(q.entity)nodes.push(iqHeader(q));
    else nodes.push(iqGroupBar(q));
    if(q.missing)nodes.push(notice('Some categories could not load.', '',iqButton('Retry',iqRefresh)));
    if(q.ready&&!q.entities){
      nodes.push(iqFilters(q));
      if(q.searchGenres?.length)nodes.push(el('div',{class:'iq-shared'},q.searchGenres.map(g=>iqButton(g+' ×',()=>{
        q.searchGenres=q.searchGenres.filter(v=>v!==g);state.genres.delete(g);renderSearchFilters();return iqFetch(q);
      },{'aria-label':'Remove '+g}))));
    }
    if(q.busy){
      nodes.push(loading(q.busy));
      if(q.ready||q.busy.startsWith('Checking'))nodes.push(el('div',{class:'iq-pager'},iqButton('Cancel',()=>{
        q.ticket++;q.busy='';q.error='Search cancelled.';renderSearchResults();
      })));
      return nodes;
    }
    if(q.error){
      nodes.push(notice(q.error,'error',iqButton('Retry',()=>q.ready?iqFetch(q,q.page,false,true):iqRefresh())));
      return nodes;
    }
    if(q.warning)nodes.push(notice(q.warning));
    if(q.scanned)nodes.push(notice('Checked '+q.scanned+' of '+q.pages+' pages. Tap Check more to keep looking.', '',iqButton('Check more',()=>{
      q.limit=q.scanned+10;return iqFetch(q,q.page);
    })));
    const list=q.entities||iqSorted(q);
    const pages=q.local?Math.max(1,Math.ceil(list.length/iqPageSize)):q.pages;
    q.page=Math.min(q.page,pages||1);
    const count=q.local?list.length:q.total;
    const visible=q.local?list.slice((q.page-1)*iqPageSize,q.page*iqPageSize):list;
    const scope=q.local&&q.entity&&!q.scanned?q.rows.filter(r=>iqMatchesRole(q,r)):[];
    const watched=scope.length?scope.reduce((n,r)=>n+Number(findItem(r.t.key)?.status==='watched'),0):0;
    const progress=scope.length?iqButton(watched+' of '+scope.length+' watched · '+Math.round(100*watched/scope.length)+'%',()=>iqApply(q,{...q.f,status:q.f.status==='unseen'?'':'unseen'}),{'aria-pressed':String(q.f.status==='unseen'),'data-focus-key':'credit-progress',title:'Show only unwatched titles or return to all titles'}):null;
    const pageText=pages>1?' · Page '+q.page+' of '+pages:'';
    const caption=q.entities?'match'+(count===1?'':'es'):(q.media==='movie'?'movie':'TV show')+(count===1?'':'s');
    if(progress)nodes.push(el('div',{class:'iq-progress'},progress));
    const views=q.entities?null:q.entity?creditViews(q):viewControl('search');
    nodes.push(resultTools(views,el('span',{},count+' '+caption+pageText),
      refreshResults('results',()=>void perform(iqRefresh)),'iq-summary'));
    if(!visible.length){
      const reset=q.entities||!q.entity&&!Object.keys(q.groups).length?null:iqButton('Reset filters',()=>{
        if(!q.entity){q.searchGenres=[];state.genres.clear();state.searchDecade='all';renderSearchFilters();}
        return iqApply(q,iqDefaults(q));
      });
      if(iqIsPerson(q)||iqIsStudio(q)){
        const movies=q.media==='movie',other=movies?'TV Shows':'Movies';
        const filters=Object.entries(iqDefaults(q)).some(([k,v])=>k!=='sort'&&q.f[k]!==v);
        const noRole=iqIsPerson(q)&&q.role!=='All'&&!scope.length;
        const all=noRole&&q.rows.length?iqButton('All credits',()=>{
          q.role='All';q.f.billing='';q.f.award='';return iqPage(q,1);
        }):null;
        const change=iqButton('View '+other,()=>switchMedia(movies?'tv':'movie'),{class:'primary'});
        nodes.push(empty('No '+(movies?'movies':'TV shows')+(noRole?' in '+q.role:''),
          filters?'Tap Reset filters to see all matching credits.':q.shared.length?'Remove a person or studio to broaden the results.':'No credits listed here. Try '+other+'.',
          el('div',{class:'iq-shared'},all,filters?reset:null,change)));
      }else nodes.push(empty('No matches',reset?'Tap Reset filters to broaden the results.':'Check the spelling or try a shorter search.',reset));
    }
    else if(q.entities)nodes.push(el('div',{class:'iq-entities'},visible.map(e=>iqEntityCard(e,()=>openLedgerProfile(e,q.media)))));
    else {
      const mode=iqMode(q);
      nodes.push(el('div',{class:'iq-titles iq-'+mode},visible.map(r=>iqTitleCard(q,r,mode))));
    }
    nodes.push(iqPager(q,pages));
    return nodes;
  }
  function iqRender(){
    const section=$('search');
    if(iqCurrent&&state.media!==iqCurrent.media){
      const {entity,role,mode,shared,f}=iqCurrent;
      // Stay with the same person, role or studio. A new catalogue starts
      // on page one, without film-only filters such as the Academy Awards.
      if(iqIsCollection(iqCurrent)){iqTrail.length=0;iqCurrent=null;}
      else {
        const prev=iqTrail.at(-1);
        if(prev?.page==='search'&&!prev.profile&&!prev.detail)prev.media=state.media;
        iqCurrent=iqNew({entity,role,mode,shared:[...shared],busy:'Loading credits…'});
        iqCurrent.f.sort=f.sort;
      }
      const q=iqCurrent;
      if(q)queueMicrotask(()=>{if(iqActive(q))void iqFetch(q);});
    }
    const q=iqCurrent||state.search.iq;
    section.classList.toggle('iq-profile',!!iqCurrent);
    section.classList.toggle('iq-directory',!!q?.entities);
    section.classList.toggle('iq-results',!!state.search.iq);
    if(iqCurrent){
      if(!$('iq-screen'))section.append(el('section',{id:'iq-screen','aria-live':'polite'}));
      set('iq-screen',iqBody(q));
      return true;
    }
    $('iq-screen')?.remove();
    if(!q)return false;
    $('search-results-section').hidden=false;
    $('result-count').textContent='';
    set('search-results',iqBody(q));
    return true;
  }


  function honorInquire(media){
    iqReset();state.query='';$('query').value='';syncClearQuery();
    state.genres.clear();state.searchDecade='all';state.searchTab='recommended';recSeed='';
    state.search={status:'idle',items:[]};state.searchNeedsRefresh=false;
    switchMedia(media);
    const refresh=state.discoveryStarted;
    navigate('search');window.scrollTo(0,0);
    if(refresh)void getRecommended(1,true);
  }
  const forumUI=FilmForum.mount({
    askEndpoint,publicApiKey,state,el,showModal,closeModal,toast,confirmAction,navigate,authModal,loading,findItem,authCall,accountToken,
    ready:()=>shareReady&&!transition&&!$('shell').hidden,
    inquire:honorInquire,
    awards:me=>honorUI.forumAwards(me),
    isLean,sharedMedal:pick=>honorUI.sharedMedal(pick),
    ownPortrait:async()=>{
      const slot=avatarSlot();
      await ensureAvatar(slot.status==='error');
      return avatarCurrent(slot)&&slot.status==='ready'?slot.url:undefined;
    },
    film:async(id,add,type='movie')=>{
      const key=titleKey(type,id),generation=state.generation;
      if(!findItem(key)&&!state.runtimeCache.has(key)){
        const raw=await basherApi('entry',{media:type,id});
        if(generation!==state.generation)return;
        const title=normalizeTitle(raw,type);
        if(!title||title.key!==key||!isTitleDetail(raw,title))throw Error('Film details unavailable.');
        state.runtimeCache.set(key,title);
      }
      if(add){
        if(transition||state.cloudVersion===null)throw Error('Finish syncing your library first.');
        if(!findItem(key))addResult(key);
        if(!findItem(key))throw Error('Could not add this film.');
      }else await openDetails(key);
    }
  });
  forumUI.capture();
  const honorUI=FilmHonores.mount({
    forumFilms:forumUI.films,forumRecommendations:forumUI.recommendations,
    state,el,showModal,closeModal,commit,toast,renderProfile,isLean,openStatTitles,openDetails,titleCountries,ownerIcon:()=>tycheIcon('owner'),
    cloud,cachedTMDB,normalizeResults,normalizeTitle,transition:()=>transition,findItem,addResult,statuses,loading,now,
    canCheckCredits:()=>shareReady&&!$('shell').hidden&&!authPending&&!directoryPending.size&&Date.now()>=cooldown,
    releaseFromCredits,
    creditsFinished:()=>{flushReleases();queueReleases();},
    surprise:()=>honorInquire('movie'),inquire:honorInquire,
    entry:async t=>{
      const data=await basherApi('entry',{media:t.type,id:t.tmdbId});
      if(!isTitleDetail(data,t))throw Error('Could not confirm this title.');
      return data;
    },
    discover:(media,params)=>basherApi('discover',{...params,media}),
    person:async(name,role)=>{
      const data=await basherApi('universal',{query:name,kind:'people',media:'movie',page:1});
      const entity=data.people?.results?.find(r=>r.name?.toLowerCase()===name.toLowerCase());
      if(!entity)return [];
      const profile=await basherApi('profile',{media:'movie',kind:'person',id:entity.id});
      return normalizeResults((profile.results||[]).filter(row=>row.roles?.some(r=>iqRole(r)===role)),'movie');
    }
  });
  function honorBook(){return honorUI.book();}
  try{brandTyche();tycheMotion()}catch(err){console.warn('Tyche decorations unavailable',err)}
  installTapDismiss();
  try{installPullRefresh()}catch(err){console.warn('Pull refresh unavailable',err)}
  $('modal').addEventListener('close',deliverQuickShare);
  void perform(bootstrap).then(()=>{shareReady=true;forumUI.visit(state.page==='community');deliverQuickShare();honorUI.schedule();queueReleases();});
})();
