const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
const mine=`join assignments a on a.id=s.assignment_id join classes c on c.id=a.class_id and c.teacher_id=$1`
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const [me]=await q(`select p.id from neon_auth.session s join profiles p on p.auth_user_id=s."userId"::text where s.token=$1 and s."expiresAt">now() and p.role='teacher'`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const b=req.method==='POST'?await req.json():{}
if(b.action==='link'){const find=()=>q(`select a.link_token as link from assignments a join classes c on c.id=a.class_id where c.teacher_id=$1 and c.id=$2 and a.worksheet_id=$3 order by a.created_at limit 1`,[me.id,b.class,b.worksheet])
let [x]=await find()
if(!x){await q('insert into assignments(school_id,class_id,worksheet_id) select school_id,id,$3 from classes where teacher_id=$1 and id=$2',[me.id,b.class,b.worksheet]);[x]=await find()}
await q('update assignments set grading=$2 where link_token=$1',[x.link,b.mode==='manual'?'manual':'auto'])
return res(x)}
if(b.action==='code'){const code=crypto.randomUUID().slice(0,6).toUpperCase()
const [x]=await q(`update students t set access_code_hash=encode(sha256(convert_to($3,'utf8')),'hex') from classes c where c.id=t.class_id and c.teacher_id=$1 and t.id=$2 returning t.id`,[me.id,b.student,code])
if(!x)throw 0
return res({code})}
if(b.action==='score')await q(`update answers n set score=$4 from submissions s ${mine},questions x where n.submission_id=s.id and s.id=$2 and n.question_id=$3 and x.id=n.question_id and $4::numeric between 0 and x.points`,[me.id,b.s,b.q,b.score])
const id=b.s||new URL(req.url).searchParams.get('s')
if(id)return res({answers:await q(`select x.id,x.content->>'text' as text,x.answer_key->>'correct' as correct,x.type,x.points,n.response#>>'{}' as response,n.score from submissions s ${mine} join answers n on n.submission_id=s.id join questions x on x.id=n.question_id left join worksheet_questions w on w.worksheet_id=a.worksheet_id and w.question_id=x.id where s.id=$2 order by w.position`,[me.id,id])})
return res({subs:await q(`select s.id,t.full_name as student,c.name as class,w.title_ar as title,sum(n.score) as score,sum(x.points) as total,count(*) filter(where n.score is null) as pending from submissions s ${mine} join students t on t.id=s.student_id join worksheets w on w.id=a.worksheet_id join answers n on n.submission_id=s.id join questions x on x.id=n.question_id group by s.id,t.full_name,c.name,w.title_ar order by s.submitted_at desc`,[me.id]),
students:await q('select t.id,t.full_name as name,c.name as class from students t join classes c on c.id=t.class_id where c.teacher_id=$1 order by c.name,t.full_name',[me.id])})
}catch{return res({error:'failed'},400)}}}
