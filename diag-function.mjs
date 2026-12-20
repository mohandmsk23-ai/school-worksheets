const O='https://school-worksheets.mohandmsk23.workers.dev'
const H={'Access-Control-Allow-Origin':O,'Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
const FN=['admin','editor','class','grade','publish','staff','school','manage','texam','schools','support','pupils']
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.role,p.school_id from neon_auth.session x join profiles p on p.auth_user_id=x."userId"::text where x.token=$1 and x."expiresAt">now() and p.role in ('system_admin','school_admin')`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const sys=me.role==='system_admin',p=new URL(req.url).searchParams,out={}
if(p.has('why')){const code=String(p.get('why')).trim().toUpperCase()
const rows=await q(`select t.id,t.full_name as student,t.class_id,c.name as class,s.name_ar as school,(s.active and (s.contract_end is null or s.contract_end>=current_date)) as ok from students t join classes c on c.id=t.class_id join schools s on s.id=t.school_id where t.access_code_hash=encode(sha256(convert_to($1,'utf8')),'hex') and ($2::uuid is null or t.school_id=$2::uuid) limit 5`,[code,sys?null:me.school_id])
out.why=[];for(const r of rows)out.why.push({student:r.student,class:r.class,school:r.school,ok:r.ok,items:await q(`select w.title_ar as title,left(a.link_token,4)='off_' as off,exists(select 1 from submissions b where b.assignment_id=a.id and b.student_id=$2) as done from assignments a join worksheets w on w.id=a.worksheet_id where a.class_id=$1 order by a.created_at desc`,[r.class_id,r.id])})}
if(p.has('audit')){const sid=sys?(p.get('school')||null):me.school_id
out.audit=await q(`select at,action,detail,(select name_ar from schools where id=school_id) as school from audit_log where ($1::uuid is null or school_id=$1::uuid) order by id desc limit 60`,[sid])}
if(sys&&p.has('health')){out.health=await Promise.all(FN.map(async n=>{const t=Date.now();try{const r=await fetch('https://br-royal-frog-bhxwghur-'+n+'.compute.c-10.eu-central-1.aws.neon.tech/',{signal:AbortSignal.timeout(8000)});return{n,ok:r.status<500,ms:Date.now()-t}}catch{return{n,ok:false,ms:Date.now()-t}}}))
out.db=(await q(`select (pg_database_size(current_database())/1048576)::int as mb,((select coalesce(sum(length(content->>'image')),0) from questions)/1048576.0)::numeric(8,1) as img`))[0]
out.soon=await q(`select name_ar as name,contract_end,is_trial from schools where active and contract_end between current_date and current_date+7 order by contract_end`)
out.expired=await q(`select name_ar as name,contract_end from schools where contract_end<current_date order by contract_end desc`)}
return res(out)
}catch{return res({error:'failed'},400)}}}
