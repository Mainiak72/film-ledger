// Ulysses Alpha • A sea chart for the expedition and the Arena.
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
  function backdrop(id,family,duel) {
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
    <rect x="5" y="5" width="350" height="234" rx="4" fill="none" stroke="#d0ac67" stroke-opacity=".55" stroke-width=".6"/>
    ${seq(4,i=>`<path d="M5 25V5H25M5 18L18 5M9 9L12 12" fill="none" stroke="#dfbf7c" stroke-width="1" transform="translate(${i%2?360:0} ${i>1?244:0}) scale(${i%2?-1:1} ${i>1?-1:1})"/>`)}`;
  }

  // Every route is continuous. Choose spaced moorings along it to suit the quest.
  const stations = [
    [55,130,''], [116,189,'C100 126 86 189 116 189'],
    [188,176,'C146 189 187 215 188 176'], [139,104,'C189 141 109 145 139 104'],
    [211,61,'C157 80 177 61 211 61'], [298,100,'C263 61 255 108 298 100']
  ];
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
  function map({steps=[], onSelect, family=false, selected}={}) {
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
    const root = artwork('flv-chart',360,244,backdrop(id,family,false)+`<g fill="none">${track}</g>`);
    root.setAttribute('role','group');
    root.setAttribute('aria-label',family?'Family expedition map':'Expedition map');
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

  function race({home=0,away=0,target=1,family=false}={}) {
    const id = 'flv'+(++serial);
    const tracks = [
      'M44 143C103 145 103 73 145 93S196 121 224 96S249 69 270 86',
      'M101 193C119 161 180 202 193 168S237 123 268 139S315 137 321 104'
    ];
    const root = artwork('flv-chart',360,244,backdrop(id,family,true)+
      tracks.map((d,i)=>`<g stroke="${i?ice:gold}" fill="none">
        <path d="${d}" stroke="#0d191c" stroke-width="4"/>
        <path d="${d}" stroke-dasharray="3 5" stroke-width="2" opacity=".7"/>
        <path class="flv-lane" d="${d}" stroke-width="2.5"/>
      </g>`).join(''));
    root.setAttribute('role','img');
    root.setAttribute('aria-label',`Gold ship, home ${home} points. Blue ship, away ${away} points. Chart spans ${target} points.`);
    root.querySelectorAll('.flv-lane').forEach((path,i)=>{
      const progress = Math.min(1,Math.max(0,(i?away:home)/Math.max(1,target)));
      const total = path.getTotalLength();
      const color = i?ice:gold;
      path.setAttribute('stroke-dasharray',`${progress*total} ${total+1}`);
      const point = path.getPointAtLength(total*progress);
      path.parentElement.insertAdjacentHTML('beforeend',
        seq(5,j=>{
          const p = path.getPointAtLength(total*j/4);
          return `<circle cx="${p.x}" cy="${p.y}" r="3" stroke-width="1" fill="${progress>=j/4?color:'#12232a'}"/>`;
        })+group(point.x,point.y-6,.95,ship(color,true))
      );
    });
    return root;
  }
  window.FLVoyage = {map, race, crest, familyMedal};
})();
