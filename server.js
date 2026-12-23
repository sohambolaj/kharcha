const express=require('express'),path=require('path');
const app=express();
const SB=process.env.SUPABASE_URL||'https://fjbuhbgieqbtqfqnqhyd.supabase.co';
const KEY=process.env.SUPABASE_KEY||'sb_publishable_QqsfHsJK_tR5o-6J2Ge9ig_ojhN5q1t';
app.set('trust proxy',1);app.disable('x-powered-by');
app.use((req,res,next)=>{res.set({'Content-Security-Policy':"default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com;img-src 'self' data: blob:;connect-src 'self' "+SB+";frame-ancestors 'none';base-uri 'none';object-src 'none'",'Strict-Transport-Security':'max-age=31536000','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});next()});
const hits=new Map();setInterval(()=>hits.clear(),60000).unref();
app.use('/api',(req,res,next)=>{const n=(hits.get(req.ip)||0)+1;hits.set(req.ip,n);n>60?res.status(429).json({error:'Too many requests'}):next()});

// Phone posts the SMS as text, token in a header so it stays out of URL logs
app.post('/api/ingest',express.text({type:'*/*',limit:'1kb'}),async(req,res)=>{
 const token=req.get('x-ingest-token')||'';if(!/^[a-f0-9]{32}$/.test(token))return res.status(401).json({error:'Bad token'});
 try{const r=await fetch(SB+'/rest/v1/rpc/ingest',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:token,p_sms:String(req.body)})});
  const result=await r.json();res.status(result==='limited'?429:r.status).json({result})}catch{res.status(502).json({error:'Database unreachable'})}});

// Splitwise: fetch with the user's key (never stored)
app.post('/api/splitwise',express.json(),async(req,res)=>{
 const signed=await fetch(SB+'/auth/v1/user',{headers:{apikey:KEY,Authorization:req.get('authorization')||''}}).catch(()=>null);
 if(!signed?.ok)return res.status(401).json({error:'Sign in again'});
 const get=async p=>{const r=await fetch('https://secure.splitwise.com/api/v3.0/'+p,{headers:{Authorization:'Bearer '+req.body.key}});if(!r.ok)throw new Error('Splitwise refused the key ('+r.status+')');return r.json()};
 try{const me=(await get('get_current_user')).user.id;
  const {expenses}=await get('get_expenses?limit=100');
  res.json(expenses.filter(e=>!e.deleted_at&&!e.payment&&e.currency_code==='INR').map(e=>{
   const mine=e.users.find(u=>u.user_id===me);if(!mine)return null;
   const paid=+mine.paid_share,share=+mine.owed_share;
   const friends=paid===+e.cost?e.users.filter(u=>u.user_id!==me&&+u.owed_share>0).map(u=>({friend:u.user.first_name,amount:+u.owed_share})):[];
   return{id:e.id,note:e.description,day:e.date.slice(0,10),paid,share,friends}}).filter(Boolean))
 }catch(e){res.status(400).json({error:e.message})}});

app.use(express.static(path.join(__dirname,'public')));
app.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
