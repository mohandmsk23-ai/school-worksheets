const O='https://school-worksheets.mohandmsk23.workers.dev'
const H={'Access-Control-Allow-Origin':O,'Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const t=(req.headers.get('authorization')||'').slice(7)
const a=t&&await q(`select 1 from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='system_admin'`,[t])
if(!a||!a.length)return res({error:'unauthorized'},401)
if(req.method==='POST'){const b=await req.json()
if(!b.name?.trim())return res({error:'name'},400)
await q('insert into schools(name_ar,contract_start,contract_end) values($1,$2,$3)',[b.name.trim(),b.start||null,b.end||null])}
return res(await q('select name_ar,contract_start,contract_end from schools order by created_at desc',[]))
}catch{return res({error:'failed'},400)}}}
