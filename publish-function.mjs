const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select 1 from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='system_admin'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
if(req.method==='POST'){const b=await req.json()
await q('insert into worksheet_schools(worksheet_id,school_id) values($1,$2) on conflict do nothing',[b.worksheet,b.school])}
return res(await q('select id,name_ar as name from schools order by created_at'))
}catch{return res({error:'failed'},400)}}}
