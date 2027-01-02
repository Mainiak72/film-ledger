// Legion standards. Each device fits the same laurel seal as the original helmet.
// All SVG fragments, pigments and inlays are local constants.
(() => {
  'use strict';
  const dyes = {crimson:'#ce5261',cobalt:'#639be5',emerald:'#42af8a',tyrian:'#c470b4'};
  const tiers = ['','I','II','III','IV','V','VI','VII'];
  const trims = ['','#edca81','#c4d1df','#efca7b','#e56376','#ce78c5','#a3b3c9','#fff1d0'];
  const pair = half => half+'<g transform="scale(-1 1)">'+half+'</g>';
  const gallery = [
    ['helmet','Helmet',1,''],
    ['galley','Galley',1,`
      <path d="M-2-31H1V9H-2Z M-1-30Q7-34 15-29L11-27L14-25H-1Z"/>
      <path d="M-23-22H22L20-18H-21Z"/>
      <path d="M-20-18H17Q13-8 20 1Q-1-3-23 1Q-17-9-20-18Z" fill="currentColor"/>
      <path fill="none" d="M-13-17Q-10-10-14-2M8-17Q6-9 10-2"/>
      <path d="M0-17L2-11L7-10L2-8L0-3L-2-8L-7-10L-2-11Z" stroke="none"/>
      <path d="M-27-2L-23 0L-21 4H21Q21-6 30-8Q25-3 25 2Q25 12 12 15H-11Q-25 16-27-2Z"/>
      <path d="M-18 8H17M-12 9L-20 19M-4 9L-12 19M4 9L-4 19M12 9L4 19" fill="none"/>
      <path d="M-20 19Q-14 22-8 19Q-2 22 5 19Q11 22 17 18" stroke="#edca81" stroke-width="2" fill="none"/>`],
    ['lyre','Lyre',1,`
      <path d="M-12-22H12V-17H-12Z"/>
      <path d="M-9-17V10M-3-17V10M3-17V10M9-17V10" stroke="#edca81" stroke-width="2"/>
      ${pair('<path d="M6 12C24 0 8-25 17-30Q25-35 26-24Q19-29 18-22C18-13 32 6 13 16Z"/>')}
      <path d="M-16 6Q0 10 16 6L14 16Q0 25-14 16Z" fill="currentColor"/>
      <path d="M-15 3H15V8H-15ZM-10 18H10L14 22H-14Z"/>
      <circle cy="13" r="3" stroke="none"/>`],
    ['torch','Torch',2,`
      <path d="M-9-4C-22-17-6-17-11-28Q-5-26-4-20Q4-26 0-36C9-32 16-23 11-15L16-20Q19-11 10-4Z" fill="currentColor"/>
      <path d="M-4-4Q-10-10-2-15L-2-10Q4-15 4-21Q13-13 6-4Z"/>
      <path d="M-14-6H14L10 0H-10Z M-10 0H10L4 7H-4Z M-4 7H4L2 23H-2Z"/>
      <path d="M-6 7H6M-5 21H5" stroke="#edca81" stroke-width="2.4"/>
      <path d="M-20-11L-26-13M-21-18L-25-21M21-11L27-13M21-18L25-21" stroke="#edca81" stroke-width="2.1"/>`],
    ['scales','Scales',2,`
      <path d="M0-31L5-25L2-21L3 12H-3L-2-21L-5-25ZM-8 12H8L11 16H-11ZM-13 17H13L15 21H-15Z"/>
      ${pair('<path d="M8 2L17-18L26 2" fill="none" stroke="#edca81" stroke-width="1.8"/><path d="M5 0H29Q17 20 5 0Z" fill="currentColor" stroke="#edca81"/><path d="M0-22Q8-24 16-19Q20-18 24-22Q24-13 13-15L0-18Z"/>')}
      <circle cy="-20" r="4" fill="currentColor"/>`],
    ['temple','Temple',3,`
      <path d="M-28-13L0-30L28-13V-10H-28ZM-23 11H23V16H-23ZM-19 17H19V21H-19Z"/>
      <path d="M-17-15L0-25L17-15Z" fill="currentColor"/>
      <circle cy="-19" r="2.1" stroke="none"/>
      ${pair('<path d="M3-9H11V-6H10V10H4V-6H3ZM14-9H22V-6H21V10H15V-6H14Z"/>')}`],
    ['cypress','Cypress',3,`
      <circle r="19" cy="-7" fill="currentColor"/>
      <path d="M-3 16L-2 6Q-12 7 0-34Q12 7 2 6L3 16Z"/>
      ${pair('<path d="M8 13L10 5Q5 2 13-18Q22 4 14 5L16 13Z"/>')}
      <path d="M-22 16Q-8 6 19 18Q4 13-8 22Z"/>`],
    ['wolf','Wolf',4,`
      <path d="M-23-31L-10-21Q0-24 10-21L23-31L19-12L24 1L17-1L19 7L10 5L4 18L0 21L-4 18L-10 5L-19 7L-17-1L-24 1L-19-12Z"/>
      ${pair('<path d="M12-17L20-25L16-13Z" fill="currentColor"/><path d="M3-1L6-9L17-12L10-3L8 4Z" fill="#151619"/><path d="M6-6L12-8L9-5Z" fill="#edca81" stroke="none"/>')}
      <path d="M0-20L4-13L0-4L-4-13Z" fill="currentColor"/>
      <path d="M-5 8H5L0 14Z" fill="#151619"/>
      <path d="M-10 11L0 23L10 11L8 21L0 27L-8 21Z" fill="currentColor"/>`],
    ['shield','Scutum',4,`
      <path d="M-24-23Q0-34 24-23L21 4L0 24L-21 4Z"/>
      <path d="M-20-20Q0-29 20-20L17 2L0 18L-17 2Z" fill="currentColor"/>
      ${pair('<path d="M2-6L9-18H16L9-10H14L4 0L4-5L8-6Z" stroke="none"/>')}
      <path d="M0-20L6-6L0 12L-6-6Z"/><circle r="6" cy="-6"/><circle r="3.8" cy="-6" fill="#bd8a42"/>`],
    ['steed','Steed',5,`
      <path d="M5-22Q-19-23-25-6L-18-8L-25 4L-17 2L-22 14L-9 10L2-13Z" fill="currentColor"/>
      <path d="M3-20L-2-30L8-25L15-30L14-21L25-6L24 1L19 4L10-3L5-3Q3 5 15 16L-13 17Q-15-6 3-20Z"/>
      <path d="M3-20Q-6-13-9 0M-9 9Q2-3-1-9M9-15L15-12L10-11Z M20-4L22-3" fill="#151619"/>
      <path d="M20-13L12 0M6-5L2 4M18-9L6-16" fill="none" stroke="currentColor" stroke-width="2.6"/>
      <path d="M-14 16H15V21H-14Z"/>`],
    ['thunder','Jove',5,`
      <circle r="19" cy="-4" fill="currentColor"/>
      ${pair('<path d="M16-10L28-16L24-8L17-5L26-6L22 0H13L20 3L14 7L9 4Z"/>')}
      <path d="M2-32H18L1-10H14L-14 24L-5-1H-17Z" stroke-width="2.2"/>`],
    ['phoenix','Phoenix',6,`
      ${pair('<path d="M0 0Q21-5 22-27Q34-5 19 1L25-1Q19 11 6 10L14 14L0 24Z" fill="currentColor"/><path d="M2 2Q21 1 24-13Q22 0 12 4L19 3Q14 9 2 7Z" stroke="none"/>')}
      <path d="M0 22C-11 4 5-4-3-15L-13-13Q-10-20-6-20L-11-27L-3-25L2-32L4-24L12-28L8-19C12-6 3 7 0 22Z"/>
      <circle cx="-4" cy="-18" r="1" fill="#151619"/>`],
    ['trident','Trident',6,`
      <path d="M-23-21L-11-11L-16-12Q-14 2 0-2Q14 2 16-12L11-11L23-21L25-7L21-10Q19 6 0 5Q-19 6-21-10L-25-7Z"/>
      <path d="M0-34L7-17L3-20L3 21H-3V-20L-7-17Z"/>
      <path d="M-21 11Q-17 6-8 10T8 10T21 11L19 15Q15 11 8 15T-8 15T-19 15Z" fill="currentColor"/>`],
    ['lion','Lion',7,`
      <path d="M0-31L12-26L23-26L22-15L28-6L23 5L23 0L15 14L15 8L0 25L-15 8L-15 14L-23 0L-23 5L-28-6L-22-15L-23-26L-12-26Z" fill="currentColor"/>
      <path d="M-17-20L-9-18L0-24L9-18L17-20L15-12L18-5L11 0L11 6L5 8L0 7L-5 8L-11 6L-11 0L-18-5L-15-12Z"/>
      ${pair('<path d="M3-7L13-11L9-6L5-6V-2Z" fill="#151619"/>')}
      <path d="M-5 0H5L0 5Z" fill="#151619"/><path d="M-7 9L0 8L7 9L0 16Z"/>`],
    ['victory','Victoria',7,`
      ${pair('<path d="M0-6Q17-14 25-23Q27-12 15-8L26-10Q24-4 15-2L23-2Q19 5 5 5Z" fill="currentColor"/><path d="M0-7Q17-17 18-25Q21-18 13-13L4-5Z" stroke="none"/>')}
      <circle r="5" cy="-17"/>
      <path d="M-17-23L-4-11H4L17-23L9-9L5-5L4 2L13 15L1 23L-11 17L-4 2L-7-7Z"/>
      <path d="M-4 0L4 2L0 15M-2 4L-6 14" fill="none"/>
      <path d="M0-36L2-31L8-31L3-28L5-23L0-26L-5-23L-3-28L-8-31L-2-31Z" stroke="none"/>`]
  ];
  const emblemFor = key => gallery.find(([id])=>id===key)||gallery[0];
  const dyeFor = key => typeof key==='string' && Object.hasOwn(dyes,key) ? key : 'crimson';
  const levelFor = n => Math.min(7,Math.max(1,Math.trunc(n)||1));

  function crest(emblem,color,level) {
    const dye=dyeFor(color), rank=levelFor(level), ink=trims[rank];
    const box=FLVoyage.crest(dye), svg=box.firstElementChild;
    const frame=svg.firstElementChild, contents=emblemFor(emblem)[3];
    // Preserve the shared rim, wreath and finial. Swap only the helmet group.
    if(contents){
      const figure=frame.lastElementChild;
      figure.setAttribute('color',dyes[dye]);
      figure.innerHTML=contents;
    }
    if(rank>1){
      svg.setAttribute('viewBox','-6 -6 112 112');
      const gem='<path d="M45 0L50-4L55 0L50 4Z" fill="currentColor" stroke="#14171b" stroke-width="1"/>';
      const rays=pair('<path d="M5-49L10-54L13-50L20-52L17-47Z" stroke="none" fill="#edca81"/>');
      frame.insertAdjacentHTML('beforeend',`<g color="${ink}" stroke="currentColor">
        <circle r="50" stroke-width="${rank>=4?2.8:1.5}"/>
        ${rank>=3?pair(gem):''}
        ${rank>=5?'<g transform="rotate(90)">'+pair(gem)+'</g>':''}
        ${rank>=6?'<circle r="51" stroke-width="1" stroke="'+(rank===7?'#ffe6a3':'#353b51')+'"/>'+rays:''}
        ${rank===7?'<g transform="scale(1 -1)">'+rays+'</g>':''}
      </g>`);
    }
    if(rank>=4)box.classList.add('ua-laurels');
    if(rank===7)box.classList.add('ua-imperial');
    return box;
  }
  function hall({team,data,div,btn,note,showModal,closeModal,operation}) {
    const leader=team.role==='Leader', level=levelFor(team.level);
    const saved=emblemFor(data?.emblem), dye=dyeFor(data?.color);
    const art=crest(saved[0],dye,level);
    if(!data)return art;
    function open(){
      let symbol=saved, color=dye;
      const sample=div('fls-preview'), status=div('fls-status');
      status.setAttribute('aria-live','polite');
      const colors=div('fls-colors'), devices=div('fls-gallery');
      const save=leader?btn('Save',()=>operation('crest',{emblem:symbol[0],color},()=>{
        if(save.isConnected)closeModal();
      }),'fls-save'):null;
      const head=div('fls-head',sample,status,save);
      const panel=div('fo-stack fls-panel',head,colors,devices);
      function update(){
        const required=Math.max(symbol[2],color==='tyrian'?2:1);
        const locked=required>level, same=symbol===saved&&color===dye;
        sample.replaceChildren(crest(symbol[0],color,Math.max(level,required)));
        const detail=locked?'Opens at level '+tiers[required]:same?'Current crest':leader?'Level '+tiers[level]:'Preview only';
        status.replaceChildren(div('fls-name',symbol[1]),note(detail));
        if(save)save.disabled=locked||same;
        for(const b of colors.children)b.setAttribute('aria-pressed',String(color===b.dataset.color));
        for(const b of devices.children){
          b.setAttribute('aria-pressed',String(symbol[0]===b.dataset.emblem));
          if(devices.dataset.color!==color)
            b.firstElementChild.replaceWith(crest(b.dataset.emblem,color,Math.max(level,Number(b.dataset.level))));
        }
        devices.dataset.color=color;
      }
      for(const [key,tint] of Object.entries(dyes)){
        const label=key[0].toUpperCase()+key.slice(1);
        const dot=div('fls-gem');
        dot.style.background=tint;
        colors.append(btn([dot,label],()=>{color=key;update();},'fls-dye',
          {'data-color':key,'aria-label':label+(key==='tyrian'&&level<2?' · Level II':'')}));
      }
      for(const entry of gallery){
        const [id,name,tier]=entry, locked=tier>level;
        const title=locked?name+' · '+tiers[tier]:name;
        devices.append(btn([div(''),title],()=>{symbol=entry;update();},'fls-item'+(locked?' fls-locked':''),
          {'data-emblem':id,'data-level':tier,'aria-label':locked?name+' · Preview level '+tiers[tier]:name}));
      }
      update();
      panel.append(note((leader?'':'Only the Legatus can save changes. ')+
        'Level up to unlock crests and improve the rim. Crests don’t affect match scores.'));
      showModal('Legion crest',panel);
    }
    return btn(art,open,'ua-crest',{'aria-label':leader?'Change Legion crest':'View Legion crests'});
  }
  window.FLStandards=Object.freeze({crest,hall});
})();
