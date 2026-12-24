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
      panel.classList.toggle('empty',section.id!=='settings');
      panel.setAttribute('aria-label',button.getAttribute('aria-label')||button.textContent);
      panel.showModal();panel.scrollTop=0;
    };
  }
  panel.querySelector('.dismiss').onclick=()=>panel.close();
  panel.onclick=e=>{
    const r=panel.getBoundingClientRect();
    if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close();
  };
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
    const travel=Math.hypot(p.x-(p.previousX??p.x),p.y-(p.previousY??p.y));p.previousY=p.y;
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
      if(p.stair)p.stride=p.stair.phase;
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
    }else if(p.job){
      const t=time-p.job.start,beat=Math.sin(t*5);
      pose=p.job.kind==='sleep'?F.closed:p.job.kind==='wake'?F.shy:
        beat>.5?F.reach:beat<-.5?F.low:F.shortStep;
      if(['pillow','dry','arm'].includes(p.job.kind))pose=beat>0?F.raised:F.reach;
      if(p.job.kind==='read')pose=time<p.blinkEnd?F.closed:F.idle;
      if(p.job.kind==='bun')pose=F.laugh;
      tilt=p.job.kind==='sleep'?0:beat*2;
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
  let social=null;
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
    const old=width,oldH=height;
    width=world.clientWidth;height=world.clientHeight;floor=.965*height;
    for(const p of pets){
      p.w=Math.min(196,width*.131,height*.197)*prefs.zoom/100;p.h=p.w*232/180;
      p.x*=width/old;p.y*=height/oldH;
      p.el.style.setProperty('--w',p.w+'px');p.el.style.setProperty('--h',p.h+'px');
      p.x=clamp(p.x,p.w*.5,width-p.w*.5);p.y=clamp(p.y,p.h+2,floor);
      if(p.grab)release(p,null,true);
    }
  }
  const pan=$('pan');
  size();pan.scrollLeft=(width-pan.clientWidth)/2;
  addEventListener('resize',size);visualViewport?.addEventListener('resize',size);

  function react(p){
    cancelPlan(p);
    interruptSocial();
    p.clicks++;p.rest=time+2.4;p.vx=0;
    const lines=p.i?['哼…才没有很开心。','别、别揉我的头！','再陪一会儿也不是不行。','我会看着你的。']:['诶嘿，谢谢你。','今天也一起玩吧。','希儿在这里哦。','摸摸头…很暖和呢。'];
    mood(p,p.i?(p.clicks%2?'pout':'shy'):(p.clicks%2?'happy':'shy'),2.6);
    say(p,lines[(p.clicks-1)%lines.length]);
    particle(p.x,p.y-p.h*.72,p.c.accent,p.i?'star':'heart',5);
    if(p.ground&&!p.stair&&!reduced){p.vy=-235;p.ground=false;mode(p,'hop');}
    announcer.textContent=p.c.name+'回应了你的点击。';
  }
  function interruptSocial(){
    meeting=null;
    for(const p of pets)cancelPlan(p);
    if(!social)return;social=null;drawPair();
    for(const p of pets){p.talkEnd=0;p.el.classList.remove('talking');}
    for(const p of pets){p.rest=time+.7;p.decision=time+1;}
  }
  function release(p,e,cancel=false){
    const g=p.grab;if(!g||e&&e.pointerId!==g.id)return;
    if(e&&!cancel)track(p,e);
    p.grab=null;
    if(p.el.hasPointerCapture(g.id))p.el.releasePointerCapture(g.id);
    if(!g.moved){mode(p,'idle');if(!cancel)react(p);return;}
    let vx=0,vy=0;
    if(!cancel){
      const now=performance.now(),samples=g.samples.filter(s=>now-s.t<=110);
      if(samples.length>1){
        const first=samples[0],latest=samples.at(-1),dt=(latest.t-first.t)/1000;
        if(dt>.008){vx=(latest.x-first.x)/dt;vy=(latest.y-first.y)/dt;}
      }
    }
    if(g.moved)p.up=p.y<height*.54;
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
    p.stair=null;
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
      if(e.key==='ArrowUp'&&!p.stair){interruptSocial();p.vy=-650;p.ground=false;mode(p,'hop');mood(p,'happy');}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){interruptSocial();p.dir=e.key==='ArrowLeft'?-1:1;if(p.stair)return;p.x=clamp(p.x+p.dir*24,p.w*.5,width-p.w*.5);p.decision=time+1;}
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
      interruptSocial();pets.forEach((p,i)=>{release(p,null,true);p.stair=null;p.up=false;p.x=width*(i?.64:.36);p.y=floor;p.vx=p.vy=p.rotation=0;p.ground=true;p.rest=time+.5;mode(p,'idle');mood(p,'happy');});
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
  const spoon=document.createElement('div');
  spoon.style.cssText='position:absolute;pointer-events:none;z-index:3';
  spoon.innerHTML='<svg viewBox="0 0 50 26" fill="#eff6ff" stroke="#543461" stroke-width="2"><path d="M3 19L31 14Q49 8 48 15Q44 24 31 18L3 23Z"/><path fill="#fff3ca" d="M30 14L32 6L45 7L46 14Z"/><circle cx="39" cy="5" r="4" fill="#f45a79"/></svg>';
  spoon.hidden=true;world.append(spoon);
  function drawPair(){
    spoon.hidden=true;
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
    if(sheet==='fun'&&row===0&&progress>.11&&progress<.89){
      const phase=(progress-.11)/.39, u=phase%1;
      const dir=phase<1?1:-1,arc=ease(Math.min(1,Math.sin(u*Math.PI)*1.12));
      spoon.hidden=false;
      spoon.style.width=h*.175+'px';
      spoon.style.opacity=Math.min(1,u*9,(1-u)*9);
      spoon.style.transform='translate('+(x+h*(dir*(-.18+.32*arc)-.0875))+'px,'+(floor-h*(.46+.13*arc))+'px) scaleX('+dir+') rotate('+(-14*arc)+'deg)';
    }
    if(!s.replied&&progress>.44){
      s.replied=true;say(pets[1],scene[3],2);
      if(!reduced)particle(x,floor-h*.85,'#d18da8',['close','embrace','rest'].includes(sheet)?'heart':'star',3);
    }
  }
  let manual=0,lastTap=-1;
  function requestScene(kind){
    if(paused||pets.some(p=>p.grab))return;
    interruptSocial();
    meet(kind);
  }
  world.addEventListener('pointerup',e=>{
    if(e.target!==world||e.button!==0||paused)return;
    clearTimeout(tapTimer);
    if(lastTap>=0&&e.timeStamp-lastTap<380){requestScene(choices[manual++%choices.length]);lastTap=-1;}
    else {lastTap=e.timeStamp;const x=e.offsetX/width,y=e.offsetY/height;
      tapTimer=setTimeout(()=>visit(x,y),385);}
  });
  function startSocial(kind){
    const scene=scenes[kind];
    if(scene)discover(kind);
    const gap=Math.abs(pets[0].x-pets[1].x);
    const approach=clamp(.55+Math.abs(gap-pets[0].w)/(pets[0].w*2.6),.65,3.4);
    const duration=scene?approach+(kind==='sofa'?7:kind==='ball'?4.2:5):kind==='chase'?5:3.4;
    social={kind,start:time,end:time+duration,origins:pets.map(p=>p.x),mid:(pets[0].x+pets[1].x)/2,approach,flip:pets[0].x>pets[1].x};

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
    if(time>=social.end){social=null;pets.forEach(p=>{p.rest=time+.3;p.decision=time+rand(1.2,2.5);p.dir=p.x<pets[1-p.i].x?-1:1;p.vx=0;mode(p,'walk');});return;}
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
  // Coordinates are fractions of the painted floor plan. A route survives resizes.
  const stations={
    sleep:[1,.15],wake:[1,.15],read:[1,.458],type:[1,.598],arm:[1,.68],
    wash:[1,.926],dry:[1,.844],pillow:[1,.126],fridge:[0,.102],
    bake:[0,.251],bun:[0,.895],tea:[0,.755],watch:[0,.665]
  };
  const props={
    read:'<path fill="#fdf2da" d="M29 54Q39 51 50 57Q61 51 71 54V73L50 77L29 73Z"/><path d="M50 57V76M30 59L50 64L70 59V74L50 79L30 74Z" fill="#6876bf"/><path stroke="white" d="M36 65L42 67M50 64V77"/>',
    tea:'<path fill="#fff" d="M57 59C71 53 68 68 56 66M39 58H59Q59 74 49 72Q39 72 39 58Z"/><ellipse cx="49" cy="58" rx="10" ry="3" fill="#e7a36b"/>',
    bake:'<path d="M30 60H70Q65 79 50 77Q35 79 30 60" fill="#addfff"/><path d="M48 65L62 46" stroke-width="4" stroke="#97543b"/><ellipse cx="50" cy="61" rx="19" ry="4" fill="#fff4c5"/>',
    bun:'<path fill="white" d="M40 55C29 32 44 34 48 53H52C56 34 70 32 60 55C79 69 59 75 61 83Q50 93 39 83C41 75 21 69 40 55Z"/><path d="M44 62V64M56 62V64M48 66H52"/><path fill="#ff779d" d="M43 71L57 78V71L43 78Z"/>',
    wash:'<path d="M45 48L75 58" stroke="#37c9ff" stroke-width="4"/><path d="M44 47L54 50" stroke="white" stroke-width="6"/><g fill="#ecffff" stroke="#79cbe8"><circle cx="37" cy="45" r="4"/><circle cx="46" cy="49" r="5"/><circle cx="59" cy="41" r="3"/></g>',
    dry:'<path fill="#fdb1d1" d="M68 34L85 29Q98 28 95 43L91 44L94 58H86L83 44L68 42Z"/><path stroke="#fff" d="M62 33L52 28M62 39H49M62 44L54 46"/>',
    fridge:'<path fill="#fff" d="M39 55L44 47H56L61 55V77H39Z"/><path fill="#87bcec" d="M39 55H61V70H39Z"/><path stroke="#fff" d="M46 62H54"/>',
    type:'<path fill="#adb9fa" d="M24 62H76L82 73H18Z"/><path stroke="#fff" stroke-dasharray="4 2" d="M27 65H73M24 69H76"/>',
    arm:'<path fill="#abc5f5" d="M57 75L60 56L77 47L84 52L77 56L67 61L66 75Z"/><circle fill="white" cx="63" cy="59" r="5"/><path d="M83 51L89 55L86 61M79 54V60L82 62" fill="none"/>',
    sleep:'<path fill="COLOR" d="M10 49Q50 42 90 49L95 94Q50 101 5 94Z"/><path stroke="#fff" d="M12 55Q50 48 88 55"/><path fill="#fff" stroke="none" d="M50 71C22 44 30 88 50 77C70 88 78 44 50 71"/>',
    pillow:'<rect x="29" y="50" width="42" height="30" rx="9" fill="#ffecf7"/><path stroke="#c788dd" d="M35 54L40 59M64 76L60 71"/>'
  };
  for(const p of pets){
    p.prop=document.createElement('div');p.prop.className='prop';p.el.append(p.prop);
    p.up=false;p.stair=null;p.job=null;p.goal=null;
  }
  let meeting=null,tapTimer,period,clockCheck=-1,round=0,planAt=1.2;
  function clock(){
    const hour=new Date().getHours();
    world.dataset.light=hour>=19||hour<6?'night':hour>=17?'dusk':hour<9?'dawn':'day';
    const now=hour>=23||hour<6?'bed':hour<9?'morning':hour<12?'work':hour<14?'lunch':hour<18?'afternoon':'evening';
    if(period!==now){period=now;round=0;planAt=time+1.2;
      if(now!=='bed')for(const p of pets)if(p.goal?.kind==='sleep')p.goal.kind='wake';
      for(const p of pets)if(p.job?.kind==='sleep')p.job.end=time+.85;
    }
  }
  clock();document.addEventListener('visibilitychange',clock);
  function cancelPlan(p){
    p.goal=p.job=null;p.prop.replaceChildren();p.figure.style.translate='';p.figure.style.scale='';
    p.vx=0;p.pace=0;p.decision=time+1;
    if(p.ground)mode(p,'idle');
    planAt=time+3;
  }
  function go(p,kind,x,up){
    const at=stations[kind];
    cancelPlan(p);
    p.goal={kind,up:up??!!at[0],x:x??(at[1]+(p.i&&['sleep','wake'].includes(kind)?.123:0))};
    p.rest=0;
  }
  function meet(kind){
    const mid={cake:.243,sofa:.831,ball:.672,hug:.678,game:.292}[kind]??.685;
    meeting=kind;
    const first=pets[0].x<pets[1].x?0:1;
    for(const p of pets)go(p,'wait',mid+(p.i===first?-1:1)*.078,false);
  }
  function visit(x,y){
    if(panel.open||paused||pets.some(p=>p.grab))return;
    interruptSocial();
    const up=y<.5;
    const p=pets.slice().sort((a,b)=>Math.hypot(a.x/width-x,a.y/height-y)-Math.hypot(b.x/width-x,b.y/height-y))[0];
    if(y>.41&&x>.335&&x<.604)go(p,'watch',p.up?.655:.31,!p.up);
    else if(up&&x<.32)go(p,'wake',x<.21?.15:.273,true);
    else go(p,up?x<.51?'read':x<.65?'type':x<.75?'arm':x<.89?'dry':'wash':x<.13?'fridge':x<.38?'bake':x<.73?'watch':x<.84?'tea':'bun');
  }
  const routines={
    morning:['wash dry','fridge bake','cake','read type','pillow pillow','hug'],
    work:['read arm','type wash','game','fridge bake','cake','pillow pillow'],
    lunch:['bake fridge','cake','tea bun','sofa','read arm','pillow pillow'],
    afternoon:['arm read','bake fridge','cake','pillow pillow','ball','type dry','cheek'],
    evening:['wash dry','tea bun','sofa','pillow pillow','bake fridge','cake','hug'],
    bed:['sleep sleep','wake wake','wash dry','sleep sleep']
  };
  function schedule(){
    if(time>clockCheck){clockCheck=time+5;clock();}
    if(social||pets.some(p=>p.grab||!p.ground))return;
    if(meeting){
      if(pets.every(p=>!p.goal&&!p.stair&&!p.up)){
        const kind=meeting;meeting=null;startSocial(kind);planAt=social.end+1.4;
      }
      return;
    }
    if(!prefs.auto||reduced||time<planAt||pets.some(p=>p.goal||p.job||p.rest>time))return;
    const list=routines[period];
    const slot=round%(list.length+(period==='bed'?0:1));
    const event=list[slot]??choose(rotation);
    round++;
    if(!event.includes(' ')){meet(event);return;}
    const tasks=event.split(' ');
    pets.forEach((p,i)=>go(p,tasks[i],tasks[i]==='pillow'&&i?.293:undefined));
  }
  function beginJob(p,kind){
    p.goal=null;p.pace=0;mode(p,'idle');
    if(kind==='wait')return;
    if(kind==='pillow'){
      const other=pets[1-p.i];
      if(other.goal?.kind==='pillow'){p.goal={kind,up:true,x:p.x/width,ready:true};if(!other.goal.ready)return;}
      if(other.goal?.ready){p.goal=other.goal=null;beginJob(other,kind);}
      p.goal=null;
    }
    const duration=kind==='sleep'?(period==='bed'?180:10):kind==='pillow'?8:rand(4.5,7);
    p.job={kind,start:time,end:time+duration,emit:0};
    p.dir=kind==='pillow'||kind==='sleep'?(p.i?-1:1):p.x>width*.8?-1:1;
    if(props[kind])p.prop.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="#513456" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">'+props[kind].replace('COLOR',p.i?'#e387aa':'#879ce2')+'</svg>';
  }
  const ease=v=>v*v*(3-2*v);
  function move(p,dt){
    if(!p.ground)return;
    if(p.job){
      const j=p.job;
      if(time>=j.end){cancelPlan(p);planAt=time+1;return;}
      if(time>=j.emit){
        j.emit=time+1.6;
        if(j.kind==='sleep')particle(p.x,p.y-p.h*.85,p.c.accent,'sleep',1);
        if(['wash','arm','bake','bun','dry'].includes(j.kind))particle(p.x+p.w*.21,p.y-p.h*.48,p.c.accent,j.kind==='bun'?'heart':'star',2);
      }
      return;
    }
    const goal=p.goal;
    if(goal?.ready||!goal&&!p.stair)return;
    const other=pets[1-p.i];
    if(p.stair){
      const s=p.stair;
      // Each half gait spans one riser. Ease vertical weight transfer, keep horizontal momentum.
      s.u=Math.min(1,s.u+dt/5.6);
      const u=s.u, v=u<.08?u*u/.1472:u>.92?1-(1-u)**2/.1472:(u-.04)/.92;
      const n=v*14,k=Math.floor(n),f=n-k;
      const lift=(k+.28*f+.72*ease(f))/14;
      const y=s.down?lift:1-lift,x=s.down?v:1-v;
      s.phase=(n/2+.12)%1;
      p.x=width*(.394+.143*x);
      p.y=height*(.47+.495*y-.004*Math.sin(Math.PI*f)**2);
      p.dir=s.down?1:-1;
      if(u===1){p.up=!s.down;p.stair=null;p.pace=0;if(!goal)mode(p,'idle');}
      return;
    }
    const cross=p.up!==goal.up,landing=p.up?.394:.537;
    const busy=cross&&other.stair;
    const target=clamp(width*(cross?landing:goal.x),p.w*.5+2,width-p.w*.5-2);
    const delta=target-p.x;
    if(busy&&Math.abs(delta)<p.w*.94){p.pace=0;return;}
    if(Math.abs(delta)<.4){
      p.x=target;
      if(cross){p.stair={down:p.up,u:0,phase:0};mode(p,'walk');}
      else beginJob(p,goal.kind);
      return;
    }
    p.dir=Math.sign(delta);mode(p,'walk');
    p.pace=Math.min((p.pace||0)+dt*width*.31,width*.094,Math.sqrt(width*.64*Math.abs(delta)));
    p.x+=p.dir*Math.min(Math.abs(delta),dt*p.pace);
  }
  function paintJob(p){
    const j=p.job;
    if(!j)return 0;
    const t=time-j.start,a=ease(clamp(Math.min(t,j.end-time)/.72,0,1));
    const kind=j.kind,wave=Math.sin(t*5);
    let x=0,y=0,r=0,lift=0;
    if(kind==='sleep'){
      p.figure.style.scale=String(1-.27*a);
      p.figure.style.translate='0 '+(-26*a)+'%';
      y=-6;r=0;
    }else if(kind==='pillow'){
      const f=(t/2+p.i*.5)%1,u=clamp((f-.23)/.6,0,1);
      x=(pets[1-p.i].x-p.x)/p.w*100*ease(u);y=-32*Math.sin(u*Math.PI);r=u*360;
      p.prop.style.opacity=String(a*(1-ease(clamp((f-.76)/.1,0,1))));
      p.prop.style.transform='translate('+x+'%,'+y+'%) rotate('+r+'deg)';
      return Math.max(0,wave)*a*p.h*.035;
    }else if(kind==='tea'||kind==='fridge'){y=-11*Math.max(0,Math.sin(t*2));r=wave*4;}
    else if(kind==='wash'){x=wave*5;}
    else if(kind==='wake'){lift=Math.max(0,wave)*p.h*.065;}
    else {y=wave*1.3;r=wave*(kind==='bake'||kind==='arm'?9:3);}
    p.prop.style.opacity=String(a);
    p.prop.style.transform='translate('+x+'%,'+(y+6*(1-a))+'%) rotate('+r+'deg) scale('+(kind==='sleep'?.76:1)+')';
    return lift*a;
  }
  function tick(dt){
    time+=dt;
    socialTick(dt);schedule();
    for(const p of pets){
      if(p.talkEnd<time)p.el.classList.remove('talking');
      if(p.faceEnd<time&&p.face!=='neutral'&&!p.grab)mood(p,'neutral',99);
      if(time>p.blinkAt){p.blinkEnd=time+.13;p.blinkAt=time+rand(2.3,5.5);}
      if(p.grab)continue;
      if(!social)move(p,dt);
      const groundY=p.stair?p.y:p.up?height*.47:floor;
      if(p.ground)p.vy=0;
      if(!p.ground){p.vy+=CONFIG.gravity*dt;p.vx*=Math.exp(-.23*dt);}
      else if(p.mode==='fall'||time<p.rest&&!social)p.vx*=Math.exp(-8*dt);
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      const lo=p.w*.5+2,hi=width-p.w*.5-2;
      if(p.x<lo||p.x>hi){p.x=clamp(p.x,lo,hi);p.vx=-p.vx*(p.ground?1:CONFIG.wallBounce);p.dir=p.x<=lo?1:-1;if(!p.ground)mood(p,'surprised',.5);}
      if(p.y<p.h+2){p.y=p.h+2;p.vy=Math.abs(p.vy)*.4;}
      if(p.y>=groundY){
        p.y=groundY;
        if(!p.ground){const impact=p.vy;p.squash=Math.min(.18,impact/6500);
          if(impact>430){p.vy=-impact*CONFIG.bounce;p.ground=false;mode(p,'fall');mood(p,impact>1150?'dizzy':'surprised',impact>1150?2:.7);if(impact>850)particle(p.x,groundY-8,p.c.accent,'star',4);}
          else{p.vy=0;p.ground=true;p.rest=time+.6;p.decision=Math.max(p.decision,time+1);mode(p,social?'social':'idle');}
        }
      }
      if(p.ground&&p.mode==='idle')p.vx*=Math.exp(-10*dt);
      p.rotation+=(0-p.rotation)*Math.min(1,dt*6);p.squash*=Math.exp(-9*dt);
      if(Math.abs(p.vx)>10)p.dir=Math.sign(p.vx);
    }
    for(const p of pets)advancePose(p,dt);
    for(let i=particles.length-1;i>=0;i--){const f=particles[i];f.age+=dt;if(f.age>f.life){f.el.remove();particles.splice(i,1);continue;}f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=20*dt;}
  }
  const fridge=document.createElement('div');
  fridge.className='fridge';world.append(fridge);
  // Allow manual panning before gently following the residents again.
  let holdUntil=0,panTouch=false;
  pan.addEventListener('pointerdown',()=>{panTouch=true;});
  for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,()=>{
    panTouch=false;holdUntil=time+4;
  });
  function follow(dt){
    if(width<=pan.clientWidth||panTouch||time<holdUntil||reduced||pets.some(p=>p.grab))return;
    const a=pets[0],b=pets[1];
    const focus=Math.abs(a.x-b.x)+a.w>pan.clientWidth?(b.stair?b.x:a.x):(a.x+b.x)/2;
    const delta=clamp(focus-pan.clientWidth/2,0,width-pan.clientWidth)-pan.scrollLeft;
    if(Math.abs(delta)>3)pan.scrollLeft+=Math.sign(delta)*Math.min(Math.abs(delta),Math.max(1,Math.min(270,Math.abs(delta)*3)*dt));
  }
  function render(){
    fridge.classList.toggle('open',pets.some(p=>p.job?.kind==='fridge'&&p.job.end-time>.7));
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
      const lift=paintJob(p);
      const direction=p.dir*(p.i?-1:1);
      p.el.style.transform=`translate3d(${(p.x-p.w/2).toFixed(2)}px,${(p.y-p.h-lift).toFixed(2)}px,0)`;
      p.figure.style.transform=`rotate(${p.rotation+p.tilt}deg) scale(${direction*(1+p.squash-breath*.3)},${1-p.squash+breath})`;
      const surface=p.stair?p.y:p.up?height*.47:floor,elevation=Math.max(0,surface-p.y),scale=clamp(1-elevation/650,.25,1);
      p.shadow.style.width=p.w*.53+'px';p.shadow.style.transform=`translate3d(${p.x-p.w*.265}px,${surface-3}px,0) scale(${scale},${scale})`;p.shadow.style.opacity=clamp(1-elevation/750,.15,1);
      const bubbleX=clamp(p.x,110,width-110)-p.x;p.bubble.style.marginLeft=bubbleX+'px';
      p.bubble.style.bottom=`calc(100% - 4px + ${Math.abs(p.x-pets[1-p.i].x)<110&&p.i?36:0}px)`;
    }
    for(const f of particles){const ratio=f.age/f.life;f.el.style.transform=`translate3d(${f.x}px,${f.y}px,0) rotate(${f.spin*f.age*80}deg) scale(${Math.sin(Math.min(1,ratio*3)*Math.PI/2)})`;f.el.style.opacity=Math.min(1,(1-ratio)*3);}
  }
  function frame(stamp){
    const dt=last?Math.min(.05,(stamp-last)/1000):0;last=stamp;
    if(!paused&&!document.hidden&&!panel.open){accumulator+=dt;while(accumulator>=CONFIG.step){tick(CONFIG.step);accumulator-=CONFIG.step;}follow(dt);}
    render();requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{last=0;accumulator=0;if(document.hidden)pets.forEach(p=>release(p,null,true));});
  // Inspection is opt-in and read-only; no debug controls or telemetry on the normal page.
  if(new URLSearchParams(location.search).has('debug'))Object.defineProperty(window,'petDebug',{value:()=>({time,paused,social:social?.kind||null,particles:particles.length,pets:pets.map(p=>({id:p.c.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,mode:p.mode,pose:p.pose,face:p.face,up:p.up,stair:p.stair?.u,job:p.job?.kind,to:p.goal?.kind,held:!!p.grab,w:p.w,h:p.h})),width,height,floor}),writable:false});
  // Keep the simulation clock stopped until the artwork and entrance are complete.
  const arrival=document.querySelector('#arrival');
  const loadBar=arrival.querySelector('.track');
  const retry=arrival.querySelector('button');
  const sprites=colors.flatMap(c=>['','-motion'].map(suffix=>{
    const img=new Image();
    img.src=c.id+suffix+'.webp';
    return img;
  }));
  const room=new Image();room.src='duplex.webp';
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
        const target=Math.max(edge,width*.5-Math.min(width*.096,pan.clientWidth*.245));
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
        p.previousX=p.x;p.squash=0;p.up=false;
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


