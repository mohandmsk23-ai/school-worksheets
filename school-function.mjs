const O='https://school-worksheets.mohandmsk23.workers.dev'
const A='https://ep-silent-flower-bh9a770v.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth'
const H={'Access-Control-Allow-Origin':O,'Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.school_id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='school_admin'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
if(req.method==='POST'){const b=await req.json()
if(!b.name?.trim())throw 0
if(b.action==='subject'){if(!b.grade)throw 0;await q('insert into subjects(school_id,grade,name) values($1,$2,$3) on conflict do nothing',[me.school_id,b.grade,b.name.trim()])}
else{if(!b.email)throw 0
const r=await fetch(A+'/sign-up/email',{method:'POST',headers:{'Content-Type':'application/json',Origin:O},body:JSON.stringify({name:b.name,email:b.email,password:crypto.randomUUID()})})
if(!r.ok)throw 0
await q(`insert into profiles(auth_user_id,school_id,role,full_name) values($1,$2,'staff',$3)`,[(await r.json()).user.id,me.school_id,b.name.trim()])}}
return res({staff:await q(`select full_name as name from profiles where school_id=$1 and role='staff' order by created_at`,[me.school_id]),
subjects:await q('select name,grade from subjects where school_id=$1 order by grade,name',[me.school_id]),
grades:(await q('select distinct grade from classes where school_id=$1 order by grade',[me.school_id])).map(x=>x.grade)})
}catch{return res({error:'failed'},400)}}}
