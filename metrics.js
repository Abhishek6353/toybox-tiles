/* First-party event counts. No cookies, analytics local storage, or visitor identifier. */
(() => {
"use strict";
const endpoint = "https://asia-south1-toybox-tiles.cloudfunctions.net/toyboxWebCounts";
if (!/^https:\/\//.test(endpoint) || navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
const perLevel = new Set(["level_start","level_clear","hint","restart","arrow_clear","arrow_blocked"]);
const totals = new Set(["page_view","play_cta","nav_demo","how_it_works","support","privacy","brand_home",
  "faq_open","demo_start","demo_complete","next_level","replay_demo","sound_on","sound_off","app_store","play_store"]);
let pending = Object.create(null), timer = null, count = 0;
function flush() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  if (!count) return;
  const payload = JSON.stringify({counts:pending});
  pending = Object.create(null); count = 0;
  fetch(endpoint, {method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:payload,
    keepalive:true,credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store"}).catch(()=>{});
}
function record(name, level) {
  const key = perLevel.has(name) && Number.isInteger(level) && level>=1 && level<=5
    ? name+"_l"+level : totals.has(name) && level === undefined ? name : null;
  if (!key) return;
  pending[key] = (pending[key] || 0) + 1; count++;
  if (pending[key] >= 32 || count >= 64) flush();
  else if (timer === null) timer = setTimeout(flush, 10000);
}
window.ToyboxWebCounts = Object.freeze({record});
record("page_view");
document.addEventListener("click", e=>{
  const a=e.target.closest?.("a[href]");
  if(!a)return;
  const href=a.getAttribute("href");
  if(href==="#play"&&!a.classList.contains("skip")) record(a.classList.contains("cta")?"play_cta":"nav_demo");
  else if(href==="#how")record("how_it_works");
  else if(href==="support/")record("support");
  else if(href==="privacy/")record("privacy");
  else if(a.classList.contains("brand"))record("brand_home");
});
for(const faq of document.querySelectorAll("details"))faq.addEventListener("toggle",()=>{if(faq.open)record("faq_open");});
document.addEventListener("visibilitychange", ()=>{if(document.visibilityState==="hidden")flush();});
window.addEventListener("pagehide",flush);
})();
