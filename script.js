/* Layered character artwork and browser simulation. No game assets, remote scripts or tracking.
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CONFIG = {gravity:1800,bounce:.32,wallBounce:.60,maxThrow:2100,step:1/120,maxParticles:64};
  const colors = [
    {id:'seele',name:'希儿',accent:'#7e9be8',outline:'#41415c',hair:'#252b48',tip:'#718bd0',eye:'#518bcf',dress:'#fcfbff',fold:'#d4daf2',trim:'#879eda',ribbon:'#8da9e7'},
    {id:'veliona',name:'另一个希儿',accent:'#ce738f',outline:'#433448',hair:'#282538',tip:'#925070',eye:'#c64d76',dress:'#383347',fold:'#252234',trim:'#d07b93',ribbon:'#a94e70'}
  ];

  // Paths and pivots use the original 1448 x 1086 artwork coordinates.
  function doll(c) {
    const dark=c.id==='veliona', id=c.id, x=dark?1000:470;
    const part=(name,a,b,d)=>`<g class="${name}" style="transform-origin:${a}px ${b}px"><clipPath id="${id}-${name}"><path d="${d}Z"/></clipPath><use href="#${id}-art" clip-path="url(#${id}-${name})"/></g>`;
    const [left,right]=dark?[901,1046]:[476,608];
    const mouth=dark?966:554;
    const eyes=[left,right].map((u,i)=>{
      const y=dark?(i?418:445):(i?422:440);
      return `<g transform="translate(${u} ${y})"><ellipse rx="54" ry="47" fill="#ffebe6"/><path d="M-37 4Q0 -27 37 4" fill="none" stroke="#341c38" stroke-width="10" stroke-linecap="round"/></g>`;
    });
    const face=(state,details)=>`<g class="face-state face-${state}">${details}</g>`;
    const lips=(d)=>`<g transform="translate(${mouth} ${dark?510:501})"><ellipse rx="23" ry="14" fill="#ffebe6"/><path d="${d}" fill="#ed929e" stroke="#983c58" stroke-width="4" stroke-linecap="round"/></g>`;
    const closed=eyes.join('');
    const expressions=face('happy',closed+lips('M-17 -3H17Q0 34 -17 -3'))+
      face('sleepy',closed)+face('shy',closed+lips('M-12 0Q0 10 12 0'))+
      face('pout',lips('M-14 5Q0 -9 14 5'))+face('surprised',lips('M-10 0a10 14 0 1 0 20 0a10 14 0 1 0 -20 0'))+
      face('smug',eyes[0]+lips('M-14 0Q4 12 18 -7'))+face('curious',lips('M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0'))+
      face('dizzy',[left,right].map(u=>`<path transform="translate(${u} 438)" d="M0 0q12 -12 16 0t-16 18t-25 -20t30 -30t35 39" stroke="#432643" stroke-width="9" fill="#ffeae6"/>`).join(''));
    const split=dark?991:475;
    const legs=part('leg-l',split-42,877,`M${split-110} 878h110v207h-110`)+part('leg-r',split+42,877,`M${split} 878h110v207h-110`);
    const arms=dark?
      part('arm-l',911,639,'M884 590L944 609 929 683 878 762 861 815 786 818 794 671')+
      part('arm-r',1087,640,'M1064 602L1120 590 1199 757 1201 810 1138 815 1126 755 1065 684'):
      part('arm-l',382,641,'M350 591L421 602 402 681 341 762 310 822 251 822 239 674')+
      part('arm-r',565,641,'M538 602L591 591 692 754 683 824 625 815 598 756 542 682');
    const dress=dark?'M932 548L1067 548 1064 610 1066 683 1126 755 1140 805 1180 817 1170 860 1102 887 1040 892 1000 896 958 888 900 890 813 853 808 817 859 805 877 760 928 680':
      'M405 548L550 548 543 683 600 754 627 811 658 819 635 857 562 887 516 887 475 896 427 887 378 889 302 864 285 818 312 810 342 760 402 681';
    const head=dark?'M735 0H1447V551L1281 526 1207 582 1080 584 1028 556 977 551 946 552 903 594 758 608 730 501 729 428 736 355':
      'M0 0H727L733 357 726 430 730 510 687 573 550 559 492 550 430 581 270 590 90 541 0 550';
    const ribbon=dark?part('ribbon',1242,532,'M1225 563L1279 522 1448 550V885H1247'):part('ribbon',137,490,'M0 546L144 472 192 510 130 774H0');
    return `<svg class="doll" viewBox="${x-421} 0 842 1086" aria-hidden="true">
      <defs><image id="${id}-art" width="1448" height="1086" href="twins.webp"/></defs>
      <g transform="${dark?'translate(2000 0) scale(-1 1)':''}">
      ${ribbon}${legs}
      <ellipse cx="${x}" cy="616" rx="100" ry="62" fill="#ffe4de"/><path fill="${c.dress}" d="M${x-91} 610h182l67 209h-316Z"/>
      ${part('bodice',x,700,dress)}${arms}
      <g class="head" style="transform-origin:${x}px 549px">${part('portrait',x,549,head)}
      ${expressions}<g class="blink-lids">${closed}</g></g></g></svg>`;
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
    return {i,c,el,shadow,figure:el.querySelector('.figure'),bubble:el.querySelector('.bubble'),x:width*(i?.64:.36),y:floor,vx:0,vy:0,w:140,h:181,dir:i?-1:1,ground:true,mode:'idle',face:'neutral',faceEnd:0,talkEnd:0,decision:1+i,rest:0,blinkAt:rand(1,4),blinkEnd:0,phase:rand(0,6),squash:0,rotation:0,grab:null,clicks:0};
  });
  function say(p,text,seconds=2.4){p.bubble.textContent=text;p.talkEnd=time+seconds;p.el.classList.add('talking');}
  function mood(p,face,seconds=2){p.face=face;p.faceEnd=time+seconds;p.el.dataset.face=face;}
  function mode(p,value){p.mode=value;p.el.dataset.mode=value;}
  function particle(x,y,color,type='heart',count=4){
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
    floor=height-8-(parseFloat(getComputedStyle(probe).paddingBottom)||0);probe.remove();
    for(const p of pets){
      p.w=Math.min(144,width*.28,height*.40);p.h=p.w*232/180;
      p.el.style.setProperty('--w',p.w+'px');p.el.style.setProperty('--h',p.h+'px');
      p.x=clamp(p.x,p.w*.5,width-p.w*.5);p.y=p.ground?floor:clamp(p.y+(floor-old),p.h+2,floor);
      if(p.grab)release(p,null,true);
    }
  }
  size();addEventListener('resize',size);visualViewport?.addEventListener('resize',size);

  function react(p){
    p.clicks++;p.rest=time+2.4;p.vx=0;
    const lines=p.i?['哼…才没有很开心。','别、别揉我的头！','再陪一会儿也不是不行。','我会看着你的。']:['诶嘿，谢谢你。','今天也一起玩吧。','希儿在这里哦。','摸摸头…很暖和呢。'];
    mood(p,p.i?(p.clicks%2?'pout':'shy'):(p.clicks%2?'happy':'shy'),2.6);
    say(p,lines[(p.clicks-1)%lines.length]);
    particle(p.x,p.y-p.h*.72,p.c.accent,p.i?'star':'heart',5);
    if(p.ground&&!reduced){p.vy=-235;p.ground=false;mode(p,'hop');}
    announcer.textContent=p.c.name+'回应了你的点击。';
  }
  function interruptSocial(){
    if(!social)return;social=null;nextSocial=time+8;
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
    if(e.key==='Tab')pets.forEach(p=>p.el.classList.remove('pointer-focused'));
    if(e.key==='Escape')pets.forEach(p=>release(p,null,true));
    if(e.key.toLowerCase()==='p'){paused=!paused;announcer.textContent=paused?'已暂停':'已恢复';}
    if(e.key.toLowerCase()==='r'){
      interruptSocial();pets.forEach((p,i)=>{release(p,null,true);p.x=width*(i?.64:.36);p.y=floor;p.vx=p.vy=p.rotation=0;p.ground=true;p.rest=time+.5;mode(p,'idle');mood(p,'happy');});
      announcer.textContent='两位小伙伴回到底部了。';
    }
  });

  function startSocial(){
    const kind=['greet','nuzzle','dance','chase'][socialCount++%4];
    social={kind,start:time,end:time+(kind==='chase'?5:3.4),mid:(pets[0].x+pets[1].x)/2};nextSocial=time+14;
    pets.forEach(p=>{p.vx=0;p.rest=time+3.4;mode(p,'social');});
    if(kind==='greet'){say(pets[0],'找到你啦！');say(pets[1],'我一直都在。');mood(pets[0],'happy',4);mood(pets[1],'shy',4);}
    if(kind==='nuzzle'){say(pets[0],'靠近一点点…');say(pets[1],'嗯，别走远。');pets.forEach(p=>mood(p,'shy',4));}
    if(kind==='dance'){say(pets[0],'一起转个圈吧！');say(pets[1],'只陪你这一次。');pets.forEach(p=>mood(p,'happy',4));}
    if(kind==='chase'){say(pets[0],'来追希儿呀～');say(pets[1],'抓到就不许跑了。');mood(pets[0],'happy',5);mood(pets[1],'smug',5);}
    particle(social.mid,floor-pets[0].h*.85,'#bb93cb',kind==='dance'?'butterfly':'heart',6);
  }
  function socialTick(dt){
    if(!social)return;
    if(time>=social.end){social=null;pets.forEach(p=>{p.rest=time+.3;p.decision=time+rand(1.2,2.5);p.dir=p.x<width/2?-1:1;p.vx=p.dir*32;mode(p,'walk');});return;}
    const s=social,t=time-s.start,a=pets[0],b=pets[1];
    if(s.kind==='chase'){
      const lead=a.x<b.x?-1:1;a.dir=lead;b.dir=Math.sign(a.x-b.x)||1;
      if(a.x<a.w*.6)a.dir=1;if(a.x>width-a.w*.6)a.dir=-1;
      a.vx=a.dir*85;b.vx=b.dir*69;a.rest=b.rest=time+1;
    }else{
      const distance=a.w*(s.kind==='nuzzle'?.52:.73);
      const left=a.x<=b.x?a:b,right=left===a?b:a;
      const mid=clamp(s.mid,distance/2+a.w*.5,width-distance/2-a.w*.5);
      left.x+=(mid-distance/2-left.x)*Math.min(1,dt*5);right.x+=(mid+distance/2-right.x)*Math.min(1,dt*5);
      left.dir=1;right.dir=-1;a.vx=b.vx=0;
      if(s.kind==='dance'&&!reduced){for(const p of pets)if(p.ground&&Math.sin(t*5+p.i*.5)>.93){p.vy=-195;p.ground=false;}}
    }
  }
  function think(p){
    if(time<p.decision||time<p.rest||!p.ground||p.grab||social)return;
    p.decision=time+rand(3,6);
    if(reduced){p.vx=0;mode(p,'idle');return;}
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
      p.el.classList.toggle('blink',time<p.blinkEnd);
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
      if(a.ground&&b.ground&&Math.abs(dx)<a.w*.9&&time>nextSocial)startSocial();
      else if((!a.ground||!b.ground)&&Math.hypot(dx,dy)<a.w*.55){
        const d=Math.hypot(dx,dy)||1,nx=dx/d||1,ny=dy/d,overlap=a.w*.55-d;
        a.x-=nx*overlap*.5;b.x+=nx*overlap*.5;a.y-=ny*overlap*.5;b.y+=ny*overlap*.5;
        const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(relative<0){const impulse=-relative*.65;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;mood(a,'surprised',.7);mood(b,'pout',.7);}
        for(const q of pets){if(q.vy< -15||q.y<floor-.5){q.ground=false;mode(q,'fall');}else if(q.ground){q.y=floor;q.vy=0;}}
      }
    }
    for(let i=particles.length-1;i>=0;i--){const f=particles[i];f.age+=dt;if(f.age>f.life){f.el.remove();particles.splice(i,1);continue;}f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=20*dt;}
  }
  function render(){
    for(const p of pets){
      const moving=p.ground&&Math.abs(p.vx)>9&&!p.grab;const cycle=time*(social?.kind==='chase'?14:9)+p.phase;
      const walk=moving&&!reduced?Math.sin(cycle):0;
      let ll=walk*19,lr=-ll,al=-walk*14,ar=walk*14,head=p.face==='curious'?Math.sin(time*1.4)*5:Math.sin(time*1.5+p.i)*1.6;
      let bob=moving?-Math.abs(Math.sin(cycle))*2:Math.sin(time*2+p.i)*.65,rot=p.rotation;
      if(p.grab){al=-40;ar=40;ll=Math.sin(time*12)*10;lr=-ll;head=-4;}
      else if(!p.ground){al=-53;ar=53;ll=-9;lr=12;rot+=clamp(p.vx*.025,-24,24);bob=0;}
      if(p.face==='sleepy'){head=8;al=8;ar=-8;}
      if(social&&!p.grab){
        const s=social.kind;if(s==='greet'){al=-45+Math.sin(time*9)*15;ar=10;}
        if(s==='nuzzle'){head=p.dir*9;al=-15;ar=15;}
        if(s==='dance'){al=-55;ar=55;rot=Math.sin(time*5+p.i)*9;}
      }
      if(reduced&&!p.grab){head=0;bob=0;}
      p.el.style.transform=`translate3d(${(p.x-p.w/2).toFixed(2)}px,${(p.y-p.h).toFixed(2)}px,0)`;
      p.figure.style.transform=`translateY(${bob.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${p.dir<0?-1:1},1) scale(${1+p.squash},${1-p.squash})`;
      for(const [key,v] of Object.entries({ll,lr,al:-al,ar:-ar,head,ribbon:walk*5+Math.sin(time*2.4)*2}))p.el.style.setProperty('--'+key,v.toFixed(1)+'deg');
      const elevation=Math.max(0,floor-p.y),scale=clamp(1-elevation/650,.25,1);
      p.shadow.style.width=p.w*.53+'px';p.shadow.style.transform=`translate3d(${p.x-p.w*.265}px,${floor-3}px,0) scale(${scale},${scale})`;p.shadow.style.opacity=clamp(1-elevation/750,.15,1);
      const bubbleX=clamp(p.x,110,width-110)-p.x;p.bubble.style.marginLeft=bubbleX+'px';
      p.bubble.style.bottom=`calc(100% - 4px + ${Math.abs(p.x-pets[1-p.i].x)<110&&p.i?36:0}px)`;
    }
    for(const f of particles){const ratio=f.age/f.life;f.el.style.transform=`translate3d(${f.x}px,${f.y}px,0) rotate(${f.spin*f.age*80}deg) scale(${Math.sin(Math.min(1,ratio*3)*Math.PI/2)})`;f.el.style.opacity=Math.min(1,(1-ratio)*3);}
  }
  function frame(stamp){
    const dt=last?Math.min(.05,(stamp-last)/1000):0;last=stamp;
    if(!paused&&!document.hidden){accumulator+=dt;while(accumulator>=CONFIG.step){tick(CONFIG.step);accumulator-=CONFIG.step;}}
    render();requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{last=0;accumulator=0;if(document.hidden)pets.forEach(p=>release(p,null,true));});
  // Inspection is opt-in and read-only; no debug controls or telemetry on the normal page.
  if(new URLSearchParams(location.search).has('debug'))Object.defineProperty(window,'petDebug',{value:()=>({time,paused,social:social?.kind||null,particles:particles.length,pets:pets.map(p=>({id:p.c.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,mode:p.mode,face:p.face,held:!!p.grab,w:p.w,h:p.h})),width,height,floor}),writable:false});
  render();requestAnimationFrame(frame);
})();

