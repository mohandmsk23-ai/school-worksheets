const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const t=(req.headers.get('authorization')||'').slice(7)
const [me]=await q(`select 1 from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='system_admin'`,[t])
if(!me)return res({error:'unauthorized'},401)
let id=new URL(req.url).searchParams.get('id')
if(req.method==='POST'){const b=await req.json()
if(!b.items?.length)throw 0
id=b.id
if(!id){[{id}]=await q(`with l as (insert into lessons(stage,grade,subject,title_ar) values($1,$2,$3,$4) returning id) insert into worksheets(lesson_id,kind,title_ar) select id,'exam',$4 from l returning id`,[b.stage,b.grade,b.subject,b.title])}
const old=(await q('select question_id from worksheet_questions where worksheet_id=$1',[id])).map(x=>x.question_id)
await q(`with n as (select gen_random_uuid() qid,x.v,x.i from jsonb_array_elements($2::jsonb) with ordinality x(v,i)), a as (insert into questions(id,lesson_id,type,content,answer_key) select qid,(select lesson_id from worksheets where id=$1),v->>'type',v->'content',v->'key' from n) insert into worksheet_questions select $1,qid,i+(select coalesce(max(position),0) from worksheet_questions where worksheet_id=$1) from n`,[id,JSON.stringify(b.items)])
for(const o of old)await q('delete from worksheet_questions where worksheet_id=$1 and question_id=$2',[id,o])}
return res({id,list:await q('select id,title_ar as title from worksheets order by created_at'),items:id?await q('select q.type,q.content,q.answer_key as key from worksheet_questions w join questions q on q.id=w.question_id where w.worksheet_id=$1 order by w.position',[id]):[]})
}catch{return res({error:'failed'},400)}}}
