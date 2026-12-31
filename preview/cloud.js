/* Film Ledger cloud adapter - forced working TMDB */
(() => {
  'use strict';
  const AUTH_STORAGE_KEY = 'film-ledger-preview-auth-v2';
  const CONFIG = Object.freeze({
    url: 'https://dmwxmyoowfdljjbupgni.supabase.co',
    anonKey: 'sb_publishable_hXjrysPU7Me8JbCWwasTYw_b7QfOQ8Z',
    tmdbFunction: 'tmdb',
    sdkUrl: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4'
  });

  let clientPromise;

  function loadSDK() {
    if (globalThis.supabase?.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CONFIG.sdkUrl;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('SDK failed'));
      document.head.append(script);
    });
  }

  async function getClient() {
    if (!clientPromise) {
      clientPromise = loadSDK().then(() =>
        globalThis.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
          auth: { persistSession: true, storageKey: AUTH_STORAGE_KEY }
        })
      );
    }
    return clientPromise;
  }

  // This ALWAYS sends a valid body. Ignore path and params for now.
  async function tmdb() {
    const c = await getClient();
    const body = {
      action: "search",
      media: "movie",
      kind: "title",
      query: "inception"
    };

    console.log("HARDCODED body:", body);

    const result = await c.functions.invoke(CONFIG.tmdbFunction, { body });
    if (result.error) {
      console.error(result.error);
      throw new Error(result.error.message || "Failed");
    }
    return result.data;
  }

  // Basher 1.0: recovery-only connection, never writes library/profile data.
  const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const str = x => typeof x === 'string' ? x.trim() : '';
  const list = x => (Array.isArray(x) ? x : str(x).split(/[,;|]/)).map(str).filter(Boolean);
  const iso = x => {
    if (typeof x === 'number' && Number.isFinite(x) && x > 0 && x < 8640000000000000) {
      const d = new Date(x < 100000000000 ? x * 1000 : x);
      return Number.isFinite(d.getTime()) ? d.toISOString() : '';
    }
    if (!str(x)) return '';
    const date = new Date(x);
    return Number.isFinite(date.getTime()) ? date.toISOString() : '';
  };
  const poster = x => {
    const value = str(x);
    const path = /^\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i;
    if (path.test(value)) return value;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.hostname !== 'image.tmdb.org') return '';
      const match = url.pathname.match(/^\/t\/p\/(?:w\d+|original)(\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp))$/i);
      return match ? match[1] : '';
    } catch { return ''; }
  };
  function convertLegacy(value) {
    let legacy;
    try { legacy = typeof value === 'string' ? JSON.parse(value) : value; }
    catch { throw new Error('The saved library could not be decoded. No cloud data was changed.'); }
    if (!obj(legacy) || !Array.isArray(legacy.movies) || !Array.isArray(legacy.folders)) {
      throw new Error('The original library snapshot was not found. No cloud data was changed.');
    }
    const folderNames = new Map();
    const folders = [];
    for (const raw of legacy.folders) {
      const name = str(raw);
      if (!name || folderNames.has(name)) continue;
      const id = 'legacy-folder:' + encodeURIComponent(name);
      folderNames.set(name,id);
      folders.push({id,name});
    }
    const items = new Map(), rankEntries = new Map();
    let skipped = 0, duplicates = 0;
    for (const raw of legacy.movies) {
      if (!obj(raw)) { skipped++; continue; }
      const type = raw.mediaType, tmdbId = Number(raw.tmdbId), title = str(raw.title);
      if (!['movie','tv'].includes(type) || !Number.isSafeInteger(tmdbId) || tmdbId <= 0 || !title) {
        skipped++; continue;
      }
      const key = type + ':' + tmdbId;
      const rating = typeof raw.rating === 'number' && Number.isFinite(raw.rating) && raw.rating >= 0 && raw.rating <= 100
        ? Math.round(raw.rating * 10) / 100 : null;
      const status = rating !== null || raw.status === 'watched' ? 'watched' : ['next','watching'].includes(raw.status) ? 'watching' : 'watchlist';
      const addedAt = iso(raw.addedAt) || iso(raw.added) || '1970-01-01T00:00:00.000Z';
      const statusAt = status === 'watched' ? iso(raw.watchedDate) || addedAt : addedAt;
      const memberships = [...(Array.isArray(raw.folders) ? raw.folders : []), raw.folder]
        .map(str).map(f=>folderNames.get(f)).filter(Boolean);
      const item = {
        key,type,tmdbId,title,year:typeof raw.year==='number' ? raw.year:null,
        posterPath:poster(raw.poster),overview:typeof raw.overview==='string'?raw.overview:'',
        genres:list(raw.genre),runtime:typeof raw.runtime==='number'&&raw.runtime>0?raw.runtime:null,
        directors:list(raw.director),actors:list(raw.cast),countries:list(raw.origin),language:str(raw.language),
        status,watching:raw.status==='watching'?'now':'next',rating,
        note:typeof raw.notes==='string'?raw.notes:undefined,
        folderIds:[...new Set(memberships)],addedAt,statusAt,updatedAt:statusAt,
        detailsLoaded:false,
        ...(typeof raw.favorite==='boolean'?{favorite:raw.favorite}:{}),
        ...(typeof raw.season==='string'?{legacySeason:raw.season}:{}),
        ...(typeof raw.series==='string'?{legacySeries:raw.series}:{}),
        ...(typeof raw.order==='number'&&Number.isFinite(raw.order)?{legacyOrder:raw.order}:{}),
        ...(typeof raw.watchedDate==='string'?{legacyWatchedDate:raw.watchedDate}:{})
      };
      const previous = items.get(key);
      if (previous) {
        duplicates++;
        // Keep the record with the strongest evidence of a watched/rated title,
        // combining folder memberships. The original duplicates remain on the server.
        const keep = previous.rating!==null&&item.rating===null || previous.status==='watched'&&item.status!=='watched' ? previous : item;
        const other = keep===previous?item:previous;
        items.set(key,{...keep,posterPath:keep.posterPath||other.posterPath,overview:keep.overview||other.overview,note:keep.note||other.note,
          folderIds:[...new Set([...previous.folderIds,...item.folderIds])]});
      } else items.set(key,item);
      if (Number.isInteger(raw.rankAllTime) && raw.rankAllTime >= 0 && raw.rankAllTime <= 9 && rating !== null) {
        const previousRank=rankEntries.get(key);
        if (!previousRank || raw.rankAllTime < previousRank.rank) rankEntries.set(key,{key,type,rank:raw.rankAllTime});
      }
    }
    if (legacy.movies.length && !items.size) throw new Error('No valid titles could be recovered. The original library is unchanged.');
    const ranks = {};
    for (const type of ['movie','tv']) {
      const ordered=[...rankEntries.values()].filter(r=>r.type===type&&items.get(r.key)?.rating!==null).sort((a,b)=>a.rank-b.rank).map(r=>r.key);
      if (ordered.length) ranks[type+':top']=ordered;
    }
    return {
      version:2, items:[...items.values()], folders, ranks,
      recovery:{sourceCount:legacy.movies.length, uniqueCount:items.size, skipped,duplicates}
    };
  }
  function requestedError(error, fallback) {
    return new Error(typeof error?.message === 'string' && error.message.length <= 300 ? error.message : fallback);
  }
  async function session() {
    const c = await getClient();
    const {data,error} = await c.auth.getSession();
    if(error) throw requestedError(error,'Could not read the account session.');
    return data?.session || null;
  }
  async function authenticatedUser(c) {
    const {data,error}=await c.auth.getUser();
    if(error||!data?.user?.id) throw new Error('Your account session could not be verified. Please sign in again.');
    return data.user;
  }
  async function verifiedUser() {
    const c = await getClient();
    const user = await authenticatedUser(c);
    // Read only the display fields belonging to the authenticated user.
    const {data} = await c.from('profiles').select('username,bio').eq('id',user.id).maybeSingle();
    return {id:user.id, user_metadata:{username:str(data?.username)||str(user.user_metadata?.username)||'Patron',bio:str(data?.bio)}};
  }
  function profileFields(row){
    return {username:typeof row.username==='string'?row.username:'',bio:typeof row.bio==='string'?row.bio:''};
  }
  async function loadProfile(accountId){
    const c=await getClient(), user=await authenticatedUser(c);
    if(user.id!==accountId)throw new Error('Account mismatch. Sign in again.');
    const {data,error}=await c.from('profiles').select('username,bio').eq('id',user.id).maybeSingle();
    if(error)throw requestedError(error,'Unable to read profile.');
    if(!data)throw new Error('Your profile record is missing. No changes were made.');
    if((await authenticatedUser(c)).id!==accountId)throw new Error('Account changed while loading the profile.');
    return profileFields(data);
  }
  async function updateProfile(accountId,details){
    // Only the two explicitly authorized profile columns are writable.
    if(!obj(details)||Object.keys(details).some(k=>!['username','bio'].includes(k))||typeof details.username!=='string'||typeof details.bio!=='string')
      throw new Error('Only username and biography can be edited here.');
    const username=details.username.trim(),bio=details.bio.trim();
    if(!username||username.length>40||/[\u0000-\u001f\u007f]/.test(username))throw new Error('Enter a username between 1 and 40 characters.');
    if(bio.length>500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(bio))throw new Error('Biography must be 500 characters or fewer.');
    const c=await getClient(),user=await authenticatedUser(c);
    if(user.id!==accountId)throw new Error('Account mismatch. Sign in again.');
    const {data,error}=await c.from('profiles').update({username,bio}).eq('id',user.id).select('username,bio').maybeSingle();
    if(error)throw requestedError(error,'Profile changes could not be saved.');
    if(!data)throw new Error('Profile update was not confirmed. Reopen your profile before retrying.');
    if((await authenticatedUser(c)).id!==accountId)throw new Error('Account changed while updating the profile.');
    return profileFields(data);
  }
  const AVATAR_BUCKET='film-ledger-avatars';
  const AVATAR_LIMIT=2*1024*1024;
  async function avatarAccess(accountId){
    const c=await getClient(),user=await authenticatedUser(c);
    if(user.id!==accountId)throw new Error('Account mismatch. Sign in again.');
    return {client:c,bucket:c.storage.from(AVATAR_BUCKET),path:user.id+'/avatar.jpg',folder:user.id};
  }
  async function avatarPresent(access){
    const {data,error}=await access.bucket.list(access.folder,{limit:10,search:'avatar.jpg'});
    if(error||!Array.isArray(data))throw requestedError(error,'Could not check avatar storage.');
    return data.some(file=>file.name==='avatar.jpg');
  }
  async function checkAvatarBlob(blob){
    if(!(blob instanceof Blob)||blob.size<4||blob.size>AVATAR_LIMIT)throw new Error('Avatar must be a JPEG image under 2 MB.');
    const signature=new Uint8Array(await blob.slice(0,3).arrayBuffer());
    if(signature[0]!==255||signature[1]!==216||signature[2]!==255)throw new Error('Avatar is not a valid JPEG.');
  }
  async function loadAvatar(accountId){
    const access=await avatarAccess(accountId);
    if(!await avatarPresent(access)){
      if((await authenticatedUser(access.client)).id!==accountId)throw new Error('Account changed while loading avatar.');
      return null;
    }
    const {data,error}=await access.bucket.download(access.path);
    if(error)throw requestedError(error,'Could not download avatar.');
    await checkAvatarBlob(data);
    if((await authenticatedUser(access.client)).id!==accountId)throw new Error('Account changed while loading avatar.');
    return new Blob([data],{type:'image/jpeg'});
  }
  async function saveAvatar(accountId,blob){
    await checkAvatarBlob(blob);
    if(blob.type!=='image/jpeg')throw new Error('Choose a valid JPEG avatar.');
    const access=await avatarAccess(accountId);
    const {data,error}=await access.bucket.upload(access.path,blob,{upsert:true,contentType:'image/jpeg',cacheControl:'0'});
    if(error)throw requestedError(error,'Avatar upload failed.');
    if(!data||data.path!==access.path)throw new Error('Avatar upload was not confirmed. Reopen the avatar editor before retrying.');
    if((await authenticatedUser(access.client)).id!==accountId)throw new Error('Account changed while uploading avatar.');
  }
  async function removeAvatar(accountId){
    const access=await avatarAccess(accountId);
    const {error}=await access.bucket.remove([access.path]);
    if(error)throw requestedError(error,'Could not remove avatar.');
    if(await avatarPresent(access))throw new Error('Avatar removal was not confirmed.');
    if((await authenticatedUser(access.client)).id!==accountId)throw new Error('Account changed while removing avatar.');
  }
  async function signIn(email, password) {
    const c=await getClient();
    const {data,error}=await c.auth.signInWithPassword({email,password});
    if(error) throw requestedError(error,'Sign-in failed.');
    if(!data?.session || !data?.user) throw new Error('Sign-in did not create a session. Please verify your existing account.');
    return data;
  }
  async function signOut() {
    const c=await getClient();
    const {error}=await c.auth.signOut({scope:'local'});
    if(error) throw requestedError(error,'Sign-out failed.');
    return {};
  }
  async function onAuthChange(callback) {
    const c=await getClient();
    const {data}=c.auth.onAuthStateChange((event, value)=>setTimeout(()=>callback(event,value),0));
    return data?.subscription;
  }
  const SYNC_TABLE='film_ledger_libraries';
  const validRevision=n=>Number.isSafeInteger(n)&&n>0&&n<Number.MAX_SAFE_INTEGER;
  const validSnapshot=s=>obj(s)&&s.version===2&&Array.isArray(s.items)&&Array.isArray(s.folders)&&obj(s.ranks);
  const conflict=()=>Object.assign(new Error('The cloud library changed on another device. Retrying with its latest revision.'),{code:'LEDGER_CONFLICT'});
  async function loadLibrary(accountId) {
    const c=await getClient(), user=await authenticatedUser(c);
    if(user.id!==accountId) throw new Error('Account mismatch. Please sign in again.');
    const {data:row,error:readError}=await c.from(SYNC_TABLE).select('snapshot,revision').eq('user_id',user.id).maybeSingle();
    if(readError) throw new Error('Could not read secure cloud storage. No cloud data was changed.');
    if(row!==null && row!==undefined) {
      if(!validSnapshot(row.snapshot)||!validRevision(row.revision)) throw new Error('The cloud library format is invalid. Saving has stopped to protect your data.');
      const current=await authenticatedUser(c);
      if(current.id!==accountId) throw new Error('Account changed while loading your library.');
      return {...row.snapshot,cloudRevision:row.revision};
    }
    // No canonical sync row yet. Read the original legacy snapshot without changing it.
    const {data,error}=await c.from('profiles').select('library').eq('id',user.id).maybeSingle();
    if(error || !data || data.library===null || data.library===undefined) throw new Error('Could not read your original saved library. No cloud data was changed.');
    const current=await authenticatedUser(c);
    if(current.id!==accountId) throw new Error('Account changed while loading your library.');
    const converted=convertLegacy(data.library);
    if(converted.recovery.skipped||converted.recovery.duplicates)
      throw new Error('The original snapshot has unmatched or duplicate entries. Initial synchronization has paused to protect your data.');
    return {...converted,cloudRevision:null};
  }
  async function saveLibrary(accountId,snapshot,expectedRevision) {
    if(!validSnapshot(snapshot)||!(expectedRevision===null||validRevision(expectedRevision))) {
      throw new Error('The cloud save was stopped because the snapshot or revision is invalid.');
    }
    const c=await getClient(), user=await authenticatedUser(c);
    if(user.id!==accountId) throw new Error('Account mismatch. Please sign in again.');
    // Only app-normalized v2 data is saved; the legacy profile JSON and secrets are never uploaded.
    const value={version:2,items:snapshot.items,folders:snapshot.folders,ranks:snapshot.ranks};
    const revision=expectedRevision===null?1:expectedRevision+1;
    if(!validRevision(revision)) throw new Error('Cloud revision limit reached. Saving has stopped.');
    const record={snapshot:value,revision,updated_at:new Date().toISOString()};
    let result;
    if(expectedRevision===null) {
      // A primary key collision means another device initialized first. Never upsert blindly.
      result=await c.from(SYNC_TABLE).insert({user_id:user.id,...record}).select('revision').maybeSingle();
      if(result.error?.code==='23505') throw conflict();
    } else {
      result=await c.from(SYNC_TABLE).update(record).eq('user_id',user.id).eq('revision',expectedRevision).select('revision').maybeSingle();
    }
    if(result.error) throw new Error('Cloud save was not confirmed. Your device has retained its local changes; retry Sync now.');
    if(!result.data) throw conflict();
    if(result.data.revision!==revision) throw new Error('Cloud save confirmation is invalid. Local changes are retained.');
    const current=await authenticatedUser(c);
    if(current.id!==accountId) throw new Error('Account changed while saving. Sign in again before retrying.');
    return revision;
  }
  const blocked=async()=>{throw new Error('Cloud library deletion is disabled until account management is complete.');};
  globalThis.FilmCloud = {
    configured:()=>true, tmdb,
    session, verifiedUser, signIn, loadProfile, updateProfile, loadAvatar, saveAvatar, removeAvatar,
    signUp:async()=>{throw new Error('Account creation will be restored in Basher 1.2. Sign in with your existing account.');},
    signOut, onAuthChange, loadLibrary, saveLibrary, deleteLibrary:blocked,
    ask:async()=>{throw new Error('Ask will be restored in a later Basher update.');},
    entitlements:{
      fromUser:(user,verified)=>({id:user.id,username:str(user.user_metadata?.username)||'Patron',bio:str(user.user_metadata?.bio),plan:'standard',isOwner:false,verified:verified===true}),
      allows:(account,feature)=>feature==='cloudSync'?Boolean(account?.id):feature!=='ask',
      folderLimit:()=>100
    }
  };
})();
