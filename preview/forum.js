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
    ['Cohort','Five members contribute points.',15],['Vanguard','Complete 12 different challenges.',16],
    ['Concord','Share and rate 30 distinct films.',30],['Triumph','Earn 400 lifetime points.',32],
    ['Laureate','Finish a season in first place.',28]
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
    const date=stamp=>new Date(stamp).toLocaleDateString(undefined,{month:'short',day:'numeric'});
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
        note(kind==='patron'?'Scan to send a Patron request.':'Anyone with this invitation can join while space is available.')));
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
        stack(field,note('Choose a synced film you’ve rated.'),list));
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
        pending||!saved?btn(saved?'Accept':'Add to watchlist',offer):el('small',{},saved.status==='watched'?'Watched':saved.status==='watching'?'Watching':'In watchlist'));
    }
    function patrons(){
      const {me,patrons,incoming,outgoing,recommendations}=dashboard;
      return stack(row(btn('Add Patron',()=>codeForm('patron')),btn('My QR code',()=>share('patron',me.code,me.name))),
        incoming.length?heading('Requests'):null,incoming.map(p=>line(label(p),
          row(btn('Accept',action('accept',{code:p.code})),btn('Decline',action('decline',{code:p.code}),'fo-muted')))),
        outgoing.length?heading('Sent requests'):null,outgoing.map(p=>line(label(p),btn('Cancel',action('remove',{code:p.code})))),
        heading('Your Patrons'),patrons.length?patrons.map(p=>line(label(p),row(btn('Recommend',()=>pickMovie('recommend',p.code)),
          btn('•••',confirm('Remove Patron','Stop sharing recommendations with '+p.name+'?','Remove','remove',{code:p.code}),'fo-muted',{'aria-label':'Remove '+p.name})))):note('Share your QR code or enter a friend’s code to connect.'),
        heading('Recommendations'),recommendations.length?recommendations.map(t=>div('fo-pick',note(t.name+(t.shared?' · Watched together':t.accepted?' · Accepted':'')),filmRow(t,true))):
          note('Films your Patrons recommend will appear here.'));
    }
    function createLegion(){
      const name=input('Legion name',{minlength:2,maxlength:40,required:true});
      let listed=false;
      const privacy=div('');
      function update(){privacy.replaceChildren(pick(['Invite only','Public'],listed?'Public':'Invite only',v=>{listed=v==='Public';update();},'Visibility'),
        note(listed?'Anyone can find and join this Legion.':'Only people with your invitation can join.'));}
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
        note('Earn 3 points for completing a challenge and 1 for a shared film. Active Legions can grow to 50 members.'),
        heading('Weekly challenge'),
        trial?stack(filmRow(trial),note(trial.count+' completed · Ends '+date(trial.ends)),
          trial.done?note('You completed this challenge.'):note('Watch, rate and sync the film before the deadline. Return here to claim credit.')):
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
          showModal(p.name,stack(btn(name,confirm(name+'?',p.name+' will receive the new role.','Confirm',op,{code:p.code})),
            btn('Transfer leadership',confirm('Transfer leadership?',p.name+' will become Legatus and manage invitations. You will become a Tribune.','Transfer','transfer',{code:p.code})),
            btn('Remove member',confirm('Remove member?',p.name+' will lose access to this Legion.','Remove','kick',{code:p.code}))));
        },'',{'aria-label':'Manage '+p.name}):null);
      }),note('The Legatus leads. Tribunes can start challenges. Legionaries become Centurions at 50 points.'));
    }
    const medal=id=>el('span',{class:'fl-civic fl-civic-'+id,'aria-hidden':'true'});
    function teamHonors(team){
      const all=legionMedals.every(([key])=>team.medals.includes(key));
      return stack(heading('Legion Honores'),div('fo-hero'+(all?'':' fo-locked'),medal(71)),
        heading('Legion Standard'),note(team.medals.length+' of '+legionMedals.length+' collective medals'),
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
      return stack(heading('Arena · '+season),note('Standings reset every quarter. Your Legion keeps its level and medals.'),
        arena.length?arena.map(t=>line(el('strong',{},'#'+t.rank),div('fo-person',t.name+(t.code&&t.code===legion?.code?' · Yours':'')),note(t.points+' pts'))):note('The first shared film or challenge starts the standings.'),
        legion?heading('Legion history'):null,legion?(history.length?history.map(t=>line(t.season,el('strong',{},'#'+t.rank),note(t.points+' pts'))):note('Your completed seasons will appear here.')):null);
    }
    function personal(){
      const {me}=dashboard;
      const criteria=(name,n,max)=>line(name,el('strong',{},n+' / '+max));
      const status=(when,title)=>when?note('Earned '+date(when)+' · '+title):note('Unlocks the title '+title);
      return stack(div('fo-hero',medal(70)),heading('Augustus'),status(me.augustusAt,'Augustus'),
        criteria('Active months',me.months,6),criteria('Challenge films',me.challenges,12),
        criteria('Shared ratings',me.shared,30),criteria('Completed seasons',me.seasons,3),
        note('Complete challenges or rate accepted recommendations together. Contribute to a Legion during three different quarters.'),
        div('fo-hero',medal(71)),heading('Gold Standard'),status(me.goldStandardAt,'Aquila'),
        criteria('Distinct films accepted',me.accepted,25),criteria('Patrons accepting',me.recipients,3),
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
