// Film Ledger · Honores. Only the approved, static medal geometry enters the SVG parser.
(() => {
  'use strict';
  const hourglass = `<path d="M31 21H65M31 63H65M35 21C35 36 44 36 46 42C44 48 35 48 35 63M61 21C61 36 52 36 50 42C52 48 61 48 61 63"/>
      <path fill="currentColor" stroke="none" d="M41 29H55Q54 32 48 37Q42 32 41 29M40 58Q41 55 48 51Q55 55 56 58Z"/>`;
  function medalFrame(level,glyph) {
    const n = Math.min(3, Math.max(1, Math.trunc(level) || 1));
    const numeral = Array.from({ length: n }, (_, i) => {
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
      ${glyph ? '<g>'+glyph+'</g>' : hourglass}
      <path d="${numeral}" stroke-width="1.85"/>
      ${sprig}${sprig ? '<g transform="translate(96 0) scale(-1 1)">' + sprig + '</g>' : ''}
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

  const glyphs = {...cinemaGlyphs,...seriesGlyphs,...imperialGlyphs,...discoveryGlyphs};
  const colors = ['#cc946e','#bfc7ce','#d9b976'];
  const templates = new Map();

  globalThis.LedgerArt = (id,level=1) => {
    const medal = Number(id);
    const rank = Math.min(3, Math.max(1, Math.trunc(level) || 1));
    if (!Number.isInteger(medal) || medal<1 || medal>32) throw new RangeError('Unknown tiered medal');
    const key = medal+':'+rank;
    if (!templates.has(key)) {
      const {name} = globalThis.LedgerAwards.definitions[medal-1];
      const glyph = glyphs[name];
      if (!glyph && name!=='Historian') throw new Error('Missing medal artwork');
      const parsed = new DOMParser().parseFromString(medalFrame(rank,glyph),'image/svg+xml');
      if (parsed.documentElement.localName!=='svg' || parsed.querySelector('parsererror')) throw new Error('Invalid medal artwork');
      const svg = document.importNode(parsed.documentElement,true);
      svg.style.color = colors[rank-1];
      templates.set(key,svg);
    }
    return templates.get(key).cloneNode(true);
  };
})();
