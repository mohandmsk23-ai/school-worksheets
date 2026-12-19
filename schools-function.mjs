const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
const bad=`(not s.active or s.contract_end<current_date)`,good=`(s.active and (s.contract_end is null or s.contract_end>=current_date))`
async function sync(){
await q(`update profiles p set suspended_role=p.role,role='off' from schools s where s.id=p.school_id and p.role<>'off' and ${bad}`)
await q(`delete from neon_auth.session where "userId"::text in (select auth_user_id from profiles where role='off')`)
await q(`update assignments a set link_token='off_'||a.link_token from schools s where s.id=a.school_id and left(a.link_token,4)<>'off_' and ${bad}`)
await q(`update profiles p set role=p.suspended_role,suspended_role=null from schools s where s.id=p.school_id and p.role='off' and ${good}`)
await q(`update assignments a set link_token=substr(a.link_token,5) from schools s where s.id=a.school_id and left(a.link_token,4)='off_' and ${good}`)}
const DEL=['delete from answers where submission_id in (select id from submissions where school_id=$1)','delete from submissions where school_id=$1','delete from assignments where school_id=$1','delete from students where school_id=$1','delete from worksheet_questions where worksheet_id in (select id from worksheets where school_id=$1)','delete from worksheet_schools where school_id=$1','delete from worksheets where school_id=$1','delete from teacher_subjects where subject_id in (select id from subjects where school_id=$1)','delete from subjects where school_id=$1','update classes set teacher_id=null where school_id=$1','delete from classes where school_id=$1','delete from neon_auth."user" where id::text in (select auth_user_id from profiles where school_id=$1)','delete from profiles where school_id=$1','delete from schools where id=$1']
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{await sync()
const [me]=await q(`select p.role,s.slug,s.name_ar as name from neon_auth.session x join profiles p on p.auth_user_id=x."userId"::text left join schools s on s.id=p.school_id where x.token=$1 and x."expiresAt">now()`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
if(new URL(req.url).searchParams.has('who'))return res({role:me.role,slug:me.slug,name:me.name,ok:me.role!=='off'})
if(me.role!=='system_admin')return res({error:'forbidden'},403)
if(req.method==='POST'){const b=await req.json(),A=b.action
if(A==='create'){if(!b.name?.trim())throw 0
await q(`insert into schools(name_ar,contract_start,contract_end,is_trial) values($1,case when $4::int>0 then current_date else $2::date end,case when $4::int>0 then (current_date+($4::int||' months')::interval)::date else $3::date end,$4::int>0)`,[b.name.trim(),b.start||null,b.end||null,[1,3,12].includes(+b.trial)?+b.trial:0])}
else if(A==='rename'){if(!b.name?.trim())throw 0;await q('update schools set name_ar=$2 where id=$1',[b.id,b.name.trim()])}
else if(A==='extend')await q('update schools set contract_end=$2::date,is_trial=false where id=$1',[b.id,b.end])
else if(A==='toggle')await q('update schools set active=$2 where id=$1',[b.id,!!b.on])
else if(A==='newlink')await q(`update schools set slug=substr(md5(random()::text||clock_timestamp()::text),1,8) where id=$1`,[b.id])
else if(A==='delete'){for(const d of DEL)await q(d,[b.id])}
else if(A==='mgredit'){const e=b.email?.trim().toLowerCase();if(!b.name?.trim()||!e?.includes('@'))throw 0
const [m]=await q(`select auth_user_id from profiles where id=$1 and (role='school_admin' or suspended_role='school_admin')`,[b.id]);if(!m)throw 0
try{await q(`update neon_auth."user" set email=$2 where id::text=$1`,[m.auth_user_id,e])}catch{return res({error:'email'},409)}
await q('update profiles set full_name=$2 where id=$1',[b.id,b.name.trim()])}
else if(A==='mgrdel'){const [m]=await q(`select auth_user_id from profiles where id=$1 and (role='school_admin' or suspended_role='school_admin')`,[b.id]);if(!m)throw 0
await q('delete from profiles where id=$1',[b.id])
try{await q(`delete from neon_auth."user" where id::text=$1`,[m.auth_user_id])}catch{}}
else throw 0
await sync()}
return res({managers:await q(`select p.id,p.full_name as name,u.email,s.name_ar as school from profiles p join schools s on s.id=p.school_id left join neon_auth."user" u on u.id::text=p.auth_user_id where p.role='school_admin' or p.suspended_role='school_admin' order by s.created_at,p.created_at`),schools:await q(`select id,name_ar as name,active,is_trial,contract_end,slug,(contract_end<current_date) as expired from schools order by created_at`)})
}catch{return res({error:'failed'},400)}}}
