const push=require('web-push');
const crypto=require('node:crypto');
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(process.env.VERCEL_ENV!=='preview')return res.status(404).end();
const pub=process.env.MF_VAPID_PUBLIC_KEY,priv=process.env.MF_VAPID_PRIVATE_KEY,secret=process.env.MF_PUSH_TEST_CODE,subject=process.env.MF_VAPID_SUBJECT;
if(!pub||!priv||!secret||!subject)return res.status(503).json({error:'Preview push settings not configured'});
if(req.method==='GET')return res.status(200).json({publicKey:pub});
if(req.method!=='POST')return res.status(405).end();
let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch{return res.status(400).end()}}
const a=Buffer.from(String(b?.code||'')),s=Buffer.from(secret);if(a.length!==s.length||!crypto.timingSafeEqual(a,s))return res.status(403).json({error:'Invalid test code'});
const sub=b?.subscription;let u;try{u=new URL(sub.endpoint)}catch{return res.status(400).json({error:'Invalid subscription'})}
if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!u.hostname.endsWith('.push.apple.com')||u.href.length>4096)return res.status(400).json({error:'Only Apple push endpoints are allowed for this test'});
if(!/^[A-Za-z0-9_-]{87}$/.test(sub.keys?.p256dh||'')||!/^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth||''))return res.status(400).json({error:'Invalid subscription keys'});
try{push.setVapidDetails(subject,pub,priv);await new Promise(r=>setTimeout(r,12000));await push.sendNotification({endpoint:u.href,keys:{p256dh:sub.keys.p256dh,auth:sub.keys.auth}},JSON.stringify({id:crypto.randomUUID(),test:true}),{TTL:120,urgency:'high',timeout:8000});return res.status(200).json({ok:true})}catch(e){return res.status(502).json({error:'Push delivery request failed',providerStatus:e.statusCode||null})}
};