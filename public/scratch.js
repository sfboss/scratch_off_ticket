'use strict';
const $=id=>document.getElementById(id);
const ticket=$('ticket'), art=$('art'), coin=$('coin'), statusLine=$('status'), reveal=$('reveal');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const dust=$('dust').getContext('2d'), W=1064,H=1314;
const rand=Math.random, pick=n=>Math.floor(rand()*n);
const portrait=$('portrait');
const lines=[
  [0,1,2],[3,4,5],[6,7,8], // rows
  [0,3,6],[1,4,7],[2,5,8], // columns
  [0,4,8],[2,4,6]           // diagonals
];
let cells=[],drag=null,serial=28490,won=false,flakes=[],frame=null,lastLine=null;

// Choose the three photo positions once. A fresh ticket always changes the pattern.
function deal(){
  const choices=lines.filter(line=>line!==lastLine);
  lastLine=choices[pick(choices.length)];
  return Array.from({length:9},(_,i)=>lastLine.includes(i));
}
function printSymbol({paper:p,w,h,value:isFace},win=false){
  p.save();
  const stock=p.createImageData(w,h), pixels=stock.data;
  for(let i=0;i<pixels.length;i+=4){
    const k=rand()*22-11;
    pixels[i]=253+k;pixels[i+1]=(win?202:235)+k;pixels[i+2]=(win?41:202)+k;pixels[i+3]=255;
  }
  p.putImageData(stock,0,0);
  p.translate(w/2,h/2);
  if(isFace){
    // Keep the portrait at its original aspect ratio. The rays fill the wide ticket cell.
    p.fillStyle=win?'#ffed77':'#ffd362';
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11;
      p.beginPath();p.moveTo(0,0);p.arc(0,0,w,a,a+.145);p.fill();
    }
    const width=h*portrait.naturalWidth/portrait.naturalHeight;
    p.fillStyle='#790d0a';p.fillRect(-width/2-6,-h/2,width+12,h);
    p.drawImage(portrait,-width/2,-h/2,width,h);
    for(const sign of [-1,1]){
      const x=sign*(w+width)/4;
      p.fillStyle=win?'#ae1005':'#b3180c';
      p.beginPath();
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5-Math.PI/2, r=i%2?12:27;
        p.lineTo(x+Math.cos(a)*r,Math.sin(a)*r);
      }
      p.closePath();p.fill();
    }
  }else{
    // A single bold red X on cream stock.
    p.lineCap='round';p.lineJoin='round';
    p.beginPath();p.moveTo(-62,-51);p.lineTo(62,51);p.moveTo(62,-51);p.lineTo(-62,51);
    p.strokeStyle='#89090b';p.lineWidth=49;p.stroke();
    p.translate(0,-3);
    const ink=p.createLinearGradient(0,-65,0,68);
    ink.addColorStop(0,'#ff3a26');ink.addColorStop(.55,'#ec100c');ink.addColorStop(1,'#c60908');
    p.strokeStyle=ink;p.lineWidth=40;p.stroke();
  }
  p.restore();
}
function makeTile(index,value){
  const col=index%3,row=Math.floor(index/3);
  let x=[41,379,708][col], y=[574,758,944][row], w=[315,307,313][col],h=[165,167,169][row];
  const el=document.createElement('div');
  el.className='tile';
  Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});
  const layer=name=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;c.className=name;
    el.appendChild(c);return c.getContext('2d');
  };
  const paper=layer('paperFace'),foil=layer('foil');
  foil.drawImage(art,x,y,w,h,0,0,w,h);
  foil.globalCompositeOperation='destination-out';
  // Small parallel mask tracks unique rubbed area without reading back the display.
  const cols=Math.ceil(w/6),rows=Math.ceil(h/6);
  const tile={x,y,w,h,value,el,paper,foil,cols,rows,mask:new Uint8Array(cols*rows),count:0,open:false};
  printSymbol(tile);$('spots').appendChild(el);return tile;
}
function newTicket(){
  endDrag();flakes=[];dust.clearRect(0,0,W,H);
  won=false;ticket.className='';coin.removeAttribute('style');
  $('spots').replaceChildren();$('serial').textContent='No. '+String(++serial).padStart(6,'0');
  cells=deal().map((v,i)=>makeTile(i,v));
  statusLine.className='';statusLine.firstElementChild.hidden=false;
  statusLine.firstElementChild.style.display='';
  statusLine.lastElementChild.textContent='Drag the coin to scratch';
  $('reader').textContent='New ticket. Nine covered spots.';reveal.disabled=false;
}
function check(){
  const seen=cells.filter(t=>t.open);
  if(!seen.length)return;
  $('reader').textContent=cells.map((c,i)=>(i+1)+': '+(c.open?(c.value?'face':'red X'):'covered')).join('. ');
  statusLine.firstElementChild.style.display='none';
  if(!won){
    const match=lines.find(line=>line.every(i=>cells[i].open&&cells[i].value));
    if(match){
      won=true;statusLine.className='win';
      match.forEach(i=>{
        const t=cells[i];
        printSymbol(t,true);t.el.classList.add('winner');
        scatter(t.x+t.w/2,t.y+40,55,true);
      });
    }
  }
  const count=seen.filter(t=>t.value).length;
  statusLine.lastElementChild.textContent=won?'Three in a row! You win!':count+' of 3 faces found';
  if(seen.length===9){endDrag();ticket.classList.add('complete');reveal.disabled=true}
}
function uncover(t){t.open=true;t.el.classList.add('open')}
reveal.onclick=()=>{cells.forEach(uncover);check()};
$('fresh').onclick=()=>{newTicket();if(!reduced.matches)ticket.animate([{opacity:.3,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:210})};
ticket.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){
    e.preventDefault();const next=cells.find(t=>!t.open);
    if(next){uncover(next);check()}
  }
};

