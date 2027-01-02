// Family movie nights are shared by everyone using this browser, independent of accounts.
// The only saved data is film-choice indices, the optional discussion bonus and medal counts.
(() => {
  'use strict';
  const stops = [
    ['Set sail','Who was brave enough to try something new?',
      ['Moana (2016)','Finding Nemo (2003)','Ponyo (2008)']],
    ['A new friend','Who made a good friend, and how?',
      ['Toy Story (1995)','Winnie the Pooh (2011)','Monsters, Inc. (2001)']],
    ['Into the forest','Which animal or creature would you like to meet?',
      ['My Neighbor Totoro (1988)','The Jungle Book (1967)','The Gruffalo (2009)']],
    ['A little magic','What would you do with one magical power?',
      ['Kiki’s Delivery Service (1989)','Encanto (2021)','Mary Poppins (1964)']],
    ['Beyond the clouds','What helped the heroes find their way?',
      ['WALL·E (2008)','Up (2009)','The Peanuts Movie (2015)']],
    ['Home together','Who helped someone get home?',
      ['Paddington (2014)','Homeward Bound (1993)','The Wizard of Oz (1939)']]
  ];
  const key = 'film-ledger-family-v1:'+new URL('.',location.href).pathname;
  let memory = null, volatile = false;
  const fresh = () => ({voyage:[],race:[],medals:[0,0,0]});
  function load() {
    let saved;
    try { saved = volatile ? memory : JSON.parse(localStorage.getItem(key)); }
    catch { volatile = true; saved = memory; }
    const validRun = run => Array.isArray(run) && run.length<=stops.length &&
      run.every(value=>Number.isInteger(value)&&value>=0&&value<6);
    if (!validRun(saved?.voyage) || !validRun(saved?.race) || !Array.isArray(saved?.medals) ||
      saved.medals.length!==3 || !saved.medals.every(n=>Number.isSafeInteger(n)&&n>=0)) return fresh();
    return saved;
  }
  function save(data) {
    memory=data;
    if(!volatile)try { localStorage.setItem(key, JSON.stringify(data)); }
    catch { volatile=true; }
  }
  function scoreboard(run) {
    return run.reduce((counts,value,i)=>{
      counts[i%2] += value>2 ? 2 : 1;
      return counts;
    },[0,0]);
  }
  function open({el,showModal,toast}) {
    let mode='voyage', data=load(), selected=data.voyage.length;
    const label = {voyage:'Together',race:'Team race',medals:'Medals'};
    const teams = ['Gold','Blue'];
    const text = (...content)=>el('p',{class:'fo-note'},...content);
    const title = (...content)=>el('h3',{class:'fo-heading'},...content);
    const btn = (name,onclick,props={})=>el('button',{type:'button',class:'fo-action',onclick,...props},name);
    const nav = ()=>el('div',{class:'fo-tabs',role:'group','aria-label':'Family activities'},
      Object.keys(label).map(k=>btn(label[k],()=>{mode=k;selected=data[k].length;render();},{'aria-pressed':String(k===mode)})));
    const block = (...content)=>el('div',{class:'fo-stack fl-family'},content);
    const tally = ()=>data.medals.map((count,i)=>
      el('div',{class:'fl-family-medal'+(count?'':' ff-wait')},
        FLVoyage.familyMedal(i),
        el('strong',{},['Navigator','Gold sails','Blue sails'][i]),text(count ? '× '+count : 'Locked')));
    function present(...content) {
      const root=block(...content,el('small',{},volatile?'Storage unavailable. Progress lasts until you close this page.':'Shared on this device only · No ranked points'));
      showModal('Family voyage',root);
      const body=root.parentElement;
      if(body)body.scrollTop=0;
    }
    function commit(change) {
      const current=load();
      if(JSON.stringify(current)===JSON.stringify(data)) {
        change(data[mode]);
        save(data);
      } else {
        data=current;
        toast('Another tab updated the voyage. Please check the current stop.');
      }
      selected=data[mode].length;
      render();
    }
    function replay() {
      present(title('Start again?'),
        text('Clear this '+(mode==='race'?'race':'route')+' and go back to the first film. Your medals will stay in the cabinet.'),
        btn('Start again',()=>commit(run=>{run.length=0;
          const seed=Number(data[mode+'Seed'])||0;
          data[mode+'Seed']=(seed+1+Math.floor(Math.random()*3))%4;})),btn('Cancel',render));
    }
    function film(choice) {
      const isRace=mode==='race';
      const pos=data[mode].length;
      const [name,prompt,films]=stops[pos];
      const bonus=el('input',{type:'checkbox'});
      present(text((isRace?teams[pos%2]+' team · ':'')+name),title(films[choice]),text(prompt),
        isRace ? el('label',{class:'fl-family-discuss'},bonus,'Talked about it together (+1)') : null,
        text('Parent check · Did you finish this film together?'),
        btn('Yes, mark watched',()=>commit(run=>{
          run.push(choice + (isRace&&bonus.checked?3:0));
          if(run.length!==stops.length)return;
          if(!isRace)data.medals[0]++;
          else {
            const [a,b]=scoreboard(run);
            if(a>=b)data.medals[1]++;
            if(b>=a)data.medals[2]++;
          }
        })),btn('Choose another film',render));
    }
    function render() {
      if(mode==='medals') {
        present(nav(),title('Our medal cabinet'),
          el('div',{class:'fl-family-cabinet'},tally()),
          text('Finish the voyage together to earn Navigator. The winning team earns its sails. Both teams earn them in a tie.'));
        return;
      }
      const isRace=mode==='race',run=data[mode],pos=run.length,total=stops.length;
      const complete=pos===total;
      const [a,b]=scoreboard(run);
      const status=isRace ? el('div',{class:'fl-family-score'},
        el('span',{},'Gold · '+a),text(pos+' of '+total+' turns'),el('span',{},'Blue · '+b)) :
        text(pos+' of '+total+' stops reached');
      const inspect=!isRace&&selected<total&&selected!==pos;
      const chart=isRace ? FLVoyage.race({seed:data.raceSeed||0,home:a,away:b,target:total,family:true}) :
        FLVoyage.map({seed:data.voyageSeed||0,steps:stops.map(([title],i)=>({title,done:i<pos})),family:true,selected,
          onSelect:i=>{selected=i;render();}});
      const result=isRace ? (a===b?'A tie! Both teams earn their sails.':(a>b?'Gold':'Blue')+' wins and earns its sails!') :
        'Voyage complete · Navigator earned';
      let panel;
      if(inspect) {
        const [name,prompt,films]=stops[selected];
        panel=[title(name),selected<pos?[text('Watched · '+films[run[selected]%3]),text(prompt)]:
          [text('Reach the earlier stops to unlock this one.'),text(films.join(' · '))],
          btn(complete?'View award':'Current stop',()=>{selected=pos;render();})];
      } else if(complete) {
        const award=isRace&&a===b ? el('div',{class:'fl-family-tie'},FLVoyage.familyMedal(1),FLVoyage.familyMedal(2)) :
          FLVoyage.familyMedal(isRace?(a>b?1:2):0);
        panel=[award,title(result),
          btn('See our medals',()=>{mode='medals';render();})];
      } else {
        const [name,,films]=stops[pos];
        panel=[title((isRace?teams[pos%2]+' team · ':'')+name),
          text(isRace?'Take three turns each. Earn one point per film and one for discussing it.':'Parents, pick a film that suits your family and tap it after watching.'),
          el('div',{class:'fl-family-films'},films.map((name,i)=>btn(name,()=>film(i))))];
      }
      present(nav(),status,chart,panel,pos&&!inspect?btn(complete?'Play again':'Restart',replay):null);
    }
    render();
  }
  window.FLFamily={open};
})();
