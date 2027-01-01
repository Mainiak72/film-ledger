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
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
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
      directors:stringList(directors),actors:stringList(actors),studios:stringList(studios),countries:stringList(rawCountries),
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
      const status=rating!==null?'watched':valid(item.status,Object.keys(statuses),'watchlist');
      items.set(title.key,{...title,status,watching:valid(item.watching,['next','now'],'next'),
        rating,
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
    return {version:2,items:[...items.values()],folders:[...new Map(folders.map(f=>[f.id,f])).values()],ranks};
  }
  const emptySnapshot=()=>cleanSnapshot(null);
  const state = {
    prefs:cleanPrefs(read(KEYS.prefs,defaults)), explore:cleanSnapshot(read(KEYS.explore,null)), data:emptySnapshot(),
    account:null, base:emptySnapshot(), dirty:false, cloudVersion:null, revision:0, generation:0, syncing:false, cloudStatus:'local', cloudError:'',
    page:'library', tab:'watchlist', watchStage:'next', releaseFilter:'all', ratingFilter:'all', decade:'all', folder:'all', profileTab:'rankings', media:'movie', rankType:'top', rankDecade:null,
    query:'',genres:new Set(),searchDecade:'all',searchRequest:0,search:{status:'idle',items:[]},recommended:{status:'idle',items:[]},seasonal:{status:'idle',items:[]},
    discoveryStarted:false,discoveryRequest:0,runtimeCache:new Map(),chat:[],askBusy:false,askError:'',detailToken:0,detail:null
  };
  state.data=state.explore;
  state.media=state.prefs.media;
  state.searchTab='recommended';
  state.libraryQuery={};
  state.searchNeedsRefresh=false;
  const can=feature=>cloud.entitlements.allows(state.account,feature);
  let syncTimer, toastTimer, authSubscription, transition=false, authPending=false, modalFocus, modalScroll;
  const pageScroll=new Map();
  let dismissMove=null;
  function toast(message) { dismissMove?.(); $('toast').textContent=String(message); $('toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').hidden=true,4200); }
  // Important account notices are independent of short-lived action toasts.
  let accountNoticeInline=null;
  function dismissAccountNotice(){
    $('account-notice').hidden=true;$('account-notice-message').textContent='';
    if(accountNoticeInline){
      accountNoticeInline.replaceChildren();accountNoticeInline.classList.remove('basher-auth-status-sticky');
      accountNoticeInline=null;
    }
  }
  function showAccountNotice(message,inlineStatus=null){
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
    const motion=!reducedMotion()&&container.isConnected&&container.getClientRects?.().length>0;
    const old=motion?selectionMap(container):null;
    const scrolls=new Map();
    const scrollSelector='.tabs,.segmented,.filters,.sort-chips,.view-symbols,.ty-pages,.ty-cinema-tabs';
    const scrollKey=node=>node.id||node.getAttribute('aria-label')||controlSignature(node.querySelector('button'))||node.className;
    for(const node of container.querySelectorAll(scrollSelector))if(node.scrollLeft)scrolls.set(scrollKey(node),node.scrollLeft);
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
    for(const node of container.querySelectorAll(scrollSelector)){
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
  function select(label,action,options,current,extra={}) {
    return el('select',{'aria-label':label,'data-change':action,...extra},options.map(([value,name])=>el('option',{value,selected:String(current)===String(value)},name)));
  }
  function empty(title,description,action) { return el('div',{class:'empty'},el('span',{class:'empty-icon','aria-hidden':'true'},'▧'),el('h3',{},title),el('p',{},description),action); }
  function loading(label) { return el('div',{class:'loading',role:'status'},el('span',{class:'basher-loading-reel','aria-hidden':'true'},tycheIcon('reel')),label); }
  function notice(message,kind='',action) { return el('div',{class:'notice '+kind},el('p',{},message),action); }
  function field(label,node,help) { return el('label',{class:'field'},label,node,help?el('span',{},help):null); }
  function safeError(error) { return error instanceof Error?error.message:String(error||'Something went wrong.'); }
  function showModal(title,...content) {
    $('modal').classList.remove('ty-cinema-modal','basher-filter-sheet','basher-action-modal');
    if(!$('modal').open){modalFocus=document.activeElement;modalScroll={page:state.page,media:state.media,y:window.scrollY||0};}
    $('modal-title').textContent=title; set('modal-body',...content);
    if(!$('modal').open) $('modal').showModal();
  }
  function closeModal() { state.detail=null; state.detailToken++; if($('modal').open) $('modal').close(); }
  $('modal').addEventListener('close',()=>{state.detail=null;state.detailToken++;if(modalFocus?.isConnected) modalFocus.focus({preventScroll:true});if(modalScroll?.page===state.page&&modalScroll.media===state.media)window.scrollTo(0,modalScroll.y);modalScroll=null;});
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
  const compactViewport=window.matchMedia('(max-width: 700px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)');
  function updateResponsiveLayout(){
    const mode=state.prefs.mode;
    document.documentElement.dataset.layout=mode;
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
    $('account-button').textContent=state.account?.username||'Explore';
    const status=$('sync-status');
    let text=state.account?state.cloudStatus==='syncing'?'Syncing…':state.cloudStatus==='error'?'Sync issue':state.cloudStatus==='offline'?'Offline account':state.cloudStatus==='ready'?'Ready to sync':state.cloudStatus==='pending'?'Pending sync':state.cloudStatus==='synced'?'Synced':'Account':navigator.onLine?'On device':'Offline';
    status.textContent=text;status.dataset.state=state.cloudStatus==='error'?'error':state.account&&!['synced','local'].includes(state.cloudStatus)||!navigator.onLine?'warn':'ok';
    status.title=state.cloudError||text;
  }
  function renderShell() {
    const landing=!state.account&&!state.prefs.explored&&!state.explore.items.length;
    $('landing').hidden=!landing;$('shell').hidden=landing;renderHeader();
    if(!landing) renderPage();
  }
  function navigate(page,{focus=true}={}) {
    if(!['library','search','profile','community','settings'].includes(page))return;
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
    document.documentElement.dataset.screen=state.page;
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
  function rememberAccount() {
    if(!state.account)return false;
    const persisted=write(accountKey(state.account.id),{snapshot:state.data,base:state.base,dirty:state.dirty,cloudVersion:state.cloudVersion,account:{...state.account,email:undefined,isOwner:false}});
    if(persisted)write(KEYS.active,{id:state.account.id});
    return persisted;
  }
  function commit({render=true}={}) {
    if(state.account) {
      state.dirty=true;state.revision++;state.cloudStatus=navigator.onLine?(state.cloudVersion===null?'ready':'pending'):'offline';rememberAccount();queueSync();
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
          if(prior&&latest) {
            const patched={...latest};
            for(const property of Object.keys(next)) if(!equal(prior[property],next[property])) patched[property]=next[property];
            if(key==='key'&&(prior.status==='watched'||next.status==='watched'||latest.status==='watched'))patched.status='watched';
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
    return cleanSnapshot({items:mergeEntities(base.items,local.items,remote.items,'key'),folders:mergeEntities(base.folders,local.folders,remote.folders,'id'),ranks});
  }
  const syncRevision=value=>Number.isSafeInteger(value)&&value>0&&value<Number.MAX_SAFE_INTEGER?value:null;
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
    return remote;
  }
  function queueSync() {
    clearTimeout(syncTimer);
    if(state.cloudVersion!==null&&can('cloudSync')&&navigator.onLine&&!transition&&!state.syncing)
      syncTimer=setTimeout(()=>void sync(),500);
  }
  async function sync({force=false,allowInitialize=false}={}) {
    if(!state.account||!can('cloudSync')||!navigator.onLine||state.syncing||transition||(!state.dirty&&!force))return;
    if(state.cloudVersion===null&&!force)return;
    const generation=state.generation, accountId=state.account.id, rev=state.revision, base=clone(state.base), local=clone(state.data), wasDirty=state.dirty;
    clearTimeout(syncTimer);
    state.syncing=true;state.cloudStatus='syncing';state.cloudError='';renderHeader();if(state.page==='settings')renderSettings();
    try {
      let remote,merged,cloudRevision,saved=false;
      // Optimistic concurrency: re-read and reconcile distinct changes on a collision.
      for(let attempt=0;attempt<3;attempt++) {
        const loaded=await cloud.loadLibrary(accountId);
        if(generation!==state.generation)return;
        remote=readSyncSnapshot(loaded);
        cloudRevision=loaded.cloudRevision;
        merged=wasDirty?reconcile(base,local,remote):remote;
        const shouldWrite=cloudRevision===null?allowInitialize:wasDirty;
        if(!shouldWrite)break;
        try {
          if(generation!==state.generation)return;
          cloudRevision=await cloud.saveLibrary(accountId,merged,cloudRevision);
          if(syncRevision(cloudRevision)===null)throw new Error('Cloud save confirmation is invalid. Local changes are retained.');
          saved=true;
          break;
        } catch(error) {
          if(error?.code!=='LEDGER_CONFLICT'||attempt===2)throw error;
        }
      }
      if(generation!==state.generation)return;
      const changed=rev!==state.revision;
      state.data=changed?reconcile(local,state.data,merged):merged;
      state.base=clone(saved?merged:remote);
      state.cloudVersion=cloudRevision;
      state.dirty=changed||(!saved&&wasDirty);
      state.cloudStatus=cloudRevision===null?'ready':state.dirty?'pending':'synced';
      rememberAccount();if(!state.detail&&state.page!=='search')renderPage();
    } catch(error) {
      if(generation!==state.generation)return;
      state.cloudStatus=navigator.onLine?'error':'offline';
      state.cloudError=error?.code==='LEDGER_CONFLICT'?'Another device is saving. Your edits are retained. Try Sync now again.':safeError(error);
      rememberAccount();if(state.page==='settings')renderSettings();
    } finally {
      if(generation===state.generation){state.syncing=false;renderHeader();if(state.page==='settings')renderSettings();if(state.dirty&&state.cloudStatus==='pending')queueSync();}
    }
  }
  function cachedAccount(id) {
    const cache=read(accountKey(id),null);
    if(!isObject(cache)||cache.account?.id!==id)return null;
    return {data:cleanSnapshot(cache.snapshot),base:cleanSnapshot(cache.base),dirty:cache.dirty===true,cloudVersion:syncRevision(cache.cloudVersion)};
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
        map.set(item.key,{...saved,status:saved.status==='watched'||item.status==='watched'?'watched':saved.status,rating:better?item.rating:saved.rating,...(typeof saved.note!=='string'&&typeof item.note==='string'?{note:item.note}:{}),folderIds:[...new Set([...saved.folderIds,...mapped])],updatedAt:now()});
      }
    }
    out.items=[...map.values()];
    for(const [key,ids] of Object.entries(local.ranks))if(!out.ranks[key])out.ranks[key]=ids;
    return cleanSnapshot(out);
  }
  // Save the merged account snapshot before clearing the independent Explore copy.
  // If a device storage write fails, keep both the original data and the user's ability to retry.
  function persistExploreMerge() {
    if(!state.account||state.cloudVersion===null)return false;
    const previous={data:state.data,dirty:state.dirty,revision:state.revision,cloudStatus:state.cloudStatus};
    state.data=mergeExplore(state.data,state.explore);
    state.dirty=true;state.revision++;
    state.cloudStatus=navigator.onLine?'pending':'offline';
    if(!rememberAccount()) {
      Object.assign(state,previous);
      toast('Merge not saved. Your local and account libraries are unchanged.');
      return false;
    }
    const cleared=emptySnapshot();
    const localCleared=write(KEYS.explore,cleared);
    if(localCleared)state.explore=cleared;
    queueSync();renderHeader();renderPage();closeModal();
    toast(localCleared?'Local titles merged. Highest ratings kept.':'Titles merged. The separate local copy was retained because device storage could not be updated.');
    return true;
  }
  function offerMerge() {
    if(!state.account||!can('cloudSync')||state.cloudVersion===null||!state.explore.items.length)return;
    const id=state.account.id;
    showModal('Your on-device library',el('p',{},'You have '+state.explore.items.length+' local title(s). Choose how they should be handled. Cloud data stays separate until you choose.'),
      el('button',{class:'button primary',type:'button',onclick:()=>{
        if(state.account?.id!==id)return;
        persistExploreMerge();
      }},'Merge into account'),
      el('button',{class:'button secondary',type:'button',onclick:()=>{
        if(state.account?.id!==id)return;
        confirmAction('Replace local library?','Your Explore library will be cleared. Your existing account library will remain unchanged.','Clear local library',()=>{
          if(state.account?.id!==id)return;
          const cleared=emptySnapshot();
          if(!write(KEYS.explore,cleared)){toast('Could not clear the local library. Your data is unchanged.');return;}
          state.explore=cleared;closeModal();toast('Using your account library.');renderPage();
        });
      }},'Replace local with cloud'),
      btn('Keep separate for now','close-modal'));
  }
  async function enterAccount(user,{verified=false,offer=true}={}) {
    if(!user?.id)throw new Error('The account session does not contain a user.');
    dismissAccountNotice();resetAvatar();
    dismissMove?.();tycheAdds.clear();recSeed='';state.folder='all';tycheModeChanged();
    transition=true;clearTimeout(syncTimer);stopReleaseJob();state.ratingFilter='all';state.generation++;state.syncing=false;state.revision=0;
    state.account=cloud.entitlements.fromUser(user,verified);
    const cache=cachedAccount(user.id);
    state.data=cache?.data||emptySnapshot();state.base=cache?.base||emptySnapshot();state.dirty=cache?.dirty||false;state.cloudVersion=cache?.cloudVersion??null;
    state.cloudStatus='syncing';state.cloudError='';state.chat=[];state.askError='';state.askBusy=false;state.discoveryStarted=false;
    rememberAccount();closeModal();renderShell();
    try {
      if(!navigator.onLine)throw new Error('No network connection.');
      const loaded=await cloud.loadLibrary(user.id);
      const remote=readSyncSnapshot(loaded);
      state.data=state.dirty?reconcile(state.base,state.data,remote):remote;
      state.base=clone(remote);state.cloudVersion=loaded.cloudRevision;
      state.cloudStatus=state.cloudVersion===null?'ready':state.dirty?'pending':'synced';
      rememberAccount();
      if(state.cloudVersion===null)showAccountNotice(remote.items.length||remote.folders.length?'Recovered '+remote.items.length+' titles and '+remote.folders.length+' folders. Open Modus and press Sync now to initialize cloud storage.':'Your account library is ready. Open Modus and press Sync now to start cloud synchronization.');
    } catch(error) {
      state.cloudStatus=navigator.onLine?'error':'offline';state.cloudError=safeError(error);rememberAccount();
      showAccountNotice(cache?'Using the cached account library. Sync now in Modus to retry.':'Could not load cloud library. Retry Sync now in Modus before editing.');
    } finally {
      transition=false;renderShell();if(state.dirty)queueSync();
      if(state.page==='search')void loadDiscovery();
      // Explore remains separate until the user explicitly chooses to merge it from Modus.
    }
  }
  function exitAccount() {
    dismissAccountNotice();resetAvatar();
    dismissMove?.();tycheAdds.clear();recSeed='';state.folder='all';tycheModeChanged();
    clearTimeout(syncTimer);stopReleaseJob();state.generation++;state.account=null;state.base=emptySnapshot();state.cloudVersion=null;state.dirty=false;state.syncing=false;state.cloudStatus='local';state.cloudError='';
    state.data=state.explore;state.chat=[];state.askBusy=false;state.askError='';state.discoveryStarted=false;removeKey(KEYS.active);
    state.page='library';state.tab='watchlist';state.folder='all';state.decade='all';state.ratingFilter='all';if(location.hash!=='#library')history.replaceState(null,'','#library');closeModal();renderShell();
  }
  async function signOut(discard=false) {
    if(!state.account||transition||authPending)return;
    if(state.syncing){toast('Wait for the current sync to finish.');return;}
    if(state.dirty&&!discard){await sync();if(state.dirty){
      confirmAction('Unsynced changes','Some changes are not saved to the cloud. Export your account library from Modus before discarding local edits.','Discard and sign out',()=>signOut(true));
      return;
    }}
    if(state.syncing){toast('Wait for the current sync to finish.');return;}
    const id=state.account.id;transition=true;
    try {const result=await cloud.signOut();removeKey(accountKey(id));exitAccount();toast('Signed out.');if(result?.offlineLocal)location.reload();}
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
        await enterAccount(user,{verified});
      }catch(error){if(current())status.textContent=safeError(error);else toast(safeError(error));}
      finally{
        authPending=false;for(const n of [...inputs,...buttons])n.disabled=false;
        if(password)password.value='';if(repeated)repeated.value='';
        if(completed&&current()){submit.disabled=true;submit.textContent='Email requested';}
      }
    });});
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
    const phoneSection=el('section',{class:'basher-account-security-form'},el('h3',{},'Phone number'),
      el('p',{class:'basher-account-contact'},contact.phone||'No phone number linked'),
      el('p',{class:'fine'},'Phone changes require an SMS verification provider. This is not configured yet.'));
    const deletionSection=el('section',{class:'basher-account-security-form'},el('h3',{},'Account deletion'),el('p',{class:'fine'},'Account deletion is not available in this build. Your library can be exported from Data & privacy.'));
    set('modal-body',emailForm,passwordForm,phoneSection,deletionSection,el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:back},'Done')));
  }
  async function bootstrap() {
    appearance();renderShell();
    const active=read(KEYS.active,null), cached=active?.id?cachedAccount(active.id):null;
    if(active?.id&&cached) {
      const account=read(accountKey(active.id),null)?.account;
      state.account={...account,isOwner:false};state.data=cached.data;state.base=cached.base;state.dirty=cached.dirty;state.cloudVersion=cached.cloudVersion;state.cloudStatus='offline';renderShell();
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
          await enterAccount(user,{verified});
        }else if(state.account&&!state.dirty){removeKey(accountKey(state.account.id));exitAccount();}
        else if(state.account){state.cloudStatus='error';state.cloudError='Account session expired. Export unsynced data or sign in again.';renderHeader();}
        authSubscription=await cloud.onAuthChange((event,session)=>{
          if(authPending||transition)return;
          if(event==='SIGNED_OUT'&&state.account){
            if(!state.dirty){removeKey(accountKey(state.account.id));exitAccount();}
            else{state.cloudStatus='error';state.cloudError='Session ended. Sign in again or export your unsynced library.';rememberAccount();renderHeader();if(state.page==='settings')renderSettings();}
          }
          if(event==='TOKEN_REFRESHED'&&state.account?.id===session?.user?.id&&navigator.onLine)void perform(async()=>{const user=await cloud.verifiedUser();if(state.account?.id===user.id){state.account=cloud.entitlements.fromUser(user,true);rememberAccount();renderHeader();if(state.page==='search')renderAsk();}});
          if(event==='SIGNED_IN'&&session?.user&&state.account?.id!==session.user.id&&!state.dirty)void perform(async()=>{let u=session.user,v=false;try{u=await cloud.verifiedUser();v=true;}catch{}await enterAccount(u,{verified:v});});
        });
      }catch(error){if(state.account){state.cloudStatus=navigator.onLine?'error':'offline';state.cloudError=safeError(error);renderHeader();}}
    }
    const route=location.hash.slice(1);
    if(!$('shell').hidden)navigate(['library','search','profile','community','settings'].includes(route)?route:'library',{focus:false});
    if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)) navigator.serviceWorker.register('./service-worker.js').catch(error=>console.warn('Offline installation unavailable',error));
  }
  const findItem=key=>state.data.items.find(item=>item.key===key);
  // Film Ledger · Tyche
  const tycheAdds=new Map();
  const tycheRequests={search:0,recommended:0,seasonal:0};
  const tycheHistory=new Set();
  // Compact is a presentation layout, never a reduced feature set.
  const isLean=()=>false;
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
  function poster(title) {
    const fallback=el('div',{class:'poster-fallback'},tycheIcon('clapper'),el('span',{},title.title),el('small',{},'Poster unavailable'));
    const box=el('div',{class:'poster'},fallback);
    if(title.posterPath){
      const size=can('highQualityPosters')?'w500':'w342';
      const img=el('img',{alt:'',loading:'lazy',decoding:'async',width:342,height:513});
      fallback.hidden=true;
      img.addEventListener('load',()=>{img.classList.add('basher-image-ready');},{once:true});
      img.addEventListener('error',()=>{img.remove();fallback.hidden=false;},{once:true});
      img.src='https://image.tmdb.org/t/p/'+size+title.posterPath;
      box.append(img);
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
  function openRating(key){
    const item=findItem(key);if(!item)return;
    const generation=state.generation;
    const input=el('input',{type:'text',inputmode:'numeric',name:'rating',autocomplete:'off',maxlength:4,
      'aria-label':'Rating percentage from 0 to 100',placeholder:'76',value:ratingPercent(item.rating),required:true});
    const warning=el('p',{class:'rating-error',role:'alert'});
    const preview=el('p',{class:'ty-rating-preview','aria-live':'polite'});
    const updatePreview=()=>{const value=parseRating(input.value);preview.textContent=value===null?'':formatRating(value);};
    updatePreview();
    const form=el('form',{class:'ty-rating-form'},el('p',{class:'ty-dialog-title'},item.title),
      el('div',{class:'ty-rating-entry'},input,el('span',{},'%')),
      preview,el('p',{class:'fine'},'Enter a whole number from 0 to 100.'),warning,
      item.status!=='watched'?el('p',{class:'fine'},'Saving moves this title to Watched.'):null,
      el('div',{class:'dialog-actions'},el('button',{type:'button',class:'button quiet',onclick:closeModal},'Cancel'),
        el('button',{type:'submit',class:'button primary'},'Save rating')));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(generation!==state.generation||!findItem(key)){closeModal();return;}
      const rating=parseRating(input.value);
      if(rating===null){warning.textContent='Enter a valid rating from 0 to 100 without a decimal.';input.setAttribute('aria-invalid','true');input.focus();return;}
      if(updateItem(key,{rating})){closeModal();toast(item.status==='watched'?'Rated '+formatRating(rating)+' · Watched':'Rating saved.');}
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
      removable?action('Delete',()=>confirmRemoveTitle(key),'danger','Delete'):null);
  }
  function folderScope(){
    if(state.folder!=='all'&&!state.data.folders.some(f=>f.id===state.folder))state.folder='all';
    return isLean()||state.page==='profile'?'all':state.folder;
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
  function folderLabels(item){
    if(!item||isLean()||state.page==='profile'||!item.folderIds.length)return null;
    const names=[...new Set(sortedFolders().filter(f=>item.folderIds.includes(f.id)).map(f=>folderDecade(f.name)===null?f.name:folderDecade(f.name)+'s'))];
    return names.length?el('p',{class:'ty-folder-labels'},names.join(' · ')):null;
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
      el('fieldset',{class:'folder-fieldset'},el('legend',{},'Existing folders'),labels.length?labels:el('p',{class:'fine'},'No custom folders yet.')),
      field('Create and assign a new folder',newName,atLimit?'Folder limit reached.':'Optional'),error,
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
  function card(title,context,mode) {
    const library=context==='library', key=title.key, saved=library?title:findItem(key);
    if(!library)state.runtimeCache.set(key,title);
    const details=()=>void perform(()=>openDetails(key));
    const art=el('button',{type:'button',class:'poster-button','aria-label':'View details for '+title.title,onclick:details},poster(title));
    const label=el('button',{type:'button',class:'title-button','data-focus-key':'title:'+key,onclick:details},title.title);
    let action;
    const attrs={type:'button','data-focus-key':'add:'+key};
    if(library)action=saved?titleActions(saved,{archiveMode:state.page==='profile'?'':mode}):null;
    else if(!saved)action=el('button',{...attrs,class:'button primary ty-add',onclick:()=>addResult(key)},'Add to watchlist');
    else action=el('span',{class:'basher-saved-status'},saved.status==='watched'?'✓ Watched'+(saved.rating==null?'':' · '+formatRating(saved.rating)):isNewAddition(saved)?'✓ Added':'✓ In library');
    const ratingLabel=saved?.rating==null?'Rate':'Edit rating';
    // Restore keyboard focus from Add onto Rate, never Remove.
    const rate=!library&&saved?el('button',{...attrs,class:'basher-rate ty-quick',
      'aria-label':ratingLabel+' — '+title.title,onclick:()=>openRating(key)},ratingLabel):null;
    const remove=!library&&saved?el('button',{type:'button','data-focus-key':'remove:'+key,class:'basher-remove danger','aria-label':'Remove '+title.title+' from library',onclick:()=>removeDiscoveryTitle(key)},'Remove'):null;
    const cls=(mode==='posters'?'poster-card':'list-card'+(mode==='dots'?' dot-card':''))+(!library&&saved?' ty-saved':'')+(library?' ty-library-card':'');
    return el('article',{class:cls},art,el('div',{class:'card-body'},el('div',{class:'title-wrap'},label,el('p',{class:'title-meta'},meta(library?title:(saved||title))),
        library&&saved?.rating!=null?el('p',{class:'score ty-card-score'},score(saved)):null,
        library?folderLabels(saved):null,
        library&&mode==='posters'&&!isLean()&&title.overview?el('p',{class:'ty-card-overview'},title.overview):null),el('div',{class:'card-action'+(!library?(saved?' basher-saved-actions':' basher-add-actions'):'')},action,
        !library&&mode!=='posters'?el('button',{type:'button',class:'basher-primary-detail ty-quick',
          'data-focus-key':key+':Details','aria-label':'Details — '+title.title,onclick:details},'Details'):null,rate,remove)));
  }

  function cards(titles,context,mode) {return el('div',{class:mode==='posters'?'poster-grid':'list-grid'},titles.map(t=>card(t,context,mode)));}
  const libraryViewScope=()=>state.tab==='watching'?'watching-'+state.watchStage:state.tab;
  const rankingViewScope=()=>'rank-'+state.rankType;
  const viewKey=scope=>state.media+':'+scope;
  const viewMode=scope=>state.prefs.views[viewKey(scope)]||'posters';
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
  function addResult(key) {
    // The discovery cache is populated only by validated Edge Function results.
    // Free-form user input never constructs or inserts a library title.
    if(findItem(key)){toast('Already in your library.');return;}
    const title=state.runtimeCache.get(key);
    if(!title)return;
    if(transition){toast('Wait for the account library to finish loading.');return;}
    const item={...title,status:'watchlist',watching:'next',rating:null,folderIds:[],addedAt:now(),updatedAt:now()};
    item.statusAt=item.addedAt;
    tycheAdds.set(key,{time:item.addedAt,generation:state.generation,owner:state.account?.id||''});
    if(state.recommended.items.some(t=>t.key===key))state.recommended.keep?.add(key);
    state.data.items.push(item);commit();toast('Added to Watchlist.');
    if(state.detail?.key===key)renderDetail();
    void hydrateSaved(key);
  }
  function updateItem(key,changes,{render=true}={}) {
    if(transition){toast('Wait for your account library to finish loading.');return false;}
    const item=findItem(key);if(!item)return false;
    changes={...changes};
    if(Object.hasOwn(changes,'rating')&&changes.rating!==null){
      const rating=number(changes.rating);
      if(rating===null||rating<0||rating>10){toast('Enter a rating from 0 to 100%.');return false;}
      changes.rating=Math.round(rating*100)/100;changes.status='watched';
    }
    if(item.status==='watched'&&changes.status&&changes.status!=='watched'){toast('Watched titles stay watched.');return false;}
    if(changes.status&&!Object.hasOwn(statuses,changes.status))return false;
    if(changes.watching&&!['next','now'].includes(changes.watching))return false;
    if(changes.status&&changes.status!==item.status||changes.status==='watching'&&changes.watching!==item.watching)item.statusAt=now();
    if(isNewAddition(item)&&['rating','folderIds','status','watching','note'].some(k=>k in changes))tycheAdds.get(key).changed=true;
    Object.assign(item,changes,{updatedAt:now()});commit({render});return true;
  }
  function removeItem(key) {
    if(transition)return;
    tycheAdds.delete(key);
    state.data.items=state.data.items.filter(i=>i.key!==key);
    for(const keyName of Object.keys(state.data.ranks)) state.data.ranks[keyName]=state.data.ranks[keyName].filter(id=>id!==key);
    closeModal();commit();toast('Removed from library.');
  }
  function decadeOf(item){return item.year?Math.floor(item.year/10)*10:null;}
  function sortItems(items) {
    const choice=isLean()?'recent':state.prefs.sorts[state.tab];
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
    return items.map(sortMetadata).sort((a,b)=>{
      const az=a.title.localeCompare(b.title,undefined,{sensitivity:'base',numeric:true})||a.key.localeCompare(b.key);
      if(choice==='title')return az;
      const x=key(a), y=key(b);
      if(x==null||y==null)return x==null?(y==null?az:1):-1;
      return (['shortest','least','oldest'].includes(choice)?x-y:y-x)||az;
    });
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
    if(sortingBatch||isLean()||(!date&&!runtime)||!cloud.configured()||!navigator.onLine)return;
    const gen=state.generation,tab=state.tab,media=state.media,epoch=metadataCacheEpoch;
    const current=()=>epoch===metadataCacheEpoch&&state.page==='library'&&tab===state.tab&&media===state.media&&!isLean()&&gen===state.generation&&state.prefs.sorts[tab]===sort;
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
    const mediaItems=state.data.items.filter(
      item => item.type===state.media
    );

    const counts=Object.fromEntries(
      Object.keys(statuses).map(status => [
        status,
        mediaItems.filter(item => item.status===status).length
      ])
    );

    $('library-summary').textContent=
      counts[state.tab]+' '+(state.media==='movie'?'movie':'TV show')+(counts[state.tab]===1?'':'s');

    set('library-tabs',
      Object.entries(statuses).map(([key,name]) =>
        pressed(
          [name+' ',el('span',{class:'count'},counts[key])],
          'library-tab',key,key===state.tab,'tab'
        )
      )
    );

    set('library-view',viewControl(libraryViewScope()));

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

    queryInput.addEventListener('input',() => {
      state.libraryQuery[libraryQueryKey()]=queryInput.value;
      renderLibraryResults();
    });

    controls.push(el('div',{class:'basher-library-search'},tycheIcon('search'),queryInput,filterToggle('library')));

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

    if(state.media==='movie')controls.push(el('label',{class:'basher-release-filter secondary-control'},'Release type',
      select('Release type','library-release',releaseOptions,state.releaseFilter)));
    if(state.tab==='watched')controls.push(el('label',{class:'basher-release-filter secondary-control'},'Rating',
      select('Rating','library-rating',ratingOptions,state.ratingFilter)));
    controls.push(libraryFilterChips());
    set('library-controls',controls);
    renderLibraryResults();
  }

  function renderLibraryResults() {
    const items=currentLibraryItems();
    const query=(
      state.libraryQuery[libraryQueryKey()]||''
    ).trim().toLowerCase();

    let shown=items.filter(item =>
      !query || item.title.toLowerCase().includes(query)
    );

    if(!isLean() && state.tab==='watchlist' && state.decade!=='all') {
      shown=shown.filter(item =>
        String(decadeOf(item))===String(state.decade)
      );
    }

    if(
      folderScope()!=='all'
    ) {
      shown=shown.filter(item =>
        item.folderIds.includes(state.folder)
      );
    }

    if(state.tab==='watching') {
      shown=shown.filter(item =>
        item.watching===state.watchStage
      );
    }

    const filterRelease=state.media==='movie'&&state.releaseFilter!=='all';
    if(filterRelease)shown=shown.filter(t=>releaseKind(t)===state.releaseFilter);
    const filterRating=state.tab==='watched'&&state.ratingFilter!=='all';
    const caughtUp=filterRating&&state.ratingFilter==='unrated'&&items.length>0&&items.every(t=>t.rating!=null);
    if(filterRating)shown=shown.filter(t=>state.ratingFilter==='unrated'?t.rating==null:t.rating!=null);
    if(filterRating){
      const unit=state.media==='movie'?'movie':'TV show';
      $('library-summary').textContent=shown.length+' '+unit+(shown.length===1?'':'s');
    }
    const warning=state.account && state.cloudStatus==='error'
      ? notice(
          state.cloudError||'Sync failed. Your local changes are safe.',
          'error',
          btn('Retry sync','sync',{compact:true})
        )
      : null;

    void supplySortDetails(shown);
    set('library-content',warning,
      filterRelease?el('div',{class:'basher-release-result'},el('span',{class:'fine'},shown.length+' match'+(shown.length===1?'':'es')+' · '+releaseMarket),
        releaseProgress(releaseMovies())):null,
      shown.length
        ? cards(sortItems(shown),'library',viewMode(libraryViewScope()))
        : caughtUp?empty('All caught up','Every watched '+(state.media==='movie'?'movie':'TV show')+' has a rating.',
            el('button',{type:'button',class:'button primary',onclick:showWatchedLibrary},'Show all watched'))
        : empty(
            items.length
              ? 'No matching titles'
              : 'Your ledger awaits',
            items.length
              ? 'Try another filter or search.'
              : 'Discover titles in Inquire, then save them to your collection.',
            items.length
              ? null
              : btn('Explore Inquire','go-search',{variant:'primary'})
          )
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
          confirmAction('Delete empty folder?',folder.name+' will be removed. No titles will be deleted.','Delete folder',()=>{if(state.data.items.some(i=>i.folderIds.includes(folder.id)))return;state.data.folders=state.data.folders.filter(f=>f.id!==folder.id);commit();showFolders();toast('Folder deleted.');});
        }},'Delete'))));
    }
    const limit=cloud.entitlements.folderLimit(state.account);
    const generation=state.generation,missing=missingDefaultDecades();
    showModal('Custom folders',el('p',{class:'muted'},'Organize your library. Empty a folder before deleting it.'),list,
      state.data.folders.length===0?el('p',{class:'fine'},'No folders yet.'):null,
      el('div',{class:'dialog-actions basher-folder-footer'},
        el('button',{type:'button',class:'button primary',disabled:state.data.folders.length>=limit,onclick:()=>folderEditor()},'Create folder'),
        el('button',{type:'button',class:'button secondary',disabled:!missing.length,onclick:()=>restoreDefaultFolders(generation)},'Restore defaults')),
      el('p',{class:'fine'},'Restore missing decade folders (1920s–2020s) and refill them by release year. Other folders stay unchanged.'),
      Number.isFinite(limit)?el('p',{class:'fine'},'Explore: '+state.data.folders.length+' of '+limit+' custom folders.'):null);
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
      commit();showFolders();toast('Folder saved.');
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
      const region=detailRegion();
      const available=result['watch/providers']?.results?.[region]||{};
      const providerNames=['free','ads','flatrate','rent','buy'].flatMap(kind=>Array.isArray(available[kind])?available[kind]:[]).map(v=>str(v?.provider_name));
      const normalized=normalizeTitle({...title,...result,id:title.tmdbId,type:title.type,detailsLoaded:true,providers:isObject(result['watch/providers']?.results)?providerNames:title.providers, directors:result.credits?undefined:title.directors,actors:result.credits?undefined:title.actors,studios:Array.isArray(result.production_companies)?undefined:title.studios,countries:Array.isArray(result.origin_country)||Array.isArray(result.production_countries)?undefined:title.countries,genreIds:result.genres||result.genre_ids?undefined:title.genreIds,original_language:result.original_language||title.language},title.type);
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
  async function openDetails(key,force=false) {
    const title=findItem(key)||state.runtimeCache.get(key);
    if(!title)return;
    const token=++state.detailToken,generation=state.generation;
    state.detail={key,title,tab:'about',loading:force||!title.detailsLoaded,error:''};renderDetail();$('basher-detail-scroll').scrollTop=0;
    if(title.detailsLoaded&&!force){await loadDetailRelease(state.detail);return;}
    try {
      const enriched=await getMetadata(title,force);
      if(state.detailToken!==token||state.generation!==generation)return;
      state.detail.title=enriched;state.detail.loading=false;state.runtimeCache.set(key,enriched);
      if(findItem(key))updateItem(key,enriched,{render:true});
      renderDetail();
    }catch(error){if(state.detailToken===token){state.detail.loading=false;state.detail.error=safeError(error);renderDetail();}}
  }
  function countryName(code) {
    try {return /^[A-Z]{2}$/.test(code)?new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code:code;}
    catch{return code;}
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
  async function loadCinemaExtras(force=false){
    const detail=state.detail;
    if(!detail||detail.rich?.status==='loading')return;
    const token=state.detailToken,generation=state.generation,title=detail.title;
    const current=()=>state.detail===detail&&state.detailToken===token&&state.generation===generation;
    detail.rich={status:'loading'};renderDetail();
    try{
      const freshness={};
      const raw=await cachedTMDB('/'+title.type+'/'+title.tmdbId,{append_to_response:'watch/providers,videos,similar,recommendations'},force,freshness);
      if(!current())return;
      if(!isTitleDetail(raw,title))throw new Error('The metadata service did not return details for this title. Try again when the connection is restored.');
      const region=detailRegion(),providers=raw['watch/providers']?.results;
      const available=isObject(providers)&&isObject(providers[region])?providers[region]:null;
      const result={status:'ready',region,available,providerData:isObject(providers),stale:!!freshness.stale,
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
    const facts=[detailFact('Director',t.directors.join(', ')),detailFact('Cast',t.actors.join(', ')),
      detailFact('Studios',t.studios.join(', ')),detailFact('Country',titleCountries(t).map(countryName).join(', ')),
      detailFact('Original language',t.language?languageName(t.language):'')].filter(Boolean);
    const overview=detailSection('Synopsis',el('p',{class:'ty-cinema-overview'},t.overview||'A synopsis is not available yet.'));
    const notes=item?personalNotes(item,detail):null;
    return el('div',{class:'ty-cinema-panel'},releaseDetail(t,detail),overview,facts.length?detailSection('Credits & information',el('dl',{class:'ty-cinema-facts'},facts)):null,notes);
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
    return detailSection('Personal notes',form);
  }
  // TMDB/JustWatch lists offers per region but does not supply per-service
  // playback URLs. Use established official service destinations; otherwise
  // send the user to the title-specific availability listing, never guess IDs.
  function providerLink(raw){
    try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['themoviedb.org','www.themoviedb.org','justwatch.com','www.justwatch.com'].includes(url.hostname)?url.href:'';}
    catch{return '';}
  }
  function watchSearch(t,region){
    const country=/^[A-Z]{2}$/.test(region||'')?region.toLowerCase():'us';
    return 'https://www.justwatch.com/'+country+'/search?q='+encodeURIComponent(t.title);
  }
  function providerDestination(provider,t,rich){
    const name=str(provider?.provider_name).trim().toLowerCase();
    const official=[
      [/^(paramount\+|paramount plus).*amazon channel$/, 'https://www.primevideo.com/'],
      [/^(paramount\+|paramount plus).*roku.*channel$/, 'https://therokuchannel.roku.com/'],
      [/^(amazon|prime video).*channel$/, 'https://www.primevideo.com/'],
      [/^(paramount\+|paramount plus)(?: premium| essential| with showtime)?$/, 'https://www.paramountplus.com/'],
      [/^(amazon video|amazon prime video(?: with ads)?|prime video(?: with ads)?)$/, 'https://www.primevideo.com/'],
      [/^(apple tv(?:\+| plus| store)?)$/, 'https://tv.apple.com/'],
      [/^google play movies$/, 'https://play.google.com/store/movies'],
      [/^youtube(?: premium| free)?$/, 'https://www.youtube.com/feed/storefront'],
      [/^(fandango at home|vudu)(?: free)?$/, 'https://athome.fandango.com/'],
      [/^tubi(?: tv)?$/, 'https://tubitv.com/'],
      [/^the roku channel$/, 'https://therokuchannel.roku.com/'],
      [/^pluto tv$/, 'https://pluto.tv/'],
      [/^plex(?: channel)?$/, 'https://watch.plex.tv/'],
      [/^kanopy$/, 'https://www.kanopy.com/'],
      [/^hoopla$/, 'https://www.hoopladigital.com/'],
      [/^netflix(?: standard with ads| basic with ads)?$/, 'https://www.netflix.com/'],
      [/^hulu$/, 'https://www.hulu.com/'],
      [/^disney plus(?: with ads)?$|^disney\+$/, 'https://www.disneyplus.com/'],
      [/^(max|hbo max)(?: amazon channel)?$/, name.includes('amazon channel')?'https://www.primevideo.com/':'https://www.max.com/'],
      [/^peacock(?: premium| premium plus)?$/, 'https://www.peacocktv.com/'],
      [/^crunchyroll$/, 'https://www.crunchyroll.com/']
    ].find(([pattern])=>pattern.test(name));
    return official?{url:official[1],direct:true}:{url:providerLink(rich.available?.link)||watchSearch(t,rich.region),direct:false};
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
      const path=validArtPath(provider.logo_path),{url,direct}=providerDestination(provider,t,rich);
      const name=str(provider.provider_name).trim();
      return el('a',{class:'ty-provider',href:url,target:'_blank',rel:'noopener noreferrer',
        'aria-label':(direct?'Open ':'Check availability for ')+name+' (external link)',title:direct?'Open service':'Open title availability'},
        path?el('img',{src:'https://image.tmdb.org/t/p/w92'+path,alt:'',loading:'lazy',onerror:e=>e.target.remove()}):null,
        el('span',{},name),el('span',{class:'ty-provider-arrow','aria-hidden':'true'},'↗'));
    })));
  }
  function detailExternalLink(url,label){
    return el('a',{class:'ty-cinema-link',href:url,target:'_blank',rel:'noopener noreferrer'},label+' ↗');
  }
  function detailRefresh(label='Refresh information'){
    return el('button',{type:'button',class:'button quiet','data-focus-key':'cinema-retry',onclick:()=>void loadCinemaExtras(true)},label);
  }
  function detailWatch(t,rich){
    const names=t.providers.length?detailSection('Previously saved providers',el('p',{},t.providers.join(' · ')),el('p',{class:'fine'},'Availability has not been verified.')):null;
    if(!rich||rich.status==='loading')return el('div',{class:'ty-cinema-panel'},loading('Checking availability…'),names);
    if(rich.status==='error')return el('div',{class:'ty-cinema-panel'},notice('Live availability unavailable. '+rich.error,'error',detailRefresh('Retry')),names);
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
    const link=providerLink(available?.link);
    const hasFree=free.size||ads.size;
    return el('div',{class:'ty-cinema-panel ty-watch-panel'},el('div',{class:'ty-cinema-section-head'},el('h3',{},'Availability'),el('span',{class:'fine'},detailRegionName(rich.region))),
      rich.stale?notice('Showing saved availability while offline.'):null,
      !hasFree&&rich.providerData?el('p',{class:'fine ty-free-status'},'No free offers listed for this region.'):null,
      groups.length?groups:el('p',{class:'muted'},rich.providerData?'No provider listings returned for this region.':'Provider information was not included in the response.'),
      !groups.length?names:null,
      el('div',{class:'ty-watch-links'},detailExternalLink(watchSearch(t,rich.region),'JustWatch'),link?detailExternalLink(link,'TMDB'):null,detailRefresh('Refresh')),
      el('p',{class:'fine'},'Availability via TMDB / JustWatch. Links open service catalogs or title listings. Offers may change.'));

  }
  function cinemaRelated(items){
    return el('div',{class:'ty-cinema-related'},items.map(title=>{
      const view=()=>{state.runtimeCache.set(title.key,title);void perform(()=>openDetails(title.key));};
      return el('button',{type:'button',class:'ty-related-title poster-button','aria-label':'Details for '+title.title,onclick:view},
        poster(title),el('span',{class:'ty-related-name'},title.title),title.year?el('span',{class:'fine'},title.year):null);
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
      rich.collectionError?el('p',{class:'fine'},'Film collection information is unavailable.'):null,
      related.length?detailSection('Related titles',cinemaRelated(related)):null,
      !videos.length&&!rich.related.length&&!rich.collection?.items.length&&!rich.collectionLoading?el('p',{class:'muted'},rich.videos||rich.relatedData?'No trailers or related titles were returned.':'Extra media information was not included in the response.'):null,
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
  function detailOverviewContent(t,item,detail){
    const {key,loading:busy,error}=detail;
    const folderNames=item?sortedFolders().filter(f=>item.folderIds.includes(f.id)).map(f=>f.name):[];
    const folderRow=item?el('div',{class:'ty-detail-folder'},el('div',{},el('strong',{},'Folders'),folderNames.length?el('p',{class:'fine'},folderNames.join(' · ')):null),
      el('button',{type:'button',class:'button primary','data-focus-key':'detail-folders',onclick:()=>assignFolders(key)},folderNames.length?'Edit folders':'Add to folder')):null;
    const shortcuts=item?titleActions(item,{details:false,removable:false}):
      el('button',{type:'button',class:'button primary',onclick:()=>addResult(key)},'Add to watchlist');
    const contents=[detailHero(t,item),shortcuts,folderRow,
      el('div',{class:'ty-cinema-about'},busy?loading('Loading title details…'):error?notice('Additional details unavailable: '+error,'',btn('Retry details','retry-detail',{compact:true})):!t.overview?btn('Refresh details','retry-detail',{compact:true}):null,detailAbout(t,item,detail))];
    if(item) {
      const controls=[];
      // Retain the existing ability to mark a title watched without assigning a rating.
      if(item.status!=='watched'){
        const forward=el('div',{class:'ty-detail-extra'},el('button',{type:'button',class:'button quiet',onclick:()=>{
          state.detail=null;state.detailToken++;
          confirmAction('Mark as watched?','This title will stay in Watched. You can add a rating later.','Mark watched',()=>{if(updateItem(key,{status:'watched'})){closeModal();toast('Moved to Watched.');}});
        }},'Mark watched without rating'));
        if(item.status==='watching')forward.append(el('button',{type:'button',class:'button quiet',onclick:()=>moveTitle(key,'watchlist')},'Return to Watchlist'));
        controls.push(forward);
      }
      const actions=el('div',{class:'ty-title-actions'});
      if(item.rating!==null)actions.append(el('button',{type:'button',class:'ty-quick basher-clear-rating',onclick:()=>{if(updateItem(key,{rating:null})){renderDetail();toast('Rating cleared. Title remains Watched.');}}},'Clear rating'));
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
  const metadataCacheVersion=2,rawDiscoveryCache=read(KEYS.cache,null);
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
  const releases=new Map(),releaseRequests=new Map();
  let releaseJob=null, releaseMessage='';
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
  function readReleases(){
    const saved=read(releaseCacheKey,null);
    if(saved?.region!==releaseMarket||!Array.isArray(saved.entries))return;
    for(const r of saved.entries.slice(-5000)){
      if(!Number.isSafeInteger(r?.id)||r.id<1||!Object.hasOwn(releaseLabels,r.kind)||r.kind==='unchecked'||!Number.isFinite(r.checked))continue;
      const date=titleDate(r.date);
      if(!date&&r.kind!=='unknown')continue;
      releases.set(r.id,{id:r.id,kind:r.kind,date,checked:r.checked,countries:releaseCountries(r.countries),expanded:titleDate(r.expanded)});
    }
  }
  readReleases();
  function saveReleases(){
    // No notes, ratings, account identifiers, or library records go into this cache.
    const entries=Array.from(releases.values()).slice(-5000);
    try{localStorage.setItem(releaseCacheKey,JSON.stringify({region:releaseMarket,entries}));}
    catch{releaseMessage='Storage is full. New results are available for this session.';}
  }
  function recordRelease(t,raw,save=true){
    if(t.type!=='movie'||!isTitleDetail(raw,t)||!Array.isArray(raw.release_dates?.results))return false;
    const entry={id:t.tmdbId,...classifyRelease(raw.release_dates.results,releaseMarket),countries:releaseCountries(raw.origin_country),checked:Date.now()};
    releases.delete(t.tmdbId);releases.set(t.tmdbId,entry);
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
    if(releaseJob)saveReleases();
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
  function refreshReleaseViews(){
    if(state.media!=='movie')return;
    if(state.page==='profile'&&state.profileTab==='statistics'){
      const container=$('profile-content');
      if(container.querySelector('.basher-release-stats')){
        const open=container.querySelector('.basher-release-overview')?.open;
        set('profile-content',renderStatistics());
        const totals=container.querySelector('.basher-release-overview');
        if(totals&&open!==undefined)totals.open=open;
      }
    }else if(state.page==='library'&&state.releaseFilter!=='all')renderLibraryResults();
  }
  function releaseProgress(items){
    const checked=items.filter(t=>releaseKind(t)!=='unchecked').length;
    const pending=items.some(needsRelease);
    const run=releaseJob;
    if(!items.length||(!run&&!pending&&!releaseMessage))return null;
    const action=run?'Pause':checked===items.length?'Refresh releases':'Check missing releases';
    return el('div',{class:'basher-release-progress'},
      el('span',{class:'fine',role:'status'},(run?'Checking · ':'')+checked+' of '+items.length+' checked'+(releaseMessage?' · '+releaseMessage:'')),
      (run||pending)&&cloud.configured()?el('button',{class:'button quiet',type:'button','data-focus-key':'release-check',
        onclick:()=>{if(run){if(releaseJob===run){run.paused=true;releaseMessage='Pausing…';refreshReleaseViews();}}else void checkReleases();},disabled:run?.paused,'aria-label':run?'Pause release check':action+' for all movies'},action):null);
  }
  async function checkReleases(){
    if(releaseJob||transition||!cloud.configured()||state.media!=='movie')return;
    const job={paused:false,generation:state.generation};
    releaseJob=job;releaseMessage='';
    const current=()=>releaseJob===job&&state.generation===job.generation;
    const queue=releaseMovies().filter(needsRelease);
    refreshReleaseViews();
    let failures=0,processed=0;
    try{
      for(const t of queue){
        if(!current()||job.paused)break;
        if(!navigator.onLine){releaseMessage='Offline. Reconnect to continue.';break;}
        if(!findItem(t.key)||!needsRelease(t))continue;
        try{await fetchRelease(t,false);}
        catch(error){
          if(!current())return;
          if(error.code==='TMDB_RATE_LIMIT'){releaseMessage='Rate limit reached. Try again later.';break;}
          if(++failures>=3){releaseMessage='Some lookups failed. Try again later.';break;}
        }
        if(!current())return;
        if(++processed%8===0){saveReleases();refreshReleaseViews();}
        if(!job.paused&&processed<queue.length)await new Promise(resolve=>setTimeout(resolve,220));
      }
    }finally{
      if(current()){
        releaseJob=null;
        if(job.paused)releaseMessage='Paused';
        else if(failures&&!releaseMessage)releaseMessage='Some titles could not be checked.';
        saveReleases();refreshReleaseViews();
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
      el('p',{class:'fine'},'First listed release in '+detailRegionName(releaseMarket)+'. Digital includes rentals and purchases.'),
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
      el('div',{class:'section-heading'},el('h2',{},'Release type'),el('span',{class:'fine'},count+' watched')),
      count?rows.filter(row=>row.watched.length).map(({kind,label,watched})=>
        statBar(label,watched.length/peak,watched.length,()=>showArchiveGroup('watched',{release:kind}),'View watched movies · '+label+' · '+watched.length)):
        el('p',{class:'muted'},items.length?'Mark movies as watched to see the breakdown.':'Save a movie to see its release type here.'),
      overview,releaseProgress(items));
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
          const data=validateMetadataResponse(await cloud.tmdb(path,params),path,params);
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
    return src.filter(item=>(!isLean()||item.posterPath)&&
      (id!=='recommended'||!findItem(item.key)||result.keep?.has(item.key)&&isNewAddition(findItem(item.key))));
  }
  function pageControls(id,r){
    const page=r.page||1,total=r.total||0;
    if(r.status==='idle'||(!r.next&&page===1&&total<2))return null;
    const locked=r.status==='loading';
    const controls=el('nav',{class:'ty-pages','aria-label':(id==='search'?'Search':id)+' pages'});
    function link(label,n,disabled=false,active=false){
      const b=el('button',{type:'button','data-motion-selection':'true','data-focus-key':id+':page:'+(typeof label==='number'?n:label.toLowerCase()),disabled:locked||disabled,'aria-current':active?'page':null,
        'aria-label':typeof label==='number'?'Page '+n:label,onclick:()=>{if(n!==page)void getPage(id,n,false,true)}},label);
      controls.append(b);
    }
    link('Previous',page-1,page===1);
    if(total){
      let last=0;
      for(const n of [...new Set([1,page-1,page,page+1,total])].filter(i=>i>0&&i<=total).sort((a,b)=>a-b)){
        if(n-last>1)controls.append(el('span',{'aria-hidden':'true'},'…'));
        link(n,n,false,n===page);last=n;
      }
    }else controls.append(el('span',{},'Page '+page));
    link('Next',page+1,!r.next);
    return controls;
  }
  function discoveryLoading(mode){
    return el('div',{},loading('Finding titles…'),
      el('div',{class:'ty-skeletons '+(mode==='posters'?'ty-skeleton-posters':'ty-skeleton-list'),'aria-hidden':'true'},
        Array.from({length:mode==='posters'?4:3},()=>el('div',{class:'ty-skeleton-tile'},el('span',{class:'ty-skeleton-art'}),el('span',{class:'ty-skeleton-caption'})))));
  }
  function resultSection(r,id,mode){
    if(r.status==='idle')return null;
    const busy=r.status==='loading',items=shownResults(id,r);
    const head=el('div',{class:'ty-results-heading'},el('span',{class:'muted basher-page-count',hidden:!r.page||(!r.next&&r.page===1&&r.total<2)},r.page?'Page '+r.page+(r.total?' of '+r.total:''):''),
      el('button',{type:'button',class:'ty-refresh','data-focus-key':'refresh:'+id,'aria-label':'Refresh '+id,disabled:busy,
        onclick:()=>void getPage(id,r.page||1,true)},tycheIcon('refresh'),busy?'Loading…':'Refresh'));
    let main;
    if(items.length)main=cards(items,'discovery',mode);
    else if(busy)main=discoveryLoading(mode);
    else if(r.status==='error')main=notice(r.error,'error');
    else if(id==='recommended'&&r.items.length&&r.items.every(t=>!!findItem(t.key)))main=empty('Already in your library','Refresh for other picks or try another page.');
    else if(isLean()&&r.items.length&&!r.items.some(t=>t.posterPath))main=empty('No posters available','Full mode includes titles without posters.');
    else main=empty('No matches',r.next?'Try the next page or change your filters.':'Try a different search or refresh.');
    return el('div',{class:'ty-results','aria-busy':String(busy)},head,r.note?notice(r.note):null,main,pageControls(id,r));
  }
  function renderSearchViewControls(){
    const active=state.search.status!=='idle';
    const discovery=state.searchTab;
    const available=discovery!=='ask'||can('ask');
    const secondary=$('basher-discovery-view');
    const scope=active?'search':discovery;
    set('search-view',active||available?viewControl(scope):null);
    secondary.hidden=!active||!available;
    set('basher-discovery-view',active&&available?viewControl(discovery):null);
  }
  function renderSearchResults(){
    renderSearchViewControls();
    const result=state.search,n=shownResults('search',result).length;
    $('search-results-section').hidden=result.status==='idle';
    $('result-count').textContent=result.status==='ready'?n+' result'+(n===1?'':''):'';
    set('search-results',resultSection(result,'search',viewMode('search')));
  }
  function queryConfig(id){
    const media=state.media,selected=isLean()?[]:[...state.genres],decade=isLean()?'all':state.searchDecade;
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
  function watchedPicks(){
    return state.data.items.filter(t=>t.type===state.media&&t.status==='watched').sort((a,b)=>a.title.localeCompare(b.title,undefined,{sensitivity:'base'}));
  }
  function seedTitle(){
    return watchedPicks().find(t=>t.key===recSeed)||null;
  }
  function renderRecommended(){
    const watched=watchedPicks(),seed=seedTitle();
    const options=[['','Surprise me'],...watched.map(t=>[t.key,t.title+(t.year?' ('+t.year+')':'')])];
    const choose=select('Recommendation source','recommendation-source',options,seed?.key||'',{class:'ty-rec-select','data-focus-key':'rec-source'});
    set('recommended-results',
      el('div',{class:'ty-rec-bar'},el('label',{class:'ty-rec-label'},el('span',{class:'basher-rec-label'},'Recommend'),choose),
        el('p',{class:'muted basher-rec-help'},seed?'Inspired by '+seed.title+'.':!watched.length?'Mark a title as Watched to get similar picks.':'Choose a watched title or discover something different.')),
      resultSection(state.recommended,'recommended',viewMode('recommended')));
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
    const eligible=t=>t.type===media&&!findItem(t.key)&&(!isLean()||t.posterPath);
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
    if(typeof ResizeObserver==='function'){genreObserver=new ResizeObserver(layout);genreObserver.observe(grid);}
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
  function sheetChoice(options,current,aria){
    return el('select',{'aria-label':aria},options.map(([value,label])=>el('option',{value,selected:String(value)===String(current)},label)));
  }
  function openFilterSheet(title,form){
    openQuickModal(title,form);$('modal').classList.add('basher-filter-sheet');
    const heading=$('modal-title');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }
  function returnFilterFocus(scope){requestAnimationFrame(()=>document.getElementById('basher-'+scope+'-filter')?.focus({preventScroll:true}));}
  function showSearchFilters(){
    const media=state.media,available=genres.filter(g=>g[media==='movie'?1:2]);
    const draft=new Set(state.genres);
    const decade=sheetChoice(searchDecadeOptions(),state.searchDecade,'Decade');
    const buttons=available.map(([name])=>el('button',{type:'button',class:'basher-sheet-chip','aria-pressed':String(draft.has(name)),onclick:e=>{
      draft.has(name)?draft.delete(name):draft.add(name);e.currentTarget.setAttribute('aria-pressed',String(draft.has(name)));
    }},name));
    const clear=el('button',{type:'button',class:'button quiet',onclick:()=>{draft.clear();decade.value='all';buttons.forEach(b=>b.setAttribute('aria-pressed','false'));}},'Clear');
    const form=el('form',{class:'basher-filter-form'},
      el('div',{class:'basher-sheet-fields'},el('h3',{},'Genres'),el('div',{class:'basher-sheet-genres',role:'group','aria-label':'Genres'},buttons),
      field('Decade',decade)),el('div',{class:'basher-sheet-actions'},clear,el('button',{type:'submit',class:'button primary'},'Apply filters')));
    form.addEventListener('submit',e=>{e.preventDefault();if(state.page!=='search'||state.media!==media){closeModal();return;}
      state.genres=new Set(draft);state.searchDecade=decade.value;closeModal();rerunFilteredSearch();returnFilterFocus('search');});
    openFilterSheet('Filters',form);
  }
  function showLibraryFilters(){
    const media=state.media,tab=state.tab,generation=state.generation;
    const decade=sheetChoice(libraryDecadeOptions(),state.decade,'Release decade');
    const folder=sheetChoice([['all','All folders'],...sortedFolders().map(f=>[f.id,f.name])],state.folder,'Folder');
    const release=media==='movie'?sheetChoice(releaseOptions,state.releaseFilter,'Release type'):null;
    const rating=tab==='watched'?sheetChoice(ratingOptions,state.ratingFilter,'Rating'):null;
    const sort=sheetChoice(sortChoices[tab],state.prefs.sorts[tab],'Sort by');
    const decadeFolder=()=>folderDecade(state.data.folders.find(f=>f.id===folder.value)?.name)!==null;
    decade.addEventListener('change',()=>{if(decadeFolder())folder.value='all';});
    folder.addEventListener('change',()=>{if(decadeFolder())decade.value='all';});
    const clear=el('button',{type:'button',class:'button quiet',onclick:()=>{decade.value='all';if(release)release.value='all';if(rating)rating.value='all';folder.value='all';sort.value=defaults.sorts[tab];}},'Reset');
    const form=el('form',{class:'basher-filter-form'},el('div',{class:'basher-sheet-fields'},tab==='watchlist'?field('Release decade',decade):null,
      rating?field('Rating',rating):null,release?field('Release type',release):null,field('Folder',folder),
      el('button',{type:'button',class:'button secondary compact basher-manage-folders',onclick:showFolders},'Manage folders'),
      field('Sort by',sort)),el('div',{class:'basher-sheet-actions'},clear,el('button',{type:'submit',class:'button primary'},'Apply filters')));
    form.addEventListener('submit',e=>{e.preventDefault();if(state.page!=='library'||state.media!==media||state.tab!==tab||state.generation!==generation){closeModal();return;}
      if(tab==='watchlist')state.decade=decade.value;
      state.ratingFilter=rating?.value||'all';state.releaseFilter=release?.value||'all';state.folder=folder.value;state.prefs.sorts[tab]=sort.value;
      savePrefs();closeModal();renderLibrary();returnFilterFocus('library');});
    openFilterSheet('Filter & sort',form);
  }
  function renderSearchFilters() {
    const available=genres.filter(genre=>genre[state.media==='movie'?1:2]);
    const grid=el('div',{class:'genre-grid ty-balanced-genres secondary-control','aria-label':'Genres'},
      available.map(([name])=>pressed(name,'genre',name,state.genres.has(name))));
    set('search-filters',grid,!isLean()?el('div',{class:'search-filter-row secondary-control'},
      select('Decade','search-decade',searchDecadeOptions(),state.searchDecade,{class:state.searchDecade==='all'?'':'ty-active-filter'}),
      btn('Clear filters','clear-search-filters',{variant:'quiet',compact:true})):null,searchFilterChips());
    balanceGenres(grid);
  }

  function renderSearchTabs() {
    const tabs=[
      ['recommended','Recommended'],
      ['seasonal','Seasonal'],
      ['ask','Ask']
    ];

    set('discovery-tabs',tabs.map(([value,label]) =>
      pressed(
        label,'search-subtab',value,
        state.searchTab===value,'tab'
      )
    ));

    tabs.forEach(([value]) => {
      $(value+'-panel').hidden=state.searchTab!==value;
    });
    renderSearchViewControls();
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
    if(month===10)return {label:'A little October atmosphere',query:'Halloween'};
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
  function renderAsk() {
    if(!can('ask')) {
      set('ask-content',notice(state.account?'Ask is currently unavailable for this account.':'Ask is currently reserved for authorized accounts. Sign in to check availability.'));
      return;
    }
    const chat=el('div',{class:'ask-chat',role:'log','aria-live':'polite'},state.chat.map(message=>
      el('div',{},el('div',{class:'message '+message.role},el('p',{class:'fine'},message.role==='user'?'You':'Film Ledger'),message.content),
        message.titles?.some(t=>t.type===state.media)
      ? cards(
          message.titles.filter(t=>t.type===state.media),
          'discovery',viewMode('ask')
        )
      : null)));
    const input=el('textarea',{rows:2,placeholder:'Ask about movies or series…','aria-label':'Message to Ask',required:true,maxlength:2000,disabled:state.askBusy});
    const form=el('form',{class:'ask-form'},input,el('button',{class:'button primary',type:'submit',disabled:state.askBusy},'Send'));
    form.addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(text)void sendAsk(text);});
    set('ask-content',el('div',{class:'panel'},state.chat.length?chat:el('p',{class:'muted'},'Ask for recommendations, themes, or your next watch.'),
      state.askBusy?loading('Thinking…'):null,state.askError?notice(state.askError,'error',btn('Retry message','retry-ask',{compact:true})):null,form,
      state.chat.length?btn('Clear conversation','clear-chat',{variant:'quiet',compact:true}):null));
    chat.scrollTop=chat.scrollHeight;
  }
  async function sendAsk(text,retry=false) {
    if(!can('ask')||state.askBusy)return;
    const generation=state.generation;
    if(!retry)state.chat.push({role:'user',content:text});
    state.askBusy=true;state.askError='';renderAsk();
    try {
      const payload=await cloud.ask(state.chat.map(({role,content})=>({role,content})));
      if(generation!==state.generation)return;
      const reply=typeof payload==='string'?payload:str(payload?.reply||payload?.answer||payload?.message||payload?.content);
      const rawTitles=Array.isArray(payload?.titles)?payload.titles:Array.isArray(payload?.results)?payload.results:[];
      // Only typed TMDB IDs are accepted. Resolve the Ask references against TMDB before offering Add.
      const titles=(await Promise.all(rawTitles.slice(0,12).map(async raw=>{
        if(!isObject(raw))return null;
        const type=typeOf(raw),id=Number(raw?.tmdbId??raw?.tmdb_id??raw?.id);
        if(!type||!Number.isSafeInteger(id)||id<=0)return null;
        try {return normalizeTitle({...await cachedTMDB('/'+type+'/'+id,{}),id,media_type:type},type);}catch{return null;}
      }))).filter(Boolean);
      if(generation!==state.generation)return;
      if(!reply&&!titles.length)throw new Error('Ask returned no readable reply or TMDB results.');
      state.chat.push({role:'assistant',content:reply||'Here are some titles to explore.',titles:unique(titles)});
    }catch(error){if(generation===state.generation)state.askError=safeError(error);}
    finally{if(generation===state.generation){state.askBusy=false;renderAsk();}}
  }
  function renderProfile() {
    void ensureAvatar();
    set('profile-account',el('div',{class:'panel profile-card'},el('div',{class:'profile-left'},avatarVisual(),
      el('div',{},el('h2',{},state.account?.username||'Explore'),el('p',{class:'fine'},state.account?'Account · '+(state.account.plan==='full'?'Full access':state.account.plan):'Local collection · No account'),state.account?.bio?el('p',{class:'muted profile-bio'},state.account.bio):null)),
      state.account?btn('Account','go-account',{compact:true}):btn('Sign in','auth',{compact:true,attrs:{'data-mode':'signin'}})));
    set('profile-tabs',[['rankings','Rankings'],['statistics','Statistics']].map(([id,name])=>pressed(name,'profile-tab',id,state.profileTab===id,'tab')));
    set('profile-content',
      state.profileTab==='rankings'
        ? renderRankings()
        : renderStatistics()
    );
  }
  function rankingCandidates() {
    let items=state.data.items.filter(i=>i.type===state.media&&i.rating!==null&&inFolder(i));
    const available=[...new Set(items.map(decadeOf).filter(Boolean))].sort((a,b)=>a-b);
    if(!available.includes(Number(state.rankDecade)))state.rankDecade=available.at(-1)||null;
    if(!isLean()&&state.rankType==='decade')items=items.filter(i=>decadeOf(i)===Number(state.rankDecade));
    const scope=state.media+':'+(!isLean()&&state.rankType==='decade'?'decade:'+state.rankDecade:(isLean()?'top':state.rankType));
    const byScore=items.sort((a,b)=>(!isLean()&&state.rankType==='worst'?a.rating-b.rating:b.rating-a.rating)||a.title.localeCompare(b.title)||a.key.localeCompare(b.key));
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
    state.data.ranks[scope]=ids;commit();animateRankMove(positions);toast('Ranking updated.');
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
    const search=el('input',{type:'search',placeholder:'Find a rated title…','aria-label':'Search rated watched titles'});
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
      if(!matches.length)replacements.append(el('p',{class:'fine'},'No other rated titles match.'));
      else if(matches.length>30)replacements.append(el('p',{class:'fine'},'Showing 30 of '+matches.length+'. Search to narrow the list.'));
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
            el('button',{type:'button',class:'button compact','aria-pressed':String(slot===i),'data-focus-key':'replace:'+key,onclick:()=>{slot=i;refresh();search.focus({preventScroll:true});replacing.scrollIntoView({block:'nearest'});}},'Replace')));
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
      state.data.ranks[scope]=draft.slice();closeModal();commit();toast('Ranking saved.');
    });
    openQuickModal('Edit '+label,el('div',{class:'basher-ranking-editor'},
      el('p',{class:'fine'},'Arrange your favorites or replace any spot with another rated title. Ratings and watched history are unchanged.'),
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
    let portrait=null,blur=null,banner=null;
    const showPoster=path=>{
      if(!path||portrait)return;
      portrait=el('img',{class:'basher-hero-poster',alt:'',decoding:'async'});
      portrait.addEventListener('load',()=>{
        stage.setAttribute('data-has-poster','true');
        blur=el('img',{class:'basher-hero-blur',alt:'',decoding:'async',src:portrait.src});
        art.append(blur);if(stage.dataset.art!=='banner')stage.setAttribute('data-art','poster');
      },{once:true});
      portrait.addEventListener('error',()=>{portrait?.remove();portrait=null;stage.removeAttribute('data-has-poster');if(stage.dataset.art!=='banner')stage.setAttribute('data-art','none');},{once:true});
      art.append(portrait);portrait.src='https://image.tmdb.org/t/p/w342'+path;
    };
    const showBanner=path=>{
      if(!path||banner)return;
      banner=el('img',{class:'basher-hero-banner',alt:'',decoding:'async'});
      banner.addEventListener('load',()=>{stage.setAttribute('data-art','banner');},{once:true});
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
      podiumResizer=new ResizeObserver(check);podiumResizer.observe($('profile-content'));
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
    const {items,available,scope}=rankingCandidates(),filtered=folderScope()!=='all',mode=viewMode(rankingViewScope());
    const toolbar=el('div',{class:'ty-rank-toolbar basher-ranking-tabs secondary-control'},segment([['top','Top 10'],['worst','Worst 10'],['decade','By decade']],'rank-type',state.rankType),
      !isLean()&&state.rankType==='decade'&&available.length?select('Ranking decade','rank-decade',available.map(d=>[String(d),d+'s']),state.rankDecade):null);
    // Shared podium treatment for every ranked collection, regardless of its sort order.
    const featured=items.length>0;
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
    const editBar=el('div',{class:'basher-ranking-editbar'},
      el('div',{class:'basher-ranking-edit-actions'},
        el('button',{type:'button',class:'button primary compact',disabled:!items.length||filtered||transition,onclick:showRankingEditor},'Edit ranking'),
        el('button',{type:'button',class:'button secondary compact',onclick:showWatchedLibrary},'Watched ('+watchedCount+')')),
      viewControl(rankingViewScope()));
    return el('div',{class:'ty-rankings'},toolbar,editBar,
      items.length?el('div',{},leaders,rows.length?el('div',{class:'ty-ranked-grid '+(mode==='posters'?'ty-ranked-posters':'ty-ranked-list')},rows):null):empty('Your rankings begin with a rating',filtered?'No rated titles in this folder.':'Rate movies and series in your library to build a personal ranking.'),
      items.length&&!filtered?el('div',{class:'ty-rank-footer'},state.data.ranks[scope]?btn('Reset to rating order','reset-ranking',{variant:'quiet',compact:true}):null):null,
      items.length&&filtered?el('p',{class:'fine ty-rank-footer'},'Select All folders to edit the main ranking.'):null);
  }

  function average(items) {const rated=items.filter(x=>x.rating!==null);return rated.length?rated.reduce((sum,i)=>sum+i.rating,0)/rated.length:null;}
  function openStatTitles(heading,items){
    const rows=[...items].sort((a,b)=>a.title.localeCompare(b.title)||a.year-b.year);
    openQuickModal(heading+' · '+rows.length,el('div',{class:'basher-stat-list'},rows.map(t=>
      el('button',{type:'button',class:'basher-stat-link',onclick:()=>void perform(()=>openDetails(t.key))},
        el('span',{},t.title,t.year?' ('+t.year+')':''),el('small',{},t.rating!=null?score(t):t.status==='watching'?(t.watching==='next'?'Up Next':'Now'):statuses[t.status])))));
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
  function favoriteStat(items,label,key,transform=x=>x) {
    const groups=new Map();
    for(const i of items){
      const entries=key==='countries'?titleCountries(i):i[key];
      for(const name of new Set(entries.map(transform))){
        if(!groups.has(name))groups.set(name,[]);
        groups.get(name).push(i);
      }
    }
    const top=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))[0];
    return top?stat(label,top[0]+' ('+top[1].length+')',()=>openStatTitles(top[0],top[1])):stat(label,'Not enough data');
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
    const favoritePanel=advanced?el('section',{class:'panel section-block'},el('h2',{},'Your favorites'),
      favoriteStat(items,'Director','directors'),favoriteStat(items,'Actor','actors'),favoriteStat(items,'Studio','studios'),favoriteStat(items,'Country of origin','countries',countryName),
      el('p',{class:'fine'},'Most frequent credits among titles in this collection.')):notice('Advanced statistics are unavailable for your current plan.');
    const decadePanel=advanced?el('section',{class:'panel section-block'},el('h2',{},'Average by decade'),decades.length?decades.map(d=>{
      const subset=rated.filter(i=>decadeOf(i)===d),value=average(subset);
      return statBar(d+'s',value/10,[formatRating(value),el('span',{class:'fine'},' ('+subset.length+')')],()=>openStatTitles(d+'s',subset));
    }):el('p',{class:'muted'},'Rate titles with a release year to see decade averages.')):null;
    return el('div',{},el('div',{class:'section-heading'},el('h2',{},state.media==='movie'?'Movie statistics':'TV statistics')),metrics,
      el('div',{class:'panel'},
        stat('Watching now',now,()=>showArchiveGroup('watching',{stage:'now'})),
        stat('Up next',next,()=>showArchiveGroup('watching',{stage:'next'})),
        stat('Needs a rating',watched.length-rated.length,()=>showArchiveGroup('watched',{rating:'unrated'})),
        stat('Rated titles',rated.length,viewRated),
        stat('Known watched runtime',Math.round(timed.reduce((total,i)=>total+i.runtime,0)/60)+' h'+(state.media==='tv'?' (episode duration estimates)':''),timed.length?()=>openStatTitles('Known watched runtime',timed):null)),
      state.media==='movie'?releaseStatistics(items):null,favoritePanel,decadePanel);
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
  function avatarVisual(extra=''){
    const slot=avatarSlot();
    return el('div',{class:'avatar ty-profile-avatar '+extra,'aria-hidden':'true'},
      slot.url?el('img',{src:slot.url,alt:'',decoding:'async'}):(state.account?.username||'E').slice(0,1).toUpperCase());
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
    if(!state.account||transition||avatarWriting)return;
    if(!navigator.onLine){toast('Connect to the internet to change your profile picture.');return;}
    const slot=avatarSlot();
    openQuickModal('Profile picture',loading('Loading your picture…'));
    const token=state.detailToken;
    const current=()=>avatarCurrent(slot)&&state.detailToken===token&&$('modal').open;
    await ensureAvatar(true);if(!current())return;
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
    let image=null,selection=0;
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
      if(!current()||avatarWriting||!navigator.onLine)return;
      if(!remove&&!image)return;
      avatarWriting=true;save.disabled=true;cancel.disabled=true;chooser.disabled=true;status.textContent=remove?'Removing…':'Uploading…';
      try{
        const blob=remove?null:await encodeAvatar(canvas);
        if(!avatarCurrent(slot))return;
        if(remove)await cloud.removeAvatar(slot.id);else await cloud.saveAvatar(slot.id,blob);
        if(!avatarCurrent(slot))return;
        setAvatarBlob(slot,blob);repaintAvatar();
        if(current()){if(returnToProfile)void perform(returnToProfile);else closeModal();}
        toast(remove?'Profile picture removed.':'Profile picture updated.');
      }catch(error){if(current())status.textContent=safeError(error);}
      finally{avatarWriting=false;save.disabled=!image;cancel.disabled=false;chooser.disabled=false;}
    }
    const remove=slot.url?el('button',{type:'button',class:'button danger',onclick:()=>void perform(()=>changeAvatar(true))},'Remove picture'):null;
    const form=el('form',{class:'ty-avatar-form'},el('div',{class:'ty-avatar-stage'},oldPicture,canvas),field('Choose image',chooser,'JPEG, PNG or WebP. The saved picture is cropped and resized to 512 × 512.'),cropControls,status,el('div',{class:'dialog-actions'},cancel,remove,save));
    form.addEventListener('submit',event=>{event.preventDefault();void perform(()=>changeAvatar(false));});
    set('modal-body',form);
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
      el('div',{class:'ty-profile-editor-avatar'},avatarVisual(),el('h3',{},state.account.username)),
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
      field('Username',username,'1–40 characters'),field('Biography',bio),count,status,
      el('div',{class:'dialog-actions'},cancel,save),
      el('div',{class:'ty-profile-editor-foot'},signout));
    form.addEventListener('submit',event=>{event.preventDefault();void perform(async()=>{
      if(!current()||profileWritePending)return;
      if(!username.value.trim()||username.value.trim().length>40||bio.value.trim().length>500){status.textContent='Enter a valid username and a biography of no more than 500 characters.';return;}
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
  function renderSettings() {
    const p=state.prefs;
    if(modusSection==='account')void ensureAvatar();
    const swatches=el('div',{class:'swatches'},Object.entries(accents).map(([name,color])=>el('button',{type:'button',class:'swatch',title:name,'aria-label':name,'aria-pressed':String(p.accent===name),style:{'--swatch':color},'data-action':'accent','data-value':name})),
      el('input',{class:'custom-color',type:'color','aria-label':'Custom accent color',title:'Custom accent',value:p.custom,'data-change':'custom-color'}));
    const appearancePanel=settingsGroup('Appearance',
      setting('Theme','',segment([['dark','Dark'],['light','Light']],'theme',p.theme)),
      setting('Accent color','',swatches),
      setting('Font','',select('Font','font',[['system','System'],['cinzel','Cinzel / Palatino'],['trajan','Trajan / Copperplate'],['editorial','Editorial serif'],['rounded','Rounded'],['tyche','Tyche']],p.font)),
      setting('Persona icon','',profileChoices()),
      setting('Text size','',segment([['small','Small'],['medium','Medium'],['large','Large']],'size',p.size)),
      setting('Interface','Automatic adapts to your screen. Compact groups filters into menus; Full shows all controls.',segment([['automatic','Automatic'],['compact','Compact'],['full','Full']],'interface',p.mode)),
      setting('Reset appearance','',btn('Restore defaults','restore-appearance',{compact:true})));
    const counts=state.data.items.length+' titles · '+state.data.folders.length+' folders';
    const syncStatus=state.cloudError||(state.syncing?'Syncing…':!navigator.onLine?'Offline · changes saved locally':state.cloudVersion===null?'First sync required':state.dirty?'Changes pending':'Synced · Cloud revision '+state.cloudVersion)+ ' — '+counts;
    const accountPanel=settingsGroup('Account & profile',
      state.account?el('div',{class:'ty-modus-identity'},
        el('div',{class:'ty-modus-person'},avatarVisual(),el('div',{class:'ty-modus-identity-text'},
          el('h3',{},state.account.username),state.account.bio?el('p',{class:'profile-bio muted'},state.account.bio):null)),
        btn('Edit','edit-profile',{compact:true,attrs:{disabled:transition,'aria-label':'Edit profile'}})):
        setting('Explore','Local library',el('div',{class:'basher-auth-settings'},btn('Sign in','auth',{compact:true,attrs:{'data-mode':'signin'}}),btn('Create account','auth',{compact:true,attrs:{'data-mode':'signup'}}))),
      state.account?setting('Sign-in & security','Manage your email and password.',btn('Manage','account-security',{compact:true,attrs:{disabled:transition||authPending}})):null,
      state.account?setting('Cloud synchronization',syncStatus,btn(state.syncing?'Syncing…':'Sync now','sync',{compact:true,attrs:{disabled:state.syncing||transition||!navigator.onLine}})):null,
      state.account&&state.explore.items.length?setting('Explore library',state.explore.items.length+' separate local title(s)',state.cloudVersion!==null?btn('Review local data','merge',{compact:true}):null):null,
      state.account&&state.cloudStatus==='error'?setting('Session recovery','',btn('Sign in again','auth',{compact:true,attrs:{'data-mode':'signin'}})):null);
    const dataPanel=settingsGroup('Data & privacy',
      setting('Library backup','Includes ratings, folders and rankings.',btn('Export JSON','export',{compact:true})),
      state.account&&state.explore.items.length?setting('Explore backup','',btn('Export local JSON','export-local',{compact:true})):null,
      setting('Discovery cache','',btn('Clear cache','clear-cache',{compact:true})),
      setting('Reset preferences','Does not delete your library.',btn('Reset','restore-defaults',{compact:true})),
      !state.account?setting('Delete local library','Permanently removes titles, ratings, folders and rankings from this device.',btn('Delete library','delete-library',{variant:'danger',compact:true,attrs:{disabled:state.syncing||transition}})):null);
    const connectionPanel=settingsGroup('About',
      !cloud.configured()?setting('Connection','Supabase is not configured.'):null,
      setting('Metadata','Film Ledger uses the TMDB API but is not endorsed or certified by TMDB. Watch-provider data is supplied via TMDB / JustWatch.'),
      setting('Version','Basher 1.5.11 · Archive & statistics'));
    if(isLean()){
      for(const row of appearancePanel.querySelectorAll('.setting'))if(!row.querySelector('[data-action="size"],[data-action="interface"]'))row.remove();
      for(const row of dataPanel.querySelectorAll('.setting'))if(!row.querySelector('[data-action="export"],[data-action="export-local"]'))row.remove();
      for(const row of connectionPanel.querySelectorAll('.setting'))if(row.querySelector('h3')?.textContent!=='Metadata')row.remove();
    }
    const sections=[['account','Profile',accountPanel],['appearance','Appearance',appearancePanel],['data','Data & privacy',dataPanel],['about','About',connectionPanel]];
    const nav=el('div',{class:'filters ty-modus-nav',role:'group','aria-label':'Settings sections'},
      sections.map(([key,label])=>pressed(label,'modus-section',key,modusSection===key,'chip',{'aria-controls':'modus-'+key,'data-focus-key':'modus:'+key})));
    for(const [key,label,panel] of sections){
      panel.id='modus-'+key;panel.setAttribute('aria-label',label);panel.hidden=key!==modusSection;
    }
    set('settings-content',nav,sections.map(x=>x[2]));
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
    explore:()=>{state.prefs.explored=true;savePrefs();closeModal();renderShell();navigate('library');},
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
    'retry-ask':()=>{if(state.chat.at(-1)?.role==='user')void sendAsk(state.chat.at(-1).content,true);},
    'clear-chat':()=>{if(!state.askBusy){state.chat=[];state.askError='';renderAsk();}},
    'profile-tab':b=>{state.profileTab=b.dataset.value;renderProfile();},
    'profile-media':b=>switchMedia(b.dataset.value),
    'rank-type':b=>{state.rankType=b.dataset.value;renderProfile();},
    'reset-ranking':()=>{if(folderScope()!=='all')return;delete state.data.ranks[rankingCandidates().scope];commit();toast('Rating order restored.');},
    theme:b=>{state.prefs.theme=b.dataset.value;savePrefs();renderSettings();},
    accent:b=>{state.prefs.accent=b.dataset.value;savePrefs();renderSettings();},
    size:b=>{state.prefs.size=b.dataset.value;savePrefs();renderSettings();},
    'ty-pose':b=>{const key=b.dataset.value;if(Object.hasOwn(tychePoses,key)){state.prefs.pose=key;savePrefs();renderSettings();}},
    interface:b=>{state.prefs.mode=valid(b.dataset.value,['automatic','compact','full'],'automatic');savePrefs();renderSettings();},
    'restore-appearance':()=>confirmAction('Restore appearance?','This restores the default colors, font, layout and icon. Your titles and account are unchanged.','Restore appearance',()=>{resetAppearance();closeModal();}),
    'restore-defaults':()=>confirmAction('Restore original defaults?','This resets all interface preferences, filters and view modes, but does not remove titles.','Restore defaults',()=>{
      state.prefs=cleanPrefs({...defaults,explored:true});state.tab='watchlist';state.decade='all';state.folder='all';state.releaseFilter='all';state.ratingFilter='all';state.watchStage='next';state.genres.clear();state.searchDecade='all';state.query='';state.searchRequest++;state.search={status:'idle',items:[]};state.profileTab='rankings';state.media='movie';
    state.libraryQuery={};state.searchTab='recommended';
    state.discoveryRequest++;clearTycheRequests();state.discoveryStarted=false;
    state.recommended={status:'idle',items:[]};
    state.seasonal={status:'idle',items:[]};
    state.searchNeedsRefresh=false;
    state.rankType='top';state.rankDecade=null;savePrefs();closeModal();renderPage();toast('App preferences restored.');
    }),
    'modus-section':b=>{if(['account','appearance','data','about'].includes(b.dataset.value)){modusSection=b.dataset.value;renderSettings();$('settings-content').querySelector('[data-focus-key="modus:'+modusSection+'"]')?.focus({preventScroll:true});}},
    sync:()=>void perform(async()=>{await sync({force:true,allowInitialize:true});toast(state.cloudStatus==='synced'?'Library synced. Original legacy data unchanged.':state.cloudStatus==='pending'?'Local changes are queued for synchronization.':state.cloudError||'Sync is unavailable right now.');renderPage();}),
    merge:offerMerge,'sign-out':()=>void perform(signOut),
    export:()=>exportData(state.data,state.account?'account':'local'),'export-local':()=>exportData(state.explore,'local'),
    'clear-cache':()=>{metadataCacheEpoch++;stopReleaseJob();releases.clear();removeKey(releaseCacheKey);metadataRequests.clear();heroLookups.clear();discoveryCache={};sortExtras.clear();sortWork.clear();removeKey(KEYS.cache);state.runtimeCache.clear();state.searchRequest++;state.discoveryRequest++;clearTycheRequests();state.search={status:'idle',items:[]};state.recommended={status:'idle',items:[]};state.seasonal={status:'idle',items:[]};state.discoveryStarted=false;state.searchNeedsRefresh=!!queryConfig('search');toast('Discovery cache cleared.');},
    'delete-library':deleteLibrary
  };
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-nav],[data-action]');
    if(!button||button.disabled)return;
    const nav=button.dataset.nav;if(nav){event.preventDefault();navigate(nav);return;}
    const action=button.dataset.action;
    if(action?.startsWith('view:')){
      const name=action.slice(5);if(Object.hasOwn(state.prefs.views,name)&&name.startsWith(state.media+':')&&modes.includes(button.dataset.value)){state.prefs.views[name]=button.dataset.value;savePrefs();renderPage();}
    }else if(actions[action])void perform(()=>actions[action](button));
  });
  document.addEventListener('change',event=>{
    const target=event.target,action=target.dataset.change;
    if(!action)return;
    if(action==='sort'){state.prefs.sort=target.value;savePrefs();renderLibrary();}
    if(action==='recommendation-source'){recSeed=target.value;void getRecommended(1,true);}
    if(action==='search-decade'){state.searchDecade=target.value;rerunFilteredSearch();}
    if(action==='library-release'&&state.media==='movie'&&releaseOptions.some(([id])=>id===target.value)){state.releaseFilter=target.value;renderLibrary();}
    if(action==='library-rating'&&state.tab==='watched'&&Object.hasOwn(ratingLabels,target.value)){state.ratingFilter=target.value;renderLibrary();}
    if(action==='rank-decade'){state.rankDecade=Number(target.value);renderProfile();}
    if(action==='font'){state.prefs.font=target.value;savePrefs();renderSettings();}
    if(action==='custom-color'){state.prefs.custom=target.value;state.prefs.accent='Custom';savePrefs();renderSettings();}
  });
  document.addEventListener('input',event=>{
    if(event.target.id==='query'){state.query=event.target.value;tycheRequests.search++;state.search={status:'idle',items:[]};syncClearQuery();renderSearchResults();}
    if(event.target.dataset.change==='custom-color'){state.prefs.custom=event.target.value;state.prefs.accent='Custom';appearance();}
  });
  $('clear-query').addEventListener('click',clearQuery);
  document.addEventListener('keydown',event=>{
    if(state.page!=='search'||$('shell').hidden||$('modal').open||event.ctrlKey||event.metaKey||event.altKey||event.key!=='/')return;
    const target=event.target;
    if(target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName))return;
    event.preventDefault();$('query').focus({preventScroll:false});
  });
  $('search-form').addEventListener('submit',event=>{event.preventDefault();state.query=$('query').value;void runSearch();});
  window.addEventListener('hashchange',()=>{if(!$('shell').hidden)navigate(location.hash.slice(1),{focus:false});});
  window.addEventListener('online',()=>{renderHeader();if(state.account)void perform(async()=>{
    try {const user=await cloud.verifiedUser();if(user?.id===state.account?.id){state.account=cloud.entitlements.fromUser(user,true);rememberAccount();}}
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
    if(id==='reel'){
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
    const tabs=$('library-tabs'),headerRow=$('library-summary')?.closest('.library-header-row');
    if(tabs&&headerRow&&tabs.parentElement===headerRow.parentElement){
      const wrap=el('div',{class:'ty-library-top'});
      tabs.before(wrap);wrap.append(tabs,headerRow);
    }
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
    fav.href='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="none" stroke="'+color+'" stroke-linejoin="round" stroke-width="2.3" d="'+tychePaths.clapper+'"/></svg>');
  }
  function reducedMotion(){return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
  function tycheMotion(){
    if(!window.IntersectionObserver||!window.MutationObserver||reducedMotion())return;
    const selector='.poster-card,.list-card,.settings-group,.rank-row,.community-grid article,.ty-results-heading,.sort-chips,.genre-grid';
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        const node=entry.target;observer.unobserve(node);
        if(!reducedMotion()&&!node.contains(document.activeElement))node.classList.add('ty-enter');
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
        c.addedNodes.forEach(el=>watch(el,n=>{if(n.getBoundingClientRect().top>window.innerHeight*.85)observer.observe(n)}));
      }
    }).observe($('main'),{subtree:true,childList:true});
  }

  function tycheModeChanged(){
    clearTycheRequests();state.discoveryStarted=false;
    for(const key of ['search','recommended','seasonal'])state[key]={status:'idle',items:[]};
    state.searchNeedsRefresh=!!queryConfig('search');
  }
  // In-app pull-to-refresh. Start only at the top of a phone's content,
  // leave the fixed navigation in place, and refresh the active data source.
  // Never reload the document, clear storage, or initialize a cloud library.
  async function refreshCurrentPage(){
    if(transition||!navigator.onLine){toast('Offline — saved information is unchanged.');return;}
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
      if(state.generation===generation&&state.page===page&&!$('modal').open)renderPage();
    }
  }
  function installPullRefresh(){
    const main=$('main'),indicator=$('basher-pull-refresh');
    if(!main||!indicator)return;
    const reel=tycheIcon('reel'),label=el('span',{class:'sr-only',role:'status','aria-live':'polite'});
    indicator.replaceChildren(reel,label);
    let start=null,distance=0,busy=false;
    const mobile=()=>window.matchMedia('(pointer:coarse) and (max-width:900px)').matches;
    const blocked=()=>!mobile()||$('shell').hidden||$('modal').open||transition||busy;
    const draw=(pixels,mode)=>{
      distance=pixels;indicator.dataset.phase=mode;
      indicator.style.setProperty('--pull-height',pixels+'px');
      indicator.style.setProperty('--pull-turn',Math.round(pixels*3.5)+'deg');
    };
    const reset=()=>{start=null;draw(0,'idle');label.textContent='';};
    main.addEventListener('touchstart',event=>{
      if(blocked()||event.touches.length!==1||window.scrollY>1||event.target.closest('input,textarea,select,[contenteditable="true"]')){start=null;return;}
      const finger=event.touches[0];start={x:finger.clientX,y:finger.clientY,id:finger.identifier,page:state.page,media:state.media,generation:state.generation};
    },{passive:true});
    main.addEventListener('touchmove',event=>{
      if(!start)return;
      if(blocked()||event.touches.length!==1||state.page!==start.page||state.media!==start.media||state.generation!==start.generation||window.scrollY>1){reset();return;}
      const finger=event.touches[0],dy=finger.clientY-start.y,dx=finger.clientX-start.x;
      if(finger.identifier!==start.id||(!distance&&(dy<0||Math.abs(dx)>Math.max(8,dy)))){reset();return;}
      if(!distance&&dy<8)return;
      if(!event.cancelable){reset();return;}
      event.preventDefault();
      const pixels=Math.min(80,Math.max(0,dy*.55));
      draw(pixels,pixels>=56?'ready':'pulling');
    },{passive:false});
    main.addEventListener('touchcancel',()=>{if(!busy)reset()},{passive:true});
    main.addEventListener('touchend',()=>{
      if(!start)return;
      const ready=distance>=56&&!blocked()&&state.page===start.page&&state.media===start.media&&state.generation===start.generation;
      start=null;
      if(!ready){reset();return;}
      busy=true;draw(52,'refreshing');label.textContent='Refreshing';
      // Let the reel be visible briefly even when local data refreshes instantly.
      void Promise.all([perform(refreshCurrentPage),new Promise(resolve=>setTimeout(resolve,400))]).finally(()=>{busy=false;reset();});
    },{passive:true});
  }
  try{brandTyche();tycheMotion()}catch(err){console.warn('Tyche decorations unavailable',err)}
  try{installPullRefresh()}catch(err){console.warn('Pull refresh unavailable',err)}
  void perform(bootstrap);
})();
