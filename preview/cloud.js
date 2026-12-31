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

  // The project allowlists this HTTPS callback. It is shared by the web/PWA
  // and local PC build, and never installs an auth session in the main app.
  const AUTH_REDIRECT='https://mainiak72.github.io/film-ledger/confirm.html';
  let clientPromise;

  function loadSDK() {
    if (globalThis.supabase?.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CONFIG.sdkUrl;
      script.onload = () => resolve();
      script.onerror = () => {script.remove();reject(new Error('Could not load account services. Check your connection and retry.'));};
      document.head.append(script);
    });
  }

  async function getClient() {
    if (!clientPromise) {
      clientPromise = loadSDK().then(() =>
        globalThis.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
          auth: { persistSession: true, storageKey: AUTH_STORAGE_KEY, flowType:'implicit', detectSessionInUrl:false }
        })
      ).catch(error=>{clientPromise=undefined;throw error;});
    }
    return clientPromise;
  }

  // Basher: use typed search requests and the repository's documented GET path proxy.
  // Keep TMDB credentials on Supabase. Never substitute a hardcoded title or unrelated response.
  let tmdbRetryUntil=0;
  function tmdbError(status=0,retryAfter='') {
    if(status===429) {
      const seconds=Number(retryAfter),date=Date.parse(retryAfter);
      const delay=retryAfter&&Number.isFinite(seconds)&&seconds>=0?seconds*1000:
        Number.isFinite(date)?Math.max(0,date-Date.now()):30000;
      tmdbRetryUntil=Math.max(tmdbRetryUntil,Date.now()+Math.max(1000,delay));
      const error=new Error('The metadata service is rate-limited. Please wait and try again.');
      error.code='TMDB_RATE_LIMIT';return error;
    }
    const error=new Error(status===401||status===403?'The metadata service denied access (HTTP '+status+'). Check the Supabase TMDB function access settings.':
      status?'The metadata service returned HTTP '+status+'. Retry, or check the TMDB function if this persists.':
      'Could not reach the metadata service. Check your connection and try again.');
    error.status=status;return error;
  }
  function tmdbRequest(path,params) {
    const match=/^\/(search|discover)\/(movie|tv)$/.exec(path);
    if(!match&&!/^\/trending\/(movie|tv)\/week$/.test(path)&&
      !/^\/(movie|tv)\/[1-9][0-9]*(\/(recommendations|similar))?$/.test(path)&&
      !/^\/collection\/[1-9][0-9]*$/.test(path)) throw new Error('Unsupported metadata request.');
    const allowed=new Set(['query','include_adult','language','page','with_genres','with_original_language','sort_by',
      'primary_release_date.gte','primary_release_date.lte','first_air_date.gte','first_air_date.lte','append_to_response']);
    const args=new URLSearchParams();
    for(const [key,value] of Object.entries(params||{})){
      if(!allowed.has(key)||!['string','number','boolean'].includes(typeof value))throw new Error('Unsupported metadata parameter.');
      if(typeof value==='number'&&!Number.isFinite(value)||String(value).length>500)throw new Error('Invalid metadata parameter.');
      args.set(key,String(value));
    }
    if(match?.[1]==='search'&&!String(params?.query||'').trim())throw new Error('Enter a title to search.');
    const query=args.toString();
    return {match,query:path.slice(1)+(query?'?'+query:'')};
  }
  async function tmdb(path,params={}) {
    if(Date.now()<tmdbRetryUntil){const error=new Error('The metadata service is rate-limited. Please wait and try again.');error.code='TMDB_RATE_LIMIT';throw error;}
    const request=tmdbRequest(path,params),c=await getClient();
    // The deployed adapter was known to accept this POST body for title search.
    // Replace the old fixed movie/query with the requested type and search text.
    if(request.match?.[1]==='search'&&Number(params.page||1)===1) {
      const result=await c.functions.invoke(CONFIG.tmdbFunction,{body:{action:'search',media:request.match[2],kind:'title',query:params.query}});
      if(!result.error)return result.data;
      const response=result.error.context,status=Number(response?.status)||0;
      if(status===429)throw tmdbError(status,response.headers?.get('Retry-After')||'');
      // Only fall back on documented method/path mismatch, not rate-limits, access denial or outages.
      let message='';
      if(status===400||status===415){try{const body=await response.clone().json();message=String(body?.status_message||body?.message||body?.error||'');}catch{}}
      if(status!==405&&!((status===400||status===415)&&/bad path|missing path|method not allowed|unsupported (?:method|media type)/i.test(message)))throw tmdbError(status);
    }
    // Verified repository contract: GET /functions/v1/tmdb?path=<encoded TMDB path>.
    // Use the same public key/session as the authenticated SDK invocation.
    const {data,error}=await c.auth.getSession();
    if(error)throw new Error('Could not read the metadata connection session. Sign in again or retry.');
    const url=CONFIG.url+'/functions/v1/'+CONFIG.tmdbFunction+'?'+new URLSearchParams({path:request.query});
    let response;
    try{
      response=await fetch(url,{method:'GET',cache:'no-store',headers:{apikey:CONFIG.anonKey,Authorization:'Bearer '+(data?.session?.access_token||CONFIG.anonKey)}});
    }catch{throw tmdbError();}
    if(!response.ok){
      if(response.status===400||response.status===404||response.status===405){
        const error=new Error('This metadata route was not accepted (HTTP '+response.status+'). The deployed TMDB function may need to be checked against the repository GET proxy.');
        error.status=response.status;throw error;
      }
      throw tmdbError(response.status,response.headers?.get('Retry-After')||'');
    }
    try{return await response.json();}catch{throw new Error('The metadata service returned an unreadable response.');}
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
  function authError(error,fallback){
    const code=typeof error?.code==='string'?error.code:'';
    const status=Number(error?.status)||0;
    const messages={
      invalid_credentials:'The email or password is incorrect.',
      email_not_confirmed:'Confirm your email first, or resend the confirmation email.',
      email_address_invalid:'Enter a valid email address.',
      signup_disabled:'Account registration is not enabled for this project.',
      email_provider_disabled:'Email sign-in is currently disabled.',
      phone_provider_disabled:'SMS verification is not configured.',
      weak_password:'Choose a stronger password that meets the security requirements.',
      same_password:'Choose a password different from your current password.',
      reauthentication_needed:'Request a verification code below, then enter it with your new password.',
      reauthentication_not_valid:'The verification code is invalid or expired. Request another code.',
      otp_expired:'The verification code or link has expired.',
      email_exists:'This change could not be completed. Try signing in or resetting your password.',
      user_already_exists:'This change could not be completed. Try signing in or resetting your password.',
      over_email_send_rate_limit:'Too many emails requested. Wait before requesting another.',
      over_request_rate_limit:'Too many requests. Wait a little and try again.',
      email_address_not_authorized:'The email delivery service is not configured for this address. Contact Film Ledger support.',
      session_not_found:'Your session has expired. Sign in again.',
      validation_failed:'Check the entered information and try again.'
    };
    const message=messages[code]||(status===429?'Too many requests. Wait a little and try again.':
      status===0?'Could not connect to account services. Check your connection and retry.':fallback);
    return Object.assign(new Error(message),{code,status});
  }
  function checkedEmail(value){
    const email=str(value);
    if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Enter a valid email address.');
    return email;
  }
  function checkedPassword(value){
    if(typeof value!=='string'||value.length<8||value.length>128)throw new Error('Password must contain 8–128 characters.');
    return value;
  }
  async function signIn(email, password) {
    const c=await getClient();
    const {data,error}=await c.auth.signInWithPassword({email:checkedEmail(email),password});
    if(error) throw authError(error,'Sign-in failed. Try again.');
    if(!data?.session || !data?.user) throw new Error('Sign-in did not create a session. Please verify your account.');
    return data;
  }
  async function signUp(email,password){
    const c=await getClient();
    const {data,error}=await c.auth.signUp({email:checkedEmail(email),password:checkedPassword(password),options:{emailRedirectTo:AUTH_REDIRECT}});
    if(error)throw authError(error,'Registration could not be completed. Try again or contact Film Ledger support.');
    if(data?.session&&data?.user?.id)return data;
    // A confirmation-required or duplicate-address response must not imply
    // that a real account was created or reveal whether one exists.
    return {session:null};
  }
  async function resendConfirmation(email){
    const c=await getClient();
    const {error}=await c.auth.resend({type:'signup',email:checkedEmail(email),options:{emailRedirectTo:AUTH_REDIRECT}});
    if(error)throw authError(error,'Confirmation email could not be requested. Try again later.');
  }
  async function requestPasswordReset(email){
    const c=await getClient();
    const {error}=await c.auth.resetPasswordForEmail(checkedEmail(email),{redirectTo:AUTH_REDIRECT});
    if(error)throw authError(error,'Password reset could not be requested. Try again later.');
  }
  async function checkOwner(accountId){
    const c=await getClient(),user=await authenticatedUser(c);
    if(user.id!==accountId)throw new Error('Account mismatch. Sign in again.');
    return {c,user};
  }
  async function loadContact(accountId){
    const {user}=await checkOwner(accountId);
    // Auth contact details are never persisted in the app's library cache.
    return {email:str(user.email),pendingEmail:str(user.new_email),phone:str(user.phone)};
  }
  async function changeEmail(accountId,email){
    const value=checkedEmail(email);
    const {c,user}=await checkOwner(accountId);
    if(value.toLowerCase()===str(user.email).toLowerCase())throw new Error('Enter an email address different from your current one.');
    const {data,error}=await c.auth.updateUser({email:value},{emailRedirectTo:AUTH_REDIRECT});
    if(error)throw authError(error,'Email address change could not be requested.');
    if(data?.user?.id!==accountId)throw new Error('Email change was not confirmed. Reopen account security.');
    const current=(await checkOwner(accountId)).user;
    return {confirmed:str(current.email).toLowerCase()===value.toLowerCase()};
  }
  async function requestPasswordCode(accountId){
    const {c}=await checkOwner(accountId);
    const {error}=await c.auth.reauthenticate();
    if(error)throw authError(error,'Verification code could not be requested.');
    await checkOwner(accountId);
  }
  async function changePassword(accountId,password,nonce=''){
    const value=checkedPassword(password),code=str(nonce);
    if(code&&!/^\d{6}$/.test(code))throw new Error('Enter the six-digit verification code.');
    const {c}=await checkOwner(accountId);
    const {data,error}=await c.auth.updateUser({password:value,...(code?{nonce:code}:{})});
    if(error)throw authError(error,'Password could not be changed. Sign in again or request a verification code.');
    if(data?.user?.id!==accountId)throw new Error('Password change was not confirmed. Sign in again.');
    await checkOwner(accountId);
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
    signUp, resendConfirmation, requestPasswordReset, loadContact, changeEmail, requestPasswordCode, changePassword,
    signOut, onAuthChange, loadLibrary, saveLibrary, deleteLibrary:blocked,
    ask:async()=>{throw new Error('Ask will be restored in a later Basher update.');},
    entitlements:{
      fromUser:(user,verified)=>({id:user.id,username:str(user.user_metadata?.username)||'Patron',bio:str(user.user_metadata?.bio),plan:'standard',isOwner:false,verified:verified===true}),
      allows:(account,feature)=>feature==='cloudSync'?Boolean(account?.id):feature!=='ask',
      folderLimit:()=>100
    }
  };
})();
