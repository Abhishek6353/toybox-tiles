"use strict";
const siteOrigin="https://abhishek6353.github.io";
const perLevel=new Set(["level_start","level_clear","hint","restart","arrow_clear","arrow_blocked"]);
const totals=new Set(["page_view","play_cta","nav_demo","how_it_works","support","privacy","brand_home",
  "faq_open","demo_start","demo_complete","next_level","replay_demo","sound_on","sound_off","app_store","play_store"]);
function sanitize(raw){
  if(!Buffer.isBuffer(raw)||raw.length<10||raw.length>2048)return null;
  let body;try{body=JSON.parse(raw.toString("utf8"));}catch{return null;}
  if(!body||Object.getPrototypeOf(body)!==Object.prototype||Object.keys(body).length!==1)return null;
  const counts=body.counts;
  if(!counts||Object.getPrototypeOf(counts)!==Object.prototype)return null;
  const entries=Object.entries(counts);
  if(!entries.length||entries.length>46)return null;
  let quantity=0;
  for(const [key,n] of entries){
    const m=/^([a-z_]+)_l[1-5]$/.exec(key);
    if(!(totals.has(key)||(m&&perLevel.has(m[1])))||!Number.isInteger(n)||n<1||n>32)return null;
    quantity+=n;if(quantity>64)return null;
  }
  return entries;
}
function handler(store, now=()=>new Date()){
  let closedDay="";
  return async (req,res)=>{
    res.set("Cache-Control","no-store");
    if(req.get("Origin")!==siteOrigin){res.status(403).end();return;}
    res.set("Access-Control-Allow-Origin",siteOrigin);
    res.set("Vary","Origin");
    if(req.method!=="POST"){res.status(405).end();return;}
    if(!req.is("text/plain")){res.status(415).end();return;}
    if(req.get("Sec-GPC")==="1"||req.get("DNT")==="1"){res.status(204).end();return;}
    const entries=sanitize(req.rawBody);
    if(!entries){res.status(400).end();return;}
    const day=now().toISOString().slice(0,10);
    if(closedDay===day){res.status(204).end();return;}
    try {
      if(!await store(day,entries))closedDay=day;
      res.status(204).end();
    } catch {res.status(503).end();}
  };
}
module.exports={sanitize,handler,siteOrigin};
