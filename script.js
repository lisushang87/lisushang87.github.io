/* Full-body sprite animation and browser simulation. No game assets, remote scripts or tracking.
 * Character inspiration: Honkai Impact 3rd / Seele / Stygian Nymph (HoYoverse).
 * Pointer release velocity uses a short, time-weighted motion window; physics runs at 120 Hz.
 */
(() => {
  'use strict';
  const world = document.querySelector('#world');
  const fxRoot = document.querySelector('#effects');
  const announcer = document.querySelector('#announcer');
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  const rand = (a,b) => a+Math.random()*(b-a);
  const choose = a => a[Math.floor(Math.random()*a.length)];
  const $=id=>document.getElementById(id);
  const panel=$('panel');
  const defaults={auto:true,fx:true,gentle:matchMedia('(prefers-reduced-motion: reduce)').matches,zoom:100,music:false,sounds:false,volume:35};
  let prefs={...defaults},seen=new Set();
  try{
    const data=JSON.parse(localStorage.getItem('twin-room-v1')||'{}');
    for(const key of Object.keys(defaults))if(typeof data[key]===typeof defaults[key])prefs[key]=data[key];
    seen=new Set(data.seen||[]);
  }catch{}
  const save=()=>{try{localStorage.setItem('twin-room-v1',JSON.stringify({...prefs,seen:[...seen]}));}catch{}};
  let reduced=prefs.gentle;
  function discover(id){
    if(id&&!seen.has(id)){seen.add(id);save();}
    const score=60+seen.size*10;
    $('level').textContent=87+Math.floor(score/100);
    document.querySelector('.xp i').style.width=score%100+'%';
    $('progressText').textContent='房间经验 '+score%100+' / 100 · 首次探索一个栏目或双人动作获得 10 点经验，记录仅保存在本机。';
  }
  discover();
  // A quiet bell motif. Audio is unlocked by a user gesture only.
  let audio,bus,musicBus,timer,beat=0;
  function note(freq,duration,volume,output){
    if(!audio||audio.state!=='running')return;
    const osc=audio.createOscillator(),env=audio.createGain(),now=audio.currentTime;
    osc.frequency.value=freq;osc.connect(env);env.connect(output);
    env.gain.setValueAtTime(.0001,now);
    env.gain.exponentialRampToValueAtTime(volume,now+.035);
    env.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.start(now);osc.stop(now+duration+.05);
  }
  function melody(){
    const tones=[0,7,14,16,19,14,7,11,-3,4,9,16,14,9,4,7,-5,2,9,14,16,14,9,2,-7,0,7,12,14,7,4,7];
    const k=beat++%tones.length;
    const f=261.63*2**(tones[k]/12);
    note(f,2.1,.135,musicBus);
    if(k%4===0)note(f/2,3,.09,musicBus);
  }
  function soundState(){
    if(!audio&&(prefs.sounds||prefs.music)&&window.AudioContext){
      audio=new AudioContext();bus=audio.createGain();musicBus=audio.createGain();
      musicBus.connect(bus);bus.connect(audio.destination);
    }
    if(!audio)return;
    if(audio.state==='suspended'&&!document.hidden)audio.resume().catch(()=>{});
    bus.gain.setTargetAtTime(prefs.volume/100,audio.currentTime,.03);
    musicBus.gain.setTargetAtTime(prefs.music&&!document.hidden?1:0,audio.currentTime,.04);
    if(prefs.music&&!document.hidden&&!timer){melody();timer=setInterval(melody,520);}
    if((!prefs.music||document.hidden)&&timer){clearInterval(timer);timer=null;}
  }
  function clickSound(){
    soundState();
    if(prefs.sounds)note(880,.24,.14,bus);
  }
  document.addEventListener('pointerdown',clickSound);
  document.addEventListener('visibilitychange',()=>{if(audio)soundState()});
  function updateControls(){
    reduced=prefs.gentle;
    document.documentElement.classList.toggle('quiet',reduced);
    for(const key of Object.keys(defaults)){
      const input=$(key);
      if(input.type==='checkbox')input.checked=prefs[key];
      else {input.value=prefs[key];input.nextElementSibling.textContent=input.value+'%';}
    }
  }
  updateControls();
  function applyPrefs(){
    updateControls();save();soundState();size();
    if(!prefs.fx){fxRoot.replaceChildren();particles.length=0;}
    if(!prefs.auto||reduced){
      interruptSocial();
      for(const p of pets)if(p.ground){p.vx=0;mode(p,'idle');}
    }
  }
  for(const key of Object.keys(defaults)){
    const input=$(key);
    input.addEventListener('input',()=>{
      prefs[key]=input.type==='checkbox'?input.checked:Number(input.value);
      if(key==='volume'||key==='music'||key==='sounds'){
        save();soundState();updateControls();
        if(key==='sounds'&&prefs.sounds)clickSound();
      }else applyPrefs();
    });
  }
  $('reset').onclick=()=>{prefs={...defaults};applyPrefs();};
  for(const button of document.querySelectorAll('[data-page]')){
    button.onclick=()=>{
      const section=$(button.dataset.page);
      for(const other of panel.querySelectorAll('section'))other.hidden=section!==other;
      $('category').textContent=section.dataset.tag;
      $('panelTitle').textContent=section.dataset.title;
      if(!['settings','profile'].includes(section.id))discover(section.id);
      panel.showModal();panel.scrollTop=0;
    };
  }
  panel.querySelector('.dismiss').onclick=()=>panel.close();
  panel.onclick=e=>{
    const r=panel.getBoundingClientRect();
    if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close();
  };
  function arm(){
    const angles=['q1','q2'].map(id=>{
      const el=$(id);el.nextElementSibling.textContent=el.value+'°';return Number(el.value)*Math.PI/180;
    });
    const [a,b]=angles,x=80*Math.cos(a),y=80*Math.sin(a),u=x+60*Math.cos(a+b),v=y+60*Math.sin(a+b);
    $('links').setAttribute('d',`M0 0L${x} ${-y}L${u} ${-v}`);
    for(const [id,X,Y] of [['joint',x,y],['tip',u,v]]){
      $(id).setAttribute('cx',X);$(id).setAttribute('cy',-Y);
    }
    $('xy').textContent=`X  ${u.toFixed(1)} mm    Y  ${v.toFixed(1)} mm`;
  }
  $('q1').oninput=$('q2').oninput=arm;arm();

  const CONFIG = {gravity:1800,bounce:.32,wallBounce:.60,maxThrow:2100,step:1/120,maxParticles:64};
  const colors = [
    {id:'seele',name:'希儿',accent:'#7e9be8',outline:'#41415c'},
    {id:'veliona',name:'另一个希儿',accent:'#ce738f',outline:'#433448'}
  ];

  // Each frame includes face, hair, clothing and limbs. Both sheets share a foot anchor.
  const F={idle:0,closed:1,laugh:2,stride:3,lift:4,reverse:5,wave:6,air:7,shy:8,closeStep:9,heel:10,shortStep:11,low:12,reach:13,raised:14,pout:15,dizzy:16,curious:17};
  const steps=[F.shortStep,F.stride,F.shortStep,F.heel,F.closeStep,F.reverse,F.closeStep,F.lift];
  const smallSteps=[F.closeStep,F.heel,F.shortStep,F.closeStep,F.lift,F.shortStep];
  function doll(c){
    return `<div class="doll ${c.id}" aria-hidden="true"></div>`;
  }
  function advancePose(p,dt){
    const travel=p.x-(p.previousX??p.x);
    p.previousX=p.x;
    const speed=Math.min(130,Math.abs(travel)/dt);
    const moving=p.ground&&!p.grab&&speed>8&&!reduced;
    if(social?.kind!=="greet"||moving)p.waveStart=null;
    if(moving){
      if(!p.walking)p.stride=0;
      // Preserve phase when switching between a stroll and a chase.
      p.stride=(p.stride+dt*clamp(speed/(p.h*(p.i?.20:.26)),.88,2.15))%1;
    }
    p.walking=moving;
    const t=time-(social?.start??0);
    let pose=F.idle,tilt=0;
    if(p.grab||!p.ground){
      pose=!p.grab&&(p.mode==='hop'||social?.kind==='dance')?F.laugh:F.air;
      tilt=clamp(p.vx*.025,-22,22);
    }else if(moving){
      const gait=p.i?smallSteps:steps;
      pose=gait[Math.floor(p.stride*gait.length)];
      tilt=p.dir*1.4+Math.sin(p.stride*Math.PI*2)*1.8;
    }else if(social&&scenes[social.kind]){
      // Hold the matching full-body standing frame as the shared pose starts and ends.
      pose=F.idle;
    }else if(social?.kind==='greet'){
      const wave=t-.12*p.i;
      // Lift and lower along the same arc, with a small wave at the top.
      p.waveStart??=wave;
      const ramp=Math.min(wave-p.waveStart,3.14-wave);
      const raised=Math.sin(wave*12)>0?F.wave:F.raised;
      pose=ramp<.05?F.idle:ramp<.10?F.low:ramp<.20?F.reach:ramp<.30?F.raised:raised;
      tilt=p.dir*(ramp>.2?Math.sin(wave*6)*2.3:0);
    }else if(social?.kind==='nuzzle'){
      pose=F.shy;tilt=p.dir*4;
    }else if(social?.kind==='dance'){
      pose=Math.sin(t*5+p.i*.5)>0?F.laugh:F.wave;
      tilt=Math.sin(t*5+p.i)*8;
    }else if(p.face==='sleepy'||(time<p.blinkEnd&&p.face==='neutral')){
      pose=F.closed;tilt=p.face==='sleepy'?p.dir*3:0;
    }else if(p.face==='happy'||p.face==='smug')pose=F.laugh;
    else if(p.face==='shy')pose=F.shy;
    else if(p.face==='pout')pose=F.pout;
    else if(p.face==='surprised'||p.face==='dizzy'){
      pose=p.face==='dizzy'?F.dizzy:F.curious;tilt=Math.sin(time*13)*5;
    }else if(p.face==='curious')pose=F.curious;
    p.pose=pose;
    p.tilt+=((reduced?0:tilt)-p.tilt)*(1-Math.exp(-dt*16));
  }
  let width=innerWidth,height=innerHeight,floor=height-8,time=0,paused=false,accumulator=0,last=0;
  let nextSocial=5,social=null,socialCount=0;
  const particles=[];
  const pets=colors.map((c,i)=>{
    const el=document.createElement('div');
    el.className='pet';el.tabIndex=0;el.setAttribute('role','button');
    el.setAttribute('aria-label',c.name+'：点击互动，拖动抛出');el.setAttribute('aria-describedby','instructions');
    el.style.setProperty('--accent',c.accent);el.style.setProperty('--outline',c.outline);el.style.setProperty('--bubble-border',c.accent+'55');
    el.dataset.face='neutral';el.dataset.mode='idle';
    el.innerHTML=`<div class="figure">${doll(c)}</div><div class="bubble" aria-hidden="true"></div>`;
    const shadow=document.createElement('div');shadow.className='shadow';shadow.setAttribute('aria-hidden','true');
    world.append(shadow,el);
    return {pose:0,tilt:0,stride:0,walking:false,i,c,el,shadow,figure:el.querySelector('.figure'),bubble:el.querySelector('.bubble'),x:width*(i?.64:.36),y:floor,vx:0,vy:0,w:140,h:181,dir:i?-1:1,ground:true,mode:'idle',face:'neutral',faceEnd:0,talkEnd:0,decision:1+i,rest:0,blinkAt:rand(1,4),blinkEnd:0,phase:rand(0,6),squash:0,rotation:0,grab:null,clicks:0};
  });
  function say(p,text,seconds=2.4){p.bubble.textContent=text;p.talkEnd=time+seconds;p.el.classList.add('talking');}
  function mood(p,face,seconds=2){p.face=face;p.faceEnd=time+seconds;p.el.dataset.face=face;}
  function mode(p,value){p.mode=value;p.el.dataset.mode=value;}
  function particle(x,y,color,type='heart',count=4){
    if(!prefs.fx)return;
    if(reduced&&type!=='word')count=Math.min(count,1);
    for(let i=0;i<count&&particles.length<CONFIG.maxParticles;i++){
      const el=document.createElement('span');el.className='effect';el.style.color=color;
      const symbols={heart:'<path d="M8 14C-8 4 2-5 8 3 14-5 24 4 8 14Z" fill="currentColor"/>',star:'<path d="M8 0L10 5 16 8 10 10 8 16 6 10 0 8 6 6Z" fill="currentColor"/>',butterfly:'<path d="M8 8C-7-9-2 15 7 10-5 13 6 22 8 11 10 22 21 13 9 10 18 15 23-9 8 8Z" fill="currentColor"/>'};
      if(type==='sleep'){el.classList.add('word');el.textContent='z';}else el.innerHTML=`<svg viewBox="0 0 16 18">${symbols[type]||symbols.star}</svg>`;
      fxRoot.append(el);particles.push({el,x:x+rand(-15,15),y:y+rand(-5,5),vx:rand(-55,55),vy:rand(-95,-40),life:rand(.9,1.8),age:0,spin:rand(-.6,.6),type});
    }
  }
  function size(){
    const old=floor;width=world.clientWidth;height=world.clientHeight;
    // env() is resolved by CSS, including iPhone's home-indicator safe area.
    const probe=document.createElement('div');probe.style.cssText='padding-bottom:env(safe-area-inset-bottom,0px)';world.append(probe);
    floor=height-(width/height<=1.2?Math.max(94,height*.13):height*.091)-(parseFloat(getComputedStyle(probe).paddingBottom)||0);probe.remove();
    for(const p of pets){
      p.w=Math.min(width*.365,height*.332*prefs.zoom/100,floor*.51);p.h=p.w*232/180;
      p.el.style.setProperty('--w',p.w+'px');p.el.style.setProperty('--h',p.h+'px');
      p.x=clamp(p.x,p.w*.5,width-p.w*.5);p.y=p.ground?floor:clamp(p.y+(floor-old),p.h+2,floor);
      if(p.grab)release(p,null,true);
    }
  }
  size();addEventListener('resize',size);visualViewport?.addEventListener('resize',size);

  function react(p){
    interruptSocial();
    p.clicks++;p.rest=time+2.4;p.vx=0;
    const lines=p.i?['哼…才没有很开心。','别、别揉我的头！','再陪一会儿也不是不行。','我会看着你的。']:['诶嘿，谢谢你。','今天也一起玩吧。','希儿在这里哦。','摸摸头…很暖和呢。'];
    mood(p,p.i?(p.clicks%2?'pout':'shy'):(p.clicks%2?'happy':'shy'),2.6);
    say(p,lines[(p.clicks-1)%lines.length]);
    particle(p.x,p.y-p.h*.72,p.c.accent,p.i?'star':'heart',5);
    if(p.ground&&!reduced){p.vy=-235;p.ground=false;mode(p,'hop');}
    announcer.textContent=p.c.name+'回应了你的点击。';
  }
  function interruptSocial(){
    if(!social)return;social=null;drawPair();
    for(const p of pets){p.talkEnd=0;p.el.classList.remove('talking');}nextSocial=time+8;
    for(const p of pets){p.rest=time+.7;p.decision=time+1;}
  }
  function release(p,e,cancel=false){
    const g=p.grab;if(!g||e&&e.pointerId!==g.id)return;
    if(e&&!cancel)track(p,e);
    p.grab=null;
    if(p.el.hasPointerCapture(g.id))p.el.releasePointerCapture(g.id);
    if(!g.moved&&!cancel){mode(p,'idle');react(p);return;}
    let vx=0,vy=0;
    if(!cancel){
      const now=performance.now(),samples=g.samples.filter(s=>now-s.t<=110);
      if(samples.length>1){
        const first=samples[0],latest=samples.at(-1),dt=(latest.t-first.t)/1000;
        if(dt>.008){vx=(latest.x-first.x)/dt;vy=(latest.y-first.y)/dt;}
      }
    }
    const speed=Math.hypot(vx,vy),scale=speed?Math.min(1,CONFIG.maxThrow/speed):1;
    p.vx=vx*scale;p.vy=vy*scale;p.ground=false;p.rest=time+1;mode(p,'fall');
    mood(p,speed>650?'surprised':'curious',1.5);
    if(!cancel&&speed>650)say(p,p.i?'喂——接住我！':'哇、飞起来了！',1.4);
  }
  function track(p,e){
    const g=p.grab;if(!g||g.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-g.startX,e.clientY-g.startY)>6)g.moved=true;
    const stamp=performance.now();g.samples.push({x:e.clientX,y:e.clientY,t:stamp});
    g.samples=g.samples.filter(s=>stamp-s.t<160);
    if(!g.moved)return;
    p.x=clamp(e.clientX-g.offsetX,p.w*.5,width-p.w*.5);
    p.y=clamp(e.clientY-g.offsetY,p.h+2,floor);p.vx=p.vy=0;p.ground=false;
    p.rotation=clamp((e.clientX-g.lastX)*.7,-20,20);g.lastX=e.clientX;
  }
  for(const p of pets){
    p.el.addEventListener('pointerdown',e=>{
      if(e.button!==0||p.grab)return;e.preventDefault();interruptSocial();
      p.el.classList.add('pointer-focused');p.el.focus({preventScroll:true});
      p.grab={id:e.pointerId,startX:e.clientX,startY:e.clientY,lastX:e.clientX,offsetX:e.clientX-p.x,offsetY:e.clientY-p.y,moved:false,samples:[{x:e.clientX,y:e.clientY,t:performance.now()}]};
      p.el.setPointerCapture(e.pointerId);p.vx=p.vy=0;mode(p,'held');mood(p,p.i?'pout':'surprised',10);
    });
    p.el.addEventListener('pointermove',e=>track(p,e));
    p.el.addEventListener('pointerup',e=>release(p,e));
    p.el.addEventListener('pointercancel',e=>release(p,e,true));
    p.el.addEventListener('lostpointercapture',e=>{if(p.grab)release(p,e,true);});
    p.el.addEventListener('contextmenu',e=>e.preventDefault());
    p.el.addEventListener('keydown',e=>{
      if([' ','Enter','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();
      if(e.repeat||p.grab)return;
      if(e.key===' '||e.key==='Enter')react(p);
      if(e.key==='ArrowUp'){interruptSocial();p.vy=-650;p.ground=false;mode(p,'hop');mood(p,'happy');}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){interruptSocial();p.dir=e.key==='ArrowLeft'?-1:1;p.x=clamp(p.x+p.dir*24,p.w*.5,width-p.w*.5);p.decision=time+1;}
    });
  }
  addEventListener('blur',()=>pets.forEach(p=>release(p,null,true)));
  addEventListener('keydown',e=>{
    if(world.hasAttribute('inert')||panel.open)return;
    if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[1-6]$/.test(e.key))requestScene(choices[Number(e.key)-1]);
    if(e.key==='Tab')pets.forEach(p=>p.el.classList.remove('pointer-focused'));
    if(e.key==='Escape')pets.forEach(p=>release(p,null,true));
    if(e.key.toLowerCase()==='p'){paused=!paused;announcer.textContent=paused?'已暂停':'已恢复';}
    if(e.key.toLowerCase()==='r'){
      interruptSocial();pets.forEach((p,i)=>{release(p,null,true);p.x=width*(i?.64:.36);p.y=floor;p.vx=p.vy=p.rotation=0;p.ground=true;p.rest=time+.5;mode(p,'idle');mood(p,'happy');});
      announcer.textContent='两位小伙伴回到底部了。';
    }
  });

  // One complete drawing per beat keeps hands, faces and shared objects aligned.
  const scenes={
    cake:['fun',0,'草莓蛋糕，分你一半。','唔…再来一口！',[0,1,2,1,2,1,0]],
    ball:['fun',1,'接住啦！','这次换我扔！',[0,1,2,2,1,0,0,1,2,2,1,0]],
    hug:['embrace',0,'抱一下，好吗？','嗯，再抱一会儿。',[0,1,2,2,2,1,0]],
    cheek:['close',1,'靠近一点点…','这样够近了吗？',[0,1,2,2,1,2,1,0]],
    sofa:['rest',2,'坐下来歇一会儿吧。','肩膀借你，晚安。',[0,0,1,1,2,2,2,1,0]],
    game:['fun',2,'石头、剪刀、布！','哼，再来一局！',[0,0,1,1,2,2,2,0]]
  };
  const choices=Object.keys(scenes);
  for(const [kind,label,index] of [['cake','草莓蛋糕',3],['ball','接住啦',5],['hug','拥抱',11],['cheek','贴贴',2],['sofa','午睡',11],['game','猜拳',11]]){
    const sheet=scenes[kind][0],cols=sheet==='close'?3:4;
    const btn=document.createElement('button'),photo=document.createElement('i');
    photo.style.background=`url(pair-${sheet}.webp) ${index%cols*100/(cols-1)}% ${Math.floor(index/cols)*50}% / ${cols*100}% ${cols===3?100:300}% no-repeat`;
    btn.append(photo,label);btn.onclick=()=>{panel.close();paused=false;requestScene(kind)};
    document.querySelector('.moments').append(btn);
  }
  const rotation=['cake','hug','greet','ball','cheek','dance','sofa','game','chase','nuzzle'];
  const pair=document.createElement('div');
  pair.className='pair';pair.hidden=true;pair.setAttribute('aria-hidden','true');world.append(pair);
  // Distances between the two standing foot anchors, and their midpoint
  // relative to the centre of each 600 x 400 entry frame (in source pixels).
  const anchors={hug:[220,12],sofa:[214,10],cake:[178,14],ball:[219,5],cheek:[166,14],game:[205,2]};
  const sheets={};
  for(const name of ['close','embrace','rest','fun']){
    const img=sheets[name]=new Image();
    img.src='pair-'+name+'.webp';
  }
  function drawPair(){
    const s=social,scene=scenes[s?.kind],elapsed=s?time-s.start:0;
    const local=scene?elapsed-s.approach:0;
    const show=scene&&local>=0&&time<s.end-.10&&sheets[scene[0]].naturalWidth;
    pair.hidden=!show;
    world.classList.toggle('paired',!!show);
    if(!show)return;
    const [sheet,row,,,frames]=scene;
    const progress=local/(s.end-s.start-s.approach-.10);
        // The timing is deliberately asymmetric: settle slowly, rise a little faster.
    const columns=sheet==='close'?3:4;
    let line=row,col=0;
    const sample=(track,u)=>track[Math.min(track.length-1,Math.floor(u*track.length))];
    if(sheet==='embrace'||sheet==='rest'){
      const sit=sheet==='rest';
      const reach=sit?2.62:1.64, release=sit?1.84:1.32;
      const remaining=s.end-time-.10;
      const u=clamp(Math.min(local/reach,remaining/release),0,1);
      const marks=sit?[0,.052,.10,.19,.25,.30,.35,.41,.52,.64,.78,.94]:
                      [0,.08,.15,.22,.28,.35,.42,.50,.59,.71,.83,.95];
      const frame=marks.filter(at=>at<=u).length-1;
      line=Math.floor(frame/4);col=frame%4;
    }else if(sheet==='fun'){
      if(row===0)col=sample([0,0,1,2,3,3,3,2,1,1,2,3,3,3,2,1,0],progress);
      if(row===1)col=sample([0,0,0,1,2,3,3,3,2,1],(progress*3)%1);
      if(row===2)col=sample([0,0,1,0,1,0,1,2,2,2,3,3,3,3,3,2,1,0],progress);
    }else col=sample(frames,progress);

    const h=pets[0].h;
    const offset=anchors[s.kind][1]*h/400*(s.flip?-1:1);
    const x=clamp((pets[0].x+pets[1].x)/2-offset,h*.75,width-h*.75);
    const breathe=reduced?1:1+.005*Math.sin(local*4)*Math.sin(Math.PI*progress);
    const sway=!reduced&&sheet==='embrace'?1.9*Math.sin(local*3.6)*Math.sin(Math.PI*progress):0;
    const settle=!reduced&&sheet==='rest'?Math.max(0,local-.88):0;
    const spring=1-.033*Math.sin(settle*12)*Math.exp(-settle*4);
    pair.style.cssText=`width:${h*1.5}px;height:${h}px;left:${x-h*.75}px;top:${floor-h}px;background-image:url(pair-${sheet}.webp);background-size:${columns*100}% ${columns===3?100:300}%;background-position:${col*100/(columns-1)}% ${line*50}%;transform:rotate(${sway}deg) scale(${s.flip?-1:1},${breathe*spring})`;
    if(!s.replied&&progress>.44){
      s.replied=true;say(pets[1],scene[3],2);
      if(!reduced)particle(x,floor-h*.85,'#d18da8',['close','embrace','rest'].includes(sheet)?'heart':'star',3);
    }
  }
  let manual=0,lastTap=-1;
  function requestScene(kind){
    if(paused||pets.some(p=>p.grab))return;
    interruptSocial();
    for(const p of pets){p.y=floor;p.ground=true;p.vy=p.rotation=p.squash=0;}
    startSocial(kind);
  }
  world.addEventListener('pointerup',e=>{
    if(e.target!==world||e.button!==0)return;
    if(lastTap>=0&&e.timeStamp-lastTap<380){requestScene(choices[manual++%choices.length]);lastTap=-1;}
    else lastTap=e.timeStamp;
  });
  function startSocial(kind=rotation[socialCount++%rotation.length]){
    const scene=scenes[kind];
    if(scene)discover(kind);
    const gap=Math.abs(pets[0].x-pets[1].x);
    const approach=clamp(.55+Math.abs(gap-pets[0].w)/(pets[0].w*2.6),.65,3.4);
    const duration=scene?approach+(kind==='sofa'?7:kind==='ball'?4.2:5):kind==='chase'?5:3.4;
    social={kind,start:time,end:time+duration,origins:pets.map(p=>p.x),mid:(pets[0].x+pets[1].x)/2,approach,flip:pets[0].x>pets[1].x};
    nextSocial=time+duration+7;
    if(scene){pets.forEach(p=>{p.talkEnd=0;p.el.classList.remove('talking');});say(pets[0],scene[2],approach+1.5);announcer.textContent=scene[2];}
    pets.forEach(p=>{p.vx=0;p.rest=time+3.4;mode(p,'social');});
    if(kind==='greet'){say(pets[0],'找到你啦！');say(pets[1],'我一直都在。');mood(pets[0],'happy',4);mood(pets[1],'shy',4);}
    if(kind==='nuzzle'){say(pets[0],'靠近一点点…');say(pets[1],'嗯，别走远。');pets.forEach(p=>mood(p,'shy',4));}
    if(kind==='dance'){say(pets[0],'一起转个圈吧！');say(pets[1],'只陪你这一次。');pets.forEach(p=>mood(p,'happy',4));}
    if(kind==='chase'){say(pets[0],'来追希儿呀～');say(pets[1],'抓到就不许跑了。');mood(pets[0],'happy',5);mood(pets[1],'smug',5);}
    particle(social.mid,floor-pets[0].h*.85,'#bb93cb',kind==='dance'?'butterfly':'heart',6);
  }
  function socialTick(dt){
    if(!social)return;
    if(time>=social.end){social=null;pets.forEach(p=>{p.rest=time+.3;p.decision=time+rand(1.2,2.5);p.dir=p.x<pets[1-p.i].x?-1:1;p.vx=p.dir*32;mode(p,'walk');});return;}
    const s=social,t=time-s.start,a=pets[0],b=pets[1];
    if(s.kind==='chase'){
      const lead=a.x<b.x?-1:1;a.dir=lead;b.dir=Math.sign(a.x-b.x)||1;
      if(a.x<a.w*.6)a.dir=1;if(a.x>width-a.w*.6)a.dir=-1;
      a.vx=a.dir*85;b.vx=b.dir*69;a.rest=b.rest=time+1;
    }else{
      const distance=scenes[s.kind]?a.h*anchors[s.kind][0]/400:a.w*(s.kind==='nuzzle'?.52:.73);
      const left=s.flip?b:a,right=left===a?b:a;
      const edge=scenes[s.kind]?Math.min(width*.5,a.h*.83):distance/2+a.w*.5;
      const mid=clamp(s.mid,edge,width-edge);
      if(scenes[s.kind]){
        // Short acceleration, steady walk and a final deceleration before contact.
        const u=clamp(t/(s.approach-.105),0,1);
        const k=u<.2?3.125*u*u:u>.8?1-3.125*(1-u)**2:(u-.1)/.8;
        for(const p of pets){
          const target=mid+(p===left?-1:1)*distance/2;
          p.x=clamp(s.origins[p.i]*(1-k)+target*k,p.w/2+2,width-p.w/2-2);
        }
      }else{
        left.x+=(mid-distance/2-left.x)*Math.min(1,dt*5);
        right.x+=(mid+distance/2-right.x)*Math.min(1,dt*5);
      }
      left.dir=1;right.dir=-1;a.vx=b.vx=0;
      if(s.kind==='dance'&&!reduced){for(const p of pets)if(p.ground&&Math.sin(t*5+p.i*.5)>.93){p.vy=-195;p.ground=false;}}
    }
  }
  function think(p){
    if(time<p.decision||time<p.rest||!p.ground||p.grab||social)return;
    p.decision=time+rand(3,6);
    if(reduced||!prefs.auto){p.vx=0;mode(p,'idle');return;}
    const r=time<3?.2:Math.random();
    if(r<.67){
      const other=pets[1-p.i];p.dir=time<3||Math.random()<.45&&time>nextSocial?Math.sign(other.x-p.x)||1:(Math.random()<.5?-1:1);
      p.vx=p.dir*rand(25,48);mode(p,'walk');mood(p,choose(['neutral','happy','curious']),1.5);
    }else if(r<.85){p.vx=0;mode(p,'idle');mood(p,'curious',3);if(Math.random()<.35)say(p,p.i?'在看什么？':'这里好安静呀。');}
    else{p.vx=0;mode(p,'sleep');mood(p,'sleepy',4);p.decision=time+4;particle(p.x+15,p.y-p.h*.9,p.c.accent,'sleep',1);}
  }
  function tick(dt){
    time+=dt;
    socialTick(dt);
    for(const p of pets){
      if(p.talkEnd<time)p.el.classList.remove('talking');
      if(p.faceEnd<time&&p.face!=='neutral'&&!p.grab)mood(p,'neutral',99);
      if(time>p.blinkAt){p.blinkEnd=time+.13;p.blinkAt=time+rand(2.3,5.5);}
      if(p.grab)continue;
      think(p);
      if(p.ground)p.vy=0;
      if(!p.ground){p.vy+=CONFIG.gravity*dt;p.vx*=Math.exp(-.23*dt);}
      else if(p.mode==='fall'||time<p.rest&&!social)p.vx*=Math.exp(-8*dt);
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      const lo=p.w*.5+2,hi=width-p.w*.5-2;
      if(p.x<lo||p.x>hi){p.x=clamp(p.x,lo,hi);p.vx=-p.vx*(p.ground?1:CONFIG.wallBounce);p.dir=p.x<=lo?1:-1;if(!p.ground)mood(p,'surprised',.5);}
      if(p.y<p.h+2){p.y=p.h+2;p.vy=Math.abs(p.vy)*.4;}
      if(p.y>=floor){
        p.y=floor;
        if(!p.ground){const impact=p.vy;p.squash=Math.min(.18,impact/6500);
          if(impact>430){p.vy=-impact*CONFIG.bounce;p.ground=false;mode(p,'fall');mood(p,impact>1150?'dizzy':'surprised',impact>1150?2:.7);if(impact>850)particle(p.x,floor-8,p.c.accent,'star',4);}
          else{p.vy=0;p.ground=true;p.rest=time+.6;p.decision=Math.max(p.decision,time+1);mode(p,social?'social':'idle');}
        }
      }
      if(p.ground&&p.mode==='idle')p.vx*=Math.exp(-10*dt);
      p.rotation+=(0-p.rotation)*Math.min(1,dt*6);p.squash*=Math.exp(-9*dt);
      if(Math.abs(p.vx)>10)p.dir=Math.sign(p.vx);
    }
    const a=pets[0],b=pets[1],dx=b.x-a.x,dy=(b.y-b.h*.45)-(a.y-a.h*.45);
    if(!a.grab&&!b.grab&&!social){
      if(prefs.auto&&!reduced&&a.ground&&b.ground&&(Math.abs(dx)<a.w*.9||time>nextSocial+2)&&time>nextSocial)startSocial();
      else if((!a.ground||!b.ground)&&Math.hypot(dx,dy)<a.w*.55){
        const d=Math.hypot(dx,dy)||1,nx=dx/d||1,ny=dy/d,overlap=a.w*.55-d;
        a.x-=nx*overlap*.5;b.x+=nx*overlap*.5;a.y-=ny*overlap*.5;b.y+=ny*overlap*.5;
        const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(relative<0){const impulse=-relative*.65;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;mood(a,'surprised',.7);mood(b,'pout',.7);}
        for(const q of pets){if(q.vy< -15||q.y<floor-.5){q.ground=false;mode(q,'fall');}else if(q.ground){q.y=floor;q.vy=0;}}
      }
    }
    for(const p of pets)advancePose(p,dt);
    for(let i=particles.length-1;i>=0;i--){const f=particles[i];f.age+=dt;if(f.age>f.life){f.el.remove();particles.splice(i,1);continue;}f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=20*dt;}
  }
  function render(){
    drawPair();
    for(const p of pets){
      const pose=p.pose;
      if(p.drawn!==pose){
        p.figure.firstElementChild.classList.toggle('motion',pose>=9);
        p.figure.firstElementChild.style.backgroundPosition=`${pose%3*50}% ${Math.floor((pose%9)/3)*50}%`;
        p.drawn=pose;
      }
      const step=p.walking?Math.sin(4*Math.PI*p.stride):0;
      const breath=reduced||!p.ground||p.grab||(!p.walking&&scenes[social?.kind])?0:p.walking?step*.012:Math.sin(time*2+p.phase)*.005;
      const direction=p.dir*(p.i?-1:1);
      p.el.style.transform=`translate3d(${(p.x-p.w/2).toFixed(2)}px,${(p.y-p.h).toFixed(2)}px,0)`;
      p.figure.style.transform=`rotate(${p.rotation+p.tilt}deg) scale(${direction*(1+p.squash-breath*.3)},${1-p.squash+breath})`;
      const elevation=Math.max(0,floor-p.y),scale=clamp(1-elevation/650,.25,1);
      p.shadow.style.width=p.w*.53+'px';p.shadow.style.transform=`translate3d(${p.x-p.w*.265}px,${floor-3}px,0) scale(${scale},${scale})`;p.shadow.style.opacity=clamp(1-elevation/750,.15,1);
      const bubbleX=clamp(p.x,110,width-110)-p.x;p.bubble.style.marginLeft=bubbleX+'px';
      p.bubble.style.bottom=`calc(100% - 4px + ${Math.abs(p.x-pets[1-p.i].x)<110&&p.i?36:0}px)`;
    }
    for(const f of particles){const ratio=f.age/f.life;f.el.style.transform=`translate3d(${f.x}px,${f.y}px,0) rotate(${f.spin*f.age*80}deg) scale(${Math.sin(Math.min(1,ratio*3)*Math.PI/2)})`;f.el.style.opacity=Math.min(1,(1-ratio)*3);}
  }
  function frame(stamp){
    const dt=last?Math.min(.05,(stamp-last)/1000):0;last=stamp;
    if(!paused&&!document.hidden&&!panel.open){accumulator+=dt;while(accumulator>=CONFIG.step){tick(CONFIG.step);accumulator-=CONFIG.step;}}
    render();requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{last=0;accumulator=0;if(document.hidden)pets.forEach(p=>release(p,null,true));});
  // Inspection is opt-in and read-only; no debug controls or telemetry on the normal page.
  if(new URLSearchParams(location.search).has('debug'))Object.defineProperty(window,'petDebug',{value:()=>({time,paused,social:social?.kind||null,particles:particles.length,pets:pets.map(p=>({id:p.c.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,mode:p.mode,pose:p.pose,face:p.face,held:!!p.grab,w:p.w,h:p.h})),width,height,floor}),writable:false});
  // Keep the simulation clock stopped until the artwork and entrance are complete.
  const arrival=document.querySelector('#arrival');
  const loadBar=arrival.querySelector('.track');
  const retry=arrival.querySelector('button');
  const sprites=colors.flatMap(c=>['','-motion'].map(suffix=>{
    const img=new Image();
    img.src=c.id+suffix+'.webp';
    return img;
  }));
  const room=new Image();room.src='room.webp';
  const artwork=[room,...sprites,...Object.values(sheets)];
  let ready=0,shown=0;
  function progress(stamp){
    const target=retry.hidden?ready/artwork.length:Math.min(.99,ready/artwork.length);
    const delta=Math.min(60,stamp-last||16);
    last=stamp;
    shown=Math.min(target,shown+delta/(reduced?100:1120));
    const value=Math.floor(shown*100);
    loadBar.firstElementChild.style.transform='scaleX('+shown+')';
    loadBar.setAttribute('aria-valuenow',value);
    if(shown<1){
      if(retry.hidden||shown<target)requestAnimationFrame(progress);
      return;
    }
    setTimeout(()=>{
      arrival.classList.add('leaving');
      setTimeout(enter,reduced?0:750);
    },reduced?0:180);
  }
  function enter(){
    arrival.remove();
    let start;
    function drop(stamp){
      start??=stamp;
      const t=(stamp-start)/1000;
      for(const p of pets){
        const u=reduced?2:(t-p.i*.14)/.88;
        const k=clamp(u,0,1),side=p.i?-1:1;
        const edge=p.w*.52;
        const target=Math.max(edge,Math.min(width*.404,width*.5-p.w*.39));
        const inset=-edge+(target+edge)*(1-(1-k)**2);
        p.x=p.i?width-inset:inset;
        const bounce=clamp((u-1)/.34,0,1);
        p.y=-5+(floor+5)*(.14*k+.86*k*k)-p.h*.13*4*bounce*(1-bounce);
        p.rotation=side*(-13*(1-k)+Math.sin(k*Math.PI)*7);
        p.squash=u<1?0:.105*Math.exp(-bounce*5)*Math.cos(bounce*9);
        p.pose=u<1?F.air:u<1.34?F.laugh:F.idle;
        p.shadow.style.visibility=u<.35?'hidden':'';
      }
      render();
      world.style.visibility='visible';
      if(!reduced&&t<1.43){requestAnimationFrame(drop);return;}
      for(const p of pets){
        p.previousX=p.x;p.squash=0;
        if(!reduced)particle(p.x,floor-18,p.c.accent,'butterfly',5);
      }
      world.removeAttribute('inert');
      last=0;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(drop);
  }
  retry.onclick=()=>location.reload();
  const timeout=setTimeout(failed,30000);
  function failed(){
    clearTimeout(timeout);
    retry.hidden=false;
    announcer.textContent='动作图片加载未完成，请重试。';
  }
  requestAnimationFrame(progress);
  Promise.allSettled(artwork.map(async img=>{
    await img.decode();
    ready++;
  })).then(()=>{
    clearTimeout(timeout);
    if(ready<artwork.length)failed();
  });
})();