// Shape each stroke like the edge of a tilted coin. Frayed edges leave fine streaks.
function rub(t,x,y,r){
  const {foil:g,cols,rows,mask}=t;
  let added=0;
  for(let j=Math.max(0,Math.floor((y-r)/6));j<rows&&j*6<y+r;j++){
    const dy=(j*6+3-y)/r;
    for(let i=Math.max(0,Math.floor((x-r)/6));i<cols&&i*6<x+r;i++){
      const k=j*cols+i,dx=(i*6+3-x)/r;
      if(!mask[k]&&dx*dx+dy*dy<=1){mask[k]=1;added++}
    }
  }
  if(!added)return false;
  t.count+=added;
  if(t.count>=mask.length*.72){uncover(t);return true}
  g.beginPath();
  for(let i=0;i<38;i++){
    const a=i*Math.PI/19, extent=r*(.87+rand()*.21);
    g.lineTo(x+Math.cos(a)*extent,y+Math.sin(a)*extent);
  }
  g.closePath();g.fill();
  for(let i=0;i<8;i++){
    const a=rand()*6.283,d=r*(.98+rand()*.14);
    g.beginPath();g.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d,2+rand()*6,1+rand()*2,-.5,0,6.284);g.fill();
  }
  if(added>2)scatter(t.x+x,t.y+y,Math.min(7,Math.ceil(added/3)),false);
  return true;
}
function scatter(x,y,n,gold){
  if(reduced.matches)return;
  for(let i=0;i<n;i++){
    const size=gold?6+rand()*12:2+rand()*6;
    flakes.push({x,y,vx:(rand()-.5)*(gold?16:10),vy:-rand()*(gold?23:10),a:rand()*6,size,
      color:(gold?['#ffcb03','#fff796','#ff8029','#fffadc']:['#666974','#efefee','#adb1bc','#fdfdff'])[pick(4)],
      life:gold?90:24+rand()*22});
  }
  if(frame===null)frame=requestAnimationFrame(animateDust);
}
let prevTime=0;
function animateDust(now){
  const dt=Math.min(2,(now-prevTime)/16.67);prevTime=now;
  dust.clearRect(0,0,W,H);
  if(flakes.length>360)flakes.splice(0,flakes.length-360);
  for(const f of flakes){
    f.vy+=.52*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.a+=dt*.19;f.life-=dt;
    dust.save();dust.translate(f.x,f.y);dust.rotate(f.a);
    dust.globalAlpha=Math.max(0,Math.min(1,f.life/16));
    dust.fillStyle=f.color;dust.fillRect(0,0,f.size,f.size*.46);dust.restore();
  }
  flakes=flakes.filter(f=>f.life>0&&f.y<H);
  frame=flakes.length?requestAnimationFrame(animateDust):null;
  if(frame===null)dust.clearRect(0,0,W,H);
}

