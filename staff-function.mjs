const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.id,p.school_id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='staff'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
let id=new URL(req.url).searchParams.get('id')
if(req.method==='POST'){const b=await req.json()
if(!b.items?.length)throw 0
id=b.id
if(id){const [o]=await q('select 1 from worksheets where id=$1 and school_id=$2 and created_by=$3',[id,me.school_id,me.id]);if(!o)throw 0
if(b.grading)await q('update worksheets set grading=$2,show_score=$3 where id=$1',[id,b.grading==='manual'?'manual':'auto',!!b.show])}
else{[{id}]=await q(`with c as (select grade from classes where id=$5 and school_id=$6), l as (insert into lessons(stage,grade,subject,title_ar) select $1,grade,$2,$3 from c returning id), w as (insert into worksheets(lesson_id,kind,title_ar,school_id,class_id,created_by,subject,grading,show_score) select l.id,$4,$3,$6,$5,$7,$2,$8,$9 from l returning id), p as (insert into worksheet_schools(worksheet_id,school_id) select id,$6 from w) select id from w`,[b.stage,b.subject,b.title,b.kind,b.class,me.school_id,me.id,b.grading==='manual'?'manual':'auto',!!b.show])}
const old=(await q('select question_id from worksheet_questions where worksheet_id=$1',[id])).map(x=>x.question_id)
await q(`with n as (select gen_random_uuid() qid,x.v,x.i from jsonb_array_elements($2::jsonb) with ordinality x(v,i)), a as (insert into questions(id,lesson_id,type,content,answer_key) select qid,(select lesson_id from worksheets where id=$1),v->>'type',v->'content',v->'key' from n) insert into worksheet_questions select $1,qid,i+(select coalesce(max(position),0) from worksheet_questions where worksheet_id=$1) from n`,[id,JSON.stringify(b.items)])
for(const o of old)await q('delete from worksheet_questions where worksheet_id=$1 and question_id=$2',[id,o])}
return res({id,ws:id?(await q('select grading,show_score from worksheets where id=$1 and school_id=$2',[id,me.school_id]))[0]:null,classes:await q('select id,name,grade from classes where school_id=$1 order by name',[me.school_id]),subjects:await q('select name,grade from subjects where school_id=$1 order by name',[me.school_id]),
list:await q(`select id,title_ar||case when created_by=$2 then '' else ' (زميل)' end as title from worksheets where school_id=$1 order by created_at`,[me.school_id,me.id]),
items:id?await q('select q.type,q.content,q.answer_key as key from worksheet_questions w join questions q on q.id=w.question_id join worksheets x on x.id=w.worksheet_id where w.worksheet_id=$1 and x.school_id=$2 order by w.position',[id,me.school_id]):[]})
}catch{return res({error:'failed'},400)}}}
