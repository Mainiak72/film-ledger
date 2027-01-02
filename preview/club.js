// Weekly film screenings and the TV schedule share the existing archive.
// Club participation is opt-in. The server never returns a member's rating.
(() => {
  'use strict';
  function hall(api,team,goChat){
    const {state,el,showModal,closeModal,toast,confirmAction,findItem}=api;
    const gen=state.generation, owner=state.account?.id;
    const root=el('section',{class:'fl-club','aria-label':'Film club'});
    const current=()=>root.isConnected&&state.generation===gen&&owner===state.account?.id;
    const note=text=>el('p',{class:'fo-note'},text);
    const row=(...parts)=>el('div',{class:'fo-row'},parts);
    const btn=(text,click,cls='',attrs={})=>el('button',{type:'button',class:'fo-action '+cls,onclick:async ev=>{
      const target=ev.currentTarget;
      if(target.disabled||!current())return;
      target.disabled=true;
      try{await click();}catch(e){if(current())toast(e.message||'Could not open this film.');}
      finally{target.disabled=false;}
    },...attrs},text);
    const heading=el('h2',{class:'fo-heading'},'Film club');
    const body=el('div',{class:'fl-club-body'},note('Checking the poll…'));
    root.append(heading,body);
    let busy=false,data=null;
    async function run(op='read',tmdbId){
      if(busy||!current())return;
      busy=true;
      root.setAttribute('aria-busy','true');
      try{
        const token=await api.accountToken(owner);
        if(!current())return;
        const updated=await api.authCall('/rest/v1/rpc/film_club','POST',{op,args:{team:team.code,tmdbId}},token);
        if(!current())return;
        if(!Array.isArray(updated?.nominations))throw Error();
        data=updated;
        render();
        if(op==='watch')toast('Counted for this screening.');
      }catch(e){
        if(!current())return;
        const message=e.apiCode==='P0001'&&e.detail?String(e.detail).slice(0,150):
          navigator.onLine?'Couldn’t refresh the film club.':'Reconnect to check the film club.';
        if(data)toast(message);
        else body.replaceChildren(note(message),btn('Retry',()=>run()));
      }finally{
        root.removeAttribute('aria-busy');busy=false;
      }
    }
    function nominate(){
      const available=state.data.items.filter(t=>t.type==='movie'&&t.tmdbId!==data.playing?.id&&!data.nominations.some(n=>n.id===t.tmdbId));
      const list=el('div',{class:'fo-list'});
      const input=el('input',{type:'search',placeholder:'Search your archive…','aria-label':'Search your films',oninput:update});
      function update(){
        const q=input.value.trim().toLowerCase();
        const options=available.filter(t=>!q||t.title.toLowerCase().includes(q)).slice(0,24);
        list.replaceChildren(...options.map(t=>btn([t.title,el('small',{},t.year||'')],()=>{
          closeModal();return run('nominate',t.tmdbId);
        },'fo-movie')));
        if(!options.length)list.append(note(available.length?'No matching films.':'Save a film to your archive to nominate it.'));
      }
      update();
      showModal('Nominate a film',el('div',{class:'fo-stack'},input,
        note('Pick one synced film for the poll. This casts your vote, which you can change.'),list));
      input.focus();
    }
    function render(){
      const {nominations,playing,past}=data;
      const choice=nominations[0];
      const open=!!body.querySelector('details[open].fl-club-poll');
      const poll=el('div',{class:'fl-club-picks'});
      if(choice){
        poll.append(...nominations.map(t=>el('div',{class:'fo-line'},
          btn([t.title,t.year?el('small',{},t.year):null],()=>api.film(t.id,false),'fo-title'),
          el('span',{class:'fo-note'},t.votes+' '+(t.votes===1?'vote':'votes')),
          btn(t.chosen?'✓ Voted':'Vote',()=>t.chosen?undefined:run('vote',t.id),'',{'aria-pressed':String(t.chosen),'aria-label':(t.chosen?'Voted for ':'Vote for ')+t.title}))));
      }else poll.append(note('Choose a film from your archive for the Legion to vote on.'));
      poll.append(row(nominations.some(n=>n.mine)?null:btn('Nominate a film',nominate),btn('Refresh',()=>run(),'fo-muted')));
      if(!playing&&choice){
        const text='The most votes win. Ties go to the first nomination.';
        poll.append(note(text+(team.role==='Member'?' A Legatus or Tribune can start the screening.':'')));
        if(team.role!=='Member')poll.append(btn('Start screening',()=>confirmAction('Close the vote?',
          'The Legion will have seven days to watch '+choice.title+'.','Start screening',()=>{
            closeModal();void run('start',choice.id);
          })));
      }
      body.replaceChildren();
      if(playing){
        const movie=playing;
        const date=new Date(movie.end).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
        const key='movie:'+movie.id;
        const archived=!!findItem(key);
        const image=movie.poster&&/^\/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(movie.poster)?
          el('img',{class:'fl-club-poster',src:'https://image.tmdb.org/t/p/w185'+movie.poster,alt:'',onerror:e=>e.target.remove()}):null;
        body.append(el('div',{class:'fl-club-feature'},image,
          el('div',{},btn(movie.title,()=>api.film(movie.id,false),'fl-club-title'),
            note([movie.year,'Ends '+date].filter(Boolean).join(' · ')),
            note(movie.count+' of '+team.members.length+' checked in'),
            el('progress',{'aria-label':'Film club attendance',max:team.members.length,value:movie.count}),
            row(btn(archived?'Details':'Watchlist',async()=>{await api.film(movie.id,!archived);if(current())render();}),
              btn('Discuss',()=>{window.FilmLegionChat?.discuss(movie.title);goChat();})))));
        body.append(row(movie.done?note('You checked in'):btn('Check in',()=>run('watch',movie.id)),
          btn('Refresh',()=>run(),'fo-muted')));
        if(!movie.done)body.append(note('Watch and rate or log a rewatch this week, sync, then check in. Your score stays private.'));
        body.append(el('details',{class:'fl-club-poll',open},el('summary',{},'Vote for next week'),poll));
      }else body.append(poll);
      if(past?.length)body.append(el('details',{},el('summary',{},'Past screenings'),
        past.map(t=>el('div',{class:'fo-line'},btn(t.title,()=>api.film(t.id,false),'fo-title'),
          note(new Date(t.date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})+' · '+t.count+' watched')))));
    }
    queueMicrotask(()=>void run());
    return root;
  }
  // Use the same cached episode guides as Archive. Read a small batch only
  // on demand. Neither the current show nor its episode history is changed.
  function upcoming({state,el,tvGetGuide,tvToday,tvAir,tvLabel,tvGuides,openDetails,tvOpen,tvCalendar,tvCalendarEntries,tvExportButton}){
    const panel=document.getElementById('seasonal-panel');
    document.getElementById('fl-next-air')?.remove();
    if(!panel||state.media!=='tv'||state.searchTab!=='seasonal'||state.page!=='search')return;
    const series=state.data.items.filter(t=>t.type==='tv'&&!['hold','dropped'].includes(t.television?.mode));
    if(!series.length)return;
    const gen=state.generation;
    const root=el('section',{id:'fl-next-air','aria-label':'Upcoming episodes'});
    const list=el('div',{}),status=el('p',{class:'fo-note','aria-live':'polite'});
    const next=t=>tvGuides.get(t.key)||t.television?.guide;
    const today=tvToday();
    const candidates=series.filter(t=>!next(t)?.ended).sort((a,b)=>priority(b)-priority(a));
    function priority(t){
      return (t.television?.tracking?4:t.status==='watching'?3:t.status==='watchlist'?2:1)-(tvGuides.has(t.key)?5:0);
    }
    const btn=(label,fn,cls='')=>el('button',{type:'button',class:'fo-action '+cls,onclick:fn},label);
    const check=btn('Check schedules',batch),more=btn('Show more',()=>{limit+=8;draw();});
    const enrolled=new Set();
    let limit=3,index=0,failures=0;
    function current(){return root.isConnected&&gen===state.generation&&state.page==='search'&&state.media==='tv'&&state.searchTab==='seasonal';}
    async function batch(){
      if(check.disabled||!current())return;
      check.disabled=true;check.textContent='Checking…';
      for(const item of candidates.slice(index,index+8)){
        if(!current())return;
        try{await tvGetGuide(item);}
        catch{failures++;}
        index++;
      }
      if(!current())return;
      status.textContent=[index+' of '+candidates.length+' shows checked',failures?failures+' unavailable':''].filter(Boolean).join(' · ');
      check.textContent=index<candidates.length?'Check next shows':'Check again';
      if(index===candidates.length){index=0;failures=0;}
      check.disabled=false;draw();
    }
    function draw(){
      const rows=[];
      enrolled.clear();
      const include=(item,ref)=>{
        if(!ref?.date||ref.date<today||item.television?.episodes?.[ref.s+'.'+ref.e]?.days?.length)return;
        const id=item.key+':'+ref.s+'.'+ref.e;
        if(enrolled.has(id))return;
        enrolled.add(id);rows.push({item,ref});
      };
      for(const item of series){
        const guide=next(item);
        if(guide?.last?.date===today)include(item,guide.last);
        include(item,guide?.next);
      }
      for(const {item,ref} of tvCalendarEntries?.()||[])if(ref.remind)include(item,ref);
      rows.sort((a,b)=>a.ref.date.localeCompare(b.ref.date)||a.item.title.localeCompare(b.item.title));
      list.replaceChildren(...rows.slice(0,limit).map(({item,ref})=>el('div',{class:'fo-line'},
        btn([el('strong',{},item.title),el('small',{},tvLabel(ref.s,ref.e)+' · '+(ref.date===today?'Today':tvAir(ref.date)))],
          ()=>tvOpen?tvOpen(item,ref):openDetails(item.key),'fl-club-episode'),
        tvExportButton?.(item,ref))));
      if(!rows.length)list.append(el('p',{class:'fo-note'},'No upcoming dates saved for your shows.'));
      more.hidden=rows.length<=limit;
    }
    root.append(el('h2',{class:'fo-heading'},'Upcoming episodes'),list,status,
      el('div',{class:'fo-row'},more,candidates.length?check:null,tvCalendar?btn('Episode calendar',tvCalendar):null));
    panel.prepend(root);draw();
  }
  window.FLClub=Object.freeze({hall,upcoming});
})();
