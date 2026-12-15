"use strict";
const test=require("node:test"); const assert=require("node:assert/strict");
const {sanitize,handler,siteOrigin}=require("./collector");
const body=x=>Buffer.from(JSON.stringify(x));
test("only accepts bounded allowlisted events without extra fields",()=>{
  assert.deepEqual(sanitize(body({counts:{page_view:1,hint_l3:2}})),[["page_view",1],["hint_l3",2]]);
  for(const x of [{counts:{hint_l6:1}},{counts:{page_view:0}},{counts:{page_view:0.5}},
    {counts:{demo_start:33}},{counts:{demo_start:32,hint_l3:32,level_clear_l3:1}},
    {counts:{referrer:1}},{id:"a",counts:{page_view:1}},{counts:{}},{counts:{["__proto__"]:1}}])
    assert.equal(sanitize(body(x)),null);
  assert.equal(sanitize(Buffer.alloc(2050,65)),null);
});
function fake(method,headers,rawBody,type="text/plain"){
  const req={method,get:k=>headers[k],rawBody,is:x=>x===type};
  const res={headers:{},set(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},end(){}};
  return {req,res};
}
test("origin, method, content type, opt-out and daily limit",async()=>{
  let writes=0, full=false;const send=handler(async(day,entries)=>{
    assert.equal(day,"2026-12-15");assert.deepEqual(entries,[["page_view",1]]); writes++;return !full;
  },()=>new Date("2026-12-15T07:00:00Z"));
  const payload=body({counts:{page_view:1}});
  for(const [origin,method,gpc,type,code] of [["https://other.test","POST",null,"text/plain",403],[siteOrigin,"GET",null,"text/plain",405],
    [siteOrigin,"POST",null,"application/json",415],[siteOrigin,"POST","1","text/plain",204],[siteOrigin,"POST",null,"text/plain",204]]){
    const {req,res}=fake(method,{"Origin":origin,"Sec-GPC":gpc},payload,type);await send(req,res);assert.equal(res.code,code);
  }
  assert.equal(writes,1);
  full=true;for(let i=0;i<2;i++){const {req,res}=fake("POST",{Origin:siteOrigin},payload);await send(req,res);assert.equal(res.code,204);}
  assert.equal(writes,2);
});
