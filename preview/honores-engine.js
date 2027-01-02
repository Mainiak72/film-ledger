// Film Ledger · Honores. Stateless evaluation, including offline library snapshots.
(() => {
  'use strict';
  const num = n => n.toLocaleString('en-US');
  const counts = (ns, noun, singular=noun) => ns.map(n => num(n) + ' ' + (n===1?singular:noun));
  // Gold completes each standard medal. Higher ranks are optional.
  const goldTier=3;
  const required=(32+7)*goldTier;
  const rules = [
    ['Prima Lux','Watch and rate films by different directors. Only the first director listed for each film counts.',[10,25,50,100,250,350,500],'directors'],
    ['Centurion','Watch and rate different films. A rewatch or a rating change never adds a second film.',[100,125,150],'films'],
    ['Legionary','Watch and rate different films. Your Centurion films count toward this same lifetime total.',[250,300,350],'films'],
    ['Consul','Watch and rate different films. Your Centurion and Legionary films still count. Rewatches add no extra credit.',[500,1000,1500,3000,4500,6000,7500],'films'],
    ['Historian','Watch and rate films released from the 1910s through the 2020s. A 1985 film counts toward the 1980s.',[6,10,12,12,12,12,12],['3 films in each of 6 decades','5 films in each of 10 decades','10 films in each of all 12 decades','15 films in each of all 12 decades', '25 films in each of all 12 decades','35 films in each of all 12 decades','50 films in each of all 12 decades']],
    ['Ambassador','Watch and rate films from different countries. For a co-production, only the first country of origin counts.',[5,15,30,60,85,110,125],'countries'],
    ['Mosaic','Watch and rate films in different genres. A horror comedy counts once in Horror and once in Comedy.',[6,8,10,12,15,16,18],['5 films in each of 6 genres','10 films in each of 8 genres','15 films in each of 10 genres','35 films in each of 12 genres','50 films in each of 15 genres','75 films in each of 16 genres','100 films in all 18 genres']],
    ['Patron','Watch and rate films by one director. Only the first director listed for each film counts.',[3,7,15,25,40,45,50],'films'],
    ['Thespian','Watch and rate different films featuring one actor. Archive footage and recordings are excluded.',[5,15,30,50,75,90,100],'films'],
    ['Collector','Watch and rate every released film in a TMDB collection. At least 3 films must be out. A full trilogy counts as 1 collection.',[2,4,8,15,25,35,50],'collections'],
    ['Encore','Log rewatches of different rated films. Repeating a favorite on another day adds a day, but the film counts just once.',[5,15,30,60,100,150,200],['5 films across 5 days','15 films across 15 days','30 films across 30 days','60 films across 45 days','100 films across 60 days','150 films across 90 days','200 films across 120 days']],
    ['Eternal','Watch and rate one film, then log rewatches on separate days. The time span runs from the first watch to the latest rewatch.',[3,6,10,15,20,25,30],['3 watches over at least 1 month','6 watches over at least 6 months','10 watches over at least 1 year','15 watches over at least 18 months','20 watches over at least 2 years','25 watches over at least 30 months','30 watches over at least 3 years']],
    ['Prologue','Mark individual episodes watched and rate each one. A rating for the whole show or season earns no episode credit.',[25,100,250,500,1000,1500,2500],'rated episodes'],
    ['Scroll','Watch every regular episode in a season. Multiple seasons of the same show count. Specials are optional.',[3,10,25,60,120,250,400],'seasons'],
    ['Epilogue','Watch every regular episode of an ended or canceled series. Each finished show counts once.',[3,6,10,12,14],'series'],
    ['Cohort','Watch every regular episode of ended or canceled series. Shows completed for Epilogue count here too.',[5,10,20,35,60],'series'],
    ['Senate','Watch every regular episode of ended or canceled series. Your Epilogue and Cohort shows count toward this total.',[10,25,50,100,150,200,250],'series'],
    ['Scribe','Log different episodes across any shows. Specials count. Rewatching the same episode adds no extra credit.',[100,250,500,1000,2000],'episodes'],
    ['Archivist','Log different episodes across all your shows. Your Scribe episodes and specials count toward this total.',[500,1000,2500,5000,10000,15000,25000],'episodes'],
    ['Marathon','Watch different regular episodes of one show, across any seasons. Take as many days as you like.',[25,50,100,150,190],'episodes'],
    ['Conqueror','Watch different regular episodes of one show across any seasons. The show can still be airing.',[50,100,200,300,400,600,800],'episodes'],
    ['Chronicler','Watch every regular episode of an ended or canceled show listed as a miniseries or limited series.',[2,5,10,20,35,60,100],'limited series'],
    ['Revival','Log a rewatch of every regular episode in a season with at least 6 episodes. Each season counts once.',[2,5,10,15,25,35,50],'seasons'],
    ['Devoted','Log a rewatch of every regular episode in one ended or canceled series. The season total must come from that one show.',[1,2,3,6,10],['At least 1 season','At least 2 seasons','At least 3 seasons','At least 6 seasons','At least 10 seasons']],
    ['Obscura','Watch and rate different films tagged Obscura for surrealism, experimental filmmaking or absurd humor.',[3,10,25,35,50,75,100],'different films'],
    ['Janus','Watch and rate both the original and its remake. Either order works. Each pair counts once.',[1,3,6,10,15,18,20],'pairs','pair'],
    ['Fortuna','Add a new pick to your watchlist directly from Surprise me. Watch and rate it to get credit.',[3,10,25,50,100,150,200],'different picks'],
    ['Annus','Keep your Film Ledger account for the time shown. The clock starts on the day you join.',[3,6,12,24,36,48,60],['3 months','6 months','1 year','2 years','3 years','4 years','5 years']],
    ['Fidelis','Log a film or episode on different days. Rewatches count. You can skip days without losing progress.',[30,90,180,365,730,1095,1460],'active days'],
    ['Concordia','Log a film and a TV episode on the same calendar day. Rewatches count. Each day counts once.',[5,15,30,60,100,150,200],'double features'],
    ['Gemini','Watch and rate a film and finish an ended series with the same actor in the first 5 cast credits of both. Each actor counts once.',[3,6,12,20,30,45,60],'shared actors'],
    ['Triumphus','Reach the target in Cinema and Series separately. Extra Cinema medals can’t fill gaps in Series.',[3,6,12,12,12,12,12],['3 Gold medals in each','6 Gold medals in each','All 12 Gold medals in each','All 12 medals in each at Crimson or their maximum','All 12 medals in each at Tyrian or their maximum','All 12 medals in each at Black Onyx or their maximum','All 12 medals in each at Marble or their maximum']],
    ['Imperator','Earn Gold on all 32 core medals and all 7 Arcana medals. Each Bronze, Silver and Gold tier adds one to your total.',[required],'achievements'],
    ['Vox Silentii','Watch and rate different films listed as silent. A film’s age alone does not qualify it.',[5,10,20,30,50],'silent films',null,'Try a silent movie.'],
    ['Aeternitas','Watch and rate different films that run at least four hours each.',[1,3,5,8,12],'films','film','Look for a movie that lasts at least 4 hours.'],
    ['Doppelgänger','Watch and rate unrelated films with the same title. Remakes and films from one collection count as a single work.',[3,4,5,6,7],'unrelated films',null,'Find unrelated movies with the same title.'],
    ['The Exile','Watch and rate different films with fewer than 1,000 TMDB votes each. The number of votes matters, regardless of the score.',[5,15,30,60,100,150,250],'films',null,'Try a film with fewer than 1,000 TMDB votes.'],
    ['Gladiator','Watch every regular episode of one ended or canceled series. The episode total must come from that one show.',[100,150,250,500,750],'episodes',null,'Pick a concluded series with at least 100 episodes.'],
    ['Resurrection','Finish every regular episode of an ended or canceled series, then log a rewatch of season 1, episode 1. Each show counts once.',[1,3,5,8,12,15,20],'series',null,'After the finale, go back to episode one.'],
    ['The Unknown','Watch and rate surreal or experimental films from different countries. Each film counts for its first country of origin.',[3,5,8,15,20],'countries',null,'Explore surreal or experimental films abroad.']
  ];
  const core=rules.map(([name,description,targets,label,singular,hint=''],i)=>({
    id:i+1,name,description,targets,hint,
    goals:Array.isArray(label)?label:counts(targets,label,singular||label),
    ...(targets.length>1?{goldTier}:{}),
    category:i<12?'Cinema':i<24?'Series':i<27?'Discovery':i<33?'Imperial':'Arcana'
  }));

  // The ledger stores medal IDs, not presentation order. Genre IDs are TMDB's.
  const genreTargets=[2,5,15,25,50,100,250];
  const genera=[
    [41,28,'Action','Bellator','Warrior','Carmine','#F46B78'],
    [42,12,'Adventure','Viator','Voyager','Aegean blue','#81C5D3'],
    [43,16,'Animation','Somnium','Dreamer','Wisteria','#CDA7F5'],
    [44,35,'Comedy','Thalia','The Jester','Honey','#EFC669'],
    [45,80,'Crime','Sicarius','Underboss','Brushed steel','#B3C0D1'],
    [46,99,'Documentary','Veritas','Truth Seeker','Verdigris','#72CBB3'],
    [47,18,'Drama','Tragoedia','Dramatist','Dusty mauve','#D99DB3'],
    [48,10751,'Family','Familia','Guardian','Olive leaf','#B3CA8E'],
    [49,14,'Fantasy','Arcanum','Enchanter','Amethyst','#B38DFA'],
    [50,36,'History','Antiquitas','Antiquarian','Parchment','#E5CFA2'],
    [51,27,'Horror','Mortis','The Undying','Ghost green','#B4DFC4'],
    [52,10402,'Music','Apollo','Maestro','Champagne','#F3DE97'],
    [53,9648,'Mystery','Aenigma','Inquisitor','Peacock blue','#6FB6DB'],
    [54,10749,'Romance','Venus','The Romantic','Rose','#F18CA2'],
    [55,878,'Science fiction','Astra','Stargazer','Periwinkle','#A7AEFF'],
    [56,53,'Thriller','Suspicio','The Unseen','Smoke','#B6B3C5'],
    [57,10752,'War','Mars','Warlord','Red ochre','#D98060'],
    [58,37,'Western','Occidens','Gunslinger','Iron','#ABB6C1']
  ].map(([id,genreId,genre,name,title,colorName,color])=>({
    id,genreId,genre,name,title,colorName,color,category:'Genera',targets:genreTargets,goldTier,
    goals:counts(genreTargets,genreId===37?'Westerns':'films'),
    description:'Watch and rate different films tagged '+genre+'. Each film counts once in every genre listed for it.'
  }));
  const caesar={
    id:59,name:'Caesar',title:'Caesar',colorName:'Tyrian purple',color:'#D47ABC',category:'Genera',
    description:'Reach Gold in all '+genera.length+' genres by watching and rating '+genreTargets[goldTier-1]+' films per genre. A film can count in several genres.',targets:[genera.length],goals:[genera.length+' genres at Gold']
  };
  const definitions=[...core,...genera,caesar];
  // Completion medals are derived from their members. Never include them
  // among those members or in the achievements required by Imperator.
  const completionRules=[
    [61,'Arcana','Sibyl'],
    [62,'Cinema','Orpheus'],
    [63,'Discovery','Mercury'],
    [64,'Series','Minerva']
  ].map(([id,category,name])=>{
    const members=core.filter(d=>d.category===category);
    const target=members.length;
    return {id,category,name,members,target,targets:[target],goals:[target+' medals at Gold'],
      description:'Earn Gold on all '+target+' '+category+' medals.'+(id===61?' Rarities are optional.':'')};
  });

  // Explicit title/year matches keep the offline catalogue usable before enrichment.
  // Never infer a remake from a repeated title, or silence from a film's age.
  const surreal = [
    ['House',1977],['Fantastic Planet',1973],['The Lobster',2015],['Eraserhead',1977],
    ['Daisies',1966],['The Discreet Charm of the Bourgeoisie',1972],['Meshes of the Afternoon',1943],
    ['The Holy Mountain',1973],['Holy Motors',2012],['Un Chien Andalou',1929],['Mulholland Drive',2001],
    ['The Cabinet of Dr. Caligari',1920],['Videodrome',1983],['Brazil',1985],['The Science of Sleep',2006],
    ['The Color of Pomegranates',1969],['The Seashell and the Clergyman',1928],['Persona',1966],
    ['Perfect Blue',1997],['Paprika',2006],['Tetsuo: The Iron Man',1989],['Inland Empire',2006],
    ['Lost Highway',1997],['Under the Skin',2013],['The Lighthouse',2019],['The Fall',2006],
    ['The Tree of Life',2011],['Waking Life',2001],['An Andalusian Dog',1929],['The Blood of a Poet',1932],
    ['Uncle Boonmee Who Can Recall His Past Lives',2010],['The Wolf House',2018],['November',2017],
    ['The Hourglass Sanatorium',1973],['The Bothersome Man',2006],['Dogtooth',2009],['Borgman',2013],
    ['The Exterminating Angel',1962],['The Cremator',1969],['The Lure',2015],['Man with a Movie Camera',1929]
  ];
  const catalog = {
    surreal,
    obscura:[...surreal,['Being John Malkovich',1999],['Swiss Army Man',2016],['Sorry to Bother You',2018],
      ['Monty Python and the Holy Grail',1975],['Everything Everywhere All at Once',2022],
      ['Rubber',2010],['The Favourite',2018],['The Greasy Strangler',2016],['Adaptation.',2002]],
    silent:[['Metropolis',1927],['The General',1926],['Nosferatu',1922],['City Lights',1931],
      ['The Cabinet of Dr. Caligari',1920],['The Gold Rush',1925],['The Kid',1921],
      ['The Passion of Joan of Arc',1928],['Safety Last!',1923],['Battleship Potemkin',1925],
      ['Sherlock Jr.',1924],['A Trip to the Moon',1902],['The Artist',2011],
      ['Sunrise: A Song of Two Humans',1927],['Sunrise',1927],['The Phantom of the Opera',1925],
      ['The Last Laugh',1924],['Wings',1927],['Man with a Movie Camera',1929],['Un Chien Andalou',1929],
      ['The Crowd',1928],['The Circus',1928],['The Navigator',1924],['The Freshman',1925],
      ['The Cameraman',1928],['The Wind',1928],['The Iron Horse',1924],['The Phantom Carriage',1921]],
    remakes:[
      [['The Man Who Knew Too Much',1934],['The Man Who Knew Too Much',1956]],
      [['Invasion of the Body Snatchers',1956],['Invasion of the Body Snatchers',1978]],
      [['Seven Samurai',1954],['The Magnificent Seven',1960]],
      [['The Magnificent Seven',1960],['The Magnificent Seven',2016]],
      [['Infernal Affairs',2002],['The Departed',2006]], [['The Fly',1958],['The Fly',1986]],
      [['Scarface',1932],['Scarface',1983]], [['Psycho',1960],['Psycho',1998]],
      [['Let the Right One In',2008],['Let Me In',2010]], [['The Wages of Fear',1953],['Sorcerer',1977]],
      [['The Girl with the Dragon Tattoo',2009],['The Girl with the Dragon Tattoo',2011]],
      [['The Thing from Another World',1951],['The Thing',1982]], [['Funny Games',1997],['Funny Games',2007]],
      [['A Star Is Born',1937],['A Star Is Born',1954]], [['A Star Is Born',1937],['A Star Is Born',1976]],
      [['A Star Is Born',1937],['A Star Is Born',2018]], [['The Lion King',1994],['The Lion King',2019]],
      [['Beauty and the Beast',1991],['Beauty and the Beast',2017]], [['Aladdin',1992],['Aladdin',2019]],
      [['The Jungle Book',1967],['The Jungle Book',2016]], [['Ocean\x27s Eleven',1960],['Ocean\x27s Eleven',2001]],
      [['The Ring',1998],['The Ring',2002]], [['Ring',1998],['The Ring',2002]],
      [['Nosferatu',1922],['Nosferatu',2024]], [['Nosferatu',1922],['Nosferatu the Vampyre',1979]]
    ]
  };
  const list = x => Array.isArray(x) ? x : [];
  const firstList = (...choices) => choices.find(a => list(a).length) || [];
  const word = s => typeof s==='string' ? s.trim().normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ') : '';
  const titleYear = (name,year) => word(name)+'|'+year;
  const known = Object.fromEntries(['surreal','obscura','silent'].map(k=>[k,new Set(catalog[k].map(t=>titleYear(...t)))]));
  const signature = (item,m) => titleYear(item.title||m.title, item.year||m.year||String(item.releaseDate||m.release_date||'').slice(0,4));
  function classify(item,m={}) {
    const key = signature(item,m);
    const tags = firstList(m.keywords?.keywords,m.keywords,m.tags,item.keywords).map(t=>word(t?.name||t)).join(', ');
    const experimental = m.surreal===true || m.experimental===true || item.surreal===true || known.surreal.has(key) ||
      /\b(?:surreal(?:ism|ist)?|experimental|avant[- ]garde)\b/.test(tags);
    return {
      silent:m.silent===true || item.silent===true || known.silent.has(key) || /\bsilent (?:film|movie|cinema)\b/.test(tags),
      surreal:experimental,
      obscura:experimental || m.obscura===true || item.obscura===true || known.obscura.has(key) || /\babsurd(?:ism|ist| humor| comedy)\b/.test(tags)
    };
  }

  const isRated = v => typeof v==='number' && v>=0 && v<=10;
  const count = (map,k) => { if(k) map.set(k,(map.get(k)||0)+1); };
  const max = map => { let n=0; for(const x of map.values()) n=Math.max(n,x); return n; };
  const localDay = date => Number.isFinite(+date) ? new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10) : '';
  function validDay(d) {
    if(typeof d!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
    const ms=Date.parse(d);
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===d ? d : '';
  }
  const dayOf = x => x ? validDay(x)||localDay(new Date(x)) : '';
  // Clamp anniversaries on shorter months, including February in non-leap years.
  function months(first,last) {
    if(!first||!last||first>=last) return 0;
    const [y,m,d]=first.split('-').map(Number), [yy,mm,dd]=last.split('-').map(Number);
    return (yy-y)*12+mm-m-Number(dd<Math.min(d,new Date(Date.UTC(yy,mm,0)).getUTCDate()));
  }
  const person = p => word(p?.name||p) || (p?.id ? '#'+p.id : '');
  function actors(item,m,top,all) {
    const cast = firstList(m.cast,m.credits?.cast,m.actors,item.actors);
    const seen = new Set();
    cast.forEach((a,i)=>{
      const id=person(a);
      if(!id||a?.archive||a?.archiveFootage||/archiv(?:e|al) (?:footage|audio|voice|material|recording)/i.test(a?.character||a?.role||'')) return;
      if((a?.order??i)<5) top.add(id);
      if(all && !seen.has(id)) count(all,id);
      seen.add(id);
    });
  }
  const genreNames=Object.fromEntries([...genera.map(d=>[d.genreId,word(d.genre)]),[10770,'tv movie']]);
  const genreIndex=new Map(Object.entries(genreNames).map(([id,name])=>[name,Number(id)]));
  for(const alias of ['sci fi','scifi','sciencefiction']) genreIndex.set(alias,878);
  genreIndex.set('anime',16);
  genreIndex.set('westerns',37);
  // Archives may carry names, IDs, or both. New TMDB details can fill gaps
  // without losing an existing tag when only part of the detail is cached.
  function genreIds(item,meta) {
    const found=new Set();
    function add(raw) {
      if(raw==null)return;
      if(Array.isArray(raw)){for(const value of raw)add(value);return;}
      const code=raw?.id??raw;
      const id=typeof code==='number'?code:typeof code==='string'&&/^\s*\d+\s*$/.test(code)?Number(code):0;
      if(Object.hasOwn(genreNames,id)){found.add(id);return;}
      const name=word(raw?.name??raw);
      if(!name)return;
      for(const part of name.split(/[,;|\/·]/)){
        const match=genreIndex.get(part.trim().replace(/[\s‐‑–-]+/g,' '));
        if(match)found.add(match);
      }
    }
    for(const data of [item,meta]){
      if(!data)continue;
      add(data.genreIds);add(data.genre_ids);add(data.genres);add(data.genre);
    }
    return [...found];
  }
  function country(item,m) {
    const c = firstList(m.origin_country,m.countries,item.countries,m.production_countries)[0];
    const code = word(c?.iso_3166_1||c||m.country).toUpperCase();
    return /^[A-Z]{2}$/.test(code) ? code : '';
  }

  // Reconcile individual watch events with the current library. Only explicit
  // events may establish active days, Surprise me provenance or a rewatch.
  function history(items,events,today,now,trace) {
    const doubleDays=trace?.id===30?new Map():null;
    const movieDays=new Set(), episodeDays=new Set(), surprise=new Set(), first=new Map();
    const replay=new Map(), replayDays=new Set(), replayEpisodes=new Set(), pilots=new Map();
    const initial=new Set(), repeats=new Set();
    let previous=-Infinity,previousItem='';
    const rows=list(events).filter(e=>e?.key && !e.imported && !e.backfill && !e.backdated && !e.bulk)
      .map(e=>({e,ms:typeof e.at==='number'?e.at:Date.parse(e.at)})).sort((a,b)=>a.ms-b.ms);
    for(const {e,ms} of rows) {
      const item=items.get(e.key), day=validDay(e.day);
      if(!item || !day || day>today || !Number.isFinite(ms) || ms>now) continue;
      // A local calendar date must fit a real UTC offset, even when the
      // account is now open in another time zone.
      const diff=ms-Date.parse(day);
      if(diff < -14*3600000 || diff>=36*3600000) continue;
      const movie=item.type==='movie', identifier=movie?e.key:e.key+':'+e.episode;
      if(movie && e.episode) continue;
      if(!movie) {
        const episode=item.television?.episodes?.[e.episode], days=list(episode?.days);
        if(!days.includes(day) || episode?.date>day || (e.rewatch && days.length<2)) continue;
      }
      if(e.rewatch) {
        if((identifier!==previousItem && ms-previous<600000) || repeats.has(identifier+'|'+day)) continue;
        previous=ms;previousItem=identifier;
        repeats.add(identifier+'|'+day);
        if(movie) {
          if(!replay.has(e.key)) replay.set(e.key,new Set());
          replay.get(e.key).add(day);
          replayDays.add(day);
        } else {
          replayEpisodes.add(identifier);
          if(e.episode==='1.1' && e.completed!==false && pilots.get(e.key)!=='completed')
            pilots.set(e.key,e.completed===true?'completed':day);
        }
      } else {
        if(initial.has(identifier)) continue;
        initial.add(identifier);
        if(movie) {
          first.set(e.key,day);
          if(e.surprise===true) surprise.add(e.key);
        }
      }
      (movie?movieDays:episodeDays).add(day);
      if(trace?.id===29)trace.add(e.key);
      if(doubleDays){
        if(!doubleDays.has(day))doubleDays.set(day,new Set());
        doubleDays.get(day).add(e.key);
      }
    }
    if(doubleDays)for(const [day,keys] of doubleDays)if(movieDays.has(day)&&episodeDays.has(day))for(const key of keys)trace.add(key);
    if(trace?.id===27)for(const key of surprise)trace.add(key);
    const returns=[];
    for(const [key,days] of replay) {
      const item=items.get(key);
      const start=first.get(key)||dayOf(item.legacyWatchedDate)||dayOf(item.statusAt)||dayOf(item.addedAt);
      const sorted=[...days].sort();
      const includeFirst=start && start<sorted[0];
      const row={watches:sorted.length+Number(!!includeFirst),span:months(includeFirst?start:sorted[0],sorted.at(-1))};
      returns.push(row);
      if(trace?.id===11||trace?.id===12&&row.watches>=trace.target&&row.span>=returnMonths[trace.index])trace.add(key);
    }
    return {
      active:new Set([...movieDays,...episodeDays]).size, together:[...movieDays].filter(day=>episodeDays.has(day)).length,
      surprise:surprise.size, replayed:replay.size, days:replayDays.size, returns, replayEpisodes, pilots
    };
  }

  function seriesInfo(m,guide={}){
    const ended=m.status ? /^(ended|cancelled|canceled)$/i.test(m.status) :
      (m.ended??guide.ended??/^(ended|cancelled|canceled)$/i.test(guide.status));
    const type=word(m.show_type||m.showType||(m.type!=='tv'&&m.type)||guide.type||guide.show_type);
    const sizes=new Map();
    for(const s of firstList(m.seasons,guide.seasons)) {
      const n=s?.n??s?.season_number, size=s?.count??s?.episode_count;
      if(Number.isInteger(n) && n>0 && Number.isInteger(size) && size>0) sizes.set(n,size);
    }
    return {ended,sizes,limited:/\b(?:mini[ -]?series|limited(?: series)?)\b/.test(type)};
  }
  // Recommend series that actually meet the format or length of this medal.
  // Checking a candidate never writes to the viewer's episode ledger.
  function seriesCandidate(id,meta={},guide={}){
    const {ended,sizes,limited}=seriesInfo(meta,guide||{});
    if(!sizes.size)return false;
    const lengths=[...sizes.values()];
    if(id===23)return lengths.some(n=>n>=6);
    if(id!==20&&id!==21&&!ended)return false;
    if(id===22)return limited;
    if([20,21,38].includes(id))return lengths.reduce((a,b)=>a+b,0)>=definitions.find(a=>a.id===id).targets[0];
    return true;
  }
  function television(items,meta,log,today,trace) {
    const top=new Set();
    let rated=0,episodes=0,longest=0,complete=0,seasons=0,limited=0,revival=0,devoted=0,gladiator=0,resurrection=0;
    for(const [key,item] of items) {
      if(item.type!=='tv') continue;
      const tv=item.television, guide=tv?.guide||{}, m=meta(key);
      const {ended,limited:shortRun,sizes}=seriesInfo(m,guide);
      const seen=new Map(),again=new Map();
      let total=0,lastFirst='';
      for(const [k,r] of Object.entries(tv?.episodes||{})) {
        if(!/^(0|[1-9]\d*)\.[1-9]\d*$/.test(k) || r?.date>today) continue;
        const days=list(r?.days).filter(d=>validDay(d)&&d<=today);
        if(!days.length) continue;
        episodes++;
        if(isRated(r.rating)) rated++;
        if(trace && ((trace.id===13&&isRated(r.rating))||trace.id===18||trace.id===19))trace.add(key);
        const [n,e]=k.split('.').map(Number);
        if(!n) continue;
        total++;
        // A special may count as an individual watch but cannot complete a regular season.
        if(e>sizes.get(n)||!sizes.has(n)) continue;
        count(seen,n);
        const first=days.reduce((a,b)=>a<b?a:b);
        if(first>lastFirst) lastFirst=first;
        if(log.replayEpisodes.has(key+':'+k)) count(again,n);
      }
      longest=Math.max(longest,total);
      if((trace?.id===20||trace?.id===21)&&total>=trace.target)trace.add(key);
      let finished=0,fullyReplayed=0,expected=0;
      for(const [n,size] of sizes) {
        expected+=size;
        if(seen.get(n)!==size) continue;
        seasons++;
        finished++;
        if(trace?.id===14)trace.add(key);
        if(again.get(n)===size) {
          fullyReplayed++;
          if(size>=6){revival++;if(trace?.id===23)trace.add(key);}
        }
      }
      if(!ended || !sizes.size || finished!==sizes.size) continue;
      complete++;
      if(trace?.id>=15&&trace.id<=17)trace.add(key);
      if(shortRun){
        limited++;
        if(trace?.id===22)trace.add(key);
      }
      if(fullyReplayed===sizes.size){
        devoted=Math.max(devoted,sizes.size);
        if(trace?.id===24&&sizes.size>=trace.target)trace.add(key);
      }
      gladiator=Math.max(gladiator,expected);
      const pilot=log.pilots.get(key);
      if(pilot==='completed'||pilot>lastFirst){
        resurrection++;
        if(trace?.id===39)trace.add(key);
      }
      if(trace?.id===38&&expected>=trace.target)trace.add(key);
      if(trace?.id===31)trace.finished.add(key);
      actors(item,m,top);
    }
    return {rated,episodes,longest,complete,seasons,limited,revival,devoted,gladiator,resurrection,top};
  }

  const decadeMinimum=[3,5,10,15,25,35,50],genreMinimum=[5,10,15,35,50,75,100],returnMonths=[1,6,12,18,24,30,36];
  const decadeOf=(item,m)=>{
    const year=item.year||m.year;
    return year>=1910&&year<2030?Math.floor(year/10)*10:null;
  };
  const directorOf=(item,m)=>person(firstList(m.directors,list(m.credits?.crew).filter(p=>p?.job==='Director'),item.directors)[0]);
  function cinema(items,meta,today,trace) {
    const directors=new Map(),cast=new Map(),decades=new Map(),countries=new Map();
    const genreFilms=new Map();
    const top=new Set(),foreign=new Set(),movies=new Set(),collections=new Map(),byTitleYear=new Map();
    const titles=new Map(),pairs=new Set(),related=new Map();
    let silent=0,longFilms=0,obscura=0,obscureVotes=0;
    // Link remake families and collections transitively so they count as one
    // work for Doppelgänger, but keep distinct original/remake pairs for Janus.
    function root(id) {
      let r=id;
      while(related.has(r)) r=related.get(r);
      if(id!==r) related.set(id,r);
      return r;
    }
    function link(a,b) {
      const ra=root(a),rb=root(b);
      if(ra!==rb) related.set(ra,rb);
    }
    const filmId = value => Number(value?.tmdbId??value?.id??value);
    function pair(a,b) {
      if(!a || !b || a===b) return;
      link(a,b);
      pairs.add(Math.min(a,b)+':'+Math.max(a,b));
    }
    for(const [key,item] of items) {
      if(item.type!=='movie') continue;
      const id=filmId(item), m=meta(key), c=country(item,m), tags=classify(item,m);
      movies.add(id);
      const name=word(item.title);
      if(name) {
        if(!titles.has(name)) titles.set(name,[]);
        titles.get(name).push(id);
        byTitleYear.set(signature(item,m),id);
      }
      count(directors,directorOf(item,m));
      actors(item,m,top,cast);
      count(countries,c);
      const decade=decadeOf(item,m);
      if(decade)count(decades,decade);
      // Combine saved and enriched tags once. Mosaic and Genera share the
      // same 18 genres, so aliases and the TV Movie format never add genres.
      for(const genreId of genreIds(item,m))count(genreFilms,genreId);
      if(tags.silent) silent++;
      if(tags.obscura) obscura++;
      if(tags.surreal&&c) foreign.add(c);
      const runtime=m.runtime||item.runtime;
      if(Number.isFinite(runtime)&&runtime>=240) longFilms++;
      const votes=m.voteCount??m.vote_count??item.voteCount??item.vote_count;
      if(Number.isInteger(votes)&&votes>=0&&votes<1000) obscureVotes++;
      const collection=m.collectionId||m.belongs_to_collection?.id||item.collectionId;
      if(collection) {
        const family='collection:'+collection;
        link(id,family);
        const parts=firstList(m.collectionParts,m.belongs_to_collection?.parts,item.collectionParts);
        const released=parts.filter(p=>{
          const date=p?.releaseDate||p?.release_date;
          return typeof p!=='object'||(date?date<=today:!('release_date' in (p||{})||'releaseDate' in (p||{})));
        }).map(filmId).filter(n=>Number.isSafeInteger(n)&&n>0);
        if(!collections.has(family)) collections.set(family,new Set());
        for(const part of released) { collections.get(family).add(part); link(part,family); }
      }
      for(const other of firstList(m.remakes,m.remakeIds,item.remakes)) pair(id,filmId(other));
    }
    for(const [orig,copy] of catalog.remakes) pair(byTitleYear.get(titleYear(...orig)),byTitleYear.get(titleYear(...copy)));
    const janus=[...pairs].filter(pair=>{
      const ids=pair.split(':').map(Number);
      if(!ids.every(id=>movies.has(id)))return false;
      if(trace?.id===26)for(const id of ids)trace.add('movie:'+id);
      return true;
    }).length;
    const collector=[...collections.values()].filter(set=>{
      if(set.size<3||![...set].every(id=>movies.has(id)))return false;
      if(trace?.id===10)for(const id of set)trace.add('movie:'+id);
      return true;
    }).length;
    let sameTitle=0;
    for(const ids of titles.values()) if(ids.length>sameTitle||trace?.id===36&&ids.length>=trace.target){
      const families=new Set(ids.map(root));
      sameTitle=Math.max(sameTitle,families.size);
      if(trace?.id===36&&families.size>=trace.target)for(const id of ids)trace.add('movie:'+id);
    }
    return {count:movies.size, directors:directors.size, patron:max(directors), thespian:max(cast), countries, decades, genreFilms,
      collector,janus,top,sameTitle,silent,longFilms,obscura,obscureVotes,unknown:foreign.size};
  }

  // Optional discoveries have no locked placeholders or path into the seven completion medals.
  const oddities=[
    [65,'Star-Crossed','Watch and rate a film tagged both Horror and Romance.'],
    [66,'Century Leap','Watch and rate two films released exactly 100 years apart.'],
    [67,'Clockwork','Watch and rate three different films that each run exactly 111 minutes.'],
    [68,'Sphinx','Discover Star-Crossed, Century Leap and Clockwork.'],
    [69,'Devious','Watch and rate one film or documentary on the curated list for explicit adult themes. A mature rating alone doesn’t qualify.']
  ].map(([id,name,description])=>({id,name,description,category:'Rarities',tier:1,private:id===69}));
  // Match specific catalogue entries, never a content rating, the cast or an incidental scene.
  const subjectKey=(name,year)=>word(name).replace(/[^a-z0-9]/g,'')+'|'+year;
  const industryTitles=new Set([
    ['1000 Men and Me: The Bonnie Blue Story',2025],['1000 Men & Me: The Bonnie Blue Story',2025],
    ['9 Songs',2004],['Shortbus',2006],
    ['Nymphomaniac: Vol. I',2013],['Nymphomaniac: Vol. II',2013],
    ['Nymphomaniac: Volume I',2013],['Nymphomaniac: Volume II',2013]
  ].map(([name,year])=>subjectKey(name,year)));
  function rarities(snapshot={}, {meta={},account=null,trace}={}){
    const signedIn=account?.id && !account.isChild && !account.isKid &&
      ![account.profileType,account.type,account.plan].some(value=>['child','kid','kids','guest'].includes(word(value)));
    const years=new Set(),timed=new Set(),earned=new Set();
    const dates=snapshot.honores?.dates;
    for(const id of [65,66,67])if(dates?.[id]?.length)earned.add(id);
    for(const t of list(snapshot.items)){
      if(!t||!['movie','tv'].includes(t.type)||!Number.isSafeInteger(t.tmdbId)||t.tmdbId<=0||
          t.status!=='watched'||!isRated(t.rating))continue;
      const key=t.type+':'+t.tmdbId;
      const m=(meta instanceof Map?meta.get(key):meta[key])||{};
      const year=Number(t.year||m.year||String(t.releaseDate||'').slice(0,4));
      if(signedIn&&(t.type==='movie'||year===2025)&&industryTitles.has(subjectKey(t.title,year))){earned.add(69);if(trace?.id===69)trace.add(key);}
      if(t.type!=='movie')continue;
      const genres=genreIds(t,m);
      if(genres.includes(27)&&genres.includes(10749)){earned.add(65);if(trace?.id===65)trace.add(key);}
      if(year>0){
        if(years.has(year-100)||years.has(year+100))earned.add(66);
        years.add(year);if(trace?.id===66)trace.years.set(key,year);
      }
      if((m.runtime||t.runtime)===111)timed.add(t.tmdbId);
    }
    if(trace?.id===66)for(const [key,year] of trace.years)if(years.has(year-100)||years.has(year+100))trace.add(key);
    if(trace?.id===67)for(const id of timed)trace.add('movie:'+id);
    if(timed.size>=3)earned.add(67);
    if([65,66,67].every(id=>earned.has(id)))earned.add(68);
    return oddities.filter(a=>earned.has(a.id));
  }

  // Derive the owner's current matches only on demand. Dates are permanent,
  // but old releases didn't store per-unlock lists. Keep these keys ephemeral.
  function qualifyingTitles(snapshot,award,{getMeta=()=>({}),account=null,now=Date.now(),rank=1}={}){
    const id=Number(award)||award,definition=definitions.find(d=>d.id===id);
    const index=Math.max(0,Math.min(rank,definition?.targets.length||1)-1),keys=new Set();
    const trace={id,index,target:definition?.targets[index],add:key=>keys.add(key),years:new Map(),finished:new Set()};
    const items=new Map(),today=localDay(new Date(now));
    for(const item of list(snapshot.items)){
      if(!item||!['movie','tv'].includes(item.type)||!Number.isSafeInteger(item.tmdbId)||item.tmdbId<=0)continue;
      if(item.type==='movie'&&(item.status!=='watched'||!isRated(item.rating)))continue;
      items.set(item.type+':'+item.tmdbId,item);
    }
    const meta=key=>getMeta(items.get(key))||{};
    if(id>=65&&id<=69){
      rarities(snapshot,{meta:new Map([...items.keys()].map(k=>[k,meta(k)])),account,trace});
    }else if([11,12,27,29,30].includes(id)||id>=13&&id<=24||id===38||id===39||id===31){
      const log=history(items,snapshot.honores?.events,today,+new Date(now),trace);
      if(id>=13&&id<=24||id===38||id===39||id===31){
        const tv=television(items,meta,log,today,trace);
        if(id===31){
          const matched=new Set(),byTitle=new Map();
          for(const [key,t] of items){
            if(t.type!=='movie'&&!trace.finished.has(key))continue;
            const top=new Set();actors(t,meta(key),top);byTitle.set(key,top);
            if(t.type==='movie')for(const actor of top)if(tv.top.has(actor))matched.add(actor);
          }
          for(const [key,top] of byTitle)if([...top].some(a=>matched.has(a)))keys.add(key);
        }
      }
    }else if([10,26,36].includes(id)){
      cinema(items,meta,today,trace);
    }else if([5,7,8,9].includes(id)){
      // Build only the selected index. Running every cinema rule here adds
      // work proportional to the entire library each time a medal is tapped.
      const groups=new Map(),minimum=id===5?decadeMinimum[index]:id===7?genreMinimum[index]:trace.target;
      function group(label,key){
        if(!label)return;
        if(!groups.has(label))groups.set(label,[]);
        groups.get(label).push(key);
      }
      for(const [key,t] of items){
        if(t.type!=='movie')continue;
        const m=meta(key);
        if(id===5)group(decadeOf(t,m),key);
        if(id===7)for(const g of genreIds(t,m))if(g!==10770)group(g,key);
        if(id===8)group(directorOf(t,m),key);
        if(id===9){
          const credited=new Map();actors(t,m,new Set(),credited);
          for(const name of credited.keys())group(name,key);
        }
      }
      for(const group of groups.values())if(group.length>=minimum)for(const key of group)keys.add(key);
    }else{
      for(const [key,t] of items){
        if(t.type!=='movie')continue;
        if(id>=2&&id<=4){keys.add(key);continue;}
        const m=meta(key);
        let match=false;
        if(typeof id==='string')match=country(t,m)===id;
        else if(definition?.genreId)match=genreIds(t,m).includes(definition.genreId);
        else if(id===1)match=!!directorOf(t,m);
        else if(id===6)match=!!country(t,m);
        else if(id===25)match=classify(t,m).obscura;
        else if(id===34)match=classify(t,m).silent;
        else if(id===35)match=Number.isFinite(m.runtime||t.runtime)&&(m.runtime||t.runtime)>=240;
        else if(id===37){
          const votes=m.voteCount??m.vote_count??t.voteCount??t.vote_count;
          match=Number.isInteger(votes)&&votes>=0&&votes<1000;
        }
        else if(id===40)match=classify(t,m).surreal&&!!country(t,m);
        if(match)keys.add(key);
      }
    }
    return [...keys].map(key=>items.get(key)).filter(Boolean);
  }

  function evaluate(snapshot={},options={}) {
    const now=new Date(options.now??Date.now()), today=localDay(now);
    const book=snapshot?.honores||{}, metadata=options.meta||book.meta||{};
    const earned=options.earned||book.earned||Object.fromEntries(Object.entries(book.dates||{}).map(([id,dates])=>[id,list(dates).length]));
    const meta=key=>(metadata instanceof Map?metadata.get(key):metadata[key])||{};
    const items=new Map();
    for(const item of list(snapshot?.items)) {
      if(!item || !['movie','tv'].includes(item.type) || !Number.isSafeInteger(item.tmdbId) || item.tmdbId<=0) continue;
      const key=item.type+':'+item.tmdbId;
      if(item.type==='movie' && (item.status!=='watched'||!isRated(item.rating))) continue;
      items.set(key,item);
    }
    const log=history(items,options.events||book.events,today,+now);
    const f=cinema(items,meta,today),tv=television(items,meta,log,today);
    const actorsInBoth=[...f.top].filter(id=>tv.top.has(id)).length;
    const tenure=months(dayOf(options.joinedAt||book.joinedAt||book.since),today);
    const values=[
      null, f.directors,f.count,f.count,f.count,0,f.countries.size,0,f.patron,f.thespian,f.collector,log.replayed,0,
      tv.rated,tv.seasons,tv.complete,tv.complete,tv.complete,tv.episodes,tv.episodes,tv.longest,tv.longest,tv.limited,tv.revival,tv.devoted,
      f.obscura,f.janus,log.surprise,tenure,log.active,log.together,actorsInBoth,0,0,
      f.silent,f.longFilms,f.sameTitle,f.obscureVotes,tv.gladiator,tv.resurrection,f.unknown
    ];
    const byId={};
    const atTier=(first,last,tier)=>core.slice(first-1,last).filter(d=>byId[d.id].tier>=Math.min(tier,d.targets.length)).length;
    function score(id,i,target) {
      let value=values[id],progress='',ratio;
      if(id===5||id===7) {
        const minimum=(id===5?decadeMinimum:genreMinimum)[i];
        const groups=id===5?[...f.decades.values()]:genera.map(d=>f.genreFilms.get(d.genreId)||0);
        value=groups.filter(n=>n>=minimum).length;
        progress=num(value)+' / '+target+(id===5?' decades':' genres')+' with '+minimum+'+ films';
      } else if(id===11) {
        const days=[5,15,30,45,60,90,120][i];
        ratio=Math.min(value/target,log.days/days);
        progress=num(value)+' / '+target+' films · '+num(log.days)+' / '+days+' days';
      } else if(id===12) {
        const span=returnMonths[i];
        let best={watches:0,span:0};
        ratio=0;
        for(const row of log.returns) {
          const fraction=Math.min(row.watches/target,row.span/span);
          if(fraction>ratio || (fraction===ratio && row.watches>best.watches)) { ratio=fraction; best=row; }
        }
        value=best.watches;
        progress=num(value)+' / '+target+' watches · '+best.span+' / '+span+(span===1?' month':' months');
      } else if(id===32) {
        const requiredTier=Math.max(goldTier,i+1);
        const films=atTier(1,12,requiredTier),series=atTier(13,24,requiredTier);
        value=Math.min(films,series);
        progress=films+' / '+target+' Cinema · '+series+' / '+target+' Series';
      }
      ratio??=value/target;
      return {value,target,progress:progress||num(value)+' / '+num(target),percent:Math.min(100,Math.floor(ratio*100)),met:ratio>=1};
    }
    function savedTier({id,targets}) {
      const stored=Number(earned[id]?.tier??earned[id]);
      return Number.isInteger(stored)?Math.max(0,Math.min(targets.length,stored)):0;
    }
    function award(definition) {
      const {id,targets}=definition;
      const scores=targets.map((n,i)=>score(id,i,n));
      const currentTier=scores.filter(s=>s.met).length;
      let previous=savedTier(definition);
      // Keep a previously earned Imperator only with its full original record.
      // New holders need Gold in every Arcana as well.
      if(id===33 && previous && !core.every(d=>d.id===33 ||
          savedTier(d)>=(d.category==='Arcana'?1:d.goldTier))) previous=0;
      if(id===caesar.id && !currentTier)previous=0;
      const tier=Math.max(currentTier,previous);
      // Only expose a hidden tier once earned. Progress, the picker and medal
      // details all use the same visible goals, including on an offline reload.
      const visible=Math.max(definition.goldTier??targets.length,tier);
      const at=scores[Math.min(tier,visible-1)];
      byId[id]={...definition,...at,percent:tier===visible?100:at.percent,currentTier,tier};
      if(visible<targets.length){
        byId[id].targets=targets.slice(0,visible);
        byId[id].goals=definition.goals.slice(0,visible);
      }
    }
    for(const definition of core.slice(0,31)) award(definition);
    const goldCinema=atTier(1,12,goldTier),goldSeries=atTier(13,24,goldTier);
    award(core[31]);
    for(const definition of core.slice(33)) award(definition);
    const arcana=core.slice(33).filter(d=>byId[d.id].tier>0).length;
    const total=Object.values(byId).reduce((sum,a)=>sum+Math.min(a.tier,a.goldTier),0);
    values[33]=total;
    award(core[32]);
    // Genera has its own capstone and never increases the Imperator total.
    for(const definition of genera){
      values[definition.id]=f.genreFilms.get(definition.genreId)||0;
      award(definition);
    }
    const goldGenres=genera.filter(d=>byId[d.id].tier>=d.goldTier).length;
    values[caesar.id]=goldGenres;
    award(caesar);
    // Each component's tier already includes saved unlocks. This also lets
    // existing libraries qualify before any new credits have been downloaded.
    function premium(rule,members){
      const finishes=[3,4,5,6,7];
      const qualifies=finish=>members.every(d=>byId[d.id].tier>=Math.min(finish,d.targets.length));
      const rank=finishes.filter(qualifies).length;
      const base=byId[rule.id];
      const tier=Math.max(base?.tier||0,rank);
      const names=['Gold','Crimson','Tyrian','Black Onyx','Marble'];
      const scope=members.length+(rule.id===33?' core and Arcana medals':' '+rule.category+' medals');
      return {...base,...rule,tier,currentTier:rank,premium:true,
        upgrades:names.slice(0,Math.max(1,tier)).map((label,i)=>({label,goal:rule.id===59
          ?genreTargets[finishes[i]-1]+' rated films in each of '+members.length+' genres'
          :'All '+scope+' at '+label+(members.some(d=>d.targets.length<finishes[i])?' or their highest available tier':'')}))};
    }
    byId[33]=premium(byId[33],core.filter(d=>d.id!==33));
    byId[59]=premium(byId[59],genera);
    const completions=completionRules.map(({members,...rule})=>{
      const value=members.filter(d=>byId[d.id].tier>=d.goldTier).length;
      const tier=Number(value===rule.target);
      const progress=value+' of '+rule.target+' medals at Gold';
      const result={...rule,value,progress,percent:Math.floor(value*100/rule.target),tier,currentTier:tier};
      byId[rule.id]=premium(result,members);
      return byId[rule.id];
    });
    return {awards:definitions.map(d=>byId[d.id]),completions,byId,...(options.forSuggestions?{geminiActors:[...tv.top].filter(name=>!f.top.has(name))}:{}),countries:Object.fromEntries(f.countries),discoveryDecades:Object.fromEntries(f.decades),films:f.count,total,goldCinema,goldSeries,arcana,goldGenres};
  }
  window.LedgerAwards=Object.freeze({evaluate,definitions,catalog,classify,genreIds,rarities,qualifyingTitles,seriesCandidate});
})();
