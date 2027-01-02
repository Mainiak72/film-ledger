// Film Ledger · Honores. Only the approved, static medal geometry enters the SVG parser.
(() => {
  'use strict';
  const hourglass = `<path d="M31 21H65M31 63H65M35 21C35 36 44 36 46 42C44 48 35 48 35 63M61 21C61 36 52 36 50 42C52 48 61 48 61 63"/>
      <path fill="currentColor" stroke="none" d="M41 29H55Q54 32 48 37Q42 32 41 29M40 58Q41 55 48 51Q55 55 56 58Z"/>`;
  // Onyx and marble are drawn as SVG finishes. Keep each genre's silhouette,
  // including the cutouts that would otherwise disappear in the dark stone.
  function stoneFinish(svg,marble){
    const ns=svg.namespaceURI;
    const defs=document.createElementNS(ns,'defs');
    const glyph=svg.querySelector('.ho-genre-glyph,.ho-medal-glyph');
    const rim=svg.firstElementChild;
    svg.prepend(defs);
    svg.classList.add(marble?'ho-marble':'ho-onyx');
    function gradient(id,stops){
      const ramp=document.createElementNS(ns,'linearGradient');
      ramp.id=id;
      ramp.setAttribute('y2','75%');
      for(const [offset,hex] of stops){
        const stop=document.createElementNS(ns,'stop');
        stop.setAttribute('offset',offset);
        stop.setAttribute('stop-color','#'+hex);
        ramp.append(stop);
      }
      defs.append(ramp);
      return 'url(#'+id+')';
    }
    const stone=gradient('ho-stone',marble?
      [[0,'c3bdad'],[.2,'fffef8'],[.36,'eae5dc'],[.39,'bfa778'],[.41,'f4f1e8'],[.62,'fffdf5'],[.77,'ddd5c2'],[1,'faf6e8']]:
      [[0,'121317'],[.19,'4a515b'],[.26,'b4bdc5'],[.31,'4c535e'],[.51,'13151b'],[.66,'292a31'],[.78,'848d99'],[.84,'4b505c'],[1,'111217']]);
    if(!marble){
      rim.setAttribute('fill',gradient('ho-face',[[0,'020204'],[.31,'060608'],[.41,'18191e'],[.47,'090a0e'],[.65,'020204'],[1,'050509']]));
    }
    rim.setAttribute('stroke',stone);
    rim.setAttribute('stroke-width','3');
    for(const [radius,ink,width] of [[45.9,marble?'#bca570':'#9499a4',.46],[43,marble?'#d8b771':'#96a1b2',.57]]){
      const edge=rim.cloneNode(false);
      edge.setAttribute('fill','none');
      edge.setAttribute('stroke',ink);
      edge.setAttribute('stroke-width',width);
      edge.setAttribute('r',radius);
      rim.after(edge);
    }
    const finish=part=>{
      part.setAttribute('fill',stone);
      part.setAttribute('stroke',marble?'#bda779':'#b0bac8');
      part.setAttribute('stroke-width',marble?'.41':'.78');
    };
    svg.querySelectorAll('.ho-sprigs [fill="currentColor"]').forEach(finish);
    const irons=glyph.querySelectorAll('[fill="url(#ho-iron)"]');
    if(irons.length){
      glyph.querySelector('defs').remove();
      for(const pair of irons){
        pair.setAttribute('fill',stone);
        pair.querySelectorAll('rect,[paint-order]').forEach(finish);
      }
    }else glyph.querySelectorAll('[fill="currentColor"]').forEach(finish);
  }

  // Single-unlock bonus medals carry a small stone instead of a tier number.
  const rarities={
    65:['#ec869a',`<path d="M48 62C41 55 25 47 25 34A12 12 0 0 1 48 29A12 12 0 0 1 71 34C71 47 55 55 48 62Z"/>
      <path fill="currentColor" stroke="none" d="M48 28l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/>`],
    66:['#85c8cf',`<path d="M30 24H66M30 61H66M35 25C35 38 42 38 45 42C43 46 35 47 35 60M61 25C61 38 54 38 51 42C53 46 61 47 61 60"/>
      <path fill="currentColor" stroke="none" d="M40 32H56L48 39ZM39 57L48 51L57 57Z"/><path d="M48 43v5M27 38l-3 4 4 3M68 38l4 4-4 3"/>`],
    67:['#c6c9df',`<circle cx="48" cy="42" r="19"/><path d="M48 28V42L57 48M43 17h10M48 17v6M62 28l4-4M30 24l4 4"/><circle cx="48" cy="42" r="2" fill="currentColor"/>`],
    68:['#cd82d1',`<path d="M41 60L28 54L32 27L48 18L64 27L68 54L55 60M33 31H63M35 33L40 53L48 59L56 53L61 33M41 39L45 40M55 39L51 40M46 50H50M37 44L32 42M59 44L64 42M39 50L32 48M57 50L64 48"/><path stroke="none" fill="currentColor" d="M48 19L52 26L48 35L44 26Z"/>`],
    69:['#d84a61',`<path fill="currentColor" stroke="none" fill-rule="evenodd" d="
      M21 25 Q28 32 36 32 Q44 32 48 38 Q52 32 60 32 Q68 32 75 25
      C72 36 75 48 65 53 C58 57 53 52 48 61 C43 52 38 57 31 53 C21 48 24 36 21 25Z
      M29 39 C35 39 41 41 44 47 C36 49 31 46 29 39Z
      M67 39 C61 39 55 41 52 47 C60 49 65 46 67 39Z"/>
      <path fill="currentColor" stroke="none" d="M29 24Q39 24 45 32Q41 29 33 29ZM67 24Q57 24 51 32Q55 29 63 29Z"/>
      <path stroke="none" fill="var(--ho-gold)" d="M48 19l3.6 6-3.6 7-3.6-7Z M48 39l2 4-2 6-2-6Z"/>`]
  };

  function medalFrame(level,glyph,isGenre,stone,maxRank) {
    const n = Math.min(3,level);
    const ink = isGenre ? ' class="ho-genre-glyph" stroke="currentColor"' : ' class="ho-medal-glyph"';
    const numeral = level>5?
      'M'+(level===7?'37':'40')+' 72l4.2 10 4.2-10m-9.6 0h2.5m5.9 0h2.4M'+(level===7?'51':'54')+' 72v10m-1.5 0h3m-3-10h3'+(level===7?'M57 72v10m-1.5 0h3m-3-10h3':''):
      level===5?'M43 72l5 10 5-10M41.5 72h3M51.5 72h3':
      level===4?'M41 72v10m-1.5 0h3m-3-10h3M45 72l4.8 10 4.8-10M43.5 72h3M53.1 72h3':
      Array.from({ length: n }, (_, i) => {
      const x = 48 + (i - (n - 1) / 2) * 6;
      return 'M' + x + ' 72v10m-1.5 0h3m-3-10h3';
    }).join('');
    const sprig = n === 1 ? '' : `
      <path stroke-width="1.6" d="M34 79Q20 73 16 58${n === 3 ? 'Q13 48 16 38' : ''}"/>
      <path stroke="none" fill="currentColor" d="
        M30 77Q29 70 23 68Q23 74 30 77M28 76Q23 73 17 75Q22 80 28 76
        M21 69Q23 64 20 58Q16 64 21 69M20 68Q18 62 11 61Q13 67 20 68
        ${n === 3 ? 'M16 58Q22 54 21 48Q15 51 16 58M15 56Q15 50 9 46Q8 53 15 56M15 46Q21 43 22 36Q15 38 15 46M16 40Q18 35 14 29Q10 35 16 40' : 'M16 60Q17 54 12 49Q10 55 16 60'}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <circle cx="48" cy="48" r="44.5" stroke-width="2"/>
      ${level>3||(level===3&&maxRank===3)?'<use class="ho-rim" href="#ho-rim-shine"/>':''}
      <g${level===6?' color="#bfc7d1"':level>3?' color="#e0c181"':''}>
        ${'<g'+ink+'>'+(glyph||hourglass)+'</g>'}
        ${stone?'<path fill="'+stone+'" stroke="none" d="M48 71L52.5 77L48 83L43.5 77Z"/>':'<path d="'+numeral+'" stroke-width="1.85"/>'}
      </g>
      <g class="ho-sprigs">${sprig}${sprig ? '<g transform="translate(96 0) scale(-1 1)">' + sprig + '</g>' : ''}</g>
    </svg>`;
  }

  // Inner pictograms for the 96-unit Honores frame. Inherit the tier and canvas colors.
  const cinemaGlyphs = {
    'Prima Lux': `
      <path d="M48 19.5v5m-9-3 2.2 4.7m-9.6.3 4.3 3.5m30 1.8-5.1 2M57 21.5l-2.2 4.7m9.6.3-4.3 3.5m-30 1.8 5.1 2" stroke-width="2.3"/>
      <path fill="currentColor" stroke="none" d="M38 36a10 10 0 0 1 20 0q-10 1.6-20 0Z"/>
      <path d="M27 37q21 5.4 42 0v17q-21 11-42 0ZM27 42.5q21 6.8 42 0"/>
      <path d="M31.5 55.8v-5a4.1 4.1 0 0 1 8.2.7v6.6m0-6.1a4.15 4.15 0 0 1 8.3.4v7m0-7a4.15 4.15 0 0 1 8.3-.4v6.1m0-6.6a4.1 4.1 0 0 1 8.2-.7v5" stroke-width="2.25"/>`,
    'Centurion': `
      <path fill="currentColor" stroke="none" d="M26 48C24 25 48 11 68 23l-6 7C47 23 31 33 29 49Z"/>
      <path d="M36 27.5l2.4 3.8M45 23l1.1 4.6M55 21.5l-.7 5.1" stroke="var(--bg)" stroke-width="1.9"/>
      <path d="M48 29v3M35 46a15.5 15.5 0 0 1 30-3.5l3 2.5H53M35 46l-4 6 10 3 2-7M51 48l7 5-1 9-10-5v-7"/>
      <path d="M38 43q9-6 25-4" stroke-width="2"/>
      <circle cx="48" cy="45.5" r="3.6" fill="currentColor" stroke="none"/>`,
    'Legionary': `
      <path d="M48 25v37M29 29h38"/>
      <path fill="currentColor" stroke="none" d="M48 18l4.3 5-4.3 4.5-4.3-4.5Z"/>
      <path d="M34 29v21l14 6 14-6V29Z" fill="var(--bg)"/>
      <path d="M34 46l14 6 14-6M34 50v4m28-4v4M29 29v6m38-6v6" stroke-width="1.9"/>
      <path d="M48 33l2.3 5.7L56 41l-5.7 2.3L48 49l-2.3-5.7L40 41l5.7-2.3Z" fill="currentColor" stroke="none"/>`,
    'Consul': `
      <path d="M29 35c0 17 28 11 31 26M61 35c0 17-28 11-31 26M27.5 61h6m23 0h6M30 38h30M34 42.5h22"/>
      <g stroke="none" fill="currentColor">
        <circle cx="29.5" cy="33" r="3.2"/><circle cx="60.5" cy="33" r="3.2"/>
        <path d="M35 37c1-6 19-6 20 0ZM43 29c-4-1-8-5-8-9 5 1 7.8 5 8 9Zm2-1c-3-5-2-8 0-10 3 3 3 7 0 10Zm2 1c.2-4 3-8 8-9 0 4-4 8-8 9Z"/>
      </g>
      <path d="M67 27v31M64.5 29h5" stroke-width="2.3"/>
      <circle cx="67" cy="23" r="3.2" stroke-width="1.9" />
      <circle cx="45" cy="50" r="2.8" stroke="var(--bg)" stroke-width="1.5" fill="currentColor"/>`,
    'Ambassador': `
      <g transform="rotate(26 48 37)">
        <circle cx="48" cy="37" r="14.75"/>
        <ellipse cx="48" cy="37" rx="6.2" ry="14.75" stroke-width="2.1"/>
        <path d="M33.25 37h29.5" stroke-width="2.1"/>
      </g>
      <path d="M57 20a19.8 19.8 0 1 0-9 37v5M39 62h18"/>`,
    'Mosaic': `
      <path d="M48 20l6.15 6.15H62.85v8.7L69 41l-6.15 6.15v8.7h-8.7L48 62l-6.15-6.15h-8.7v-8.7L27 41l6.15-6.15v-8.7h8.7Z" stroke-width="2.2"/>
      <g fill="currentColor" stroke="none">${Array.from({length:8},(_,n)=>'<path transform="rotate('+(n*45)+' 48 41)" d="M48 23l5.8 5.7L48 41Z"/>').join('')}</g>
      <path d="M48 36l5 5-5 5-5-5Z" fill="currentColor" stroke="var(--bg)" stroke-width="1.7"/>`,
    'Patron': `
      <path d="M32 20v23m32-23v23M28 34h8m24 0h8M31 43h34M33 43l29 19M63 43 34 62"/>
      <path fill="currentColor" stroke="none" d="M32 21q16 2 32 0v10q-16-2-32 0Zm1 22 2-4h26l2 4Z"/>
      <circle cx="48" cy="52.5" r="3.2" fill="currentColor" stroke="var(--bg)" stroke-width="1.6"/>`,
    'Thespian': `
      <g transform="rotate(13 56 36)">
        <path d="M45 22q11 3.5 22 0v11q0 11-11 16-11-5-11-16Z"/>
        <path d="M49 32l4-1.5M59 30.5l4 1.5M51 41q5-6 10 0" stroke-width="2.35"/>
      </g>
      <g transform="translate(1 0) rotate(-11 40 47)">
        <path d="M28.7 33q11.3 4 22.6 0v11.5Q51.3 56 40 61 28.7 56 28.7 44.5Z" stroke="var(--bg)" stroke-width="4.3" fill="currentColor"/>
        <path d="M28.7 33q11.3 4 22.6 0v11.5Q51.3 56 40 61 28.7 56 28.7 44.5Z" fill="currentColor" stroke-width="1.7"/>
        <path d="M33.1 42.8q2.4-2 4.5 0m4.8 0q2.1-2 4.5 0M34 49q6 3 12 0-6 12-12 0Z" stroke="var(--bg)" stroke-width="2.2"/>
      </g>`,
    'Collector': `
      <path d="M27 26v26q0 4.3 16 4.3 16 0 16-4.3V26"/>
      <ellipse cx="43" cy="26" rx="16" ry="4.5"/>
      <path d="M27 34.5q0 4.5 16 4.5 16 0 16-4.5M27 43q0 4.5 16 4.5" stroke-width="2.3"/>
      <circle cx="55.5" cy="48" r="14.3" fill="var(--bg)" stroke="var(--bg)" stroke-width="5"/>
      <circle cx="55.5" cy="48" r="14.3" fill="currentColor" stroke="none"/>
      <g stroke="none" fill="var(--bg)">${Array.from({length:5},(_,n)=>'<circle transform="rotate('+(72*n)+' 55.5 48)" cx="55.5" cy="40.4" r="3.25"/>').join('')}<circle cx="55.5" cy="48" r="1.8"/></g>`,
    'Encore': `
      <g>${[35,53].map(x=>'<circle cx="'+x+'" cy="29" r="8"/><g fill="currentColor" stroke="none">'+[0,120,240].map(a=>'<circle transform="rotate('+a+' '+x+' 29)" cx="'+x+'" cy="25.6" r="1.9"/>').join('')+'</g>').join('')}</g>
      <rect x="29" y="38.5" width="29" height="17" rx="2.3"/>
      <path d="M58 44.5l11-4v13l-11-4ZM44 56v5m-10 0h20"/>
      <path d="M34 44h9M34 49h6" stroke-width="2.2"/>`,
    'Eternal': `
      <path d="M64 27A21 21 0 1 0 69 42M64 19.5V28h-8.5"/>
      <circle cx="48" cy="41" r="13.8" stroke="none" fill="currentColor"/>
      <g stroke="none" fill="var(--bg)">${Array.from({length:5},(_,n)=>'<circle transform="rotate('+(72*n)+' 48 41)" cx="48" cy="33.4" r="3.2"/>').join('')}<circle cx="48" cy="41" r="1.8"/></g>`
  };

  // 96-unit Honores frame. The outer rim, laurels and rank belong to the shared component.
  const seriesGlyphs = {
    'Prologue': `
      <path d="M27 39Q35 43 48 41Q57 39 61 43C64 49 58 55 51 56H43C35 55 34 47 27 39ZM61 43C59 34 68 33 69 39C70 44 66 48 62 48M40 61H55"/>
      <path stroke="none" fill="currentColor" d="M32 37C24 34 28 28 35 19C32 27 42 28 35 37Q36 33 33 30Q31 33 32 37ZM39 47Q50 47 58 44C56 53 43 55 39 47Z"/>
      <path d="M44 36H54" stroke-width="2.2"/>`,
    'Scroll': `
      <path d="M35 20H61A5 5 0 0 1 66 25V29H57M57 51V25Q57 20 61 20M30 51V25Q30 20 35 20M35 51H62A5.5 5.5 0 0 1 62 62H35A5.5 5.5 0 1 1 40.5 56.5Q40.5 62 35 62"/>
      <path d="M37 29H50M37 36H50M37 43H45" stroke-width="2.3"/>
      <circle cx="35" cy="56.5" r="1.7" fill="currentColor" stroke="none"/>`,
    'Epilogue': `
      <path d="M29 61V39A19 19 0 0 1 67 39V61M35 61V39A13 13 0 0 1 61 39V61M27 61H69M48 27V61M27 39H35M61 39H69"/>
      <path fill="currentColor" stroke="none" d="M43.5 19H52.5L51 29H45Z"/>
      <path d="M42 45V48M54 45V48" stroke-width="3.3"/>`,
    'Cohort': `
      <path d="M37 28Q32 27 27 29V54Q32 56 37 55M59 28Q64 27 69 29V54Q64 56 59 55M37 23Q48 19 59 23V59Q48 63 37 59Z"/>
      <circle cx="48" cy="41" r="5"/>
      <path stroke="none" fill="currentColor" d="M46 31L48 25L50 31L48 36ZM46 51L48 46L50 51L48 57ZM45 40L45 42L40 44V38ZM51 40L56 38V44L51 42Z"/>
      <path d="M32 39V43M64 39V43" stroke-width="3.2"/>`,
    'Senate': `
      <path d="M27 31L48 20L69 31ZM30 36H66M30 56H66M27 61H69"/>
      <path d="M34 36V56M43.3 36V56M52.7 36V56M62 36V56" stroke-width="3.7"/>
      <circle cx="48" cy="26.5" r="1.6" fill="currentColor" stroke="none"/>`,
    'Scribe': `
      <path d="M37 55L58 29M30 49H42M32 49V52L28 56V62H46V56L42 52V49"/>
      <path fill="currentColor" stroke="none" fill-rule="evenodd" d="M43 44Q40 34 48 27Q54 21 69 19L65 32L58 34L63 35Q56 45 43 44ZM43 44L62 25Q51 31 43 44Z"/>
      <path d="M33 57H36" stroke-width="2.1"/>`,
    'Archivist': `
      <path d="M27 23H69M30 23V61M66 23V61M27 42H69M27 61H69"/>
      <g stroke-width="2.2">
        <circle cx="41" cy="33" r="5.5"/><circle cx="55" cy="33" r="5.5"/>
        <circle cx="41" cy="52" r="5.5"/><circle cx="55" cy="52" r="5.5"/>
      </g>
      <path d="M41 33H41.1M55 33H55.1M41 52H41.1M55 52H55.1" stroke-width="3"/>`,
    'Marathon': `
      <circle cx="56" cy="24" r="5" fill="currentColor" stroke="none"/>
      <path d="M33 36L42 30L51 33L58 40L68 34M45 44L57 49L54 61M44 45L37 54L28 50" stroke-width="4.4"/>
      <path fill="currentColor" stroke="none" d="M45 31Q51 28 54 35L47 48L39 44Z"/>
      <path d="M27 41H36M31 45H34" stroke-width="2"/>`,
    'Conqueror': `
      <path d="M28 28H50L47 20H57L63 40H53M54 47H62L69 41M28 28Q30 35 34 37"/>
      <path d="M57 33H37L40 35Q47 33 53 37H59Z" stroke="none" fill="currentColor"/>
      <circle cx="41" cy="49" r="13"/>
      <path d="M41 36V62M28 49H54M32 40L50 58M32 58L50 40" stroke-width="2"/>
      <circle cx="41" cy="49" r="3.7" fill="var(--bg)"/>`,
    'Chronicler': `
      <path d="M48 39Q40 33 27 34V57Q39 56 48 62Q57 56 69 57V34Q56 33 48 39V62"/>
      <path d="M33 41Q38 41 42 43M33 48Q38 48 42 50M54 43Q58 41 63 41M54 50Q58 48 63 48" stroke-width="2"/>
      <path d="M48 28V20M40 30L35 24M56 30L61 24"/>`,
    'Revival': `
      <path fill="currentColor" stroke="none" fill-rule="evenodd" d="M47 18C61 26 52 35 58 39Q62 37 62 30C74 47 62 57 51 57C59 51 54 43 49 37C50 45 40 48 45 57C33 55 25 44 35 32Q35 39 39 39C38 31 49 28 47 18Z"/>
      <path d="M34 62H62"/>`,
    'Devoted': `
      <path d="M48 61C41 54 27 45 27 34C27 23 40 18 48 29C56 18 69 23 69 34C69 45 55 54 48 61Z"/>
      <path fill="currentColor" stroke="none" d="M44 34L56 41L44 48Z"/>`
  };

  // Shared 96-unit Honores frame supplies the metal, laurels, and tier.
  const imperialGlyphs = {
    Annus: `
      <rect x="29" y="25" width="38" height="36" rx="3.5"/>
      <path d="M29 34H67M38 20V29M58 20V29" stroke-width="3"/>
      <path fill="currentColor" stroke="none" d="M48 37.5L51 43.6L57.8 44.6L52.9 49.3L54 56L48 52.8L42 56L43.1 49.3L38.2 44.6L45 43.6Z"/>`,
    Fidelis: `
      <path fill="currentColor" stroke="none" d="M45 41C34 39 37 28 44 24Q42 29 45 31Q50 26 48 16C57 21 64 36 51 41Q54 36 49 31Q49 35 45 37Q44 39 45 41Z"/>
      <path d="M36 44H60M38 44Q40 51 45 51H51Q56 51 58 44M44 51L46 63H50L52 51"/>
      <path d="M28 37L32 38M30 27L33 30M68 37L64 38M66 27L63 30" stroke-width="2.3"/>`,
    Concordia: `
      <g transform="rotate(-30 48 41)" stroke-width="3.5">
        <circle cx="39" cy="41" r="13"/>
        <circle cx="57" cy="41" r="13"/>
        <path d="M43 28.63A13 13 0 0 1 51.37 37M53 53.37A13 13 0 0 1 44.63 45" stroke="var(--bg)" stroke-width="7.5"/>
        <path d="M43 28.63A13 13 0 0 1 51.37 37M53 53.37A13 13 0 0 1 44.63 45"/>
      </g>
      <path stroke="none" fill="currentColor" d="M33 20L34.5 24L38.5 25.5L34.5 27L33 31L31.5 27L27.5 25.5L31.5 24ZM63 51L64.5 55L68.5 56.5L64.5 58L63 62L61.5 58L57.5 56.5L61.5 55Z"/>`,
    Gemini: `
      <g fill="currentColor" stroke="none" fill-rule="evenodd">
        <path d="M39 17L42.6 28.4L53 32L42.6 35.6L39 47L35.4 35.6L25 32L35.4 28.4ZM39 28L36 32L39 36L42 32Z"/>
        <path d="M57 35L60.6 46.4L71 50L60.6 53.6L57 65L53.4 53.6L43 50L53.4 46.4ZM57 46L54 50L57 54L60 50Z"/>
        <circle cx="61" cy="26" r="2.4"/><circle cx="35" cy="56" r="2.4"/>
      </g>
      <path d="M52 20Q63 19 67 35M44 62Q33 63 29 47" stroke-width="2.1"/>`,
    Triumphus: `
      <path d="M27 32H69M29 32V23H67V32M37 23V19H59V23M29 32V61M67 32V61M27 61H69M39 61V46A9 9 0 0 1 57 46V61"/>
      <path d="M34 37V55M62 37V55M42 27.5H54" stroke-width="2.6"/>
      <path d="M44.5 35H51.5L50 42H46Z" fill="currentColor" stroke="none"/>`
  };

  // Inner symbols for the shared Honores 96-unit medal.
  const discoveryGlyphs = {
    Obscura: `
      <path d="M27.5 40Q48 17 68.5 40Q48 63 27.5 40Z"/>
      <path d="M48 19.5V24M36 22.5L38 26.5M60 22.5L58 26.5M48 56V60.5M36 57.5L38 53.5M60 57.5L58 53.5" stroke-width="2.25"/>
      <circle cx="48" cy="40" r="8.4" fill="currentColor" stroke="none"/>
      <path d="M48 33.5L49.9 38.1L54.5 40L49.9 41.9L48 46.5L46.1 41.9L41.5 40L46.1 38.1Z" fill="var(--bg)" stroke="none"/>`,
    Janus: `
      <g fill="currentColor" stroke="none">
        ${['','translate(96 0)scale(-1 1)'].map(t=>`<g transform="${t}">
          <path d="M46.8 21Q39 17 34 23Q28 24 30.5 32L30 36L26.5 42Q26 43.2 31 43.5L30.3 46L33.5 46.9L30.8 48.3L31.5 50.4Q30.5 55.8 38 53.6L37 57L30 62H46.8Z"/>
          <path fill="var(--bg)" d="M32 34.5L40 35.6L34 38.6ZM36 51.8Q42 47 43 43Q43 49 36 51.8Z"/>
          <path d="M29 29Q37 31 42 25M40.5 28L43 32" fill="none" stroke="var(--bg)" stroke-width="2"/>
        </g>`).join('')}
      </g>`,
    Fortuna: `
      <path d="M29 30L48 20L67 30V51L48 60.5L29 51ZM29 30L48 39.5L67 30M48 39.5V60.5"/>
      <g fill="currentColor" stroke="none">
        <path d="M29 30L48 20L67 30L48 39.5Z"/>
        <ellipse cx="48" cy="30" rx="4.1" ry="2.65" fill="var(--bg)"/>
        <ellipse cx="35.5" cy="39.5" rx="2.15" ry="2.65"/><ellipse cx="41.5" cy="50.5" rx="2.15" ry="2.65"/>
        <ellipse cx="61.7" cy="38.6" rx="2" ry="2.3"/><ellipse cx="57.5" cy="45" rx="2" ry="2.3"/><ellipse cx="53.3" cy="51.4" rx="2" ry="2.3"/>
      </g>`
  };

  // The crossed six-shooters share one silhouette. Leave space around each
  // cylinder, trigger guard, and curved grip so they read at showcase size.
  const sidearm = `
  <g transform="translate(48 36) rotate(37)" fill="url(#ho-iron)" stroke="var(--bg)" stroke-linejoin="round">
    <path d="M-27-2.4h1.6l1.7-2h1.5l.25 2H5.6v4.7H-27Z" paint-order="stroke" stroke-width="2.7"/>
    <path d="M-25.7-1.1H3.4" stroke="#fff" opacity=".46" stroke-width=".63"/>
    <path d="M-18 2.8H5.7" stroke-width="1.5"/>
    <path d="M-18 3.45H6" stroke="currentColor" stroke-width="1.4"/>
    <path d="M9.2 4.4c.1 7 9.7 6.5 10 .4M12.8 5q-.15 2.1 1.7 2.35" fill="none" stroke="currentColor" stroke-width="1.55"/>
    <path d="M5-4.3h9.5q2 0 3.5 2.3l1-2.7 3.4-.4-.5 1.5-1.2.55.3 1.45 3.1.9q2.2.95 1.65 3.15C25.6 6.25 28.4 10.2 32.6 14.1Q33.5 15.2 32.35 15.65L24.45 18.95Q23.05 19.42 22.47 18.14Q19.2 12.5 18.1 7L15 5H5Z" paint-order="stroke" stroke-width="1.65"/>
    <path d="M18.1 6.4Q18.6 2.7 25.1 2.5" fill="none" stroke-width="1.15"/>
    <path d="M20 6.4Q20.4 4.3 24.45 4.1Q25.4 9 30.55 14.65L24.35 17.3Q21.6 13.8 20 6.4Z" stroke="none" fill="var(--bg)" opacity=".79"/>
    <circle cx="24.15" cy="10" r=".98" fill="currentColor" stroke="none"/>
    <rect x="4.7" y="-5.55" width="11.8" height="11.1" rx="2" stroke-width="1.35"/>
    <path d="M7.3-2.15h5.5M7.3 1.8h5.5" fill="none" stroke-width="1.65"/>
  </g>`;
  const genreGlyphs = {
    Bellator: `
      ${[-42,42].map(a=>`<g transform="rotate(${a} 48 40.5)">
        ${a>0?'<path d="M48 31V50" stroke="var(--bg)" stroke-width="12"/>':''}
        <g fill="currentColor" stroke="none">
          <path d="M48 10L52 20L51.7 53H44.3L44 20ZM40 56Q40.3 52 48 52Q55.7 52 56 56L54.7 57.6Q48 55.3 41.3 57.6Z"/>
          <circle cx="48" cy="67" r="3.45"/>
        </g>
        <path d="M48 21V49.5" stroke="var(--bg)" stroke-width="1.85"/>
        <path d="M48 55V66" stroke-width="4.1"/>
      </g>`).join('')}`,
    Viator: `
      <circle cx="48" cy="41" r="16.4" stroke-width="2.4"/>
      <path fill="currentColor" stroke="none" d="M35 28L48 35L61 28L54 41L61 54L48 47L35 54L42 41Z"/>
      <path d="M48 18.9L53 36L70.1 41L53 46L48 63.1L43 46L25.9 41L43 36Z" fill="var(--bg)" stroke-width="1.8"/>
      <path fill="currentColor" stroke="none" d="M48 19V41L43 36ZM70 41H48L53 36ZM48 63V41L53 46ZM26 41H48L43 46Z"/>
      <circle cx="48" cy="41" r="3.3" fill="var(--bg)" stroke-width="2.1"/>`,
    Somnium: `
      <path fill="currentColor" stroke="none" d="M47.7 19.5C35.8 27 35.4 42 46.4 49.9Q55.9 56.8 68.4 50.4A22.1 22.1 0 1 1 47.7 19.5Z"/>
      <path fill="currentColor" stroke="none" d="M59.8 18L62.1 24.9L69.3 26.4L63.3 30.6L64.1 37.9L58.2 33.5L51.5 36.5L53.9 29.5L49 24L56.3 24.6Z"/>
      <path d="M58 38.2Q52.8 46.6 43.4 43.1M50 38.5L46.1 39.6" stroke-width="2.35"/>
      <path d="M65.4 39L66.7 42.4L70 43.7L66.7 45L65.4 48.5L64.1 45L60.8 43.7L64.1 42.4Z" fill="currentColor" stroke="none"/>`,
    Thalia: `
      <g transform="rotate(-9 48 41)">
        <path d="M29.5 20.3Q48 27.8 66.5 20.3V35C66.5 50.7 57.2 60.1 48 63.3C38.8 60.1 29.5 50.7 29.5 35Z" fill="currentColor" stroke-width="1.5"/>
        <path d="M33.3 26Q48 31.8 62.7 26" stroke="var(--bg)" stroke-width="2"/>
        <path d="M33.6 38.7Q38.4 28.8 45.3 37.3Q39.4 40 33.6 38.7ZM62.4 38.7Q57.6 28.8 50.7 37.3Q56.6 40 62.4 38.7ZM35.7 44.1Q48 51.2 60.3 44.1C55.8 60.1 40.2 60.1 35.7 44.1Z" fill="var(--bg)" stroke="none"/>
        <path d="M48 39L46.7 43H49.3" stroke="var(--bg)" stroke-width="1.85"/>
      </g>`,
    Sicarius: `
      <g transform="rotate(-8 48 37)" fill="currentColor" stroke="none">
        <path d="M33 35L36.3 21.2Q37.1 17.6 41.4 18.9L47.2 21.2L55 19.6Q59.1 18.8 60 22.6L63 35Z"/>
        <path d="M26 34.8Q48 32.4 70 34.8Q71.8 36 66 37.8Q49 42.4 30 37.8Q24 36.2 26 34.8Z"/>
        <path d="M33 29.6Q48 32 63 29.6" fill="none" stroke="var(--bg)" stroke-width="2.35"/>
      </g>
      <path d="M38 41L41.1 48.2L48 53.1L54.9 48.2L59 38" stroke-width="2.55"/>
      <path d="M48.4 39L59 36L55 46L48 51.7L50.3 46.3L47.6 46.3Z" fill="currentColor" stroke="none"/>
      <path d="M27 47L36 43.5L44.8 64L27.2 56L34 54ZM69 47L60 43.5L51.2 64L68.8 56L62 54ZM45.5 55.5H50.5L49.2 59L50.5 64H45.5L46.8 59Z" fill="currentColor" stroke="none"/>`,
    Veritas: `
      ${[35,53].map(x=>`<g transform="translate(${x} 26.5)" stroke="none">
        <circle r="8.15" fill="currentColor"/>
        <path fill="var(--bg)" d="M-2-3.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M-5.2 2a2 2 0 1 0 4 0a2 2 0 1 0-4 0M1.2 2a2 2 0 1 0 4 0a2 2 0 1 0-4 0"/>
      </g>`).join('')}
      <rect x="30" y="36.5" width="28" height="15.5" rx="2.25"/>
      <path d="M58 41L69 36.4V52.1L58 47.5ZM44 52L35.5 63M44 52L52.5 63M44 52V63"/>
      <path d="M35.5 42H47M35.5 46.5H42" stroke-width="2.3"/>`,
    Tragoedia: `
      <g transform="rotate(-8 48 41)" stroke="none">
        <path fill="currentColor" d="M29 19Q48 26.5 67 19V35C67 49 58 61 48 64C38 61 29 49 29 35Z"/>
        <path fill="var(--bg)" d="M33.5 37.5Q38.5 31 45.5 32C44 37 39.5 39 33.5 37.5ZM62.5 37.5Q57.5 31 50.5 32C52 37 56.5 39 62.5 37.5ZM38.5 55C41 45 55 45 57.5 55Q48 49.5 38.5 55ZM37.7 39.5C38.4 41.4 40.2 43.2 40.2 44.6A2.5 2.5 0 0 1 35.2 44.6C35.2 43.2 37 41.4 37.7 39.5Z"/>
        <path stroke="var(--bg)" stroke-width="2" d="M34 30.7Q40 30 43.5 27M62 30.7Q56 30 52.5 27"/>
      </g>`,
    Familia: `
      <path d="M48 18Q39 24 28.5 25V38Q29 54 48 63Q67 54 67.5 38V25Q57 24 48 18Z"/>
      <path fill="currentColor" stroke="none" d="M48 23.5Q40.5 28 33 28.7V38Q33 51 48 58Q63 51 63 38V28.7Q55.5 28 48 23.5Z"/>
      <path fill="var(--bg)" stroke="none" d="M48 49.5C44 46 37.5 42.2 37.5 37.1C37.5 31 44.5 30 48 34.7C51.5 30 58.5 31 58.5 37.1C58.5 42.2 52 46 48 49.5Z"/>`,
    Arcanum: `
      <g stroke="none">
        <path fill="currentColor" d="M32 60Q35 47 46 40Q39 41 29 51L33 42L25 44L35 34L26 32L39 29Q32 24 30 16Q41 24 49 24L47 17L57 25L60 31L69.5 35Q71 36 70 39L68 44H65L63 48L61.5 44H57L55 47L54 43L49 42Q55 51 66 51L62 55Q55 55 48 50Q52 60 61.5 62Q45 66 32 60Z"/>
        <path fill="var(--bg)" d="M46.8 28L56.5 31.5Q50 38 46.8 28ZM38 59Q40 50 46 46Q43 54 38 59Z"/>
        <path stroke="var(--bg)" stroke-width="2.1" d="M37 25Q41 29 43.6 29.5M64 38L65.5 38.5"/>
      </g>`,
    Antiquitas: `
      <path fill="currentColor" stroke="none" d="M25 31L48 18L71 31ZM32.5 36H37.5L38.5 56H31.5ZM58.5 36H63.5L64.5 56H57.5ZM42.5 56V47A5.5 5.5 0 0 1 53.5 47V56Z"/>
      <circle cx="48" cy="26.2" r="2.45" fill="var(--bg)" stroke="none"/>
      <path d="M29 35H67M29 56H67M26.5 61H69.5M42 35V37M48 35V37M54 35V37"/>
      <path stroke-width="2" d="M31 39H39M57 39H65M31 53H39M57 53H65"/>`,
    Mortis: `
      <path fill="currentColor" stroke="none" d="M48 18C35 18 28 26 28 37Q28 42 31 45L30.5 50Q30.5 53 37 54L38 60Q39 63 48 63Q57 63 58 60L59 54Q65.5 53 65.5 50L65 45Q68 42 68 37C68 26 61 18 48 18Z"/>
      <path fill="var(--bg)" stroke="none" d="M34 40Q34 35.5 38 36.5L45 39Q45 47 38 47Q33.5 47 34 40ZM62 40Q62 35.5 58 36.5L51 39Q51 47 58 47Q62.5 47 62 40ZM48 45Q54.5 54.5 48 52Q41.5 54.5 48 45Z"/>
      <path stroke="var(--bg)" stroke-width="2.2" d="M43 57V63M48 56V64M53 57V63M53 18L48 25L52 26L48.5 31"/>`,
    Apollo: `
      <path d="M33 29H63M37 62H59"/>
      <path stroke-width="2.1" d="M39 29V52M43.5 29V53M48 29V53M52.5 29V53M57 29V52"/>
      <path fill="currentColor" stroke="none" d="M38 25C31 24 32 18 37 18C27 16 26 23 30 32C33 39 26 42 30 50Q32 55 40 57L39 62H57L56 57Q64 55 66 50C70 42 63 39 66 32C70 23 69 16 59 18C64 18 65 24 58 25C68 32 58 39 61 46Q62 51 48 51Q34 51 35 46C38 39 28 32 38 25Z"/>
      <path stroke="var(--bg)" stroke-width="2" d="M42 55.8Q48 57 54 55.8"/>`,
    Aenigma: `
      <circle cx="42.2" cy="35.5" r="14.8" stroke-width="2.9"/>
      <path d="M31.8 34.5Q32.7 28.8 37.7 26.1" stroke-width="2"/>
      <path d="M52.7 46L57 50.3" stroke-width="4"/>
      <g fill="currentColor" stroke="none">
        <path d="M39.7 35.8A4.7 4.7 0 1 1 44.7 35.8L46.5 43.4H37.9Z"/>
        <path d="M53 51L57.7 46.3L68.7 56.2A4.1 4.1 0 0 1 62.9 62Z"/>
      </g>
      <path d="M55 54.4L61.1 48.3" stroke="var(--bg)" stroke-width="2.1"/>`,
    Venus: `
      <g fill="currentColor" stroke="none">
        <path d="M47.9 56C38 57 33 53 29 44Q43 43 47.9 56ZM48.3 60Q51.5 48 66.5 48Q63 60 48.3 60Z"/>
        <path d="M48 45C36 44 31.5 35 32.5 24.5L37.7 25Q39.4 19 47 18.6Q54 17.8 58.4 24L63.5 22.8C65 34.2 60.3 43 48 45Z"/>
      </g>
      <path d="M48.3 46C40 36 49 26 63 22M31 23Q46 25.5 46 34M38.2 24.5Q46.4 19.7 52.6 26.1" stroke="var(--bg)" stroke-width="2.3"/>
      <path d="M48 44.7C48.7 51 50.5 56 45.5 63"/>`,
    Astra: `
      <g transform="rotate(-29 48 41)">
        <ellipse cx="48" cy="41" rx="24" ry="6.5" stroke-width="2.5"/>
        <circle cx="48" cy="41" r="13.9" fill="currentColor" stroke="none"/>
        <path d="M41.8 33.8Q46 30 51 31.8" stroke="var(--bg)" stroke-width="2"/>
        <path d="M33.7 46.2Q48 48.8 62.3 46.2" stroke="var(--bg)" stroke-width="6.4"/>
        <path d="M24 41A24 6.5 0 0 0 72 41" stroke-width="2.5"/>
      </g>
      <path fill="currentColor" stroke="none" d="M32 20Q33 25.5 38 26.5Q33 27.5 32 33Q31 27.5 26 26.5Q31 25.5 32 20ZM63 48Q64.3 54 70 55Q64.3 56 63 62Q61.7 56 56 55Q61.7 54 63 48Z"/>
      <circle cx="50" cy="21" r="1.8" fill="currentColor" stroke="none"/>`,
    Suspicio: `
      <path d="M26.5 41Q48 18 69.5 41Q48 64 26.5 41Z"/>
      <path fill="currentColor" stroke="none" d="M25.5 41Q48 13.5 70.5 41Q48 21.5 25.5 41Z"/>
      <circle cx="48" cy="41" r="8.9" fill="currentColor" stroke="none"/>
      <circle cx="48" cy="41" r="4.9" stroke="var(--bg)" stroke-width="1.9"/>
      <circle cx="45.8" cy="38.5" r="1.7" fill="var(--bg)" stroke="none"/>
      <path d="M48 19V23.5M36 21.5L38.3 25.6M60 21.5L57.7 25.6M48 58V63M36 60.5L38.3 56.4M60 60.5L57.7 56.4" stroke-width="2.4"/>`,
    Mars: `
      <g fill="currentColor" stroke="none">
        <path d="M26 31Q48 4 70 31L63.5 36Q48 18 32.5 36Z"/>
        <path d="M32.5 47C32.5 24 63.5 24 63.5 47L61.7 58L51.8 64V53L59 49Q61 47.4 60 44.6L51 48L50 55.5L48 57L46 55.5L45 48L36 44.6Q35 47.4 37 49L44.2 53V64L34.3 58Z"/>
      </g>
      <path d="M33 23L37 29M42.5 17L44 25M53.5 17L52 25M63 23L59 29M32.5 39.5Q40 38.5 48 43Q56 38.5 63.5 39.5M48 30V38" stroke="var(--bg)" stroke-width="2"/>`,
    Occidens: `
      <defs><linearGradient id="ho-iron" x1="0%" y1="10%" x2="100%" y2="50%"><stop stop-color="#83909b"/><stop offset=".23" stop-color="#cbd4dc"/><stop offset=".34" stop-color="#9ca9b8"/><stop offset=".59" stop-color="#828f9d"/><stop offset=".72" stop-color="#c7d2dd"/><stop offset="1" stop-color="#8b99a5"/></linearGradient></defs>
      <g>${sidearm}<g transform="translate(96 0) scale(-1 1)">${sidearm}</g></g>
      <path fill="currentColor" stroke="none" d="M48 14l1.91 4.95 5.3.24-4.16 3.32 1.4 5.12L48 24.75l-4.45 2.88 1.4-5.12-4.16-3.32 5.3-.24Z"/>`
  };

  const glyphs = {...cinemaGlyphs,...seriesGlyphs,...imperialGlyphs,...discoveryGlyphs,...genreGlyphs};
  // Use the genre's title ink unless it would resemble a tier metal.
  // These alternatives are confined to the emblem, at every rank.
  const iconInks = {
    Thalia: '#C2DC75',     // citron
    Sicarius: '#819BCD',   // ink blue
    Antiquitas: '#65B6AB', // patina
    Apollo: '#DA90E6',     // orchid
    Suspicio: '#958CCB',   // twilight
    Mars: '#DA5650'        // lacquer red
  };
  const colors = ['#cc946e','#bfc7ce','#d9b976','#df506c','#c875c3','#8b95a3','#f6efdc'];
  const templates = new Map();
  let paintSerial = 0;

  globalThis.LedgerArt = (id,level=1) => {
    const medal = Number(id);
    const bonus=rarities[medal];
    // Visible goals stop at Gold until a hidden tier is earned. Use the full ladder.
    const definition = bonus ? null : globalThis.LedgerAwards.definitions[medal-1];
    const maxRank = definition?.targets.length;
    const rank = bonus?3:Math.min(maxRank??5,7,Math.max(1, Math.trunc(level) || 1));
    if (medal===59) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = 'honors/genera-caesar.webp';
      return image;
    }
    if (!Number.isInteger(medal) || medal<1 || (medal>32 && medal<41) || (medal>58&&!bonus)) throw new RangeError('Unknown tiered medal');
    const key = medal+':'+rank;
    if (!templates.has(key)) {
      const {name,genreId,color} = definition??{};
      const glyph = bonus?'<g color="'+bonus[0]+'" stroke="currentColor">'+bonus[1]+'</g>':glyphs[name];
      if (!glyph && name!=='Historian') throw new Error('Missing medal artwork');
      const parsed = new DOMParser().parseFromString(medalFrame(rank,glyph,!!genreId,bonus?.[0],maxRank),'image/svg+xml');
      if (parsed.documentElement.localName!=='svg' || parsed.querySelector('parsererror')) throw new Error('Invalid medal artwork');
      const svg = document.importNode(parsed.documentElement,true);
      if (genreId) {
        svg.classList.add('ho-genre-art');
        svg.style.setProperty('--ho-metal',colors[rank-1]);
        svg.style.setProperty('--ho-emblem',rank===6?'#bcc6d0':rank===7?'#debd78':iconInks[name] || color);
      } else svg.style.color = bonus?'var(--ho-gold)':colors[rank-1];
      if(rank>5)stoneFinish(svg,rank===7);
      templates.set(key,svg);
    }
    const result = templates.get(key).cloneNode(true);
    // Inline SVG paint servers share the document's ID space, even across dialogs.
    if (medal===58||rank>5) {
      const serial=++paintSerial;
      for(const ramp of result.querySelectorAll('linearGradient[id]')){
        const old=ramp.id;
        ramp.id=old+'-'+serial;
        for(const attr of ['fill','stroke']){
          for(const part of result.querySelectorAll('['+attr+'="url(#'+old+')"]'))part.setAttribute(attr,'url(#'+ramp.id+')');
        }
      }
    }
    return result;
  };
})();