// Band-limited noise, gated only while the coin is removing material.
let audio,filter,level,enabled=true;
function startAudio(){
  if(!enabled)return;
  try{
    if(!audio){
      audio=new (window.AudioContext||window.webkitAudioContext)();
      const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(rand()*2-1)*(.25+rand()*.75);
      const source=audio.createBufferSource();source.buffer=noise;source.loop=true;
      filter=audio.createBiquadFilter();filter.type='bandpass';filter.Q.value=.72;
      level=audio.createGain();level.gain.value=0;
      source.connect(filter).connect(level).connect(audio.destination);source.start();
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{enabled=false;$('sound').disabled=true;$('sound').setAttribute('aria-pressed','false')}
}
function scrape(speed){
  if(!enabled||!level)return;
  const time=audio.currentTime,volume=level.gain;
  filter.frequency.setTargetAtTime(1150+rand()*650+speed*1550,time,.01);
  volume.cancelScheduledValues(time);
  volume.setTargetAtTime(.065+speed*.22,time,.008);volume.setTargetAtTime(0,time+.025,.022);
}
$('sound').onclick=()=>{
  enabled=!enabled;$('sound').setAttribute('aria-pressed',String(enabled));
  $('sound').title=enabled?'Mute sounds':'Enable sounds';
  if(enabled)startAudio();else if(level){level.gain.cancelScheduledValues(audio.currentTime);level.gain.value=0}
};
function point(e){
  const rect=ticket.getBoundingClientRect();
  return {x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};
}
function stroke(e){
  const {x,y}=point(e),dx=x-drag.x,dy=y-drag.y,distance=Math.hypot(dx,dy);
  const steps=Math.max(1,Math.ceil(Math.min(2000,distance)/8)),r=drag.radius;
  coin.style.left=100*x/W+'%';coin.style.top=100*y/H+'%';
  coin.style.setProperty('--tilt',(-15+Math.max(-10,Math.min(10,dx*.22)))+'deg');
  let hit=false,changed=false;
  for(let n=1;n<=steps;n++){
    const sx=drag.x+dx*n/steps,sy=drag.y+dy*n/steps;
    for(const t of cells){
      if(t.open||sx<t.x-r||sx>t.x+t.w+r||sy<t.y-r||sy>t.y+t.h+r)continue;
      hit=rub(t,sx-t.x,sy-t.y,r)||hit;
      if(t.open)changed=true;
    }
  }
  if(hit){ticket.classList.add('started');scrape(Math.min(1,distance/Math.max(8,e.timeStamp-drag.time)/4))}
  Object.assign(drag,{x,y,time:e.timeStamp});
  if(changed)check();
}
function endDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  const id=drag.id;drag=null;
  ticket.classList.remove('drag');coin.removeAttribute('style');
  if(ticket.hasPointerCapture(id))ticket.releasePointerCapture(id);
}
ticket.onpointerdown=e=>{
  if(drag||!cells.length||e.button!==0||ticket.classList.contains('complete'))return;
  e.preventDefault();startAudio();
  drag={...point(e),id:e.pointerId,time:e.timeStamp,radius:e.pointerType==='touch'?51:41};
  ticket.setPointerCapture(e.pointerId);ticket.classList.add('drag');stroke(e);
};
ticket.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const events=e.getCoalescedEvents?.();
  if(events?.length){for(const ev of events){if(drag)stroke(ev)}}else stroke(e);
};
ticket.onpointerup=ticket.onpointercancel=ticket.onlostpointercapture=endDrag;
window.addEventListener('blur',()=>endDrag());
ticket.oncontextmenu=e=>e.preventDefault();
reveal.disabled=$('fresh').disabled=true;
function ready(){
  // Reserve a blank coin rest at the end of the paper stub.
  const stub=$("stub").getContext("2d");
  stub.drawImage(art,29,1156,353,118,0,0,260,118);
  stub.drawImage(art,382,1156,314,118,260,0,291,118);
  stub.drawImage(art,696,1156,339,118,551,0,284,118);
  stub.drawImage(art,385,1156,171,118,835,0,171,118);
  newTicket();$('fresh').disabled=false}
function loaded(img){
  if(img.complete)return img.naturalWidth?Promise.resolve():Promise.reject();
  return new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject});
}
Promise.all([loaded(art),loaded(portrait)]).then(ready).catch(()=>{
  statusLine.lastElementChild.textContent='Reload to load ticket artwork';
});
