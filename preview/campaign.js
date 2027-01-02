// Ulysses Alpha. Server receipts drive every checkpoint and ranked position.
(() => {
  'use strict';
  const routes=[
    ['Across the Ages','Before 1970','1970 – 1989','1990 – 2009','2010 – 2019','2020 or later'],
    ['The Odyssey','Action, adventure or western','Comedy','Animation, fantasy or sci-fi','Crime, thriller or mystery','Drama'],
    ['Around the World','United States','Britain, Ireland, Australia, Canada or New Zealand','France, Italy, Germany, Spain, Denmark, Poland or Sweden','Japan, Taiwan, South Korea, China, India or Hong Kong','A rare film from outside the US']
  ];
  const medals=[
    ['Vanguard','Reach the first checkpoint of an expedition.','M9 36L31 13 29 24 36 26 12 38 18 30Z'],
    ['Expeditor','Complete at least one checkpoint on a voyage that reaches its final port.','M5 29H39L33 36H12ZM20 8V26H7ZM24 10L36 25H24Z'],
    ['Peregrinus','Help finish Around the World.','M22 5L26 18 39 22 26 26 22 39 18 26 5 22 18 18Z'],
    ['Inventor','Solve a stage riddle by being the first player on either side to watch and sync the Hidden Gem.','M4 18L12 9H32L40 18 22 37ZM5 18H39M16 18L22 36 28 18 22 9Z'],
    ['Socius','Complete a weekly challenge for your Legion.','M22 14Q15 8 5 10V32Q15 30 22 35Q29 30 39 32V10Q29 8 22 14V34'],
    ['Legatus','Serve as Legatus and help complete an expedition.','M8 32L5 13 16 22 22 8 28 22 39 13 36 32ZM9 36H35'],
    ['Victor','Score for the winning side in a seven-day match.','M12 9H32Q32 26 22 27Q12 26 12 9M12 12H5Q6 22 16 22M32 12H39Q38 22 28 22M22 27V35M14 36H30'],
    ['Fortitudo','Score in a win after your Legion trailed by five points or more.','M22 38Q6 29 8 12L22 6 36 12Q38 29 22 38ZM16 24L22 16 28 24'],
    ['Laureatus','Contribute ranked points in a quarter your Legion finishes first. Ties count.','M22 5L27 16 39 17 30 25 33 38 22 31 11 38 14 25 5 17 17 16Z'],
    ['Vexillarius','Help finish expeditions to raise the standard.','M11 38V7M12 10Q18 6 24 10T36 10V25Q30 29 24 25T12 25'],
    ['Triumphus','Contribute War Score in a week your Legion completes all five stages. Either side can earn this honor.','M6 37H38M10 34V16L22 7 34 16V34H27V26A5 5 0 0 0 17 26V34ZM7 16H37M22 12V13']
  ];
  function mount({api,btn,div,row,line,stack,note,heading,pick,input,clock,date,refresh,get,errorText,numerals,medal}){
    const {state,el,toast,closeModal,showModal,confirmAction}=api;
    const fold=(title,...body)=>el('details',{},el('summary',{},title),stack(...body));
    const section=(...children)=>div('fo-stack ua-section',...children);
    const family=()=>btn('Family expedition',()=>FLFamily.open(api),'ua-family');
    let data=null,version=0,pending=false,preview=1;
    function reset(){data=null;version++;pending=false;preview=1;}
    async function home(token,team,quiet=false){
      if(quiet&&pending)return false;
      const stamp=version;
      try{
        const fresh=await api.authCall('/rest/v1/rpc/film_campaign','POST',{op:'home',args:team?{team:team.code}:{}},token);
        if(stamp!==version||quiet&&pending)return false;
        const changed=quiet&&JSON.stringify(fresh)!==JSON.stringify(data);
        const prev=data?.race,war=fresh.race;
        if(war&&prev&&prev.id===war.id&&state.page==='community'){
          const prior=new Set((prev.gems||[]).map(g=>g.stage));
          const gem=war.gems?.find(g=>!prior.has(g.stage));
          if(gem)toast((gem.mine?'You found ':gem.home?'Your Legion found ':'Your rival found ')+gem.title+' · +'+gem.value+' Hidden Gem bonus');
          else if(war.complete&&!prev.complete)toast('All five stages complete. War Score keeps climbing until the week ends.');
        }
        data=fresh;
        return changed;
      }catch(e){if(!quiet&&stamp===version)data=null;return false;}
    }
    async function operation(op,args={},success){
      const owner=state.account?.id,stamp=version,team=get()?.legion?.code;
      if(!owner||pending||!team||!api.ready())return;
      const current=()=>owner===state.account?.id&&stamp===version&&get()?.legion?.code===team;
      pending=true;
      try{
        const token=await api.accountToken(owner);
        if(!current())return;
        const result=await api.authCall('/rest/v1/rpc/film_campaign','POST',{op,args:{team,...args}},token);
        if(!current())return;
        if(op==='catalog'||op==='rival_search')return result;
        const before=data?.cabinet?.[get().me.code]||{};
        data=result;
        const earned=Object.entries(data.cabinet[get().me.code]||{}).filter(([k,v])=>v>(before[k]||0));
        success?.();
        if(result.receipt)toast([result.receipt,...earned.map(([key])=>key)].join(' · '));
        await refresh();
      }catch(e){if(current())toast(errorText(e));}
      finally{if(current())pending=false;}
    }
    function waiting(){return row(note('Voyage unavailable.'),btn('Retry',refresh));}
    function currentFilm(){
      const watch=data.watch;
      if(!watch)return null;
      return div('ua-watch',btn(watch.title,()=>api.film(watch.film,false)),
        note([watch.route?'Expedition':'',watch.race?'Match':''].filter(Boolean).join(' · ')),
        note((watch.seen?'Log a rewatch':'Rate or log a rewatch')+' on or after '+clock(watch.eligible)+'. Sync your library, then claim.'),
        row(btn('Claim progress',()=>operation('collect')),btn('Cancel film',()=>confirmAction('Cancel film?','Your watch history will stay. Choosing a film again starts a new hour.','Cancel film',()=>{closeModal();return operation('abandon',{film:watch.film});}),'fo-muted')));
    }
    async function selection(){
      const holder=stack(note('Opening this quarter’s films…'));
      showModal('Checkpoint films',holder);
      const result=await operation('catalog');
      if(!holder.isConnected)return;
      if(!result){holder.replaceChildren(btn('Try again',()=>selection()));return;}
      const list=div('fo-list'),filters=div('');
      const field=input('Search title or director',{type:'search',oninput:()=>draw()});
      const films=(result.films||[]).filter(f=>f.fits);
      let mode='All',limit=10;
      const saved=f=>api.findItem('movie:'+f.film);
      const gem=f=>f.bonus&&!f.taken;
      const genres=new Map();
      for(const item of state.data.items){
        if(item.type==='movie'&&item.status==='watched'&&item.rating>=7)
          for(const g of item.genreIds||[])genres.set(g,(genres.get(g)||0)+1);
      }
      const score=f=>(saved(f)?.status==='watched'?-1000:saved(f)?1000:0)+(f.fits?80:0)+(gem(f)?f.bonus:0)+f.genres.reduce((n,g)=>n+Math.log(1+(genres.get(g)||0)),0);
      films.sort((a,b)=>score(b)-score(a));
      function tile(f){
        const inLibrary=saved(f),watched=inLibrary?.status==='watched';
        const prize=f.bonus?'Rare film':'';
        return div('ua-movie',
          f.poster?.startsWith('/')?el('img',{src:'https://image.tmdb.org/t/p/w185'+f.poster,alt:'',loading:'lazy',onerror:e=>e.target.style.visibility='hidden'}):div(''),
          div('',btn(f.title,()=>api.film(f.film,false),'ua-title'),note(f.yr+' · '+f.minutes+' min · '+f.director),
            note([prize,watched?'Rewatch':inLibrary?'In archive':''].filter(Boolean).join(' · ')),
            row(btn('Choose',()=>confirmAction(f.title,(watched?'Log a new rewatch':'Watch and rate this film')+' at least an hour after choosing. Sync and claim before the checkpoint closes. Your Legion will see the title.','Start film',()=>{closeModal();return operation('watch',{film:f.film});})),
             !inLibrary?btn('Watchlist',async()=>{await api.film(f.film,true);draw(true);},'fo-muted'):null)));
      }
      function draw(keep=false){
        if(!keep)limit=10;
        const query=field.value.trim().toLowerCase();
        filters.replaceChildren(pick(['All','Rare','Unseen'],mode,v=>{mode=v;draw();},'Film selection'));
        const subset=films.filter(f=>(mode==='All'||(mode==='Rare'?gem(f):saved(f)?.status!=='watched'))&&(f.title+' '+f.director).toLowerCase().includes(query));
        list.replaceChildren(...subset.slice(0,limit).map(tile));
        if(subset.length>limit)list.append(btn('More films',()=>{limit+=10;draw(true);}));
        if(!subset.length)list.append(note('No matching films. Try another filter or ask a teammate to take this stop.'));
      }
      holder.replaceChildren(field,filters,list);draw();
    }
    function expedition(team){
      if(!data)return waiting();
      const node=section(),complete=data.path||[],active=!!data.route;
      function show(){
        const id=data.route||preview,route=routes[id-1],at=complete.length;
        const description=div('fo-stack ua-stop');
        function select(i){
          const stop=complete[i];
          const info=stop?stop.title+' · '+stop.person:i>at?'Complete checkpoint '+numerals[i]+' first.':active?'Choose one film for your Legion.':'Tap a stop to preview its challenge.';
          description.replaceChildren(el('strong',{},numerals[i+1]+' · '+route[i+1]),note(info));
          if(active&&at===i&&!data.watch){
            const remaining=Date.parse(data.routeEnds)-Date.now();
            if(remaining<=0)description.append(btn('Expedition ended · Refresh',refresh));
            else if(remaining<=3600000)description.append(note('New films need at least an hour. Claim any pending watches before the deadline.'));
            else description.append(btn('Choose a film',()=>selection()));
          }
        }
        const map=FLVoyage.map({seed:team.code+'|'+id+'|'+(data.journeys?.[0]?.finished||'first'),steps:route.slice(1).map((title,i)=>({title,done:i<at})),onSelect:select});
        select(at);
        const controls=active?note(at+' of 5 checkpoints'+(data.routeEnds?' · Ends '+clock(data.routeEnds,Math.floor):'')):pick(['Eras','Genres','World'],['Eras','Genres','World'][id-1],v=>{preview=['Eras','Genres','World'].indexOf(v)+1;show();},'Expedition route');
        node.replaceChildren(div('ua-kicker',active?'Expedition':'Choose an expedition'),heading(route[0]),controls,
          ...(!active?[note('Your Legion has one month from the start to reach all five checkpoints.')]:[]),map,description);
        if(!active)node.append(team.role==='Member'?note('Your Legatus or a Tribune can start this route.'):id===3&&team.level<3?note('Unlocks at Legion level III.'):btn('Start expedition',()=>operation('start',{route:id})));
        if(data.watch)node.append(currentFilm());
        node.append(fold('How to earn Expeditor',note('Every stop needs a different film. Watch it, then rate or log a rewatch at least an hour after choosing. Sync and claim while the stop is open.'),
          note('The first valid claim advances your Legion. Everyone who reached a checkpoint earns Expeditor when the Legion finishes all five. Your watch can also earn War Score automatically on sync.'),
          ...(data.journeys||[]).map(j=>line(routes[j.route-1][0],note(date(j.finished))))));
      }
      show();return node;
    }
    function offerRace(t,back){
      let weekly=false;
      const controls=stack();
      const crest=t.emblem?FLStandards.crest(t.emblem,t.color,t.level):null;
      function repaint(){
        controls.replaceChildren(pick(['One race','Weekly rivals'],weekly?'Weekly rivals':'One race',v=>{weekly=v==='Weekly rivals';repaint();},'Challenge type'),
          note(weekly?'Keep racing this Legion every week until either side ends the rivalry. Each race needs fresh volunteers.':'Race once for seven days. Both sides return to open matchmaking afterward.'),
          note('Both sides must accept and confirm equal teams of at least two. The invite expires in seven days.'),
          row(btn('Back',back,'fo-muted'),btn('Send challenge',()=>operation('rival_offer',{...(t.id?{id:t.id}:{code:t.code}),weekly},()=>{closeModal();toast('Challenge sent.');}))));
      }
      repaint();
      showModal('Challenge Legion',stack(crest,heading(t.name),t.level?note('Level '+numerals[t.level]+' · '+t.members+' members'):null,controls));
    }
    function challengeFromStandings(t,back){
      const team=get()?.legion;
      if(!team||!t.code||team.code===t.code||team.role==='Member'||!get().me.ranked)return null;
      if(!data?.rivals)return note('Refresh Arena to challenge this Legion.');
      if(data.queued)return note('Cancel Quick match in Races before sending a challenge.');
      if(data.rivals.state!=='none')return note('Manage your current challenge in Races.');
      return btn('Challenge this Legion',()=>offerRace(t,back));
    }
    function chooseRival(team,rivals){
      const inputBox=input('Legion name or code',{maxlength:200,enterkeyhint:'search',autocapitalize:'none',spellcheck:'false'});
      const term=()=>inputBox.value.trim().split(/#legion=/i).pop();
      const matches=stack();
      const bind=version,teamCode=team.code;
      const option=t=>btn([t.emblem?FLStandards.crest(t.emblem,t.color,t.level):null,
        div('fo-person',el('strong',{},t.name),t.level?el('small',{},'Level '+numerals[t.level]+' · '+t.members+' members · '+t.code):t.ends?el('small',{},date(t.ends)):null),
        el('span',{'aria-hidden':'true'},'›')],()=>offerRace(t,open),'ua-rival-row');
      async function search(){
        const query=term();if(!query){inputBox.focus();return;}
        if(pending)return;
        matches.replaceChildren(note('Finding Legions…'));
        const result=await operation('rival_search',{query});
        if(bind!==version||teamCode!==get()?.legion?.code||!matches.isConnected)return;
        if(query!==term()){matches.replaceChildren();return;}
        matches.replaceChildren(...(result?.matches?.length?result.matches.map(option):
          [note(result?'No matches. Try another name or an exact code.':'Search unavailable. Try again.')]));
      }
      inputBox.addEventListener('input',()=>matches.replaceChildren());
      const form=el('form',{class:'fo-row ua-search',onsubmit:e=>{e.preventDefault();void search();}},
        inputBox,el('button',{type:'submit',class:'fo-action'},'Search'));
      function open(){
        showModal('Find a Legion',stack(form,note('Search public Legions by name or code. For a private Legion, paste its invitation link or full code.'),matches,
          rivals.candidates?.length?fold('Recent opponents',...rivals.candidates.map(option)):null));
      }
      open();
    }
    function pairing(team,r,manage,race,crew){
      if(!r)return null;
      const eligible=get().me.ranked;
      if(r.state==='none')return manage&&eligible&&!data.queued?btn('Challenge a Legion',()=>chooseRival(team,r)):null;
      const paired=r.state==='paired',incoming=r.state==='incoming';
      const caption=r.weekly?'Weekly rivals':'One race';
      const end=paired?(r.weekly?'End rivalry':'Cancel pairing'):incoming?'Decline':'Cancel invite';
      const send=task=>operation('rival_'+task,{id:r.id});
      const ready=crew.length>=2&&(!r.otherReady||crew.length===r.otherSize);
      return stack(div('ua-kicker',caption),heading(r.name),
        !paired?note((incoming?'Challenge received':'Challenge sent')+' · Expires '+clock(r.expires,Math.floor)):
        race?note('Confirm new teams after both Legions finish their current races.'):
        note(r.ready?'Your team is ready. Waiting for your rival.':r.otherReady?'Your rival is ready with '+r.otherSize+' players. Match their team size.':'Both sides need equal teams of at least two volunteers.'),
        !manage?note('A Legatus or Tribune manages challenges.'):row(
          incoming&&eligible?btn('Accept',()=>send('accept')):null,
          paired&&!race&&((ready&&eligible)||r.ready)?btn(r.ready?'Undo ready':'Ready to race',()=>send(r.ready?'unready':'ready')):null,
          btn(end,()=>confirmAction(end+'?',race?'This race will still finish.':'Your Legion can return to quick match.',end,()=>{closeModal();return send('end');}),'fo-muted')));
    }
    const gemLevels=[1,3,5,10,20,35,50];
    const metals=['Bronze','Silver','Gold','Crimson','Tyrian','Black Onyx','Marble'];
    const gemTier=n=>gemLevels.filter(min=>n>=min).length;
    function gemDetails(n){
      const tier=gemTier(n);
      showModal('Inventor',stack(div('ua-large',insignia(3,n)),
        heading(tier?metals[tier-1]+' · '+numerals[tier]:'Hidden Gem'),
        note(medals[3][1]),note(n+' '+(n===1?'discovery':'discoveries')+' across all Legions'),
        tier<gemLevels.length?note('Next · '+metals[tier]+' at '+gemLevels[tier]):note('Highest tier reached'),
        fold('All tiers',...gemLevels.map((limit,i)=>line(metals[i],el('strong',{},limit+(i<tier?' ✓':'')))))));
    }
    function warProgress(race){
      const film=race.spotlight,gems=race.gems||[],claimed=gems.find(g=>g.stage===race.stage);
      const discovered=g=>g.mine?'You':g.home?'Your Legion':'Opponent';
      const count=data.cabinet[get().me.code]?.Inventor||0;
      const stage=race.complete?'All five stages complete':'Stage '+numerals[race.stage]+' of V';
      const log=race.log||[];
      const receipts=()=>showModal('Your War Score',stack(heading((race.mine||0)+' points this week'),
        note((race.today||0)+' of 6 base points today · Resets at midnight UTC'),
        log.length?log.map(x=>{
          const [key,episode]=x.key.split('/');
          const name=api.findItem(key)?.title||(episode?'TV show':'Movie');
          const suffix=episode?' · S'+episode.replace('.',' E'):'';
          return line(div('fo-person',el('strong',{},name+suffix),
            el('small',{},date(x.at)+(x.gem?' · Gem +'+x.gem:x.extra?' · Spotlight +3':''))),el('strong',{},'+'+x.points));
        }):note('Watch and rate a movie or log a single episode, then sync. Your points will appear here.')));
      return stack(div('ua-war-stage',el('strong',{},stage),race.complete?null:el('span',{},race.progress+' / '+race.target+' pts')),
        el('progress',{value:race.progress,max:race.target,'aria-label':stage}),
        race.complete?note('The map is finished. Keep scoring until the week ends.'):null,
        race.playing?btn('Your score · '+(race.mine||0)+' pts  ›',receipts,'ua-receipts'):
          note('Spectating · Rosters are locked for this week.'),
        !race.complete&&film?div('ua-war-film',div('ua-kicker',film.scored?'Spotlight · Counted':'Spotlight · +3 bonus'),
          btn(film.title+' ('+film.yr+')',()=>api.film(film.film,false),'ua-spotlight')):null,
        !race.complete&&race.riddle?div('ua-war-riddle',
          div('ua-kicker','Hidden Gem · +'+race.bonus+' bonus'),
          el('p',{},race.riddle),
          race.playing?btn('Search in Inquire  ↗',()=>api.inquire('movie')):null):
        !race.complete&&claimed?stack(div('ua-kicker','Hidden Gem found'),note(claimed.title+' · '+discovered(claimed)+' +'+claimed.value)):null,
        gems.length?fold('Gems found · '+gems.length,...gems.map(g=>line(el('strong',{},numerals[g.stage]+' · '+g.title),note(discovered(g)+' +'+g.value)))):null,
        btn([insignia(3,count),el('span',{},'Inventor · '+(count?metals[gemTier(count)-1]:'Hidden Gem medal'))],()=>gemDetails(count),'ua-mini ua-inventor'));
    }
    function warRules(race){
      return fold('War Score rules',
        note('Highest War Score after seven days wins. Equal scores draw. Leaving your Legion forfeits your spot.'),
        note('Rate a movie after watching it for 3 points. Log a single episode for 1 point, or 2 if it runs 40 minutes or longer. Your library sync adds points automatically.'),
        note('A movie or episode counts once per player per war. Rewatches qualify. Edits, imports and bulk logs don’t. Sync before the war ends.'),
        note('Allow an hour per movie from the start of the war or your last score. For episodes, allow their runtime, between 10 and 60 minutes. Unknown runtimes use 20 minutes. Earlier logs stay in your Archive.'),
        note('Each player can earn 6 base points per UTC day. Bonuses still count after that.'),
        note((race?.finish&&race.finish!==race.size*9?'This war takes '+race.finish+' points to clear all five stages.':'All five stages together take 9 points per volunteer, equal to three regular movies each.')+' Your team pools its points. One person can cover another, and extra points carry into the next stage.'),
        note('Both sides get the same random Spotlight Film per stage. Each player can earn 3 extra points for it while their team is on that stage.'),
        note('Solve the riddle by watching the hidden movie. The first qualifying sync across both teams earns 5, 8, 12 or 15 extra points and a discovery toward Inventor. Both teams see the reveal.'),
        note('Finish all five stages to earn Triumphus for everyone who scores that week. The highest weekly total still decides the winner.'));
    }
    function arena(team){
      if(!team)return section(heading('Legion races'),note('Join a Legion to compete, or play together on one device.'),family());
      if(!data)return waiting();
      const {race,roster,record,queued,rivals}=data,me=get().me,officer=team.role!=='Member';
      const paired=rivals&&rivals.state!=='none';
      const crew=team.members.filter(p=>roster?.includes(p.code));
      const inCrew=roster?.includes(me.code);
      // The last stage can cost a different number of points than the first.
      // Older payloads used five equal stages and omitted the full target.
      const target=race?.finish||(race?.target?race.target*5:Math.max(2,crew.length)*9);
      const art=FLVoyage.race({stages:5,seed:race?.id||race?.ends||team.code,home:race?.home,away:race?.away,target});
      const actions=race?stack(
        note(race.size+' v '+race.size+' · Ends '+clock(race.ends,Math.floor)),
        race.finish&&!race.complete?note('Map goal · '+race.finish+' team points'):null,
        race.target?warProgress(race):note('Refresh to load this week’s stages.')):
        stack(note(queued?'Finding a Legion with '+crew.length+' competitors…':'Two or more volunteers per side · Seven days'),
          crew.length?note(crew.map(p=>p.name).join(' · ')):null,
          row(!me.ranked?note('Unranked · Spectator'):queued?null:btn(inCrew?'Withdraw':'Volunteer',()=>operation(inCrew?'withdraw':'volunteer')),
            officer&&!paired&&(queued||me.ranked&&crew.length>=2)?btn(queued?'Cancel search':'Quick match',()=>operation(queued?'cancel':'queue')):null),
          !queued&&!paired?note(crew.length<2?'Two volunteers unlock Quick match. A Legatus or Tribune can challenge a Legion before then.':'Quick match pairs you with the first waiting Legion of equal size. Both rosters lock when matched.'):null);
      return section(div('ua-kicker',race?'War Score':'Legion v Legion'),race?div('ua-score',
          div('',team.name,heading(race.home)),el('small',{},'vs'),div('',race.opponent,heading(race.away))):stack(heading('Race to the temple'),note('Watch movies or episodes to build War Score. The highest total after seven days wins.')),
        art,actions,pairing(team,rivals,officer,race,crew),data.watch?currentFilm():null,row(btn('Refresh',refresh,'fo-muted'),family()),
        warRules(race),
        record?.length?fold('Past races',...record.map(v=>line(date(v.ends),el('strong',{},v.home+' – '+v.away),note(v.home===v.away?'Draw':v.home>v.away?'Won':'Lost')))):null);
    }
    function insignia(index,count){
      const holder=div('ua-seal'+(count?'':' ua-unearned'));
      if(index===3){
        const level=gemTier(count);
        holder.classList.add('ua-gem');
        // Facets and ribbon are drawn at every size, including the member row.
        const rim=['#929693','#ce9468','#c4cdd5','#e3c176','#ee506d','#cc70bc','#8c98ad','#fff2d6'][level];
        const face=['#565d60','#9c543e','#808da2','#c68c36','#ad2348','#852775','#151928','#d0bfa6'][level];
        holder.style.color=rim;
        holder.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 68" stroke-linejoin="round" fill="none" stroke="currentColor">'+
          '<path d="M13 4H51L43 17H21Z" fill="'+face+'"/><path d="M22 4L26 14M42 4L38 14"/>'+
          '<circle cx="32" cy="39" r="25" stroke-width="1.8"/><circle cx="32" cy="39" r="22.5" opacity=".45"/>'+
          '<path d="M15 32L23 24H41L49 32L32 50Z" fill="'+face+'"/><path d="M15 32H49M23 24L25 32L32 24L39 32L41 24M25 32L32 50L39 32"/>'+
          '<path fill="currentColor" stroke="none" d="M15 32L23 24L25 32ZM25 32L32 24L39 32Z" opacity=".82"/>'+
          '<text x="32" y="59" fill="currentColor" font-family="Georgia,serif" font-size="8" text-anchor="middle" stroke="none">'+(numerals[level]||'')+'</text></svg>';
        return holder;
      }
      // Static geometry and palette only. Never insert display names in SVG.
      const color=['#d06958','#80cfc7','#7fa9da','#6ec39e','#ca9acf','#edc166','#d77686','#ed9962','#c59ef0','#da9da3','#94cba3'][index];
      holder.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 68" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor"><path d="M15 6H49L46 19H18Z" fill="'+color+'" stroke-width="1.3"/><path d="M22 6L24 15M42 6L40 15"/><circle cx="32" cy="39" r="25" stroke-width="1.6"/><circle cx="32" cy="39" r="22" opacity=".55"/><path transform="translate(10 17)" stroke-width="2.5" fill="'+color+'" fill-opacity=".25" d="'+medals[index][2]+'"/></svg>';
      return holder;
    }
    function cabinet(person,privateView=false){
      if(!data)return waiting();
      const counts=data.cabinet[person.code]||{};
      const mystery=[3,8,15,30,50],tier=mystery.filter(n=>n<=(counts.Expeditor||0)).length;
      const body=div('fo-badges ua-cabinet');
      medals.forEach(([key,rule],i)=>{
        const hidden=i===9,n=hidden?tier:counts[key]||0;
        if(!n&&(hidden||!privateView))return;
        if(i===3){
          body.append(btn([insignia(i,n),el('strong',{},key),el('small',{},n?metals[gemTier(n)-1]:'Locked')],()=>gemDetails(n)));
          return;
        }
        const status=hidden?'Tier '+numerals[n]:n?'× '+n:'Locked';
        body.append(btn([insignia(i,n),el('strong',{},key),el('small',{},status)],()=>showModal(key,
          stack(div('ua-large',insignia(i,n)),heading(status),note(hidden?privateView?rule+' Milestones at 3, 8, 15, 30 and 50.':'A secret Campaign honor.':rule)))));
      });
      if(!body.childElementCount)body.append(note('No campaign medals yet.'));
      return stack(body,privateView&&data.history?.length?fold('Campaign history',...data.history.map(v=>line(v.medal,note(v.name+' · '+date(v.earned))))):null);
    }
    function mini(p){
      const counts=data?.cabinet[p.code]||{};
      const awards=medals.flatMap(([key],i)=>counts[key]?[insignia(i,counts[key])]:[]);
      if((counts.Expeditor||0)>=3)awards.push(insignia(9,true));
      const civic=[p.augustus?medal(70):null,p.goldStandard?medal(71):null].filter(Boolean);
      if(!awards.length&&!civic.length)return null;
      return btn([...civic,...awards].slice(0,3),()=>showModal(p.name,stack(row(p.augustus?'Augustus':null,p.goldStandard?'Gold Standard':null),cabinet(p,!!get().me&&p.code===get().me.code))),'ua-mini',{'aria-label':p.name+' · Medal cabinet'});
    }
    function crest(team){
      if(!data)return FLVoyage.crest('crimson');
      return FLStandards.hall({team,data,div,btn,stack,note,showModal,closeModal,operation});
    }
    return {reset,home,expedition,arena,challengeFromStandings,cabinet,mini,crest,family,fold,section};
  }
  window.FLCampaign={mount};
})();
