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
    let dashboard=null,tab='Patrons',sub='Overview',active=false,invitation=null,
      epoch=0,polling,request=null,failure='',draft='',catalog='Public',search='',chatFilm=null;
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
    const label=person=>{
      const key='wornTitle' in person?person.wornTitle:person.title;
      const def=key&&globalThis.LedgerAwards?.definitions?.find(x=>x.id===Number(key.split('-')[1]));
      const title=titles[key]||def?.title||def?.name;
      const finish=person.titleFinish;
      const finishClass=(finish?' ho-rank-'+finish:'')+(finish>3?' ho-glimmer-'+finish:'');
      return div('fo-person',el('strong',{},person.name,person.augustus?el('span',{title:'Augustus','aria-label':'Augustus'},' ✦'):null,
        person.goldStandard?el('span',{title:'Gold Standard','aria-label':'Gold Standard'},' ◆'):null),
        title?el('span',{class:'ho-title ho-'+key+finishClass},el('span',{},title)):null);
    };
    const visible=()=>active&&state.page==='community'&&api.ready();
    function reset(){
      epoch++;clearTimeout(polling);request=null;active=false;failure='';dashboard=null;
      draft='';chatFilm=null;tab='Patrons';sub='Overview';catalog='Public';search='';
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
      if(chat)polling=setTimeout(()=>{if(visible()&&!document.hidden)void run('dashboard',{},true);},9000);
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
          if(data.legion?.code!==dashboard?.legion?.code){sub='Overview';draft='';chatFilm=null;}
          dashboard=data;failure='';
          if(op==='chat'){draft='';chatFilm=null;}
          if(op==='request'||op==='join')invitation=null;
          if(data.me.augustusAt||data.me.goldStandardAt)api.awards({...data.me,userId:owner});
          if(visible()&&!same)render(quiet);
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
          if(op==='attach'){chatFilm=t;render();document.getElementById('fo-chat-text')?.focus();return;}
          await action(op,{tmdbId:t.tmdbId,...(code?{code}:{})},op==='recommend'?'Recommendation sent.':'Challenge started.')();
        },'fo-movie')));
        if(!hits.length)list.append(note(movies.length?'No matching films.':'Watch, rate and sync a film first.'));
      }
      filter();
      showModal(op==='challenge'?'Start a challenge':op==='attach'?'Share a film':'Recommend a film',
        stack(field,note(op==='challenge'?'Choose a rated film your Legion hasn’t used before. Tapping it starts a 7-day challenge.':
          op==='attach'?'Attach a film you’ve rated to your chat message.':'Pick a film you’ve rated and synced. Selecting it sends the recommendation.'),list));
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
      return stack(row(btn('Add Patron',()=>codeForm('patron')),btn('My QR code',()=>share('patron',me.code,me.name))),
        incoming.length?heading('Requests'):null,incoming.map(p=>line(label(p),
          row(btn('Accept',action('accept',{code:p.code})),btn('Decline',action('decline',{code:p.code}),'fo-muted')))),
        outgoing.length?heading('Sent requests'):null,outgoing.map(p=>line(label(p),btn('Cancel',action('remove',{code:p.code})))),
        heading('Your Patrons'),patrons.length?patrons.map(p=>line(label(p),row(btn('Recommend',()=>pickMovie('recommend',p.code)),
          btn('•••',confirm('Remove Patron','Stop sharing recommendations with '+p.name+'?','Remove','remove',{code:p.code}),'fo-muted',{'aria-label':'Remove '+p.name})))):note('Share your QR code or enter a friend’s code to connect.'),
        heading('Recommendations'),recommendations.length?scoringStatus():null,
        recommendations.length?pointsRules():null,
        recommendations.length?recommendations.map(t=>div('fo-pick',
          note(t.name+(t.shared?' · Shared film':t.accepted?' · Accepted':'')+(t.ranked===false?' · Unranked':'')),
          t.accepted&&!t.shared?nextStep(t):null,filmRow(t,true))):
          note('Films your Patrons recommend will appear here.'),
        pending?note('After you sync your library, check for new film credits.'):null,
        pending?btn('Check progress',refresh):null);
    }
    function createLegion(){
      const name=input('Legion name',{minlength:2,maxlength:40,required:true});
      let listed=false;
      const privacy=div('');
      function update(){privacy.replaceChildren(pick(['Invite only','Public'],listed?'Public':'Invite only',v=>{listed=v==='Public';update();},'Visibility'),
        note(listed?'Anyone can find and join this Legion while it has room.':'Only people with your invitation can join.'));}
      update();
      showModal('Found a Legion',el('form',{class:'fo-stack',onsubmit:e=>{
        e.preventDefault();if(name.value.trim().length<2)return toast('Use at least two characters.');
        closeModal();void run('create',{name:name.value.trim(),public:listed});
      }},name,privacy,el('button',{class:'fo-action',type:'submit'},'Create Legion')));
      name.focus();
    }
    function publicLegions(){
      const list=div('fo-stack'),field=input('Find a public Legion',{type:'search',value:search,oninput:()=>{search=field.value;draw();}});
      const available=()=>dashboard.publicLegions.filter(t=>t.name.toLowerCase().includes(search.trim().toLowerCase()));
      const ask=t=>confirm('Join '+t.name+'?',t.members+' of '+t.capacity+' members · Level '+numerals[t.level],'Join','join',{code:t.code})();
      function draw(){
        const all=available();
        list.replaceChildren(...all.map(t=>line(div('fo-person',el('strong',{},t.name),el('small',{},'Level '+numerals[t.level]+' · '+t.members+' / '+t.capacity)),
          t.members<t.capacity?btn('Join',()=>ask(t)):note('Full'))));
        if(!all.length)list.append(note(search?'No matching Legions.':'No public Legions yet. You can start one or use an invitation.'));
      }
      draw();
      return stack(field,dashboard.publicLegions.length?btn('Pick a random Legion',()=>{
        const options=available().filter(t=>t.members<t.capacity);
        if(!options.length)return toast('No open Legions match your search.');
        ask(options[Math.floor(Math.random()*options.length)]);
      }):null,list);
    }
    function teamBrowser(){
      return stack(pick(['Public','Invitations'],catalog,t=>{catalog=t;render();},'Legion directory'),
        catalog==='Public'?publicLegions():stack(note('Open an invitation link or enter the code your Legatus sent you.'),btn('Enter invitation code',()=>codeForm('legion'))),
        row(btn('Found a Legion',createLegion),catalog==='Public'?btn('Join by code',()=>codeForm('legion')):null));
    }
    function overview(team){
      const next=thresholds[team.level+1],leader=team.role==='Leader';
      const trial=team.challenges.find(t=>new Date(t.ends)>new Date());
      const old=team.challenges.filter(t=>t!==trial);
      return stack(heading('Legion progress'),note(team.points+' lifetime points'+(next?' · '+(next-team.points)+' to level '+numerals[team.level+1]:' · Maximum level')),
        el('progress',{max:next||400,value:Math.min(team.points,next||400),'aria-label':'Legion progress'}),
        timed()?pointsRules():note('Earn 3 points for completing a challenge and 1 for a shared film. Active Legions can grow to 50 members.'),
        heading('Weekly challenge'),
        trial?stack(filmRow(trial),note(trial.count+' completed · Ends '+clock(trial.ends,Math.floor)),
          timed()?note(trial.ranked===false?'Unranked · No Arena points':'3 points for your Legion'):null,challengeAction(trial)):
          team.role!=='Member'?btn('Start a challenge',()=>pickMovie('challenge')):note('Your Legatus or a Tribune can choose the next film.'),
        old.length?el('details',{},el('summary',{},'Past challenges'),old.map(t=>line(t.title,note(t.count+' completed')))):null,
        row(btn('Check progress',refresh),team.public||team.invite?btn('Invite',()=>share('legion',team.public?team.code:team.invite,team.name)):null),
        el('details',{},el('summary',{},'Manage Legion'),
          leader&&!team.public?btn('Replace invitation',confirm('Replace invitation?','The previous link and QR code will stop working.','Replace','rotate')):null,
          leader&&team.members.length>1?note('Transfer leadership in Members before leaving.'):
            btn('Leave Legion',confirm('Leave '+team.name+'?',leader?'This will close your Legion.':'You’ll lose access to this Legion’s chat.','Leave','leave'))));
    }
    function members(team){
      return stack(...team.members.map(p=>{
        const actions=team.role==='Leader'&&!own(p);
        const op=p.role==='Officer'?'demote':'promote',name=p.role==='Officer'?'Return to member':'Promote to Tribune';
        return line(label(p),note(role(p)+' · '+p.points+' pts'),actions?btn('•••',()=>{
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
    const chatLog=team=>team.messages.length?team.messages.map(m=>div('fo-entry'+(own(m)?' fo-own':''),
      row(label(m),el('time',{datetime:m.at,title:new Date(m.at).toLocaleString()},new Date(m.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))),
      div('fo-bubble',m.body!==m.filmTitle?el('p',{},m.body):null,m.tmdbId?filmRow(m):null))):[note('Be the first to send a message.')];
    function scrollChat(){
      const log=document.getElementById('fo-chat-log');
      if(log)log.scrollTop=log.scrollHeight;
    }
    function chat(team){
      const field=el('textarea',{id:'fo-chat-text',rows:2,maxlength:2000,'aria-label':'Legion message',
        placeholder:'Message '+team.name,oninput:e=>{draft=e.target.value;}},draft);
      const send=el('button',{type:'submit',class:'fo-action'},'Send');
      const attach=btn('Film',()=>pickMovie('attach'));
      const form=el('form',{class:'fo-compose',onsubmit:async e=>{
        e.preventDefault();if(send.disabled)return;
        const body=draft.trim()||chatFilm?.title;
        if(!body)return field.focus();
        field.readOnly=true;send.disabled=attach.disabled=true;
        const stamp=epoch;
        const data=await run('chat',{body,...(chatFilm?{tmdbId:chatFilm.tmdbId}:{})});
        if(epoch!==stamp)return;
        field.readOnly=false;send.disabled=attach.disabled=false;
        if(data&&visible()&&tab==='Legions'&&sub==='Chat'){
          document.getElementById('fo-chat-text')?.focus({preventScroll:true});scrollChat();
        }
      }},attach,field,send);
      requestAnimationFrame(scrollChat);
      return stack(el('div',{class:'fo-log',id:'fo-chat-log',role:'log','aria-label':'Legion chat',tabindex:0},chatLog(team)),
        chatFilm?btn(chatFilm.title+' ×',()=>{chatFilm=null;render();}):null,form);
    }
    function legion(){
      const team=dashboard.legion;
      if(!team)return teamBrowser();
      return stack(div('fo-banner',heading(team.name),
        note('Level '+numerals[team.level]+' · '+team.members.length+' / '+team.capacity+' members · '+(team.public?'Public':'Invite only'))),
        pick(['Overview','Members','Honores','Chat'],sub,v=>{sub=v;render();schedule();},'Legion sections'),
        ({Overview:overview,Members:members,Honores:teamHonors,Chat:chat})[sub](team));
    }
    function arena(){
      const {season,arena,history,legion}=dashboard;
      return stack(heading('Arena · '+season),note('Legions rank by points earned this quarter. Every January, April, July and October, the scores reset. Levels and medals stay.'),
        scoringStatus(),pointsRules(),
        arena.length?arena.map(t=>line(el('strong',{},'#'+t.rank),div('fo-person',t.name+(t.code&&t.code===legion?.code?' · Yours':'')),note(t.points+' pts'))):note('Legions appear here when they earn their first point this quarter.'),
        legion?heading('Legion history'):null,legion?(history.length?history.map(t=>line(t.season,el('strong',{},'#'+t.rank),note(t.points+' pts'))):note('Your completed seasons will appear here.')):null);
    }
    function personal(){
      const {me}=dashboard;
      const criteria=(name,n,max)=>line(name,el('strong',{},n+' / '+max));
      const status=(when,title)=>when?note('Earned '+date(when)+' · '+title):note('Unlocks the title '+title);
      return stack(div('fo-hero',medal(70)),heading('Augustus'),status(me.augustusAt,'Augustus'),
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
      if(!state.account){root.replaceChildren(stack(note('Sign in to connect with Patrons and join a Legion.'),btn('Sign in',()=>api.authModal())));return;}
      const retry=failure?div('fo-retry',note(failure),btn('Retry',refresh)):null;
      if(!dashboard){root.replaceChildren(retry||api.loading('Opening Forum…'));return;}
      if(quiet&&tab==='Legions'&&sub==='Chat'&&dashboard.legion){
        const log=document.getElementById('fo-chat-log');
        if(log){
          const atEnd=log.scrollHeight-log.clientHeight-log.scrollTop<36,top=log.scrollTop;
          log.replaceChildren(...chatLog(dashboard.legion));
          log.scrollTop=atEnd?log.scrollHeight:top;return;
        }
      }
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
    return {visit,reset,avatar,capture,pending:()=>!!invitation,refresh,films,recommendations};
  }
  globalThis.FilmForum={mount};
})();
