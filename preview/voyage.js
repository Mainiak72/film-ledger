// Ulysses Alpha • Charts for the expedition and the Arena.
// The chart is local artwork. Member-supplied text only enters via setAttribute.
(() => {
  'use strict';
  let serial = 0;
  const seq = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
  const group = (x, y, scale, content) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
  const gold = '#edca81', ice = '#98d5ee';
  function artwork(cls, w, h, body) {
    const box = document.createElement('div');
    box.className = cls;
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
    return box;
  }
  const laurels = seq(2, i => `<g transform="scale(${i?1:-1} 1)" fill="currentColor">
    <path d="M4 37C20 33 33 20 31 2" fill="none" stroke="currentColor" stroke-width="1.4"/>
    <path d="M31 6Q25 1 30-9Q35-3 31 6 M31 13Q23 8 23 1Q30 4 31 13 M31 14Q32 6 39 3Q39 10 31 14
      M28 21Q24 18 23 9Q29 13 28 21 M28 22Q32 15 38 14Q36 21 28 22
      M22 28Q18 22 20 16Q24 20 22 28 M22 29Q29 23 34 24Q30 30 22 29
      M15 34Q11 28 14 23Q18 28 15 34 M14 34Q20 31 28 33Q22 37 14 34"/>
  </g>`);
  function crest(choice){
    const shade = ({crimson:'#ce5261',emerald:'#42af8a',cobalt:'#639be5',tyrian:'#c470b4'})[choice];
    const plume = typeof shade === 'string' ? shade : '#ce5261';
    return artwork('flv-crest',100,100,`
      <g transform="translate(50 50)" color="${gold}" fill="none" stroke="${gold}">
        <circle r="47" stroke-width="1.5"/><circle r="43.8" stroke-width=".5" stroke-dasharray="1 3"/>
        <path d="M-4 0L0 -4 4 0 0 4Z" transform="translate(0 39)" fill="${gold}" stroke="none"/>
        <g stroke="none">${laurels}</g>
        <g transform="translate(0 -3)" fill="${gold}" stroke="#14171b" stroke-width="1.25">
          <path d="M-20 -15L-28 -25C-5 -51 32 -35 30 -9C29 -4 26 5 28 12Q20 8 21 -4C22 -29 -6 -32 -20 -15Z" fill="${plume}"/>
          <path d="M-22 -26L-17 -20 M-16 -30L-12 -24 M-9 -34L-7 -27 M0 -36V-28 M8 -35L6 -27 M16 -32L12 -25 M22 -27L17 -22 M26 -21L20 -18 M28 -15L23 -14" stroke-width="1"/>
          <path d="M-20 -15Q-5 -34 13 -22Q22 -16 22 -4Q16 -21 1 -20Q-8 -21 -17 -13Z"/>
          <path d="M-5 -22H3V-17H-5Z M-19 -2C-18 -24 16 -24 18 -4L22 11L13 9Q14 5 12 0Q2 -6 -19 -2Z"/>
          <path d="M-16 -3L-18 10L-15 11L-14 4Q-7 3 -4 8V15L-14 10L-5 22L5 28L7 12L13 7L11 -3Z"/>
          <path d="M-21 0L-19 -5Q-9 -10 9 -5L16 -1L12 3Q-4 -2 -21 0Z"/>
          <circle cx="9" cy="2" r="4"/><circle cx="9" cy="2" r="1.1" fill="#17181a"/>
          <path d="M3 6L1 20L-5 17" fill="none"/>
        </g>
      </g>`);
  }

  // Coastline echoes and engraved ridges, modelled on old portolan charts.
  const coasts = [
    'M-9 -8H171L163 8L145 11L142 16L129 20L126 27L136 32L133 38L119 41L108 37L100 46L109 50L99 56L90 54L80 60L76 69L65 74L66 83L78 90L73 97L65 96L55 101L44 99L41 92L24 94L21 104L14 105L7 114L-9 112Z',
    'M368 123L349 131L338 143L343 150L336 161L329 162L321 175L312 175L310 170L306 167L298 174L287 177L285 187L273 195L261 192L250 196L245 204L233 208L230 216L217 215L206 222L204 234L177 252H368Z',
    'M280 57L290 52L310 49L319 51L325 57L334 61L330 65L320 65L313 70L297 70L292 73L284 71L277 67L271 66L273 60Z',
    'M151 43L158 38L162 42L159 48L152 48Z M167 36L171 34L174 37L171 40Z M145 49L145 53L140 53Z',
    'M279 157L286 152L293 154L286 160L281 161Z M272 162L274 160L277 164L274 168Z M297 151L301 150L301 154Z',
    'M113 229L118 223L126 220L135 222L131 227L121 232Z M139 219L144 215L151 218L148 223Z'
  ].join(' ');
  function mountain(x,y,s) {
    return group(x,y,s,`<path d="M-23 12L-14 3L-9 1L0 -13L6 -4L11 -3L15 3L24 10L6 9L-4 12L-10 9Z" fill="#19282a"/>
      <path d="M-22 11L-14 3L-9 1L0 -13L6 -4L11 -3L15 3L23 9M-14 6L-9 3L-6 6L-1 -1M-5 -4L-1 -6L1 -3L3 -6" stroke="#c1ad7b" stroke-width=".85" fill="none"/>
      <path d="M-9 1L0 -13L-4 -2L-3 1L-11 10L-9 6L-18 10Z" fill="#ab9c70" opacity=".75"/>
      <path d="M1 -6L4 1L7 4M3 -3L5 -2L9 4M0 -3L1 0L4 4M-13 6L-16 9M-10 4L-13 7M10 0L16 6M9 2L14 7" stroke="#c6ae78" stroke-width=".6" fill="none"/>`);
  }
  function cypresses(x,y,s){
    return group(x,y,s,seq(3, i=>group(i*5, i%2===1?-2:0, i===1?1.25:.85,`
      <path d="M0 0V-4" stroke="#bca66c"/><path d="M0 -2Q-5 -3 0 -15Q5 -3 0 -2" fill="#bda772"/>
      <path d="M0 -2V-13Q4 -3 0 -2" fill="#182b29"/>`)));
  }
  function rose(){
    return `<g fill="none" stroke="#bca774" stroke-width=".55" opacity=".88">
      <circle r="21"/><circle r="18.8"/><circle r="16.5" stroke-dasharray=".6 1.56"/>
      ${seq(8,i=>`<g transform="rotate(${45*i}) scale(${i%2?.58:1})">
        <path d="M0 -27L4 -4L0 0L-4 -4Z" fill="#112125"/><path d="M0 -27L0 0L-4 -4Z" fill="#d9bc7f"/>
      </g>`)}
      <circle r="4" fill="#1b3030"/><circle r="1.5" fill="#d9bc7f"/>
      <text y="-31" fill="#dfc998" text-anchor="middle" stroke="none" font-family="Georgia,serif" font-size="8">N</text>
    </g>`;
  }
  const pharos = `<g stroke="#202c2a" stroke-width="1">
    <path fill="#ccb077" d="M-11 0L-8 -3L-5 -18H5L8 -3L11 0Z M-6 -18V-21H6V-18Z M-4 -21V-27H4V-21Z M-7 -27L0 -32L7 -27Z"/>
    <path d="M0 -17L1 -4L7 -2L4 -17Z M-3 -21V-26H3V-21Z M-4 -8H-2V-3H-4Z" fill="#16232a" stroke="none"/>
    <path d="M-2 -21Q-1 -24 1 -25L2 -21Z" fill="#ffe3a0" stroke="none"/>
  </g>`;
  const temple = `<g fill="#f4d38d" stroke="#263031" stroke-width=".8">
    <path d="M-24 1H24V-2H-24Z M-21 -2H21V-5H-21Z M-20 -5H20V-21H-20Z" fill="#16242a"/>
    ${seq(6,i=>group(i*7-17.5,0,1,`<path d="M-2.2 -4L-1.7 -20H1.7L2.2 -4ZM-2.5 -6H2.5V-4H-2.5ZM-2.6 -21H2.6V-18H-2.6Z" />`))}
    <path d="M-22 -20H22V-24H-22ZM-25 -24L0 -35L25 -24ZM-22 0H22V-3H-22ZM-25 3H25V0H-25Z"/>
    <path d="M-14 -26L0 -32L14 -26Z" fill="#634f31"/>
    <circle cy="-28.2" r="1.35" stroke="none"/>
  </g>`;
  function ship(color, flag = false){
    return `<g stroke="#132327" stroke-width="1.2" fill="${color}">
      <path d="M-19 7L-15 3L-12 6Q2 9 18 2L21 -2L20 5L13 11L-8 12L-16 8Z"/>
      <path d="M-2 6V-20M-14 -11L8 -14" stroke="${color}" stroke-width="1.6"/>
      <path d="M-13 -11Q-9 -5 -15 4Q-1 2 8 4Q14 -5 8 -14Z M11 -11L12 2L18 0Z"/>
      <path d="M-8 -9Q-4 -5 -8 2M-3 -10Q0 -5 -2 1M2 -11Q6 -5 3 1" fill="none" opacity=".4" stroke-width=".7"/>
      <path d="M-2 -20Q-6 -22 -13 -17L-3 -17Z" stroke="none"/>
      <path d="M-20 12H-13M-9 15H11M15 12H23" stroke-width=".9" stroke="${color}"/>
      ${flag ? `<path d="M-2 -17V-36H15L10 -30L15 -24H-2Z" fill="${color}"/>
        <path d="M-2 -19V-36" stroke="${color}" stroke-width="1.7"/>` : ''}
    </g>`;
  }
  function familyMedal(index){
    const color = ['#8ce3c6',gold,ice][index];
    const emblem = index===0 ? group(0,-4,.92,rose()) : group(0,3,1.14,ship(color,true));
    return artwork('flv-crest',100,100,`
      <g transform="translate(50 50)" color="${color}" fill="none" stroke="${color}">
        <circle r="47" stroke-width="1.5"/><circle r="43.8" stroke-width=".5" stroke-dasharray="1 3"/>
        <path d="M-4 0L0 -4 4 0 0 4Z" transform="translate(0 39)" fill="${gold}" stroke="none"/>
        <g stroke="none">${laurels}${emblem}</g>
      </g>`);
  }
  // A Legion shares one chart throughout a run. The family browser supplies a
  // turn number instead of an event key, so replays cycle through all four.
  function terrain(seed) {
    if(Number.isSafeInteger(seed))return Math.abs(seed)%4;
    let index=0;
    for(const c of String(seed))index=(Math.imul(index,31)+c.charCodeAt(0))|0;
    return (index^(index>>>13)^(index>>>24))&3;
  }
  const regions=['Aegean Sea','Via Aurelia','Olympus Pass','Boreal Ridge'];
  const flights='<path d="M0 0q5 -2 8 2q2 -5 7 -5M22 7q2 -1 4 1q1 -3 4 -3M-7 8q2 -1 4 1q1 -3 4 -3" fill="none" stroke="#fae6bf"/>';
  function standard(color) {
    return `<g stroke="#111c22" stroke-width="1.2" fill="${color}">
      <path d="M-1 6V-24H1V6" stroke-width="3.5"/>
      <path d="M0 6V-24" stroke="${color}" stroke-width="1.6"/>
      <path d="M0 -22Q6 -26 13 -22T26 -22L22 -16L26 -9Q20 -6 13 -10T0 -9Z"/>
      <path d="M6 -17L9 -21L12 -17L9 -13Z" fill="#293337" stroke="none"/>
      <path d="M14 -10L14 -21Q17 -16 14 -10" opacity=".45"/>
      <circle cx="0" cy="-25" r="2.8"/><circle cy="6" r="4.2"/><circle cy="6" r="1" fill="#16222b"/>
    </g>`;
  }
  const border=`<rect x="5" y="5" width="350" height="234" rx="4" fill="none" stroke="#d0ac67" stroke-opacity=".55" stroke-width=".6"/>
    ${seq(4,i=>`<path d="M5 25V5H25M5 18L18 5M9 9L12 12" fill="none" stroke="#dfbf7c" stroke-width="1" transform="translate(${i%2?360:0} ${i>1?244:0}) scale(${i%2?-1:1} ${i>1?-1:1})"/>`)}`;
  function horizon(id,colors) {
    return `<defs>
      <linearGradient id="${id}sky" x2="0" y2="1">${colors.map((color,i)=>`<stop offset="${[0,.22,.39,1][i]}" stop-color="${color}"/>`).join('')}</linearGradient>
      <radialGradient id="${id}glow"><stop stop-color="#ffe598" stop-opacity=".56"/><stop offset="1" stop-color="#ffdaa3" stop-opacity="0"/></radialGradient>
      <pattern id="${id}ink" width="5" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
        <path stroke="#f4dcad" stroke-width=".65" opacity=".28" d="M1 0V8M3 0V4"/>
      </pattern>
      <pattern id="${id}field" width="37" height="31" patternUnits="userSpaceOnUse">
        <path stroke="#d9c698" stroke-width=".6" opacity=".24" d="M2 5h9m-6 2h8M21 22h7m-10 -8h3m12 -10h2"/>
      </pattern>
    </defs><rect width="360" height="244" fill="url(#${id}sky)"/>`;
  }
  function relief(id,lines,fill,tint,depth=0) {
    return `<path d="${lines}V249H-10Z" fill="${fill}" />
      <g fill="none" stroke="${tint}" stroke-width=".7"><path d="${lines}"/>
      ${seq(depth,i=>`<path d="${lines}" opacity="${.49/(i+1)}" transform="translate(0 ${3+i*i*2.4})"/>`)}</g>`;
  }
  function templeAt(id,x,y){
    return `<circle cx="${x}" cy="${y-12}" r="45" fill="url(#${id}glow)"/>`+group(x,y,1,temple);
  }
  function villa(x,y,s) {
    return group(x,y,s,`<g fill="#e5be80" stroke="#47352d" stroke-width=".9">
      <path d="M-19 0V-11H8V0ZM3 0V-21H13V0Z"/>
      <path fill="#c87c50" d="M-23 -10L-15 -17H-2L4 -10ZM1 -21L8 -28L15 -21Z"/>
      <path fill="#513933" d="M-14 0V-6H-10V0ZM-5 -3V-6H-3V-3ZM7 -13V-17H9V-13ZM8 0V-8H13V0Z"/>
    </g>`);
  }
  function bridge(x,y,count) {
    return group(x,y,1,`<g stroke="#34261c" stroke-width=".8" fill="#c7a273">
      ${seq(count,i=>group((i-count/2)*12,0,1,`<path d="M0 2H12V19H10V11A4 4 0 0 0 2 11V19H0Z"/>
        <path d="M0 5H12M4 2V5M9 2V5M10 13H12M2 13H0" stroke-width=".65"/>`))}
      <path d="M${-count*6-2} -3h${count*12+4}v5h-${count*12+4}Z" fill="#e4c98b"/></g>`);
  }
  function via(id,family,duel){
    return horizon(id,['#372a2b','#c38249','#666445','#29291e'])+`
      <g transform="translate(77 42)" stroke="#ffe2ab">
        ${seq(20,i=>`<path transform="rotate(${i*18})" d="M0 21V${i%2?38:58}" opacity=".3" stroke-width=".65"/>`)}
        <circle r="54" fill="url(#${id}glow)" stroke="none"/><circle r="15" fill="#fdd085"/>
      </g>${group(158,26,1,flights)}
      ${relief(id,'M-10 49Q50 27 103 50T192 57Q268 16 371 54','#75563a','#f1c38b',2)}
      ${relief(id,'M-10 51Q99 88 187 55T370 68','#505036','#d8b885',3)}
      ${relief(id,'M-10 79Q37 62 125 83T250 77T370 68',family?'#53633f':'#43462d','#d7af69',2)}
      <path d="M137 69Q159 72 187 69L223 50L284 47L204 84Z" fill="url(#${id}ink)"/>
      ${villa(243,65,.67)}${cypresses(268,69,.85)}${cypresses(118,72,.94)}
      ${relief(id,'M-10 150Q47 139 133 133T275 132T370 128','#49432c','#a08546',3)}
      ${relief(id,'M-10 191Q92 140 177 188T370 135',family?'#445630':'#353826','#7c7140',2)}
      <path d="M-5 194L69 164L80 177L-5 223ZM243 241L343 170L370 174V250Z" fill="url(#${id}ink)"/>
      <rect y="81" width="360" height="163" fill="url(#${id}field)"/>
      <path d="M182 64Q146 84 164 98C193 121 193 123 170 148S150 182 184 204Q220 224 187 250H160Q201 226 169 213C112 183 143 156 165 139Q198 119 165 105Q130 84 182 64Z" fill="#20454a" stroke="#aa9f72" stroke-width="1.2"/>
      <path d="M154 86Q153 93 164 100M180 134Q147 161 147 168M156 174Q157 184 181 205M189 217Q197 225 182 237M162 155L156 162" stroke="#73abaa" stroke-width=".9" fill="none"/>
      ${bridge(172,108,8)}${bridge(157,170,5)}
      ${cypresses(24,79,1.3)}${villa(54,75,1.1)}${cypresses(74,79,.9)}
      ${cypresses(228,153,1.08)}${cypresses(325,158,1.03)}
      ${cypresses(271,214,1.08)}${villa(301,211,.9)}${cypresses(324,212,1.45)}
      ${duel?'':cypresses(23,158,.88)+cypresses(76,145,1)}
      ${group(47,204,.94,rose())}${templeAt(id,306,66)}${border}`;
  }
  function pines(x,y,s,winter){
    const ink=winter?'#bfd5d9':'#a4b47c';
    return group(x,y,s,`<g fill="#132a2d" stroke="${ink}" stroke-width=".75">
      ${[.88,1.27,.78].map((r,i)=>group((i-1)*9,-(i%2)*3,r,`<path d="M0 3V-4M0 -23L-4 -14L-2 -15L-6 -8L-3 -9L-8 -1L0 -3L8 -1L3 -9L6 -8L2 -15L4 -14Z"/>
        <path fill="${ink}" stroke="none" d="M0 -23L-4 -14L0 -17L4 -14ZM-2 -14L-6 -8L0 -12V-15Z M-3 -8L-8 -1L0 -6V-10Z"/>`)).join('')}
      </g>`);
  }
  function peak(x,y,s,winter) {
    const light=winter?'#adc6d5':'#ccba8b',dark=winter?'#26364e':'#1b3534';
    return group(x,y,s,`<path d="M-62 45L-39 29L-32 28L-25 17L-19 18L-5 6L0 -4L13 14L20 14L45 37L64 44Z" fill="${dark}"/>
      <path d="M-59 43L-39 29L-32 28L-25 17L-19 18L-5 6L0 -4L13 14L20 14L45 37L64 44" fill="none" stroke="${light}" stroke-width=".7"/>
      <path d="M0 -4L-5 7L-19 18L-15 19L-28 34L-14 26L-8 19L-1 11L0 5L10 15Z M-24 18L-31 29L-41 36L-33 34L-22 22L-19 20Z M19 15L10 23L16 22L13 27L21 20L29 25Z" fill="${light}" opacity=".85"/>
      <path d="M0 -4L-5 7L-12 13L-5 11L-4 14L0 8L5 12L4 8L10 13Z" fill="#f7ebcf"/>
      <path d="M1 12L5 17L10 18M-1 17L7 24M-4 22L2 27L3 31M-5 26L-1 33M13 28L28 38M19 28L29 34M22 25L35 34M-18 24L-23 28M-20 23L-32 36M-6 19L-18 33L-27 36L-38 41" fill="none" stroke="${light}" opacity=".77" stroke-width=".68"/>`);
  }
  function alpine(id,family,duel,winter) {
    const sky=winter?['#0b142d','#33637c','#23384d','#112130']:['#0e212c','#487575','#1e403b','#142a28'];
    const high=winter?'#2e4963':'#25423a',low=winter?'#1a2d48':'#193433',ink=winter?'#85acbe':'#8a9265';
    const fir=(x,y,s)=>pines(x,y,s,winter);
    const ridge=(x,y,s)=>peak(x,y,s,winter);
    return horizon(id,sky)+(winter?`
      <defs><linearGradient id="${id}aurora" x2="0" y2="1">
        <stop stop-color="#69e3bf" stop-opacity="0"/><stop offset=".72" stop-color="${family?'#5affc9':'#64e1bc'}" stop-opacity=".52"/><stop offset="1" stop-color="#6dcbc6" stop-opacity="0"/>
      </linearGradient></defs>
      <path fill="url(#${id}aurora)" d="M0 -15H360V36Q293 12 216 41T75 35T0 28Z"/>
      <path fill="url(#${id}aurora)" d="M0 -15H326Q263 4 236 17C166 59 81 4 0 45Z"/>
      <path d="M222 10a12 12 0 1 0 14 15a12 12 0 0 1 -14 -15Z" fill="#fceaca"/>
      ${seq(34,i=>`<circle cx="${(i*79+8)%354}" cy="${(i*43+9)%57}" r="${i%4===0?.88:.5}" fill="#b9f4ee"/>`)}`:
      `<circle cx="122" cy="43" r="44" fill="url(#${id}glow)"/><circle cx="122" cy="43" r="17" fill="#f8d590"/>${group(177,21,.92,flights)}`)+`
      ${ridge(15,36,1)}${ridge(102,37,.78)}${ridge(64,winter?20:16,winter?1.36:1.58)}
      ${ridge(241,winter?32:17,winter?1.1:1.32)}${ridge(347,34,1.23)}
      ${relief(id,'M-10 68L31 51L57 65L99 49L115 54L152 47L189 55L236 59L254 55L311 62L371 42',high,ink,3)}
      ${relief(id,'M-10 96Q31 103 98 85T231 84T370 74',low,ink,3)}
      ${relief(id,'M-10 132Q86 111 176 145T370 111',high,ink,3)}
      ${relief(id,'M-10 226Q110 183 226 191T370 164',low,ink,2)}
      <rect y="81" width="360" height="163" fill="url(#${id}field)"/>
      ${winter?`
      <path d="M-10 204L28 203L74 168L88 143L106 145L136 189L156 206L140 230L110 250H-10Z" fill="#396283" stroke="#9db5c2"/>
      <path d="M-10 217L52 195L88 201L130 187L88 205L50 197ZM93 148L89 174L106 178L93 176L80 198L87 173Z M-10 237L37 213L116 219L56 221L35 217Z" fill="#91bacd" opacity=".66"/>
      ${fir(23,175,1.05)}${fir(114,110,.9)}${villa(151,102,.9)}${fir(180,100,.91)}
      ${duel?'':fir(330,157,.96)+fir(226,89,.73)}
      ${fir(143,242,1.04)}${fir(228,229,.83)}
      ${seq(45,i=>`<circle cx="${(i*53+17)%350}" cy="${87+(i*101+19)%147}" r=".85" fill="#b5d6ed" opacity=".69"/>`)}`:`
      <path d="M-10 115Q25 145 49 145T100 170Q96 191 55 204T-10 245" stroke="#80a9a1" fill="#1a4752"/>
      <path d="M40 126H51Q54 157 42 171L32 173Q43 158 40 126ZM55 128H59L57 159L48 167Z" fill="#9bc2be"/>
      <path d="M1 185H46M9 191H29M44 179H73M37 195H53M62 167H84M18 176H37" stroke="#8ac1bb" opacity=".6"/>
      ${ridge(0,99,.82)}${fir(58,133,.8)}${fir(28,137,.95)}
      ${ridge(258,156,.96)}${fir(220,196,.88)}${fir(333,155,1.28)}
      ${duel?'':fir(162,118,.97)+fir(227,106,.76)}
      ${fir(121,234,.85)}${fir(152,226,.82)}`}
      ${fir(36,87,1.05)}${fir(335,75,.94)}
      ${group(304,202,.92,rose())}${templeAt(id,302,60)}${border}`;
  }
  function backdrop(id,family,duel,region) {
    if(region===1)return via(id,family,duel);
    if(region===2||region===3)return alpine(id,family,duel,region===3);
    const sea= family?'#215558':'#19343a', moss=family?'#55734e':'#4f543d';
    return `<defs>
      <radialGradient id="${id}sea" r=".78"><stop stop-color="${sea}"/><stop offset="1" stop-color="#0c171d"/></radialGradient>
      <linearGradient id="${id}land" x2="0.8" y2="0.65"><stop stop-color="#283630"/><stop offset=".65" stop-color="${moss}"/><stop offset="1" stop-color="#333a31"/></linearGradient>
      <pattern id="${id}waves" patternUnits="userSpaceOnUse" width="52" height="22">
        <path d="M2 4h9M14 4h2M33 14h13M38 16h4M25 8h4M21 18h4M17 19h2" fill="none" stroke="#82acaa" stroke-width=".65" opacity=".19"/>
      </pattern>
      <pattern id="${id}hatch" patternUnits="userSpaceOnUse" width="5" height="6" patternTransform="rotate(25)">
        <path d="M0 0V6M2 1V4" fill="none" stroke="#d0b378" stroke-width=".6" opacity=".29"/>
      </pattern>
      <radialGradient id="${id}dawn"><stop stop-color="#f1c06a" stop-opacity=".47"/><stop offset="1" stop-color="#e5b55e" stop-opacity="0"/></radialGradient>
      <path id="${id}shore" d="${coasts}"/>
    </defs>
    <rect width="360" height="244" fill="url(#${id}sea)"/>
    <rect width="360" height="244" fill="url(#${id}waves)"/>
    <g stroke="#cabe91" stroke-width=".45" opacity=".15">
      ${seq(16,i=>`<path d="M49 197h420" transform="rotate(${i*22.5} 49 197)"/>`)}
      ${seq(12,i=>`<path d="M301 44h400" transform="rotate(${i*30} 301 44)"/>`)}
    </g>
    <g fill="none" stroke="#b0bf9b">
      ${[14,9,4].map((w,i)=>`<use href="#${id}shore" stroke-width="${w}" opacity="${.04+.035*i}"/>`).join('')}
      <use href="#${id}shore" stroke-width="3" stroke="#bca373" opacity=".5"/>
      <use href="#${id}shore" stroke-width="1.8" stroke="#1a3232" fill="url(#${id}land)"/>
      <use href="#${id}shore" stroke-width=".65" stroke="#c7ae75" fill="url(#${id}hatch)"/>
    </g>
    ${mountain(27,30,1.2)}${mountain(84,25,1.2)}${mountain(52,39,1.52)}${mountain(97,33,.66)}
    ${cypresses(15,74,.95)}${cypresses(81,56,.74)}${cypresses(107,26,.8)}
    ${mountain(336,192,1.07)}${mountain(296,209,1.07)}${mountain(322,216,1.48)}${mountain(254,222,.67)}
    ${cypresses(275,218,.86)}${cypresses(334,172,.78)}${cypresses(299,196,.7)}
    ${group(49,197,1,rose())}
    ${group(53,87,1,pharos)}
    <circle cx="53" cy="64" r="15" fill="url(#${id}dawn)"/>
    <circle cx="301" cy="41" r="47" fill="url(#${id}dawn)"/>
    ${group(301,55,1,temple)}
    <path d="M240 25q4 -2 7 2q2 -5 7 -5M254 34q2 -1 4 1q1 -3 4 -3M231 34q2 -1 4 1q1 -3 4 -3" fill="none" stroke="#b9b798" stroke-width="1"/>
    ${duel?'':group(239,140,.98,ship('#cfb982'))}
    ${family?'<path d="M105 82Q116 64 128 77Q121 74 115 85L108 87L111 83Z M119 74L121 70L124 75 M107 83L99 83L105 87L107 92Z" fill="#8dd4cc"/>':''}
    ${border}`;
  }

  // Every route is continuous. Choose spaced checkpoints along it to suit the quest.
  const trails = [[
    [55,130,''], [116,189,'C100 126 86 189 116 189'],
    [188,176,'C146 189 187 215 188 176'], [139,104,'C189 141 109 145 139 104'],
    [211,61,'C157 80 177 61 211 61'], [298,100,'C263 61 255 108 298 100']
  ],[
    [41,114,''],[98,100,'C69 125 66 97 98 100'],
    [103,181,'C141 104 75 161 103 181'],[210,169,'C123 195 129 170 147 170S191 169 210 169'],
    [240,96,'C213 127 244 141 240 96'],[306,115,'C263 108 279 130 306 115']
  ],[
    [95,198,''],[175,183,'C129 193 145 177 175 183'],
    [235,126,'C211 189 271 133 235 126'],[105,123,'C181 112 121 204 105 123'],
    [175,69,'C101 100 143 68 175 69'],[300,102,'C206 70 230 54 255 75S285 85 300 102']
  ],[
    [44,191,''],[71,107,'C84 150 54 121 71 107'],
    [135,154,'C89 92 101 153 135 154'],[193,197,'C182 155 159 218 193 197'],
    [241,136,'C225 178 214 153 241 136'],[295,101,'C268 119 265 96 295 101']
  ]];
  const layouts = [[], [5], [0,5], [0,3,5], [0,2,3,5], [0,2,3,4,5], [0,1,2,3,4,5]];
  const nums = ['I','II','III','IV','V','VI'];
  function marker(done,current,last,index,family){
    const rim = done ? '#ffdc8c' : current ? '#fff1bd' : '#bac7be';
    const ink = done ? '#1a241f' : rim;
    const fill = done ? (family?'#8ce3c6':'#e9be74') : '#102028';
    const symbol = done ?
      '<path d="M-6 0L-2 4L6 -5" stroke-width="2.5" stroke="currentColor" fill="none"/>' :
      `<text x="0" y="4.6" fill="currentColor" style="font: bold 14px Georgia,serif;letter-spacing:0" text-anchor="middle">${nums[index]}</text>`;
    return `<svg viewBox="-25 -25 50 50" aria-hidden="true" focusable="false" stroke-linecap="round">
      <circle class="flv-pick" r="22.5" stroke="#fff4bf" stroke-width="1.1" fill="none"/>
      <circle r="${last?19:15}" fill="#101b20" stroke="${rim}" stroke-width="${current?2:1}"/>
      <circle r="${last?16.6:12.6}" stroke="${rim}" stroke-opacity=".65" stroke-width=".6" fill="${fill}"/>
      <g color="${ink}">
        ${last?group(0,-1,.39,laurels):''}
        ${last?group(0,-2,.9,symbol):symbol}
      </g>
    </svg>`;
  }
  function map({steps=[], onSelect, family=false, selected, seed=0}={}) {
    const region=terrain(seed),stations=trails[region];
    const id = 'flv'+(++serial);
    const list = steps.slice(0,stations.length);
    const points = layouts[list.length];
    const next = list.findIndex(s=>!s.done);
    const track = points.slice(1).map((end,i)=>{
      const start = points[i];
      const d = 'M'+stations[start].slice(0,2).join(' ')+stations.slice(start+1,end+1).map(p=>p[2]).join('');
      return `<path d="${d}" stroke="#0d191c" opacity=".9" stroke-width="4"/>
        <path d="${d}" stroke="${list[i+1].done ? gold:'#e1d6b6'}" opacity="${list[i+1].done ? 1 : .78}" stroke-width="1.9" stroke-dasharray="${list[i+1].done ? 'none':'4 5'}"/>`;
    }).join('');
    const root = artwork('flv-chart',360,244,backdrop(id,family,false,region)+`<g fill="none">${track}</g>`);
    root.setAttribute('role','group');
    root.setAttribute('aria-label',(family?'Family expedition map':'Expedition map')+' · '+regions[region]);
    const buttons = list.map((step,i)=>{
      const [x,y] = stations[points[i]];
      const button = document.createElement('button');
      button.type='button';
      button.className='flv-stop'+(i===next?' flv-next':'');
      button.style.left=x/3.6+'%';
      button.style.top=y/2.44+'%';
      button.setAttribute('aria-label',`Checkpoint ${i+1}, ${step.title}, ${step.done?'completed':i===next?'next':'upcoming'}`);
      button.setAttribute('aria-pressed',String((selected??next)===i));
      button.innerHTML=marker(step.done,i===next,i===list.length-1,i,family);
      button.onclick=()=>{
        buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
        onSelect?.(i);
      };
      root.append(button);
      return button;
    });
    return root;
  }

  function race({home=0,away=0,target=1,family=false,seed=0,stages=4}={}) {
    const region=terrain(seed);
    const id = 'flv'+(++serial);
    const tracks = [[
      'M44 143C103 145 103 73 145 93S196 121 224 96S249 69 270 86',
      'M101 193C119 161 180 202 193 168S237 123 268 139S315 137 321 104'
    ],[
      'M33 106C79 146 89 108 129 108H212Q246 106 278 84',
      'M88 203C97 163 115 170 132 170H187C225 170 276 206 277 163S284 127 326 104'
    ],[
      'M43 99C116 63 100 116 157 87S238 84 277 82',
      'M89 193C107 148 115 178 163 141S254 151 322 103'
    ],[
      'M42 132C92 137 76 70 131 64S200 58 236 89Q260 115 277 86',
      'M65 205C130 219 137 139 187 175S261 134 320 108'
    ]][region];
    const root = artwork('flv-chart',360,244,backdrop(id,family,true,region)+
      tracks.map((d,i)=>`<g stroke="${i?ice:gold}" fill="none">
        <path d="${d}" stroke="#0d191c" stroke-width="4"/>
        <path d="${d}" stroke-dasharray="3 5" stroke-width="2" opacity=".7"/>
        <path class="flv-lane" d="${d}" stroke-width="2.5"/>
      </g>`).join(''));
    root.setAttribute('role','img');
    const token=region?'flag':'ship';
    root.setAttribute('aria-label',`${regions[region]}. Gold ${token}, home ${home} points. Blue ${token}, away ${away} points. Chart spans ${target} points.`);
    root.querySelectorAll('.flv-lane').forEach((path,i)=>{
      const progress = Math.min(1,Math.max(0,(i?away:home)/Math.max(1,target)));
      const total = path.getTotalLength();
      const color = i?ice:gold;
      path.setAttribute('stroke-dasharray',`${progress*total} ${total+1}`);
      const point = path.getPointAtLength(total*progress);
      path.parentElement.insertAdjacentHTML('beforeend',
        seq(stages+1,j=>{
          // Match the cumulative whole-point thresholds on the war map.
          const stop = family ? j/stages : Math.ceil(target*j/stages)/Math.max(1,target);
          const p = path.getPointAtLength(total*stop);
          return `<circle cx="${p.x}" cy="${p.y}" r="3" stroke-width="1" fill="${progress>=stop?color:'#12232a'}"/>`;
        })+group(point.x,point.y-6,.95,region?standard(color):ship(color,true))
      );
    });
    return root;
  }
  window.FLVoyage = {map, race, crest, familyMedal};
})();
