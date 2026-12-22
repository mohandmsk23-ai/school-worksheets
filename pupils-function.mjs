const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='teacher'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const out={}
if(req.method==='POST'){const b=await req.json(),a=b.action
if(!(await q('select 1 from students t join classes c on c.id=t.class_id where t.id=$1 and teaches(c.id,$2)',[b.id,me.id])).length)throw 0
if(a==='rename'){if(!b.name?.trim())throw 0;await q('update students set full_name=$2 where id=$1',[b.id,b.name.trim()])}
else if(a==='move'){if(!(await q('select 1 from classes where id=$1 and teaches(id,$2)',[b.class,me.id])).length)throw 0;await q('update students set class_id=$2 where id=$1',[b.id,b.class])}
else if(a==='code'){out.code=crypto.randomUUID().slice(0,6).toUpperCase();await q(`update students set access_code_hash=encode(sha256(convert_to($2,'utf8')),'hex') where id=$1`,[b.id,out.code])}
else if(a==='remove'){await q('delete from answers where submission_id in (select id from submissions where student_id=$1)',[b.id]);await q('delete from submissions where student_id=$1',[b.id]);await q('delete from students where id=$1',[b.id])}
else throw 0}
return res({...out,classes:await q('select id,name from classes where teaches(id,$1) order by name',[me.id]),
students:await q('select t.id,t.full_name as name,t.class_id,c.name as class from students t join classes c on c.id=t.class_id where teaches(c.id,$1) order by c.name,t.full_name',[me.id])})
}catch{return res({error:'failed'},400)}}}
