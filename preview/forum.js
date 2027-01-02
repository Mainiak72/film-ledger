// Forum is opt-in. Invitations live in a URL fragment and never join automatically.
(() => {
  'use strict';
  const numerals=['','I','II','III','IV','V','VI','VII'];
  const thresholds=[0,0,10,25,50,100,200,400];
  const titles={imperator:'Imperator',archive:'The Living Archive',secrets:'Keeper of Secrets',
    orbis:'Orbis Dominus',atlas:'Atlas',sibyl:'Sibyl',orpheus:'Orpheus',mercury:'Mercury',minerva:'Minerva',
    'rarity-65':'Star-Crossed','rarity-66':'Century Leap','rarity-67':'Clockwork','rarity-68':'Sphinx',
    augustus:'Augustus',aquila:'Aquila',devious:'Devious',exile:'The Exiled','genera-59':'Caesar'};
  const legionMedals=[
    ['Cohort','Five different members must each complete a challenge or earn shared film credit for this Legion.',15],
    ['Vanguard','Have at least one member complete each of 12 weekly challenges. A challenge counts once, even if everyone finishes it.',16],
    ['Concord','Earn shared film credit for 30 different movies across the Legion. Each movie counts once, even if several members share it.',30],
    ['Triumph','Earn 400 points as a Legion. Points carry over from one quarter to the next.',32],
    ['Laureate','Finish a calendar quarter in first place in the Arena. A tie for first counts.',28]
  ];
  function mount(api){
    const {state,el,showModal,closeModal,toast,confirmAction}=api;
    const root=document.getElementById('forum-body');
    let dashboard=null,tab='Patrons',sub='Hall',active=false,invitation=null,
      epoch=0,polling,request=null,failure='',catalog='Public',arenaSection='Races';
    const btn=(label,action,cls='',attrs={})=>el('button',{type:'button',class:'fo-action '+cls,
      onclick:e=>{Promise.resolve().then(()=>action(e)).catch(err=>toast(err.message));},...attrs},label);
    const div=(cls,...parts)=>el('div',{class:cls},parts);
    const row=(...parts)=>div('fo-row',parts);
    const line=(...parts)=>div('fo-line',parts);
    const stack=(...parts)=>div('fo-stack',parts);
    const note=(...parts)=>el('p',{class:'fo-note'},parts);
    const heading=(...parts)=>el('h2',{class:'fo-heading'},parts);
    const pick=(values,selected,onSelect,label)=>el('div',{class:'fo-tabs',role:'group','aria-label':label},
      values.map(name=>btn(name,()=>onSelect(name),'',{'aria-pressed':String(name===selected)})));
    const input=(name,attrs={})=>el('input',{'aria-label':name,placeholder:name,autocomplete:'off',...attrs});
    const date=stamp=>new Date(stamp).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    // Round start times up and deadlines down. A displayed minute must never
    // invite an early rating, even if the server saved a fractional second.
    const clock=(stamp,round=Math.ceil)=>new Date(round(Date.parse(stamp)/60000)*60000)
      .toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const own=person=>person.code===dashboard.me.code;
    const role=person=>person.role==='Leader'?'Legatus':person.role==='Officer'?'Tribune':person.points>=50?'Centurion':'Legionary';
    const photos=new Map();
    let selfPhoto='',published=false,portraitQueue=Promise.resolve(),portraitChange=0;
    const member=code=>dashboard?.legion?.members.find(p=>p.code===code);
    async function identityCall(op,args,stamp=epoch){
      const owner=state.account?.id,generation=state.generation;
      const current=()=>owner&&stamp===epoch&&owner===state.account?.id&&generation===state.generation;
      if(!current())return;
      const token=await api.accountToken(owner);
      if(!current())return;
      const data=await api.authCall('/rest/v1/rpc/film_legion_identity','POST',{op,args},token);
      if(current())return data;
    }
    // Forum display updates are independent of the library save. A later
    // check-in also catches edits made before a network interruption.
    const look=h=>JSON.stringify([h?.title,h?.titleFinish,h?.featured,h?.secondary,
      Object.values(h?.dates||{}).reduce((n,row)=>n+row.length,0)]);
    async function synced(before,after){
      if(!before&&!after||look(before)===look(after))return;
      try{await identityCall('sync',{});}catch{/* Retry at Forum check-in. */}
    }
    // Share a small metadata-free crop only. The original file stays private.
    function portrait(url){
      const stamp=epoch,change=++portraitChange;
      const current=()=>stamp===epoch&&change===portraitChange;
      published=true;
      portraitQueue=portraitQueue.then(async()=>{
        if(!current())return;
        if(url===undefined)url=await api.ownPortrait();
        if(url===undefined){if(current())published=false;return;}
        let jpeg=null;
        if(url){
          const img=new Image();img.src=url;await img.decode();
          const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
          const w=img.naturalWidth,h=img.naturalHeight,size=Math.min(w,h);
          canvas.getContext('2d').drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,96,96);
          jpeg=canvas.toDataURL('image/jpeg',.82).split(',')[1];
        }
        if(!current())return;
        const saved=await identityCall('portrait',{jpeg},stamp);
        if(current()){
          published=!!saved?.ok;
          selfPhoto=jpeg?'data:image/jpeg;base64,'+jpeg:'';
          if(published&&dashboard?.me){
            for(const node of root.querySelectorAll('.fo-self-photo'))node.replaceWith(picture(dashboard.me));
          }
        }
      }).catch(()=>{if(current())published=false;});
      return portraitQueue;
    }
    function picture(p,large=false){
      const photo=photos.get(p.code);
      const cls='fo-photo'+(large?' fo-portrait':'')+(own(p)?' fo-self-photo':'');
      const src=selfPhoto&&own(p)?selfPhoto:p.picture&&photo?.version===p.picture?'data:image/jpeg;base64,'+photo.jpeg:null;
      const fallback=()=>el('span',{class:cls,'aria-hidden':'true'},Array.from(p.name||'·')[0]);
      return src?el('img',{class:cls,src,alt:'',onerror:e=>e.target.replaceWith(fallback())}):fallback();
    }
    async function loadPhotos(data,stamp){
      const roster=data.legion?.members||[];
      for(const code of photos.keys()){
        if(!roster.some(p=>p.code===code&&p.picture===photos.get(code).version))photos.delete(code);
      }
      const missing=roster.filter(p=>p.picture&&!photos.has(p.code));
      if(!missing.length)return false;
      const result=await identityCall('photos',{codes:missing.map(p=>p.code)},stamp);
      let changed=false;
      for(const p of missing){
        const photo=result?.[p.code];
        if(photo?.version!==p.picture||!photo.jpeg)continue;
        photos.set(p.code,photo);changed=true;
      }
      return changed;
    }
    const identity=person=>{
      const key='wornTitle' in person?person.wornTitle:person.title;
      const def=key&&globalThis.LedgerAwards?.definitions?.find(x=>x.id===Number(key.split('-')[1]));
      const title=titles[key]||def?.title||def?.name;
      const finish=person.titleFinish;
      const finishClass=(finish?' ho-rank-'+finish:'')+(finish>3?' ho-glimmer-'+finish:'');
      const name=person.case?.prism&&!api.isLean()?el('span',{class:'ho-prism',
        style:{'--ho-phase':-(performance.now()%8000)+'ms'}},person.name,
        el('span',{'aria-hidden':'true','data-reflection':person.name})):person.name;
      return el('span',{class:'fo-person'},el('strong',{class:'ho-name'},name,person.augustus?el('span',{title:'Augustus','aria-label':'Augustus'},' ✦'):null,
        person.goldStandard?el('span',{title:'Gold Standard','aria-label':'Gold Standard'},' ◆'):null),
        title?el('span',{class:'ho-title ho-'+key+finishClass},el('span',{},title)):null);
    };
    function label(person){
      const p=member(person.code);
      if(!p)return identity(person);
      return btn([picture(p),identity(p)],()=>openMember(p.code),'fo-member',{'aria-label':'View '+p.name+' profile'});
    }
    function contact(p){
      if(own(p))return null;
      const code=p.code,listed=list=>list.some(q=>q.code===code);
      const act=op=>async e=>{
        const button=e.currentTarget||e.target.closest('button');
        button.disabled=true;
        try{
          if(await run(op,{code})){
            if(button.isConnected)openMember(code);
            if(op==='request')toast('Patron request sent.');
          }
        }finally{button.disabled=false;}
      };
      if(listed(dashboard.patrons))return stack(note('Connected as Patrons'),btn('Recommend a film',()=>pickMovie('recommend',code)));
      if(listed(dashboard.incoming))return stack(note(p.name+' wants to connect.'),row(
        btn('Accept',act('accept')),btn('Decline',act('decline'),'fo-muted')));
      if(listed(dashboard.outgoing))return stack(note('Patron request sent'),btn('Cancel request',act('remove'),'fo-muted'));
      return stack(btn('Add Patron',act('request')),note('You’ll connect when they accept.'));
    }
    function openMember(code){
      const p=member(code);
      if(!p){closeModal();toast('This member is no longer in your Legion.');return;}
      const show=(picks=[],size)=>{
        const awards=picks.map(api.sharedMedal).filter(Boolean);
        if(!awards.length)return null;
        return div('ho-row ho-show-'+size,awards.map(a=>btn(a.art(),()=>{
          if(!member(code)){closeModal();return;}
          showModal(a.label,div('ho-dialog ho-inspect',div('ho-focus',a.art()),
            a.finish?heading(a.finish):null,a.teaser?note(a.teaser):null,btn('Back to profile',()=>openMember(code))));
        },'ho-badge',{'aria-label':[a.label,a.finish].filter(Boolean).join(' · ')})));
      };
      const primary=show(p.case?.main,'primary'),extra=show(p.case?.extra,'secondary');
      showModal('Member profile',div('fo-stack fo-profile',picture(p,true),identity(p),note(role(p)+' · '+p.points+' pts'),
        p.bio?note(p.bio):null,
        primary||extra?div('ho-show',heading('Medal showcase'),primary,extra):note('No medals on display yet.'),
        contact(p),campaign.fold('Campaign Honores',campaign.cabinet(p,own(p)))));
    }
    const visible=()=>active&&state.page==='community'&&api.ready();
    function reset(){
      epoch++;clearTimeout(polling);request=null;active=false;failure='';dashboard=null;
      photos.clear();selfPhoto='';published=false;portraitQueue=Promise.resolve();portraitChange++;
      chatPanel.reset();campaign.reset();tab='Patrons';sub='Hall';catalog='Public';arenaSection='Races';
      standings=emptyDirectory();joining=emptyDirectory();
      root.replaceChildren();
    }
    function capture(){
      const match=location.hash.match(/^#(patron|legion)=([A-Za-z0-9]{12}|[A-Za-z0-9]{32})$/i);
      if(!match)return false;
      invitation={kind:match[1].toLowerCase(),code:match[2].toUpperCase()};
      history.replaceState(history.state,'','#community');
      return true;
    }
    function visit(on){
      const entered=on&&!active;
      active=on;clearTimeout(polling);
      if(!active)return;
      if(invitation)tab=invitation.kind==='patron'?'Patrons':'Legions';
      if(!state.account||!api.ready()){render();return;}
      if((entered||!dashboard)&&!request)void refresh();
      render();schedule();
    }
    function errorText(e){
      if(e.apiCode==='PGRST202')return 'Forum is waiting for its database update. Your library is unchanged.';
      if(e.apiCode==='P0001'&&typeof e.detail==='string')return e.detail.slice(0,170);
      if(e.apiCode==='42501')return 'Check your account or Legion role and try again.';
      return navigator.onLine?'Forum could not refresh. Try again.':'Reconnect to refresh Forum.';
    }
    function schedule(){
      clearTimeout(polling);
      if(!visible()||!state.account||request||document.hidden||!navigator.onLine)return;
      const chat=tab==='Legions'&&sub==='Chat'&&dashboard?.legion;
      const roster=tab==='Legions'&&sub==='Members'&&dashboard?.legion;
      const arena=tab==='Arena'&&arenaSection==='Races'&&dashboard?.legion;
      if(chat||roster||arena)polling=setTimeout(()=>{
        if(visible()&&!document.hidden)void run('dashboard',{},true);
      },chat?9000:arena?22000:15000);
    }
    function run(op,args={},quiet=false){
      if(request){
        if(op==='dashboard'||op==='checkin')return request;
        const current=epoch;
        return request.then(()=>current===epoch?run(op,args,quiet):null);
      }
      if(!state.account||!api.ready())return Promise.resolve(null);
      const owner=state.account.id,stamp=epoch,generation=state.generation;
      const current=()=>epoch===stamp&&generation===state.generation&&owner===state.account?.id;
      clearTimeout(polling);
      root.setAttribute('aria-busy','true');
      request=(async()=>{
        try{
          const token=await api.accountToken(owner);
          if(!current())return null;
          const data=await api.authCall('/rest/v1/rpc/film_forum','POST',{op,args},token);
          if(!current())return null;
          if(!data?.me?.code||!Array.isArray(data.patrons))throw Error('Missing profile.');
          const same=quiet&&JSON.stringify(data)===JSON.stringify(dashboard)&&!failure;
          if(data.legion?.code!==dashboard?.legion?.code){sub='Hall';chatPanel.reset();campaign.reset();}
          if(data.legion&&!published&&!quiet)void portrait();
          const [photosChanged,arenaChanged]=await Promise.all([loadPhotos(data,stamp).catch(()=>false),
            !quiet||tab==='Arena'?campaign.home(token,data.legion,quiet):false]);
          if(!current())return null;
          dashboard=data;failure='';

          if(op==='request'||op==='join')invitation=null;
          if(data.me.augustusAt||data.me.goldStandardAt)api.awards({...data.me,userId:owner});
          if(visible()&&(!same||photosChanged||arenaChanged))render(quiet);
          return data;
        }catch(e){
          if(!current())return null;
          failure=errorText(e);
          if(!quiet&&op!=='checkin')toast(failure);
          if(visible()&&(!quiet||!dashboard))render();
          return null;
        }finally{
          if(current()){
            request=null;root.removeAttribute('aria-busy');schedule();
          }
        }
      })();
      return request;
    }
    const refresh=()=>run('checkin');
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&visible()&&state.account)void refresh();
      else clearTimeout(polling);
    });
    window.addEventListener('online',()=>{if(visible()&&state.account)void refresh();});
    const action=(op,args,message)=>async()=>{
      if(await run(op,args)){if(message)toast(message);}
    };
    const confirm=(title,description,text,op,args={})=>()=>confirmAction(title,description,text,async()=>{
      closeModal();await run(op,args);
    });
    function codeLink(kind,code){
      const url=new URL(location.href);url.search='';url.hash=kind+'='+code;
      return url.href;
    }
    async function copy(text){
      try{await navigator.clipboard.writeText(text);toast('Copied.');}
      catch{
        const value=input('Copy link or code',{value:text,readonly:true});
        showModal('Copy',value);value.select();
      }
    }
    function share(kind,code,name){
      const url=codeLink(kind,code);
      const title=kind==='patron'?'Patron card':'Legion invitation';
      const send=async()=>{
        if(!navigator.share)return copy(url);
        try{await navigator.share({title:'Film Ledger · '+name,text:name,url});}
        catch(e){if(e.name!=='AbortError')await copy(url);}
      };
      showModal(title,div('fo-share',heading(name),FilmCode(url),note(code),
        row(btn('Copy code',()=>copy(code)),btn('Copy link',()=>copy(url)),navigator.share?btn('Share',send):null),
        note(kind==='patron'?'A friend can scan this code to send you a Patron request.':'Anyone with this invitation can join while space is available.')));
    }
    function avatar(front){
      if(!state.account)return front;
      const frame=div('fo-portrait',front),wrap=div('fo-avatar',frame);
      const toggle=btn('QR',async()=>{
        if(frame.classList.contains('fo-flip')){
          frame.classList.remove('fo-flip');front.inert=false;frame.lastChild.inert=true;
          toggle.textContent='QR';toggle.setAttribute('aria-expanded','false');return;
        }
        if(!api.ready())return toast('Finish signing in first.');
        const data=dashboard||await refresh();
        if(!data)return toast(failure||'Patron card unavailable.');
        if(!frame.isConnected)return;
        const {code,name}=data.me;
        if(frame.children.length===1)frame.append(btn(FilmCode(codeLink('patron',code)),()=>share('patron',code,name),'fo-code',{'aria-label':'Enlarge and share Patron card'}));
        frame.lastChild.inert=false;front.inert=true;frame.classList.add('fo-flip');
        toggle.textContent='Photo';toggle.setAttribute('aria-expanded','true');
      },'fo-toggle',{'aria-label':'Flip profile picture and Patron QR code','aria-expanded':'false'});
      wrap.append(toggle);return wrap;
    }
    function codeForm(kind){
      const patron=kind==='patron',name=patron?'Patron code':'Invitation code';
      const field=input(name,{autocapitalize:'characters',maxlength:200,spellcheck:'false'});
      const submit=()=>{
        const code=field.value.trim().split('#'+kind+'=').pop().toUpperCase();
        if(!/^([A-Z0-9]{12}|[A-Z0-9]{32})$/.test(code))return toast('Enter a valid '+name+'.');
        closeModal();return action(patron?'request':'join',{code},patron?'Patron request sent.':'Legion joined.')();
      };
      showModal(patron?'Add Patron':'Join a Legion',el('form',{class:'fo-stack',onsubmit:e=>{e.preventDefault();submit();}},
        note(patron?'Paste a friend’s Patron link or enter their code.':'Paste the Legion invitation link or enter its code.'),
        field,el('button',{type:'submit',class:'fo-action'},patron?'Send request':'Join Legion')));
      field.focus();
    }
    function pickMovie(op,code=''){
      const movies=state.data.items.filter(t=>t.type==='movie'&&t.status==='watched'&&t.rating!=null);
      const list=div('fo-list'),field=input('Search rated films',{type:'search',oninput:filter});
      function filter(){
        const q=field.value.trim().toLowerCase();
        const hits=movies.filter(t=>!q||t.title.toLowerCase().includes(q)).slice(0,24);
        list.replaceChildren(...hits.map(t=>btn([t.title,el('small',{},t.year||'')],async()=>{
          closeModal();
          await action(op,{tmdbId:t.tmdbId,...(code?{code}:{})},op==='recommend'?'Recommendation sent.':'Challenge started.')();
        },'fo-movie')));
        if(!hits.length)list.append(note(movies.length?'No matching films.':'Watch, rate and sync a film first.'));
      }
      filter();
      showModal(op==='challenge'?'Start a challenge':'Recommend a film',
        stack(field,note(op==='challenge'?'Choose a rated film your Legion hasn’t used before. Tapping it starts a 7-day challenge.':
          'Pick a film you’ve rated and synced. Selecting it sends the recommendation.'),list));
    }
    function filmRow(t,take=false){
      const saved=api.findItem('movie:'+t.tmdbId),pending=take&&!t.accepted;
      const offer=async()=>{
        const stamp=epoch;
        if(!saved)await api.film(t.tmdbId,true);
        if(epoch!==stamp)return;
        if(pending)await run('take',{id:t.id});
        render();
      };
      return div('fo-film',btn(t.filmTitle||t.title,()=>api.film(t.tmdbId,false),'fo-title'),
        pending||!saved?btn(saved?'Accept':pending?'Accept & add to watchlist':'Add to watchlist',offer,'fo-offer'):el('small',{},saved.status==='watched'?'Watched':saved.status==='watching'?'Watching':'In watchlist'));
    }
    // Older servers don't support enroll. Keep their existing check-in flow
    // until the server advertises the new scoring rules.
    const timed=()=>typeof dashboard.me.ranked==='boolean';
    function pointsRules(){
      if(!timed())return null;
      return el('details',{},el('summary',{},'How points work'),stack(
        note('Accept before watching. Wait 1 hour, then rate the film for the first time or log a rewatch. Sync and tap Check progress.'),
        note('An early rating stays in your library. Waiting or editing it won’t earn credit. A later rewatch can.'),
        note('Weekly challenge · Earn 3 points if you finish and claim before the deadline.'),
        note('Patron recommendation · Both Patrons earn 1 point when the recipient qualifies. Each person can earn 3 shared points a day, sent and received combined. The limit resets at midnight UTC.'),
        note('Each film scores once as a challenge and once as a recommendation, even across Legions. Extra films and unranked activity still count toward personal awards.')));
    }
    function scoringStatus(){
      const {me}=dashboard;
      if(!timed())return null;
      if(!me.ranked)return note('Unranked · Your activity counts toward personal awards and stays out of the Arena.');
      return note('Shared film points today · '+(me.sharedToday??0)+' / 3',me.sharedToday>=3?' · Resets at midnight UTC':'');
    }
    function nextStep(t){
      // Only the server can declare a synced viewing eligible for credit.
      if(t.ready)return note('Ready to claim. Tap Check progress.');
      if(!t.eligibleAt)return null;
      return note(t.needsRewatch?'Log a rewatch':'Rate for the first time or log a rewatch',
        ' on or after ',el('strong',{},clock(t.eligibleAt)),'.');
    }
    function challengeAction(trial){
      if(trial.done)return note('You completed this challenge.');
      if(!timed())return note('Watch, rate and sync the film before the deadline. Return here to claim credit.');
      if(dashboard.me.challengeIds?.includes(trial.tmdbId))return note('You already earned challenge credit for this film in another Legion.');
      if(!trial.joined&&Date.parse(trial.ends)-Date.now()<=3600000)return note('Sign-up closed an hour before the deadline. Join the next challenge.');
      if(!trial.joined)return stack(
        note('Accept before watching. Your first rating or a new rewatch can count 1 hour later.'),
        btn('Accept challenge',action('enroll',{id:trial.id})));
      return stack(nextStep(trial),!trial.ready?note('Sync and tap Check progress before the challenge ends.'):null);
    }
    function patrons(){
      const {me,patrons,incoming,outgoing,recommendations}=dashboard;
      const pending=timed()&&recommendations.some(t=>t.accepted&&!t.shared);
      return stack(heading('Patrons'),row(btn('Add Patron',()=>codeForm('patron')),btn('My QR code',()=>share('patron',me.code,me.name))),
        incoming.length?heading('Requests'):null,incoming.map(p=>line(label(p),
          row(btn('Accept',action('accept',{code:p.code})),btn('Decline',action('decline',{code:p.code}),'fo-muted')))),
        outgoing.length?heading('Sent requests'):null,outgoing.map(p=>line(label(p),btn('Cancel',action('remove',{code:p.code})))),
        patrons.length?patrons.map(p=>line(label(p),row(btn('Recommend',()=>pickMovie('recommend',p.code)),
          btn('•••',confirm('Remove Patron','Stop sharing recommendations with '+p.name+'?','Remove','remove',{code:p.code}),'fo-muted',{'aria-label':'Remove '+p.name})))):note('Share your QR code or enter a friend’s code to connect.'),
        heading('Recommendations'),recommendations.length?scoringStatus():null,
        recommendations.length?pointsRules():null,
        recommendations.length?recommendations.map(t=>div('fo-pick',
          note(t.name+(t.shared?' · Shared film':t.accepted?' · Accepted':'')+(t.ranked===false?' · Unranked':'')),
          t.accepted&&!t.shared?nextStep(t):null,filmRow(t,true))):
          note('Films your Patrons recommend will appear here.'),campaign.family(),
        pending?note('After you sync your library, check for new film credits.'):null,
        pending?btn('Check progress',refresh):null);
    }
    function createLegion(){
      const name=input('Legion name',{minlength:2,maxlength:40,required:true});
      let listed=false;
      const privacy=div('');
      function update(){privacy.replaceChildren(pick(['Invite only','Public'],listed?'Public':'Invite only',v=>{listed=v==='Public';update();},'Visibility'),
        note(listed?'Anyone can find and join this Legion while it has room.':'Only invited people can join. Others see only the name and score in Standings.'));}
      update();
      showModal('Found a Legion',el('form',{class:'fo-stack',onsubmit:e=>{
        e.preventDefault();if(name.value.trim().length<2)return toast('Use at least two characters.');
        closeModal();void run('create',{name:name.value.trim(),public:listed});
      }},name,privacy,el('button',{class:'fo-action',type:'submit'},'Create Legion')));
      name.focus();
    }
    const emptyDirectory=()=>({query:'',offset:0,publicOnly:false,openOnly:false});
    let standings=emptyDirectory(),joining=emptyDirectory();
    const scoreText=t=>Number(t.score).toLocaleString(undefined,{maximumFractionDigits:2})+(Number(t.score)===1?' pt':' pts');
    function joinPublic(t){
      if(!t.code||dashboard.legion)return;
      return confirm('Join '+t.name+'?',t.members+' of '+t.capacity+' members · Level '+numerals[t.level],'Join','join',{code:t.code})();
    }
    function legionCard(t){
      if(!t.code||!dashboard)return;
      const mine=dashboard.legion?.code===t.code;
      const action=mine?btn('My Legion',()=>{closeModal();tab='Legions';sub='Hall';render();schedule();}):
        dashboard.legion?campaign.challengeFromStandings(t,()=>legionCard(t)):
        t.members<t.capacity?btn('Join Legion',()=>joinPublic(t)):note('Legion full');
      showModal('Public Legion',stack(FLStandards.crest(t.emblem,t.color,t.level),heading(t.name),
        note((t.rank?'Rank #'+t.rank:'Unranked')+' · '+scoreText(t)+' · '+dashboard.season),
        note('Level '+numerals[t.level]+' · '+t.members+' / '+t.capacity+' members'),
        note('Legion code · '+t.code),action));
    }
    function directoryRow(t){
      // A private row has no actionable target, rank, code or detail data.
      if(!t.code)return div('fo-line fo-standing fo-private',
        el('span',{class:'fo-lock',role:'img','aria-label':'Private Legion'}),
        el('span',{class:'fo-team-name'},t.name),el('span',{class:'fo-score'},scoreText(t)));
      const yours=t.code===dashboard.legion?.code;
      return btn([el('span',{class:'fo-place'},t.rank?'#'+t.rank:'—'),
        FLStandards.crest(t.emblem,t.color,t.level),
        el('span',{class:'fo-team-name'},el('strong',{},t.name),
          el('small',{},[yours?'Yours':'',t.rank?'':'Unranked','Lvl '+numerals[t.level],
            t.members>=t.capacity?'Full':t.members+' / '+t.capacity].filter(Boolean).join(' · '))),
        el('span',{class:'fo-score'},scoreText(t)),el('span',{'aria-hidden':'true'},'›')],
        ()=>legionCard(t),'fo-line fo-standing',{'aria-label':t.name+' · '+(t.rank?'Rank '+t.rank:'Unranked')+' · '+scoreText(t)});
    }
    function legionDirectory(browse=false){
      const prefs=browse?joining:standings,stamp=epoch,owner=state.account.id;
      const activeDirectory=()=>stamp===epoch&&owner===state.account?.id&&visible()&&box.isConnected;
      const list=div('fo-standings'),caption=el('small',{'aria-live':'polite'}),pager=div('fo-row');
      const flag=browse?'openOnly':'publicOnly';
      const filter=btn('',()=>{prefs[flag]=!prefs[flag];prefs.offset=0;load();},'fo-filter');
      let serial=0,timer;
      const field=input(browse?'Find a public Legion':'Search Legions',{type:'search',maxlength:40,value:prefs.query,
        enterkeyhint:'search',autocapitalize:'none',spellcheck:'false',oninput:()=>{
          serial++;clearTimeout(timer);prefs.query=field.value;prefs.offset=0;
          caption.textContent='Searching…';list.replaceChildren();pager.replaceChildren();
          timer=setTimeout(load,260);
        }});
      const form=el('form',{class:'fo-row fo-directory-search',onsubmit:e=>{e.preventDefault();field.blur();load();}},
        field,el('button',{type:'submit',class:'fo-action'},'Search'));
      const surprise=btn('Pick a random Legion',()=>load(true),'fo-random');
      const box=div('fo-stack fo-directory',form,row(caption,filter),browse?surprise:null,list,pager);
      const move=offset=>{
        prefs.offset=offset;box.scrollIntoView({block:'start'});load();
      };
      async function load(random=false){
        clearTimeout(timer);
        if(!activeDirectory())return;
        const ticket=++serial,current=()=>activeDirectory()&&ticket===serial;
        const args={publicOnly:browse||prefs.publicOnly,openOnly:browse&&prefs.openOnly,
          offset:random?0:prefs.offset,query:prefs.query.trim(),random};
        filter.textContent=(prefs[flag]?'✓ ':'')+(browse?'Room to join':'Public only');
        filter.setAttribute('aria-pressed',String(prefs[flag]));
        if(!random){
          caption.textContent='Finding Legions…';list.replaceChildren();pager.replaceChildren();
        }
        surprise.disabled=true;
        try{
          const token=await api.accountToken(owner);
          if(!current())return;
          const result=await api.authCall('/rest/v1/rpc/film_legion_directory','POST',{args},token);
          if(!current())return;
          const {rows,total}=result;
          if(!Array.isArray(rows)||!Number.isInteger(total))throw Error('Missing standings.');
          if(random){
            if(rows[0]?.code)joinPublic(rows[0]);
            else toast('No open Legions match your search.');
            return;
          }
          if(!rows.length&&prefs.offset){prefs.offset=0;return load();}
          const end=args.offset+rows.length;
          caption.textContent=total>25?(args.offset+1)+'–'+end+' of '+total:total+(total===1?' Legion':' Legions');
          list.replaceChildren(...rows.map(directoryRow));
          if(!rows.length)list.append(note(args.openOnly?'No open Legions match. Turn off Room to join to see full Legions.':args.query?'No matching Legions.':args.publicOnly?'No public Legions yet.':'No Legions yet.'));
          if(args.offset>0)pager.append(btn('‹ Previous',()=>move(Math.max(0,args.offset-25))));
          if(end<total)pager.append(btn('Next ›',()=>move(end)));
        }catch(e){
          if(!current())return;
          if(random){toast(errorText(e));return;}
          caption.textContent='';
          list.replaceChildren(note(errorText(e)),btn('Retry',()=>load()));
        }finally{if(current())surprise.disabled=false;}
      }
      queueMicrotask(load);
      return box;
    }

    function teamBrowser(){
      return stack(pick(['Public','Invitations'],catalog,t=>{catalog=t;render();},'Legion directory'),
        row(btn('Found a Legion',createLegion),catalog==='Public'?btn('Join by code',()=>codeForm('legion')):null),
        catalog==='Public'?legionDirectory(true):stack(note('Open an invitation link or enter the code your Legatus sent you.'),btn('Enter invitation code',()=>codeForm('legion'))));
    }
    function overview(team){
      const next=thresholds[team.level+1],leader=team.role==='Leader';
      const trial=team.challenges.find(t=>new Date(t.ends)>new Date());
      const old=team.challenges.filter(t=>t!==trial);
      return campaign.section(
        heading('Weekly challenge'),
        trial?stack(filmRow(trial),note(trial.count+' completed · Ends '+clock(trial.ends,Math.floor)),
          timed()?note(trial.ranked===false?'Unranked · No Arena points':'3 points for your Legion'):null,challengeAction(trial)):
          team.role!=='Member'?btn('Start a challenge',()=>pickMovie('challenge')):note('Your Legatus or a Tribune can choose the next film.'),
        old.length?el('details',{},el('summary',{},'Past challenges'),old.map(t=>line(t.title,note(t.count+' completed')))):null,
        row(btn('Check progress',refresh)),pointsRules(),
        el('details',{},el('summary',{},'Manage Legion'),
          leader&&!team.public?btn('Replace invitation',confirm('Replace invitation?','The previous link and QR code will stop working.','Replace','rotate')):null,
          leader&&team.members.length>1?note('Transfer leadership in Members before leaving.'):
            btn('Leave Legion',confirm('Leave '+team.name+'?',leader?'This will close your Legion.':'You’ll lose access to this Legion’s chat.','Leave','leave'))));
    }
    function members(team){
      return stack(...team.members.map(p=>{
        const actions=team.role==='Leader'&&!own(p);
        const op=p.role==='Officer'?'demote':'promote',name=p.role==='Officer'?'Return to member':'Promote to Tribune';
        return line(div('fo-person',label(p),campaign.mini(p)),note(role(p)+' · '+p.points+' pts'),actions?btn('•••',()=>{
          showModal(p.name,stack(btn(name,confirm(name+'?',p.name+(op==='promote'?' will be able to start weekly challenges.':' will lose the ability to start challenges.'),'Confirm',op,{code:p.code})),
            btn('Transfer leadership',confirm('Transfer leadership?',p.name+' will manage members and invitations as Legatus. You’ll become a Tribune. Private invitation codes will change.','Transfer','transfer',{code:p.code})),
            btn('Remove member',confirm('Remove member?',p.name+' will lose access to Legion chat. Private invitation codes will change.','Remove','kick',{code:p.code}))));
        },'',{'aria-label':'Manage '+p.name}):null);
      }),note('The Legatus manages members. The Legatus and Tribunes can start challenges. Earn 50 points in this Legion to rise from Legionary to Centurion.'));
    }
    const medal=id=>el('span',{class:'fl-civic fl-civic-'+id,'aria-hidden':'true'});
    function teamHonors(team){
      const all=legionMedals.every(([key])=>team.medals.includes(key));
      return stack(heading('Legion Honores'),div('fo-hero'+(all?'':' fo-locked'),medal(71)),
        heading('Legion Standard'),note(team.medals.length+' of '+legionMedals.length+' collective medals'),
        note('Earn all five medals to unlock the Standard. Tap any medal for its requirements.'),
        div('fo-badges',legionMedals.map(([key,rule,num])=>{
          const earned=team.medals.includes(key);
          return btn([div('fo-wreath',LedgerArt(num,earned?3:1)),el('strong',{},key),el('small',{},earned?'Earned':'Locked')],
            ()=>showModal(key,stack(heading(earned?'Earned':'How to earn it'),note(rule))),earned?'':'fo-locked');
        })));
    }
    const chatPanel=FilmLegionChat.mount({api,btn,div,row,stack,note,label,own,input,refresh,render});
    const chat=chatPanel.view;
    const campaign=FLCampaign.mount({api,btn,div,row,line,stack,note,heading,pick,input,clock,date,
      refresh:()=>request?request.then(refresh):refresh(),get:()=>dashboard,errorText,numerals,medal});
    function hallRank(team){
      const mine=dashboard.arena?.find(t=>t.code===team.code);
      const label=mine?'Rank #'+mine.rank+' · '+scoreText({score:mine.form??mine.points}):'Unranked';
      return btn('This quarter · '+label+' ›',()=>{
        standings=emptyDirectory();tab='Arena';arenaSection='Standings';render();schedule();
      },'fo-season-rank',{'aria-label':'Open standings · '+label});
    }
    function hall(team){
      const next=thresholds[team.level+1];
      return stack(hallRank(team),note(team.points+' lifetime points'+(next?' · '+(next-team.points)+' to level '+numerals[team.level+1]:' · Maximum level')),
        el('progress',{max:next||400,value:Math.min(team.points,next||400),'aria-label':'Legion progress'}),
        row(team.public||team.invite?btn('Invite',()=>share('legion',team.public?team.code:team.invite,team.name)):null,
          btn('Levels',()=>showModal('Legion levels',stack(note('Every level adds space. Ranked races use equal teams and never grant a level bonus.'),
            [5,10,15,20,30,40,50].map((n,i)=>line(el('strong',{},numerals[i+1]),note(thresholds[i+1]+' pts'),n+' members')),
            note('Tap the crest to preview designs. The Legatus can equip unlocked crests. Tyrian opens at II, the world route at III, and the crest shines at IV and VII.'),
            note('Club check-ins and expedition stops earn 2 lifetime points. War Score also counts toward Legion levels.')))),
          btn('Refresh',refresh,'fo-muted')),
        campaign.expedition(team),
        FLClub.hall(api,team,()=>{sub='Chat';render();schedule();}),
        overview(team),campaign.family());
    }
    function legion(){
      const team=dashboard.legion;
      if(!team)return stack(FLVoyage.crest('crimson'),heading('Find your Legion'),teamBrowser(),campaign.family());
      return stack(div('fo-banner',sub==='Hall'?campaign.crest(team):null,heading(team.name),
        note('Level '+numerals[team.level]+' · '+team.members.length+' / '+team.capacity+' members · '+(team.public?'Public':'Invite only'))),
        pick(['Hall','Chat','Members','Honores'],sub,v=>{sub=v;render();schedule();},'Legion sections'),
        ({Hall:hall,Members:members,Honores:teamHonors,Chat:chat})[sub](team));
    }
    function arena(){
      const {season,history,legion}=dashboard;
      const sections=pick(['Races','Standings'],arenaSection,value=>{arenaSection=value;render();schedule();},'Arena sections');
      if(arenaSection==='Races')return stack(sections,campaign.arena(legion));
      const mine=legion&&dashboard.arena?.find(t=>t.code===legion.code);
      const first=dashboard.arena?.[0];
      const gap=mine?Math.round(((first.form??first.points)-(mine.form??mine.points))*100)/100:0;
      const summary=mine?note(el('strong',{},'Your Legion · #'+mine.rank),' · ',scoreText({score:mine.form??mine.points}),
        gap>0?' · '+scoreText({score:gap})+' behind first':''):null;
      return stack(sections,heading('Legion standings · '+season),summary,legionDirectory(),
        campaign.fold('How ranking works',
          note('War Score, weekly challenges and shared films all contribute to quarterly standings.'),
          note('Ranks include all Legions that scored this quarter. Filters keep each Legion’s overall rank. Ties share a rank.'),
          note('After two weeks without a ranked point, your standings score drops 2% for each additional full week, up to 10%. Your next ranked point restores it.'),
          note('Standings reset every January, April, July and October. Levels, member slots and medals stay.')),
        legion?heading('Legion history'):null,legion?(history.length?history.map(t=>line(t.season,el('strong',{},'#'+t.rank),note(t.points+' pts'))):note('Your completed seasons will appear here.')):null);
    }
    function personal(){
      const {me}=dashboard;
      const criteria=(name,n,max)=>line(name,el('strong',{},n+' / '+max));
      const status=(when,title)=>when?note('Earned '+date(when)+' · '+title):note('Unlocks the title '+title);
      return stack(heading('Campaign Honores'),note('Yours across Legions. Tap a medal to see how to earn it.'),campaign.cabinet(me,true),
        div('fo-hero',medal(70)),heading('Augustus'),status(me.augustusAt,'Augustus'),
        note('Meet all four goals. The months and quarters don’t have to be in a row.'),
        criteria('Months with a film credit',me.months,6),criteria('Different challenge films',me.challenges,12),
        criteria('Different shared films',me.shared,30),criteria('Completed quarters',me.seasons,3),
        note('A month counts when you complete a challenge or earn shared film credit. To count a quarter, do either while in a Legion. Quarters count once they end.'),
        div('fo-hero',medal(71)),heading('Gold Standard'),status(me.goldStandardAt,'Aquila'),
        note('Your Patrons must accept 25 different films you recommend. At least 3 Patrons must take part. Each film counts once, as soon as a Patron accepts it.'),
        criteria('Different films accepted',me.accepted,25),criteria('Patrons accepting',me.recipients,3),
        note('Both honors are permanent and separate from Imperator.'),btn('Check progress',refresh));
    }
    function render(quiet=false){
      if(!active)return;
      if(!state.account){root.replaceChildren(stack(note('Sign in to connect with Patrons and join a Legion.'),btn('Sign in',()=>api.authModal()),FLVoyage.crest('emerald'),heading('Family movie night'),note('Play on one device. No sign-in or chat.'),campaign.family()));return;}
      const retry=failure?div('fo-retry',note(failure),btn('Retry',refresh)):null;
      if(!dashboard){root.replaceChildren(retry||api.loading('Opening Forum…'));return;}
      if(quiet&&tab==='Legions'&&sub==='Chat'&&dashboard.legion&&chatPanel.update(dashboard.legion))return;
      const invite=invitation,patron=invite?.kind==='patron';
      const prompt=invite?stack(heading(patron?'Patron invitation':'Legion invitation'),note(invite.code),
        row(btn(patron?'Send request':'Join Legion',action(patron?'request':'join',{code:invite.code})),btn('Dismiss',()=>{invitation=null;render();},'fo-muted'))):null;
      root.replaceChildren(stack(pick(['Patrons','Legions','Arena','Awards'],tab,name=>{tab=name;render();schedule();},'Forum sections'),
        prompt,retry,({Patrons:patrons,Legions:legion,Arena:arena,Awards:personal})[tab]()));
    }
    async function films(id){
      const stamp=epoch;
      const data=dashboard||await refresh();
      if(!data||epoch!==stamp)return [];
      const me=data.me,ids=new Set((+id===70?[...me.challengeIds,...me.sharedIds]:me.acceptedIds).map(Number));
      return state.data.items.filter(t=>t.type==='movie'&&ids.has(t.tmdbId));
    }
    function recommendations(){closeModal();tab='Patrons';api.navigate('community');}
    return {visit,reset,avatar,capture,synced,portrait,pending:()=>!!invitation,refresh,films,recommendations};
  }
  globalThis.FilmForum={mount};
})();
