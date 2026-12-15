"use strict";
const {https}=require("firebase-functions/v2");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue}=require("firebase-admin/firestore");
const {handler}=require("./collector");
initializeApp();
const firestore=getFirestore();
const dailyBatchLimit=3000;
async function store(day,entries){
  const ref=firestore.collection("toybox_web_daily").doc(day);
  return firestore.runTransaction(async tx=>{
    const doc=await tx.get(ref);
    if((doc.data()?.batches||0)>=dailyBatchLimit)return false;
    const update={day,batches:FieldValue.increment(1)};
    for(const [key,n] of entries)update[key]=FieldValue.increment(n);
    tx.set(ref,update,{merge:true});return true;
  });
}
exports.toyboxWebCounts=https.onRequest({region:"asia-south1",invoker:"public",maxInstances:1,
  minInstances:0,cpu:"gcf_gen1",memory:"256MiB",timeoutSeconds:10},handler(store));
