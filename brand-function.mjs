const H={'Access-Control-Allow-Origin':'https://school-worksheets.mohandmsk23.workers.dev','Access-Control-Allow-Headers':'authorization,content-type'}
const res=(d,s=200)=>Response.json(d,{status:s,headers:H})
async function q(query,params=[]){const c=process.env.DATABASE_URL
const r=await fetch(`https://${new URL(c).hostname}/sql`,{method:'POST',headers:{'Neon-Connection-String':c},body:JSON.stringify({query,params})})
if(!r.ok)throw 0
return (await r.json()).rows}
export default{async fetch(req){
if(req.method==='OPTIONS')return new Response(null,{headers:H})
try{const slug=new URL(req.url).searchParams.get('slug')
if(slug!==null){const [x]=await q('select name_ar as name,logo,theme from schools where slug=$1',[slug]);return res(x||{})}
const [me]=await q(`select p.role,p.school_id from neon_auth.session x join profiles p on p.auth_user_id=x."userId"::text where x.token=$1 and x."expiresAt">now() and p.role in ('system_admin','school_admin')`,[(req.headers.get('authorization')||'').slice(7)])
if(!me)return res({error:'unauthorized'},401)
const b=await req.json(),S=me.role==='system_admin'?b.school:me.school_id
if(!S)throw 0
if('logo' in b){const lg=b.logo===''?null:b.logo
if(lg!==null&&!(typeof lg==='string'&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(lg)&&lg.length<300000))throw 0
await q('update schools set logo=$2 where id=$1',[S,lg])}
if('theme' in b){const t=(b.theme===null||b.theme==='')?null:+b.theme
if(t!==null&&!(t>=0&&t<50))throw 0
await q('update schools set theme=$2 where id=$1',[S,t])}
return res({ok:true})
}catch{return res({error:'failed'},400)}}}
