// Film Ledger · Honores. Stateless evaluation, including offline library snapshots.
(() => {
  'use strict';
  const num = n => n.toLocaleString('en-US');
  const counts = (ns, noun, singular=noun) => ns.map(n => num(n) + ' ' + (n===1?singular:noun));
  const filmCounts = [[100,250,500],[750,1000,1500],[2000,2500,3000]];
  // The first target of each secret preserves the original unlock condition.
  const secretRules = [
    ['Vox Silentii','Watch and rate different silent films.',[5,10,20],'Try a silent movie.','silent films'],
    ['Aeternitas','Watch and rate different films that run at least four hours each.',[1,3,5],'Look for a movie that lasts at least 4 hours.','films','film'],
    ['Doppelgänger','Watch and rate unrelated films that all share the same title.',[3,4,5],'Find unrelated movies with the same title.','unrelated films'],
    ['The Exile','Watch and rate different films with fewer than 1,000 TMDB votes each.',[10,25,50],'Try a film with fewer than 1,000 TMDB votes.','films'],
    ['Gladiator','Finish a series of this length or longer. Your longest completed series counts.',[500,750,1000],'Pick a series with at least 500 episodes.','episodes'],
    ['Resurrection','Finish a series, then rewatch episode one. Each series counts once.',[1,3,5],'After the finale, go back to episode one.','series'],
    ['The Unknown','Watch and rate surreal or experimental films from different countries.',[5,8,12],'Explore surreal or experimental films abroad.','countries']
  ];
  const required = 32*3 + secretRules.reduce((sum,rule)=>sum+rule[2].length,0);
  const rules = [
    ['Prima Lux','Explore different directors. Count one primary director per film.',counts([10,25,50],'directors')],
    ['Centurion','Each film counts once, after you rate it and it enters Watched.',counts(filmCounts[0],'films')],
    ['Legionary','Keep building your film archive. Every title counts once.',counts(filmCounts[1],'films')],
    ['Consul','Reach the highest film totals in your archive.',counts(filmCounts[2],'films')],
    ['Historian','Watch films from the 1910s through the 2020s.',['3 films in each of 6 decades','5 films in each of 10 decades','10 films in each of all 12 decades']],
    ['Ambassador','Explore films from different countries. Each film counts toward its primary country of origin.',counts([10,25,50],'countries')],
    ['Mosaic','Watch different films across genres.',['10 films in each of 6 genres','15 films in each of 8 genres','25 films in each of 10 genres']],
    ['Patron','Watch different films by the same director.',counts([5,10,15],'films')],
    ['Thespian','Watch different films featuring the same actor. Archive footage does not count.',counts([10,20,30],'films')],
    ['Collector','Finish film collections with at least three released titles each.',counts([3,6,10],'collections')],
    ['Encore','Rewatch different films across at least this many days.',['10 films across 5 days','25 films across 15 days','50 films across 30 days']],
    ['Eternal','Return to the same film on separate days. The first watch counts.',['3 watches over at least 1 month','6 watches over at least 6 months','10 watches over at least 1 year']],
    ['Prologue','Watch and rate individual episodes.',counts([25,100,250],'rated episodes')],
    ['Scroll','Watch every episode of different completed seasons.',counts([10,25,50],'seasons')],
    ['Epilogue','Watch every episode of a series that has ended. Each completed series counts once.',counts([3,6,10],'series')],
    ['Cohort','Finish more series. Your Epilogue titles count toward this total.',counts([15,25,40],'series')],
    ['Senate','Build an archive of completed series. Every finished series counts once.',counts([50,75,100],'series')],
    ['Scribe','Watch different episodes across all your series.',counts([250,750,1500],'episodes')],
    ['Archivist','Reach the highest episode totals across all your series.',counts([2500,5000,7500],'episodes')],
    ['Marathon','Watch different episodes of one series, at your own pace.',counts([50,100,150],'episodes')],
    ['Conqueror','Go the distance with one long-running series. Each episode counts once.',counts([200,250,300],'episodes')],
    ['Chronicler','Finish different limited series.',counts([5,10,20],'limited series')],
    ['Revival','Rewatch different seasons in full. Each must have at least six episodes.',counts([2,5,10],'seasons')],
    ['Devoted','Rewatch every episode of a concluded series of this length or longer.',['At least 2 seasons','At least 3 seasons','At least 5 seasons']],
    ['Obscura','Try new films marked Obscura for their surreal stories, absurd humor or experimental style.',counts([3,10,25],'different films')],
    ['Janus','Watch both an original film and its remake, in either order. Each pairing counts once.',['1 pair','3 pairs','6 pairs']],
    ['Fortuna','Watch and rate a new film you found through Surprise me. Drawing or saving a pick alone earns no credit.',counts([3,10,25],'different picks')],
    ['Annus','Celebrate your account anniversary. Time starts on the day you joined Film Ledger.',['3 months','6 months','1 year']],
    ['Fidelis','Log a new watch on different days. A film or episode counts. The days can be spread out.',counts([30,90,180],'active days')],
    ['Concordia','Log both a film and a TV episode on the same day. Each day counts once.',counts([5,15,30],'double features')],
    ['Gemini','Watch a film and finish a series with the same actor in the top five billed cast members of both. Count each actor once.',counts([3,6,12],'shared actors')],
    ['Triumphus','Earn Gold medals in both Cinema and Series.',['3 Gold medals in each','6 Gold medals in each','All 12 Gold medals in each']],
    ['Imperator','Earn Gold in all 32 regular medals and all seven Arcana. Orbis and Genera medals are separate.',counts([required],'achievements')],
    ...secretRules.map(([name,description,targets,hint,noun,singular])=>[name,description,counts(targets,noun,singular),hint])
  ];
  const limits = [
    [10,25,50], ...filmCounts, [6,10,12], [10,25,50], [6,8,10], [5,10,15], [10,20,30], [3,6,10], [10,25,50], [3,6,10],
    [25,100,250], [10,25,50], [3,6,10], [15,25,40], [50,75,100], [250,750,1500], [2500,5000,7500], [50,100,150],
    [200,250,300], [5,10,20], [2,5,10], [2,3,5], [3,10,25], [1,3,6], [3,10,25], [3,6,12], [30,90,180], [5,15,30],
    [3,6,12], [3,6,12], [required], ...secretRules.map(rule=>rule[2])
  ];
  const core = rules.map(([name,description,goals,hint=''],i) => ({
    id:i+1, name, description, goals, targets:limits[i], hint,
    category:i<12?'Cinema':i<24?'Series':i<27?'Discovery':i<33?'Imperial':'Arcana'
  }));

  // The ledger stores medal IDs, not presentation order. Genre IDs are TMDB's.
  const genreTargets=[2,5,15,25,50];
  const genreGoldTier=3;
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
    id,genreId,genre,name,title,colorName,color,category:'Genera',targets:genreTargets,goldTier:genreGoldTier,
    goals:counts(genreTargets,genreId===37?'Westerns':'films'),
    description:'Watch and rate different films in '+genre+'. Each film counts once toward every genre it belongs to.'
  }));
  const caesar={
    id:59,name:'Caesar',title:'Caesar',colorName:'Tyrian purple',color:'#D47ABC',category:'Genera',
    description:'Earn Gold in all '+genera.length+' genres.',targets:[genera.length],goals:[genera.length+' genres at Gold']
  };
  const definitions=[...core,...genera,caesar];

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
  function history(items,events,today,now) {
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
    }
    const returns=[];
    for(const [key,days] of replay) {
      const item=items.get(key);
      const start=first.get(key)||dayOf(item.legacyWatchedDate)||dayOf(item.statusAt)||dayOf(item.addedAt);
      const sorted=[...days].sort();
      const includeFirst=start && start<sorted[0];
      returns.push({watches:sorted.length+Number(!!includeFirst),span:months(includeFirst?start:sorted[0],sorted.at(-1))});
    }
    return {
      active:new Set([...movieDays,...episodeDays]).size, together:[...movieDays].filter(day=>episodeDays.has(day)).length,
      surprise:surprise.size, replayed:replay.size, days:replayDays.size, returns, replayEpisodes, pilots
    };
  }

  function television(items,meta,log,today) {
    const top=new Set();
    let rated=0,episodes=0,longest=0,complete=0,seasons=0,limited=0,revival=0,devoted=0,gladiator=0,resurrection=0;
    for(const [key,item] of items) {
      if(item.type!=='tv') continue;
      const tv=item.television, guide=tv?.guide||{}, m=meta(key);
      const ended=m.status ? /^(ended|cancelled|canceled)$/i.test(m.status) :
        (m.ended??guide.ended??/^(ended|cancelled|canceled)$/i.test(guide.status));
      const type=word(m.show_type||m.showType||(m.type!=='tv'&&m.type)||guide.type||guide.show_type);
      const sizes=new Map();
      for(const s of firstList(m.seasons,guide.seasons)) {
        const n=s?.n??s?.season_number, size=s?.count??s?.episode_count;
        if(Number.isInteger(n) && n>0 && Number.isInteger(size) && size>0) sizes.set(n,size);
      }
      const seen=new Map(),again=new Map();
      let total=0,lastFirst='';
      for(const [k,r] of Object.entries(tv?.episodes||{})) {
        if(!/^(0|[1-9]\d*)\.[1-9]\d*$/.test(k) || r?.date>today) continue;
        const days=list(r?.days).filter(d=>validDay(d)&&d<=today);
        if(!days.length) continue;
        episodes++;
        if(isRated(r.rating)) rated++;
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
      let finished=0,fullyReplayed=0,expected=0;
      for(const [n,size] of sizes) {
        expected+=size;
        if(seen.get(n)!==size) continue;
        seasons++;
        finished++;
        if(again.get(n)===size) {
          fullyReplayed++;
          if(size>=6) revival++;
        }
      }
      if(!ended || !sizes.size || finished!==sizes.size) continue;
      complete++;
      if(/\b(?:mini[ -]?series|limited(?: series)?)\b/.test(type)) limited++;
      if(fullyReplayed===sizes.size) devoted=Math.max(devoted,sizes.size);
      gladiator=Math.max(gladiator,expected);
      const pilot=log.pilots.get(key);
      if(pilot==='completed'||pilot>lastFirst) resurrection++;
      actors(item,m,top);
    }
    return {rated,episodes,longest,complete,seasons,limited,revival,devoted,gladiator,resurrection,top};
  }

  function cinema(items,meta,today) {
    const directors=new Map(),cast=new Map(),decades=new Map(),countries=new Map(),genres=new Map();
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
      const director=firstList(m.directors,list(m.credits?.crew).filter(p=>p?.job==='Director'),item.directors)[0];
      count(directors,person(director));
      actors(item,m,top,cast);
      count(countries,c);
      const year=item.year||m.year;
      if(year>=1910 && year<2030) count(decades,Math.floor(year/10)*10);
      const kinds=firstList(m.genres,item.genres,m.genreIds,m.genre_ids,item.genreIds,item.genre_ids);
      for(const g of new Set(kinds.map(g=>genreNames[g?.id??g]||word(g?.name||g)))) count(genres,g);
      // Genera uses the entire rated archive, including films with no watch event.
      // Leave the original Mosaic criteria and credit source unchanged.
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
    const janus=[...pairs].filter(p=>p.split(':').every(id=>movies.has(Number(id)))).length;
    const collector=[...collections.values()].filter(s=>s.size>=3 && [...s].every(id=>movies.has(id))).length;
    let sameTitle=0;
    for(const ids of titles.values()) if(ids.length>sameTitle) sameTitle=Math.max(sameTitle,new Set(ids.map(root)).size);
    return {count:movies.size, directors:directors.size, patron:max(directors), thespian:max(cast), countries, decades, genres,genreFilms,
      collector,janus,top,sameTitle,silent,longFilms,obscura,obscureVotes,unknown:foreign.size};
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
    const gold=(first,last)=>definitions.slice(first-1,last).filter(d=>byId[d.id].tier===3).length;
    function score(id,i,target) {
      let value=values[id],progress='',ratio;
      if(id===5||id===7) {
        const minimum=(id===5?[3,5,10]:[10,15,25])[i];
        value=[...(id===5?f.decades:f.genres).values()].filter(n=>n>=minimum).length;
        progress=num(value)+' / '+target+(id===5?' decades':' genres')+' with '+minimum+'+ films';
      } else if(id===11) {
        const days=[5,15,30][i];
        ratio=Math.min(value/target,log.days/days);
        progress=num(value)+' / '+target+' films · '+num(log.days)+' / '+days+' days';
      } else if(id===12) {
        const span=[1,6,12][i];
        let best={watches:0,span:0};
        ratio=0;
        for(const row of log.returns) {
          const fraction=Math.min(row.watches/target,row.span/span);
          if(fraction>ratio || (fraction===ratio && row.watches>best.watches)) { ratio=fraction; best=row; }
        }
        value=best.watches;
        progress=num(value)+' / '+target+' watches · '+best.span+' / '+span+(span===1?' month':' months');
      } else if(id===32) {
        value=Math.min(goldCinema,goldSeries);
        progress=goldCinema+' / '+target+' Cinema · '+goldSeries+' / '+target+' Series';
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
          savedTier(d)>=(d.category==='Arcana'?1:d.targets.length))) previous=0;
      if(id===caesar.id && !currentTier)previous=0;
      const tier=Math.max(currentTier,previous);
      // Only expose a hidden tier once earned. Progress, the picker and medal
      // details all use the same visible goals, including on an offline reload.
      const visible=definition.genreId?Math.max(definition.goldTier,tier):targets.length;
      const at=scores[Math.min(tier,visible-1)];
      byId[id]={...definition,...at,percent:tier===visible?100:at.percent,currentTier,tier};
      if(visible<targets.length){
        byId[id].targets=targets.slice(0,visible);
        byId[id].goals=definition.goals.slice(0,visible);
      }
    }
    for(const definition of core.slice(0,31)) award(definition);
    const goldCinema=gold(1,12),goldSeries=gold(13,24);
    award(core[31]);
    for(const definition of core.slice(33)) award(definition);
    const arcana=core.slice(33).filter(d=>byId[d.id].tier>0).length;
    const total=Object.values(byId).reduce((sum,a)=>sum+a.tier,0);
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
    return {awards:definitions.map(d=>byId[d.id]),byId,countries:Object.fromEntries(f.countries),films:f.count,total,goldCinema,goldSeries,arcana,goldGenres};
  }
  window.LedgerAwards=Object.freeze({evaluate,definitions,catalog,classify,genreIds});
})();
