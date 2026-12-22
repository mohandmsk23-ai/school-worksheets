const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.school_id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='school_admin'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const S=me.school_id,ST=['primary','intermediate','secondary']
if(req.method==='POST'){const b=await req.json(),A=b.action,role=b.kind==='staff'?'staff':'teacher'
if(A==='rename'){if(!b.name?.trim())throw 0;await q('update profiles set full_name=$4 where id=$1 and school_id=$2 and role=$3',[b.id,S,role,b.name.trim()])}
else if(A==='remove'){const [p]=await q('select auth_user_id from profiles where id=$1 and school_id=$2 and role=$3',[b.id,S,role]);if(!p)throw 0
await q('update classes set teacher_id=null where teacher_id=$1',[b.id])
await q('update worksheets set created_by=null where created_by=$1',[b.id])
await q('delete from profiles where id=$1',[b.id])
try{await q('delete from neon_auth."user" where id::text=$1',[p.auth_user_id])}catch{}}
else if(A==='class'){if(!b.name?.trim()||!b.grade?.trim()||!ST.includes(b.stage))throw 0
await q('update classes set name=$3,grade=$4,stage=$5 where id=$1 and school_id=$2',[b.id,S,b.name.trim(),b.grade.trim(),b.stage])}
else if(A==='addclass'){if(!b.name?.trim()||!b.grade?.trim()||!ST.includes(b.stage))throw 0
await q('insert into classes(school_id,name,grade,stage) values($1,$2,$3,$4)',[S,b.name.trim(),b.grade.trim(),b.stage])}
else if(A==='tclasses'){if(!(await q(`select 1 from profiles where id=$1 and school_id=$2 and role='teacher'`,[b.teacher,S])).length)throw 0
await q('delete from class_teachers where teacher_id=$1 and class_id in (select id from classes where school_id=$2)',[b.teacher,S])
if(b.classes?.length)await q('insert into class_teachers select id,$1 from classes where school_id=$2 and id=any($3::uuid[])',[b.teacher,S,b.classes])}
else if(A==='personedit'){const e=b.email?.trim().toLowerCase();if(!b.name?.trim()||!e?.includes('@'))throw 0
const [m]=await q('select auth_user_id from profiles where id=$1 and school_id=$2 and role=$3',[b.id,S,role]);if(!m)throw 0
try{await q('update neon_auth."user" set email=$2 where id::text=$1',[m.auth_user_id,e])}catch{return res({error:'email'},409)}
await q('update profiles set full_name=$2 where id=$1',[b.id,b.name.trim()])}
else if(A==='rmclass'){try{await q('delete from classes where id=$1 and school_id=$2',[b.id,S])}catch{return res({error:'inuse'},409)}}
else if(A==='subject'){if(!b.name?.trim())throw 0;await q('update subjects set name=$3 where id=$1 and school_id=$2',[b.id,S,b.name.trim()])}
else if(A==='tsubjects'){if(!(await q(`select 1 from profiles where id=$1 and school_id=$2 and role='teacher'`,[b.teacher,S])).length)throw 0
await q('delete from teacher_subjects where teacher_id=$1',[b.teacher])
if(b.subjects?.length)await q('insert into teacher_subjects select $1,id from subjects where school_id=$2 and id=any($3::uuid[])',[b.teacher,S,b.subjects])}
else if(A==='rmsubject')await q('delete from subjects where id=$1 and school_id=$2',[b.id,S])
else throw 0}
const people=r=>q('select p.id,p.full_name as name,u.email from profiles p left join neon_auth."user" u on u.id::text=p.auth_user_id where p.school_id=$1 and p.role=$2 order by p.created_at',[S,r])
return res({staff:await people('staff'),teachers:await people('teacher'),
classes:await q(`select c.id,c.name,c.grade,c.stage,coalesce((select array_agg(p.full_name order by p.full_name) from class_teachers x join profiles p on p.id=x.teacher_id where x.class_id=c.id),'{}') as teachers from classes c where c.school_id=$1 order by c.stage,c.grade,c.name`,[S]),ct:await q('select x.class_id,x.teacher_id from class_teachers x join classes c on c.id=x.class_id where c.school_id=$1',[S]),
tsub:await q('select t.teacher_id,t.subject_id from teacher_subjects t join profiles p on p.id=t.teacher_id where p.school_id=$1',[S]),subjects:await q('select id,grade,name from subjects where school_id=$1 order by grade,name',[S]),
grades:(await q('select distinct grade from classes where school_id=$1 order by grade',[S])).map(x=>x.grade)})
}catch{return res({error:'failed'},400)}}}
