const O='https://school-worksheets.mohandmsk23.workers.dev'
const A='https://ep-silent-flower-bh9a770v.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth'
const H={'Access-Control-Allow-Origin':O,'Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
async function person(b,school,role){
const r=await fetch(A+'/sign-up/email',{method:'POST',headers:{'Content-Type':'application/json',Origin:O},body:JSON.stringify({name:b.name,email:b.email,password:crypto.randomUUID()})})
if(!r.ok)throw 0
await q('insert into profiles(auth_user_id,school_id,role,full_name) values($1,$2,$3,$4)',[(await r.json()).user.id,school,role,b.name])}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const t=(req.headers.get('authorization')||'').slice(7)
const [me]=await q(`select p.id,p.role,p.school_id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now()`,[t])
if(!me)return res({error:'unauthorized'},401)
const sys=me.role==='system_admin',mgr=me.role==='school_admin'
if(req.method==='POST'){const b=await req.json()
if(!b.name?.trim())throw 0
if(sys&&b.action==='school')await q('insert into schools(name_ar,contract_start,contract_end) values($1,$2,$3)',[b.name,b.start||null,b.end||null])
else if(sys&&b.action==='manager'&&b.school)await person(b,b.school,'school_admin')
else if(mgr&&b.action==='teacher')await person(b,me.school_id,'teacher')
else if(mgr&&b.action==='class')await q('insert into classes(school_id,name,grade,teacher_id) values($1,$2,$3,$4)',[me.school_id,b.name,b.grade,b.teacher||null])
else return res({error:'forbidden'},403)}
return res({role:me.role,
schools:sys?await q('select id,name_ar as name from schools order by created_at'):[],
teachers:mgr?await q(`select id,full_name as name from profiles where school_id=$1 and role='teacher'`,[me.school_id]):[],
classes:sys?[]:await q('select name,grade from classes where school_id=$1 and ($2 or teacher_id=$3)',[me.school_id,mgr,me.id])})
}catch{return res({error:'failed'},400)}}}
