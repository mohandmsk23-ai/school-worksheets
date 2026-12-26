const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
const code=()=>crypto.randomUUID().slice(0,6).toUpperCase()
const hash=`encode(sha256(convert_to($2,'utf8')),'hex')`
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.school_id from neon_auth.session x join profiles p on p.auth_user_id=x."userId"::text where x.token=$1 and x."expiresAt">now() and p.role='school_admin'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const S=me.school_id,out={}
if(req.method==='POST'){const b=await req.json(),A=b.action
const own=async(t,id)=>{if(!(await q(`select 1 from ${t} where id=$1 and school_id=$2`,[id,S])).length)throw 0}
if(A==='add'){await own('classes',b.class)
const names=[...new Set((b.names||[]).map(x=>String(x).trim()).filter(Boolean))].slice(0,100);if(!names.length)throw 0
const [u]=await q('select (select count(*) from students where school_id=$1)::int used,(select max_students from schools where id=$1) max',[S])
if(u.max!==null&&u.used+names.length>u.max)return res({error:'quota',left:Math.max(0,u.max-u.used),max:u.max},409)
const codes=names.map(code)
await q(`insert into students(school_id,class_id,full_name,access_code_hash) select $1,$2,n,encode(sha256(convert_to(c,'utf8')),'hex') from unnest($3::text[],$4::text[]) as t(n,c)`,[S,b.class,names,codes])
out.codes=names.map((name,i)=>({name,code:codes[i]}))}
else if(A==='rename'){await own('students',b.id);if(!b.name?.trim())throw 0;await q('update students set full_name=$2 where id=$1',[b.id,b.name.trim()])}
else if(A==='move'){await own('students',b.id);await own('classes',b.class);await q('update students set class_id=$2 where id=$1',[b.id,b.class])}
else if(A==='code'){await own('students',b.id);out.code=code();await q(`update students set access_code_hash=${hash} where id=$1`,[b.id,out.code])}
else if(A==='remove'){await own('students',b.id);await q('delete from answers where submission_id in (select id from submissions where student_id=$1)',[b.id]);await q('delete from submissions where student_id=$1',[b.id]);await q('delete from students where id=$1',[b.id])}
else throw 0}
return res({...out,classes:await q('select id,name,grade,stage from classes where school_id=$1',[S]),
students:await q('select id,full_name as name,class_id from students where school_id=$1 order by full_name',[S]),
quota:(await q('select (select count(*) from students where school_id=$1)::int used,(select max_students from schools where id=$1) max',[S]))[0]})
}catch{return res({error:'failed'},400)}}}
