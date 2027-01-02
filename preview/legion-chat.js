// Legion chat. Media travels through authenticated storage, never a public URL.
// No attachment data, signed links or unsent messages persist on the device.
(() => {
  'use strict';
  const bucket = 'film-ledger-chat', maxBytes = 15 * 1024 * 1024;
  const media = ['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'];
  const choices = ['♥','😂','👏','🎬'];
  let topic = '';
  function mount({api,btn,div,row,stack,note,label,own,input,refresh,render}) {
    const {state,el,toast,showModal,closeModal}=api;
    let draft='',session='',reply=null,film=null,file=null,spoiler=false,busy=false,version=0,log;
    const objectURLs=new Set(), revealed=new Set();
    const visible=node=>node?.isConnected && state.page==='community';
    const cleanup=()=>{for(const url of objectURLs)URL.revokeObjectURL(url); objectURLs.clear();};
    function reset(){
      version++;cleanup();revealed.clear();draft=topic=session='';reply=film=file=log=null;spoiler=busy=false;
    }
    function guard(){
      const generation=state.generation,id=state.account?.id,current=version;
      return ()=>{if(!id||generation!==state.generation||id!==state.account?.id||current!==version||!session)throw Error('Chat session ended.');};
    }
    async function rpc(op,args,check){
      const token=await api.accountToken(state.account.id);check();
      const result=await api.authCall('/rest/v1/rpc/film_chat','POST',{op,args:{...args,session}},token);
      check();return result;
    }
    async function object(key,check,attachment){
      if(!/^[0-9a-f-]{36}$/.test(key))throw Error('Attachment unavailable.');
      const token=await api.accountToken(state.account.id);check();
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),60000);
      try{
        const endpoint='/storage/v1/object/'+(attachment?'':'authenticated/')+bucket+'/'+key;
        const response=await fetch(new URL(endpoint,api.askEndpoint),{
          method:attachment?'POST':'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
          headers:{apikey:api.publicApiKey,Authorization:'Bearer '+token,...(attachment?{'Content-Type':attachment.type,'Cache-Control':'max-age=0'}:{})},
          body:attachment||undefined
        });
        check();
        if(!response.ok)throw Error(attachment?'Could not upload this attachment.':'Attachment unavailable.');
        if(!attachment){
          const data=await response.blob();check();
          if(data.size>maxBytes||!media.includes(data.type))throw Error('Unsupported attachment.');
          return data;
        }
      }finally{clearTimeout(timeout);}
    }

    function readVideo(video,url){
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>finish(false),14000);
        function finish(ok){clearTimeout(timer);video.onloadedmetadata=video.onerror=null;
          if(ok)resolve();else reject(Error('Choose a playable video up to 15 seconds.'));}
        video.onloadedmetadata=()=>finish(video.duration>0&&video.duration<=15);
        video.onerror=()=>finish(false);video.src=url;
      });
    }
    async function prepare(source) {
      if(!source.size||!media.includes(source.type))throw Error('Choose a photo, GIF, MP4, MOV or WebM.');
      if(source.size>maxBytes)throw Error('Choose a file smaller than 15 MB.');
      if(source.type==='image/gif')return source;
      const url=URL.createObjectURL(source);
      try{
        if(source.type.startsWith('video/')){
          await readVideo(el('video',{preload:'metadata',playsinline:true}),url);
          return source;
        }
        const img=new Image();img.src=url;
        await img.decode();
        const scale=Math.min(1,1600/Math.max(img.width,img.height));
        const canvas=el('canvas',{width:Math.max(1,Math.round(img.width*scale)),height:Math.max(1,Math.round(img.height*scale))});
        const ctx=canvas.getContext('2d');ctx.fillStyle='#111';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const compressed=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
        if(!compressed)throw Error('Choose a smaller image.');
        return compressed;
      }finally{URL.revokeObjectURL(url);}
    }
    const describe=mime=>mime.startsWith('video/')?'Video':mime==='image/gif'?'GIF':'Photo';
    function attachment(m){
      // Each view requires the current session. Avoid automatically fetching old videos.
      const opener=btn('View '+describe(m.mime).toLowerCase(),async()=>{
        const check=guard();
        opener.disabled=true;opener.textContent='Opening…';
        try{
          const blob=await object(m.file,check);
          if(!visible(opener))return;
          if(blob.type!==m.mime)throw Error('Unsupported attachment.');
          const url=URL.createObjectURL(blob);objectURLs.add(url);
          const video=m.mime.startsWith('video/');
          const tile=video?el('video',{controls:true,playsinline:true,preload:'metadata'}):el('img',{alt:'Shared by '+m.name,src:url});
          try{
            if(video)await readVideo(tile,url);
            check();
            if(visible(opener))opener.replaceWith(tile);
          }finally{if(!tile.isConnected){URL.revokeObjectURL(url);objectURLs.delete(url);}}
        } finally{opener.disabled=false;opener.textContent='View '+describe(m.mime).toLowerCase();}
      },'lc-open');
      return div('lc-media',opener);
    }
    function filmCard(m){
      const type=m.showId?'tv':'movie',id=m.showId||m.tmdbId;
      const saved=api.findItem(type+':'+id);
      return div('fo-film',btn(m.filmTitle,()=>api.film(id,false,type),'fo-title'),
        saved?el('small',{},saved.status==='watched'?'Watched':saved.status==='watching'?'Watching':'In watchlist'):
        btn('Add to watchlist',async()=>{await api.film(id,true,type);render();},'fo-offer'));
    }
    function pickTitle(){
      const check=guard(),list=div('fo-list'),search=input('Search your Archive',{type:'search',oninput:filter});
      function filter(){
        const q=search.value.trim().toLowerCase();
        const results=[];
        for(const t of state.data.items){
          if(!t.tmdbId||!t.title||!['movie','tv'].includes(t.type)||!t.title.toLowerCase().includes(q))continue;
          results.push(btn([t.title,el('small',{},[t.year,t.type==='tv'?'TV':'Movie'].filter(Boolean).join(' · '))],()=>{
            check();film=t;closeModal();render();
          },'fo-movie'));
          if(results.length>=24)break;
        }
        list.replaceChildren(...(results.length?results:[note(q?'No matching titles.':'Add a film or show to your Archive first.')]));
      }
      filter();showModal('Share from Archive',stack(search,list));search.focus();
    }

    async function react(m,reaction){
      if(busy)return;
      const check=guard(),stamp=version;
      busy=true;
      try{await rpc('react',{target:m.id,reaction},check);busy=false;await refresh();}
      catch(e){if(stamp===version){busy=false;toast(e.apiCode==='P0001'?e.detail:'Could not save your reaction.');}}
    }
    const localDay=stamp=>new Date(stamp).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    function drawMessage(m,messages){
      const stamp=new Date(m.at),time=el('time',{datetime:m.at,title:stamp.toLocaleString()},stamp.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}));
      if(m.event)return div('lc-event',m.name+' '+m.event,time);
      const previous=m.reply&&messages.find(t=>t.id===m.reply);
      const body=div('fo-bubble');
      function reveal(){
        body.replaceChildren();
        if(m.spoiler&&!revealed.has(m.id)){
          body.append(btn('Reveal spoiler',()=>{revealed.add(m.id);reveal();},'lc-open'));
          return;
        }
        if(previous)body.append(el('small',{class:'lc-parent'},'↳ '+previous.name+' · '+(previous.spoiler?'Spoiler':previous.body.slice(0,72))));
        if(m.body!==m.filmTitle&&!(m.file&&['Image','Video'].includes(m.body)))body.append(el('p',{},m.body));
        if(m.tmdbId||m.showId)body.append(filmCard(m));
        if(m.file&&media.includes(m.mime))body.append(attachment(m));
      }
      reveal();
      const options=div('lc-options',choices.map(symbol=>btn(symbol,()=>react(m,symbol),'',{'aria-pressed':String(symbol===m.reacted)})));
      options.hidden=true;
      const extra=btn('React',()=>{options.hidden=!options.hidden;extra.setAttribute('aria-expanded',String(!options.hidden));},'fo-muted',{'aria-expanded':'false'});
      const tools=div('lc-tools',btn('Reply',()=>{
        if(busy)return;
        reply=m;spoiler=spoiler||m.spoiler;render();
        document.getElementById('fo-chat-text')?.focus();
      },'fo-muted'),extra,choices.filter(symbol=>m.reactions?.[symbol]).map(symbol=>
        btn(symbol+' '+m.reactions[symbol],()=>react(m,symbol),'',{'aria-pressed':String(m.reacted===symbol)})));
      return div('fo-entry'+(own(m)?' fo-own':''),row(label(m),time),body,tools,options);
    }
    function update(team,initial=false){
      if(!session||team.chatSession!==session||!log||(!initial&&!log.isConnected))return false;
      const top=log.scrollTop,atEnd=initial||log.scrollHeight-log.clientHeight-top<36;
      let day='',old=new Map(Array.from(log.children).map(item=>[item.dataset.msg,item]));
      const rows=[];
      for(const m of team.messages){
        const date=localDay(m.at);
        if(day!==date){day=date;rows.push(el('small',{class:'lc-day'},date));}
        const member=team.members?.find(p=>p.code===m.code);
        const prev=old.get(m.id),signature=JSON.stringify([m,!!member,member?.picture,member?.case?.prism]);
        const item=prev?.lcSignature===signature?prev:drawMessage(m,team.messages);
        item.dataset.msg=m.id;item.lcSignature=signature;rows.push(item);
      }
      if(!rows.length)rows.push(note('Be the first to send a message.'));
      if(!initial&&rows.length===log.children.length&&rows.every((v,i)=>v===log.children[i]||(v.className==='lc-day'&&log.children[i]?.textContent===v.textContent)))return true;
      log.replaceChildren(...rows);
      if(atEnd){log.scrollTop=log.scrollHeight;requestAnimationFrame(()=>{if(log)log.scrollTop=log.scrollHeight;});}
      else log.scrollTop=top;
      return true;
    }
    function view(team){
      if(session!==team.chatSession){const pending=topic;reset();topic=pending;session=team.chatSession;}
      if(!session)return note('Reopen Forum to connect to Legion chat.');
      if(topic){draft=topic+' — ';topic='';spoiler=true;}
      cleanup();
      log=el('div',{class:'fo-log lc-log',id:'fo-chat-log',role:'log','aria-label':'Legion chat',tabindex:0});
      update(team,true);
      const field=el('textarea',{id:'fo-chat-text',rows:2,maxlength:2000,'aria-label':'Legion message',
        placeholder:'Message '+team.name,oninput:()=>{draft=field.value;}},draft);
      const send=el('button',{type:'submit',class:'fo-action'},'Send');
      const picker=el('input',{type:'file',accept:media.join(','),hidden:true,'aria-label':'Photo, GIF or 15-second video'});
      const choose=btn('Media',()=>picker.click(),'');
      const attach=btn('Film or TV',pickTitle);
      const hidden=btn('Spoiler',()=>{
        spoiler=!spoiler;hidden.setAttribute('aria-pressed',String(spoiler));hidden.textContent=spoiler?'✓ Spoiler':'Spoiler';
      },'lc-toggle',{'aria-pressed':String(spoiler)});
      if(spoiler)hidden.textContent='✓ Spoiler';
      const disable=value=>{field.readOnly=send.disabled=choose.disabled=attach.disabled=hidden.disabled=value;};
      const stamp=version;
      picker.onchange=async()=>{
        const pending=picker.files?.[0];picker.value='';
        if(!pending||busy)return;
        busy=true;disable(true);choose.textContent='Checking…';
        try{
          const data=await prepare(pending);
          if(stamp===version)file=data;
        }catch(e){if(stamp===version)toast(e.message||'Cannot open this file.');}
        finally{if(stamp===version){busy=false;disable(false);if(visible(choose))render();}}
      };
      const form=el('form',{class:'fo-compose',onsubmit:async e=>{
        e.preventDefault();
        if(busy)return;
        const body=draft.trim();
        if(!body&&!film&&!file)return field.focus();
        const check=guard(),payload={body,spoiler,target:reply?.id,id:film?.tmdbId,type:film?.type};
        const attached=file;
        busy=true;disable(true);send.textContent=attached?'Uploading…':'Sending…';
        try{
          if(attached){
            const {key}=await rpc('upload',{},check);
            await object(key,check,attached);check();payload.file=key;
          }
          await rpc('send',payload,check);
          check();
          draft='';file=film=reply=null;spoiler=false;
          field.value='';
          await refresh();check();
          const current=document.getElementById('fo-chat-text');
          if(current&&visible(current))current.focus({preventScroll:true});
        }catch(err){
          if(stamp===version)toast(err.apiCode==='P0001'?err.detail:err.message||'Unable to send. Please try again.');
        } finally{if(stamp===version){busy=false;disable(false);send.textContent='Send';}}
      }},field,send);
      const picked=(what,fn)=>btn(what+' ×',()=>{if(!busy){fn();render();}},'lc-tag',{'aria-label':'Remove '+what});
      return div('fo-stack lc-chat',log,
        (reply||film||file)?row(reply?picked('Reply to '+reply.name,()=>{reply=null;}):null,
          film?picked(film.title,()=>{film=null;}):null,file?picked(describe(file.type),()=>{file=null;}):null):null,
        form,div('lc-actions',attach,choose,hidden),picker,
        el('small',{},'Photos, GIFs and videos up to 15 seconds · 15 MB'));
    }
    return {view,update,reset};
  }
  window.FilmLegionChat={mount,discuss:title=>{topic=String(title||'').slice(0,250);}};
})();
