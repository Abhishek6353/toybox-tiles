/* Toybox Tiles browser demo. Game progress and sound preference stay in this browser. */
(() => {
"use strict";
const LEVELS = [
  ["Tap an arrow with a clear path.","302010 121314 34242322","004 104 204 304 404"],
  ["Clear the piece in the way first.","112122 243433 324241 403020","004 104 204 304 404"],
  ["Tap Hint if you’re not sure where to start.","010212 313233 30404142 453525 23243444","005 105 205 305 405"],
  ["Look for more than one way out.","53525141 01112122 20303132 25353424 332313 041415","005 105 205 305 405 505"],
  ["One piece can block two arrows.","11010212 23223231 26364645 3040415152 424353 555444 33342414","015 106 206 306 406 515"],
].map(([note, pieces, spans]) => {
  const pegs = spans.split(" ").flatMap(([r,a,b]) => Array.from({length:+b-+a+1}, (_,i) => [+r,+a+i]));
  return { note, pegs, rows:Math.max(...pegs.map(p=>p[0]))+1, cols:Math.max(...pegs.map(p=>p[1]))+1,
    paths:pieces.split(" ").map(str=>str.match(/../g).map(pair=>[+pair[0],+pair[1]])) };
});
const STORES = [
  {name:"App Store", platform:"iPhone", url:null},
  {name:"Google Play", platform:"Android", url:null},
];
// Set URLs above only after the public listing is verified. No draft/TestFlight links.
const DIRS={"-1,0":"up","1,0":"down","0,-1":"left","0,1":"right"};
const colors=[
  ["#d1a0f4","#9c59c7","#683492","Purple"],
  ["#58d7bc","#20a58e","#077269","Teal"],
  ["#ffb88d","#ef795d","#a84738","Orange"],
  ["#a8c4ff","#6788d9","#445a9e","Blue"],
  ["#ffdb72","#db9342","#925624","Gold"],
  ["#ffa9c3","#d86392","#98486f","Pink"],
  ["#bbdb83","#7ba657","#436545","Green"],
];
const KEY="toybox-tiles.web-demo.v1", SIZE=44, PAD=34;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const $=id=>document.getElementById(id);
const svg=$("board"), message=$("status"), result=$("result");
const gfx="http://www.w3.org/2000/svg";
const metric=(name,level)=>window.ToyboxWebCounts?.record(name,level);
let beganDemo=false,beganLevel=false;
let state=read(), motions=new Map(), hintId=null, flashId=null, blockId=null, nextFrame=null;
// The same four unmodified WAVs ship in the mobile app.
const cueFiles={slide:"02-Arrow-Clear-Slide.wav",block:"03-Blocked-Soft-Knock.wav",hint:"04-Hint-Two-Notes.wav",win:"05-Level-Clear-Chime.wav"};
const AudioEngine=window.AudioContext||window.webkitAudioContext;
const OfflineEngine=window.OfflineAudioContext||window.webkitOfflineAudioContext;
const soundButton=$("sound"), SOUND_KEY=KEY+".muted";
let muted=false, ac, decoder, audioReady, lastSlide=-Infinity, soundEpoch=0;
const cueData=new Map(), cueBuffers=new Map(), playing=new Set();
try{muted=localStorage.getItem(SOUND_KEY)==="1";}catch{}
function showSound(){
  if(!soundButton)return;
  soundButton.hidden=!AudioEngine;
  soundButton.setAttribute("aria-pressed",String(!muted));
  soundButton.textContent=muted?"Sound off":"Sound on";
}
function prepareSound(){
  if(!soundButton||!AudioEngine||muted||cueData.size)return;
  try{if(OfflineEngine)decoder=new OfflineEngine(1,1,44100);}catch{}
  for(const [cue,file] of Object.entries(cueFiles)){
    const data=fetch("./audio/"+file).then(r=>{
      if(!r.ok)throw new Error("Audio not available");
      return r.arrayBuffer();
    }).catch(()=>null);
    cueData.set(cue,data);
    if(decoder)decodeCue(cue,decoder);
  }
}
function decodeCue(cue,engine){
  if(!cueBuffers.has(cue)){
    const decoded=cueData.get(cue)?.then(bytes=>bytes?engine.decodeAudioData(bytes):null).catch(()=>null);
    cueBuffers.set(cue,decoded);
  }
  return cueBuffers.get(cue);
}
function unlockSound(){
  if(!soundButton||muted||!AudioEngine)return;
  prepareSound();
  try{
    ac ||= new AudioEngine();
    if(ac.state!=="running")audioReady=ac.resume().catch(()=>{});
  }catch{}
}
async function playCue(cue){
  if(muted||!ac||document.hidden)return;
  const now=performance.now(), epoch=soundEpoch;
  if(cue==="slide"){if(now-lastSlide<48)return;lastSlide=now;}
  try{
    const [buffer]=await Promise.all([decodeCue(cue,ac),audioReady]);
    if(!buffer||epoch!==soundEpoch||muted||document.hidden||performance.now()-now>350)return;
    if(ac.state!=="running")return;
    const node=ac.createBufferSource();
    node.buffer=buffer;node.connect(ac.destination);
    node.onended=()=>{playing.delete(node);node.disconnect();};
    playing.add(node);node.start();
  }catch{}
}
if(soundButton)soundButton.onclick=()=>{
  muted=!muted;soundEpoch++;lastSlide=-Infinity;
  metric(muted?"sound_off":"sound_on");
  if(muted){for(const node of playing){try{node.stop();}catch{}}}
  else unlockSound();
  try{localStorage.setItem(SOUND_KEY,muted?"1":"0");}catch{}
  showSound();
};
showSound();
prepareSound();
document.getElementById("hint").onclick=hint;
document.getElementById("restart").onclick=restart;
function read(){
  try {
    const s=JSON.parse(localStorage.getItem(KEY));
    if(s && Number.isInteger(s.n)&&s.n>=0&&s.n<LEVELS.length&&Array.isArray(s.live)&&s.live.every(x=>Number.isInteger(x)&&x>=0&&x<LEVELS[s.n].paths.length)&&new Set(s.live).size===s.live.length)
      return {n:s.n,live:new Set(s.live)};
  } catch {}
  return create(0);
}
function create(n){return {n,live:new Set(LEVELS[n].paths.map((_,i)=>i))}}
function save(){try{localStorage.setItem(KEY,JSON.stringify({n:state.n,live:[...state.live]}))}catch{}}
function element(name,attrs,parent){
  const node=document.createElementNS(gfx,name);
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  parent?.append(node);return node;
}
function html(name,cls,text,parent){
  const node=document.createElement(name); if(cls) node.className=cls;
  if(text) node.textContent=text; parent.append(node);return node;
}
function dir(path){const [y,x]=path.at(-1),[ry,rx]=path.at(-2);return [y-ry,x-rx]}
function blocker(i){
  const level=LEVELS[state.n], p=level.paths[i], [dy,dx]=dir(p), [r,c]=p.at(-1);
  const cells=new Map();
  for(const id of state.live) if(id!==i) for(const pos of level.paths[id]) cells.set(pos.join(","),id);
  for(let y=r+dy,x=c+dx;y>=0&&x>=0&&y<level.rows&&x<level.cols;y+=dy,x+=dx){
    if(cells.has(y+","+x))return cells.get(y+","+x);
  }
  return null;
}
function display(n){message.textContent=n}
function clearAnimation(){
  pendingFocus=null; motions.clear(); hintId=null; flashId=null; blockId=null;
  if(nextFrame!==null){cancelAnimationFrame(nextFrame);nextFrame=null}
}
function intro(focus=false){
  beganLevel=false;
  clearAnimation(); result.hidden=true; result.replaceChildren();
  const lv=LEVELS[state.n];
  $("level-title").textContent="Level "+(state.n+1);
  $("progress").replaceChildren();
  for(let i=0;i<LEVELS.length;i++){
    const done=i<state.n||(i===state.n&&state.live.size===0);
    const node=html("span",done?"done":i===state.n?"active":"",done?"✓":String(i+1),$("progress"));
    node.setAttribute("aria-label","Level "+(i+1)+(done?", cleared":i===state.n?", current":""));
    if(i===state.n)node.setAttribute("aria-current","step");
  }
  display(lv.note);
  $("hint").disabled=false; $("restart").disabled=false;
  render();
  if(!state.live.size) win(false);
  else if(focus)$("level-title").focus({preventScroll:true});
}
function restart(){
  metric("restart",state.n+1);
  if(result.dataset.finished==="true"&&!result.hidden) state=create(0);else state=create(state.n);
  save();intro(true);
}
function hint(){
  const next=[...state.live].find(i=>blocker(i)===null);
  if(next===undefined)return;
  metric("hint",state.n+1);
  unlockSound();playCue("hint");
  hintId=next; blockId=null;
  display(colors[next%colors.length][3]+" arrow has a clear lane.");
  svg.querySelectorAll(".arrow").forEach(g=>g.classList.toggle("hinted",Number(g.dataset.piece)===next));
}
function move(i){
  if(!state.live.has(i)||motions.has(i))return;
  const wasFocused=document.activeElement?.dataset?.piece===String(i);
  const hit=blocker(i);
  if(!beganDemo){beganDemo=true;metric("demo_start");}
  if(!beganLevel){beganLevel=true;metric("level_start",state.n+1);}
  metric(hit===null?"arrow_clear":"arrow_blocked",state.n+1);
  unlockSound();playCue(hit===null?"slide":"block");
  hintId=null;flashId=i;blockId=hit;
  if(hit===null){
    state.live.delete(i); save();
    display(state.live.size?state.live.size+" arrow"+(state.live.size===1?"":"s")+" left.":"Board cleared!");
  }else display("Blocked by the "+colors[hit%colors.length][3].toLowerCase()+" arrow.");
  if(reduced.matches){
    render();
    if(!state.live.size)win(true);
  }else{
    motions.set(i,{start:performance.now(),hit});
    if(nextFrame===null)nextFrame=requestAnimationFrame(tick);
  }
  if(wasFocused&&state.live.size&&hit===null){
    const focusNext=()=>svg.querySelector(".arrow")?.focus({preventScroll:true});
    if(reduced.matches)focusNext();else pendingFocus=focusNext;
  }
}
let pendingFocus=null;
function tick(now){
  nextFrame=null;
  for(const [i,m] of motions) if(now-m.start>=(m.hit===null?490:250)) motions.delete(i);
  render(now);
  if(motions.size)nextFrame=requestAnimationFrame(tick);
  else if(!state.live.size)win(true);
  else if(pendingFocus){pendingFocus();pendingFocus=null;}
}
function coords([r,c]){return [PAD+c*SIZE,PAD+r*SIZE]}
function trajectory(points, distance, dy,dx){
  if(distance<0)distance=0;
  const last=(points.length-1)*SIZE;
  function at(t){
    if(t>=last)return [points.at(-1)[0]+dx*(t-last),points.at(-1)[1]+dy*(t-last)];
    const k=Math.floor(t/SIZE),f=t/SIZE-k;
    return points[k].map((v,i)=>v+(points[k+1][i]-v)*f);
  }
  const end=last+distance;
  const out=[at(distance)];
  for(let j=Math.floor(distance/SIZE)+1;j<points.length;j++) {
    if(j>points.length-1||j*SIZE>=end)break;
    out.push(at(j*SIZE));
  }
  out.push(at(end));
  return out;
}
function pathString(pts){
  const code=(list)=>list.map(x=>x.toFixed(2)).join(" ");
  let d="M "+code(pts[0]);
  for(let i=1;i<pts.length-1;i++){
    const a=pts[i-1],b=pts[i],c=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.hypot(c[0]-b[0],c[1]-b[1]);
    if(l<.2||m<.2)continue;
    const r=Math.min(7,l*.4,m*.4);
    d+=" L "+code(b.map((x,k)=>x+(a[k]-x)*r/l))+" Q "+code(b)+" "+code(b.map((x,k)=>x+(c[k]-x)*r/m));
  }
  return d+" L "+code(pts.at(-1));
}
function render(now=performance.now()){
  const lv=LEVELS[state.n], width=(lv.cols-1)*SIZE+2*PAD,height=(lv.rows-1)*SIZE+2*PAD;
  const focus=document.activeElement?.dataset?.piece;
  const restoreFocus=focus!==undefined&&svg.contains(document.activeElement);
  svg.replaceChildren(); svg.setAttribute("viewBox","0 0 "+width+" "+height);
  const defs=element("defs",{},svg);
  colors.forEach(([light,dark],i)=>{
    const g=element("linearGradient",{id:"paint-"+i,x1:0,x2:1,y1:0,y2:1},defs);
    element("stop",{offset:"0","stop-color":light},g);element("stop",{offset:"1","stop-color":dark},g);
  });
  for(const q of lv.pegs){const [cx,cy]=coords(q);element("circle",{cx,cy,r:2.65,class:"peg"},svg);}
  const automatic=state.n===0&&!motions.size&&flashId===null&&hintId===null?[...state.live].find(i=>blocker(i)===null):null;
  const visible=new Set([...state.live,...motions.keys()]);
  for(const i of visible){
    const p=lv.paths[i], [dy,dx]=dir(p), m=motions.get(i);
    let span=0, opacity=1;
    if(m){
      const t=Math.max(0,Math.min(1,(now-m.start)/(m.hit===null?490:250)));
      if(m.hit===null){span=(Math.max(width,height)*.76+SIZE)*(t*t*.63+t*.37);opacity=t>.83?1-(t-.83)/.17:1;}
      else span=9*Math.sin(Math.PI*t);
    }
    const pts=trajectory(p.map(coords),span,dy,dx), tip=pts.at(-1);
    const [x,y]=tip, ends=pts.slice(), w=11;
    ends[ends.length-1]=[x-dx*8,y-dy*8];
    const body=pathString(ends), color=i%colors.length, face="url(#paint-"+color+")";
    const tag=(back,side)=>[x-dx*back-dy*side,y-dy*back+dx*side].map(x=>x.toFixed(2)).join(",");
    const triangle=[tag(-6,0),tag(11,w),tag(11,-w)].join(" ");
    const classes=["arrow",hintId===i||automatic===i?"hinted":"",blockId===i?"blocker":""].join(" ");
    const g=element("g",{class:classes,opacity,"data-piece":i},svg);
    if(state.live.has(i)&&!motions.has(i)){
      g.setAttribute("role","button");g.setAttribute("tabindex","0");
      g.setAttribute("aria-label",colors[color][3]+" arrow "+(i+1)+", points "+DIRS[dy+","+dx]);
      g.addEventListener("click",()=>move(i));
      g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();move(i);}});
    }else{g.setAttribute("aria-hidden","true");g.style.pointerEvents="none";}
    const stroke=(attrs,group=g)=>element("path",{d:body,"stroke-linecap":"round","stroke-linejoin":"round",fill:"none",...attrs},group);
    stroke({stroke:"transparent","stroke-width":35});
    element("polygon",{points:triangle,fill:"transparent",stroke:"transparent","stroke-width":12},g);
    const outline={class:"highlight",stroke:"#6b419d","stroke-width":8,fill:"none","stroke-linejoin":"round","stroke-linecap":"round"};
    stroke({...outline,"stroke-width":23});
    element("polygon",{points:triangle,...outline},g);
    const bottom=element("g",{transform:"translate(0 3)"},g);
    stroke({stroke:colors[color][2],"stroke-width":14},bottom);
    element("polygon",{points:triangle,fill:colors[color][2],stroke:colors[color][2],"stroke-width":2,"stroke-linejoin":"round"},bottom);
    stroke({stroke:face,"stroke-width":14});
    element("polygon",{points:triangle,fill:face,stroke:face,"stroke-width":2,"stroke-linejoin":"round"},g);
    stroke({class:"cap-glint",stroke:"#fff","stroke-opacity":.43,"stroke-width":2.1,transform:"translate(-1.8 -2)"});
    if(i===focus&&restoreFocus)g.focus({preventScroll:true});
  }
}
function win(celebrate){
  if(!result.hidden)return;
  if(celebrate){
    playCue("win");
    metric("level_clear",state.n+1);
    if(state.n===LEVELS.length-1)metric("demo_complete");
  }
  pendingFocus=null;
  const last=state.n===LEVELS.length-1;
  result.className="win";result.hidden=false;result.dataset.finished=String(last);
  $("hint").disabled=true;
  $("progress").children[state.n].className="done";
  $("progress").children[state.n].textContent="✓";
  $("progress").children[state.n].setAttribute("aria-label","Level "+(state.n+1)+", cleared");
  display(last?"All five demo levels cleared.":"Level "+(state.n+1)+" cleared.");
  html("span","check","✓",result).setAttribute("aria-hidden","true");
  const title=html("h4","",last?"You cleared all five!":"Level cleared!",result);
  if(last){
    html("p","","The full game is free and has more puzzles to untangle.",result);
    const stores=html("div","store-row","",result);
    for(const store of STORES){
      const chip=html("span","store-chip","",stores);
      if(store.url){const link=html("a","",store.name,chip);link.href=store.url;link.addEventListener("click",()=>metric(store.platform==="iPhone"?"app_store":"play_store"));}
      else chip.textContent=store.name+" · Coming soon";
    }
  }else html("p","","One clever move at a time.",result);
  const next=html("button",last?"soft":"cta",last?"Replay the demo":"Play Level "+(state.n+2)+" →",result);
  next.type="button"; next.onclick=()=>{metric(last?"replay_demo":"next_level");state=create(last?0:state.n+1);save();intro(true);};
  if(celebrate)next.focus({preventScroll:true});
  if(celebrate&&!reduced.matches){
    for(let i=0;i<18;i++){
      const bit=html("i","confetti","",result), a=i/18*2*Math.PI,d=64+(i%4)*22;
      bit.setAttribute("aria-hidden","true");bit.style.setProperty("--x",Math.cos(a)*d+"px");
      bit.style.setProperty("--y",Math.sin(a)*d+"px");bit.style.setProperty("--r",(i*39)+"deg");
      bit.style.setProperty("--c",colors[i%colors.length][1]);
      bit.addEventListener("animationend",()=>bit.remove(),{once:true});
    }
  }
}
intro();
})();
