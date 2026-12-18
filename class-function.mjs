const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
const result=async(a)=>{const [r]=await q(`select w.show_score,sum(n.score) s,sum(x.points) t,count(*) filter(where n.score is null) p from submissions sb join assignments a on a.id=sb.assignment_id join worksheets w on w.id=a.worksheet_id join answers n on n.submission_id=sb.id join questions x on x.id=n.question_id where sb.assignment_id=$1 and sb.student_id=$2 group by w.show_score`,[a.id,a.sid]);return r&&r.show_score&&!Number(r.p)?{score:Number(r.s),total:Number(r.t)}:{}}
const hash=`encode(sha256(convert_to($2,'utf8')),'hex')`
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const b=req.method==='POST'?await req.json():{}
if(b.token){
const [a]=await q(`select a.id,a.school_id,s.id as sid,s.full_name as student,w.id as wid,w.title_ar as title,exists(select 1 from submissions x where x.assignment_id=a.id and x.student_id=s.id) as done from assignments a join students s on s.class_id=a.class_id join worksheets w on w.id=a.worksheet_id where a.link_token=$1 and s.access_code_hash=${hash}`,[b.token,String(b.code).trim().toUpperCase()])
if(!a)return res({error:'code'},401)
if(a.done)return res({done:true,...await result(a)})
if(b.answers){await q(`with s as (insert into submissions(school_id,assignment_id,student_id) values($1,$2,$3) returning id) insert into answers(submission_id,question_id,response,score) select s.id,qq.id,to_jsonb(coalesce($4::jsonb->>qq.id::text,'')),case when qq.type<>'fill_blank' then case when $4::jsonb->>qq.id::text=qq.answer_key->>'correct' then qq.points else 0 end end from s,worksheet_questions w join questions qq on qq.id=w.question_id where w.worksheet_id=$5`,[a.school_id,a.id,a.sid,JSON.stringify(b.answers),a.wid])
return res({done:true,...await result(a)})}
return res({student:a.student,title:a.title,items:await q('select x.id,x.type,x.content from worksheet_questions w join questions x on x.id=w.question_id where w.worksheet_id=$1 order by w.position',[a.wid])})}
const [me]=await q(`select p.id,p.school_id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='teacher'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
let out={}
if(b.action){const [c]=await q('select id from classes where id=$1 and teacher_id=$2',[b.class,me.id])
if(!c)return res({error:'forbidden'},403)
if(b.action==='student'&&b.name?.trim()){out.code=crypto.randomUUID().slice(0,6).toUpperCase()
await q(`insert into students(school_id,class_id,full_name,access_code_hash) values($1,$3,$4,${hash})`,[me.school_id,out.code,c.id,b.name.trim()])}
if(b.action==='link'){[{link_token:out.link}]=await q('insert into assignments(school_id,class_id,worksheet_id) values($1,$2,$3) returning link_token',[me.school_id,c.id,b.worksheet])}}
out.classes=await q('select id,name from classes where teacher_id=$1',[me.id])
out.worksheets=await q('select w.id,w.title_ar as name from worksheet_schools p join worksheets w on w.id=p.worksheet_id where p.school_id=$1',[me.school_id])
return res(out)
}catch{return res({error:'failed'},400)}}}
