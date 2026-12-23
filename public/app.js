const URL_='https://fjbuhbgieqbtqfqnqhyd.supabase.co',KEY='sb_publishable_QqsfHsJK_tR5o-6J2Ge9ig_ojhN5q1t';
const db=supabase.createClient(URL_,KEY),$=s=>document.querySelector(s);
const C=['#2fae80','#f5b83d','#5aa9ff','#ff7d6b','#b28dff','#3fd0d4','#ff8fc4','#a8d65c','#ff9f45','#8c9cff'];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rs=n=>'₹'+(+n).toLocaleString('en-IN',{maximumFractionDigits:2});
let D,user,tab='Home',month=new Date().toLocaleDateString('en-CA').slice(0,7);
const ok=r=>{if(r.error){alert(r.error.__isAuthError?r.error.message:'That didn’t work. Check your connection and try again.');throw r.error}return r.data};
function auth(){$('#nav').hidden=true;$('#app').innerHTML=`<div class="hero"><h1>Kharcha</h1><p>Your UPI spends, sorted as they happen.</p></div><form id="auth"><input name="email" type="email" placeholder="Email" required><input name="pw" type="password" placeholder="Password (6+ characters)" minlength="6" autocomplete="current-password" required><button type="button" id="eye">Show password</button><button class="p" value="in">Sign in</button><button value="up">Create account</button><button type="button" id="forgot">Forgot password?</button></form><p><a href="/privacy.html" style="color:var(--mute)">Privacy policy</a></p>`}
async function load(){try{await fetchAll()}catch(e){console.warn(e.message);if(!D)$('#app').innerHTML='<h1>Couldn’t load your payments</h1><p>Check your internet connection and try again.</p><button data-retry="1">Try again</button>'}}
async function fetchAll(){
 const u=(await db.auth.getSession()).data.session?.user;if(!u)return auth();user=u;if(!D)$('#app').innerHTML=[40,90,75,85,60].map(w=>`<div class="sk" style="width:${w}%"></div>`).join('');
 const [p,tx,l,b,o,a]=await Promise.all([db.from('profiles').select().single(),db.from('tx').select().order('day',{ascending:false}).limit(1000),db.from('labels').select(),db.from('budgets').select(),db.from('owed').select().eq('settled',false),db.rpc('admin_users')]);
 const first=!D;D={p:ok(p),tx:ok(tx),names:Object.fromEntries(ok(l).map(x=>[x.receiver,x.name])),bud:Object.fromEntries(ok(b).map(x=>[x.name,+x.amount])),owed:ok(o),users:ok(a)};if(first&&window.Android)Android.connect(D.p.token);draw()}
let PER={},COL={},pick=0,pickMonth='';
function chart(){
 const [y,m]=month.split('-').map(Number),days=new Date(y,m,0).getDate();PER={};
 D.tx.filter(t=>!t.ignored&&t.day.startsWith(month)).forEach(t=>{const d=+t.day.slice(8),n=nameOf(t);(PER[d]??={})[n]=(PER[d][n]||0)+ +(t.share??t.amount)});
 const sum=d=>Object.values(PER[d]||{}).reduce((a,v)=>a+v,0),all=Array.from({length:days},(_,i)=>i+1),max=Math.max(...all.map(sum),1);
 const today=new Date().toLocaleDateString('en-CA');
 if(pickMonth!=month){pickMonth=month;pick=today.startsWith(month)?+today.slice(8):+Object.keys(PER).pop()||1}
 return `<div class="row"><div id="bars">${all.map(d=>`<button class="col" data-day="${d}"><span style="animation-delay:${d*20}ms">${Object.entries(PER[d]||{}).map(([n,v])=>`<i style="height:${v/max*100}%;background:${COL[n]}"></i>`).join('')}</span><small>${d}</small></button>`).join('')}</div><div id="day"></div></div>`}
function showDay(){
 document.querySelectorAll('.col').forEach(c=>c.classList.toggle('sel',+c.dataset.day==pick));
 const e=Object.entries(PER[pick]||{}),[y,m]=month.split('-');
 $('#day').innerHTML=pick?`<div class="top"><b>${new Date(y,m-1,pick).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</b><b>${rs(e.reduce((a,[,v])=>a+v,0))}</b></div>`+(e.map(([n,v])=>`<div class="top"><span><i class="dot" style="background:${COL[n]}"></i>${esc(n)}</span><span>${rs(v)}</span></div>`).join('')||'<small>Nothing spent</small>'):'<small>No spending yet</small>'}
const cap=n=>n.trim().replace(/\s+/g,' ').toLowerCase().replace(/(^| )\S/g,c=>c.toUpperCase());
const catSelect=x=>{const cur=D.names[x.receiver]?nameOf(x):'',opts=[...new Set([...Object.keys(D.bud),...(cur?[cur]:[])])];
 return `<select data-cat="${x.id}"><option value="" disabled ${cur?'':'selected'}>Choose category</option>${opts.map(n=>`<option ${n==cur?'selected':''}>${esc(n)}</option>`).join('')}<option value="__">Type another…</option></select>`};
async function label(x,n){ok(await db.from('labels').upsert({user_id:user.id,receiver:x.receiver,name:n}));$('#sheet').close();load()}
let SW=[];
const match=x=>D.tx.find(t=>t.share==null&&!t.sw&&+t.amount==x.paid&&Math.abs(new Date(t.day)-new Date(x.day))<=1728e5);
function swList(){$('#swl').innerHTML=SW.map((x,i)=>D.tx.some(t=>t.sw==x.id)?'':`<div class="row"><b>${esc(x.note)}</b><br><small>${x.day}, paid ${rs(x.paid)}, your share ${rs(x.share)}</small><br><button data-sw="${i}">${match(x)?'Same expense as SMS to '+esc(match(x).receiver):x.paid?'Add as cash payment':'Add my share'}</button></div>`).join('')||'<p>Nothing new to import.</p>'}
async function apply(x){const t=match(x);
 if(t)ok(await db.from('tx').update({share:x.share,sw:x.id}).eq('id',t.id));
 else ok(await db.from('tx').insert({receiver:'splitwise:'+x.note,amount:x.paid||x.share,share:x.share,day:x.day,ref:'sw'+x.id,sw:x.id}));
 if(x.friends.length)ok(await db.from('owed').insert(x.friends.map(f=>({...f,note:x.note+', '+x.day}))));
 await load();swList()}
const recurring=t=>D.tx.some(x=>x.receiver==t.receiver&&+x.amount==+t.amount&&x.day.slice(0,7)!=t.day.slice(0,7));
function csv(){const q=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([['Date,Name,Receiver,Amount,Your share,Ignored',...D.tx.map(t=>[t.day,D.names[t.receiver],t.receiver,t.amount,t.share??t.amount,t.ignored].map(q))].join('\n')],{type:'text/csv'}));a.download='kharcha.csv';a.click()}
document.addEventListener('input',e=>{if(e.target.id=='q')document.querySelectorAll('.item').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
let tm;function alert(m){$('#sheet').close();const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tm);tm=setTimeout(()=>t.hidden=true,3500)}
function sheet(h){const d=$('#sheet');d.innerHTML=h+'<button data-x="1" style="margin-top:10px">Close</button>';d.showModal()}
const nameOf=t=>{const n=D.names[t.receiver]||t.receiver.replace(/^(cash|splitwise):/,'');return Object.keys(D.bud).find(k=>k.toLowerCase()==n.toLowerCase())||n};
function smsStatus(){
 if(!window.Android)return 'Use the Android app<small>Sign in there to add bank SMS automatically.</small>';
 if(!Android.status)return 'Update the app<small>Install the newest APK.</small>';
 const s=JSON.parse(Android.status()),on=s.perm&&s.linked;
 return `<div class="top"><span><i class="dot" style="background:var(${on?'--a':'--hot'})"></i><b>${on?'On':s.perm?'Not linked':'Permission needed'}</b></span><button data-scan="1">Check now</button></div><details><summary>Details</summary><small>Last SMS: ${s.heard?new Date(s.heard).toLocaleString('en-IN'):'none yet'}<br>Last upload: ${esc(s.upload)}</small></details>`}
function newPw(){sheet('<h2>New password</h2><form id="npw"><input name="pw" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required><button class="p">Save password</button></form>')}
db.auth.onAuthStateChange(ev=>{if(ev=='PASSWORD_RECOVERY')setTimeout(newPw,800)});
function monthly(){const g={};D.tx.filter(t=>!t.ignored).forEach(t=>{const m=g[t.day.slice(0,7)]??={sum:0,by:{}},v=+(t.share??t.amount),n=nameOf(t);m.sum+=v;m.by[n]=(m.by[n]||0)+v});
 const k=Object.keys(g).sort().reverse();return k.length?'<h2>Monthly summary</h2><div class="list">'+k.map(x=>{const top=Object.entries(g[x].by).sort((a,b)=>b[1]-a[1])[0];return `<button class="item" data-m="${x}"><span></span><span>${new Date(x+'-02').toLocaleDateString('en-IN',{month:'long',year:'numeric'})}<small>Most on ${esc(top[0])}, ${rs(top[1])}</small></span><b>${rs(Math.round(g[x].sum))}</b></button>`}).join('')+'</div>':''}
function draw(){
 $('#nav').hidden=false;$('#add').hidden=!['Home','Payments'].includes(tab);
 $('#nav').innerHTML=['Home','Payments','Owed','Account',...(D.p.is_admin?['Admin']:[])].map(t=>`<button data-tab="${t}" class="${t==tab?'on':''}">${t}</button>`).join('');
 let h='';
 if(tab=='Home'){
  const by={};let total=0;D.tx.filter(t=>!t.ignored&&t.day.startsWith(month)).forEach(t=>{const n=nameOf(t),v=+(t.share??t.amount);by[n]=(by[n]||0)+v;total+=v});
  Object.keys(D.bud).forEach(n=>by[n]??=0);
  const s=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  COL={};s.forEach(([n],i)=>COL[n]=C[i%C.length]);
  const now=new Date(),cur=now.toLocaleDateString('en-CA').startsWith(month);
  h=`<div class="head"><input type="month" id="month" value="${month}"><button class="face" data-tab="Account">${esc(user.email[0].toUpperCase())}</button></div><h2>Spent this month</h2><div class="num">${rs(Math.round(total))}</div>${cur&&total?`<small>On track for ${rs(Math.round(total/now.getDate()*new Date(now.getFullYear(),now.getMonth()+1,0).getDate()))}</small>`:''}${chart()}<h2>Where it went</h2>`
  +(s.length?'<div class="list">'+s.map(([n,v],i)=>{const b=D.bud[n];return `<div class="item"><span class="av" style="color:${COL[n]}">${esc(n[0].toUpperCase())}</span><span>${esc(n)}${b?`<small class="${v>=.8*b?'over':''}">${Math.round(v/b*100)}% of ${rs(b)}</small><span class="meter" style="display:block"><i data-w="${Math.min(100,v/b*100)}" style="background:${v>=.8*b?'var(--hot)':'var(--a)'}"></i></span>`:''}</span><b>${rs(v)}</b></div>`}).join('')+'</div>':'<p>No payments this month. Bank SMS appear here after you pay; you can also add cash.</p>')
  +'<h2>Budgets</h2><button data-budget="1">Set a budget</button>'+monthly()+Object.entries(D.bud).map(([n,v])=>`<div class="row top"><span>${esc(n)}<small>${rs(v)} a month</small></span><button class="danger" data-delbud="${esc(n)}">Delete</button></div>`).join('');
 }else if(tab=='Payments'){
  const pay=x=>`<div class="item" data-open="${x.id}" style="${x.ignored?'opacity:.5':''}"><span class="av">${esc(nameOf(x)[0].toUpperCase())}</span><span>${esc(nameOf(x))}<small>${new Date(x.day).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}${D.names[x.receiver]&&!x.receiver.includes(':')?', '+esc(x.receiver):''}${x.share!=null?', your share '+rs(x.share):''}${recurring(x)?', monthly':''}${x.ignored?', ignored':''}</small>${catSelect(x)}</span><b>${rs(x.amount)}</b></div>`,sec=(t,l)=>l.length?`<h2>${t}</h2>`+l.slice(0,100).map(pay).join(''):'';
  h='<input id="q" placeholder="Search payments">'+(sec('Needs a category',D.tx.filter(x=>!D.names[x.receiver]))+sec('Categorised',D.tx.filter(x=>D.names[x.receiver]))||'<p>No payments yet.</p>')+(window.Android?'':'<p><button id="csv">Download CSV</button></p>');
 }else if(tab=='Owed'){
  const g={};D.owed.forEach(o=>{const f=g[cap(o.friend)]??={sum:0,ids:[],notes:[]};f.sum+=+o.amount;f.ids.push(o.id);f.notes.push((o.note||'')+': '+rs(o.amount))});
  h=`<h1>Friends owe you</h1><div class="num">${rs(D.owed.reduce((a,o)=>a+ +o.amount,0))}</div>`+Object.entries(g).map(([n,f])=>`<div class="row top"><span class="av">${esc(n[0])}</span><span style="flex:1">${esc(n)} <b>${rs(f.sum)}</b>${f.notes.map(t=>`<small>${esc(t)}</small>`).join('')}</span><button data-paid="${f.ids.join()}">Received</button></div>`).join('');
 }else if(tab=='Account'){
  const nm=user.email.split('@')[0];
  h=`<div class="me"><div class="face big">${esc(nm[0].toUpperCase())}</div><h1>${esc(cap(nm.replace(/[._\d]+/g,' '))||nm)}</h1><small>${esc(user.email)}</small></div><h2>SMS tracking</h2><div class="row">${smsStatus()}</div><h2>Splitwise</h2><form id="sw"><input name="key" type="password" placeholder="Splitwise API key" required><button class="p">Fetch expenses</button></form><div id="swl"></div><h2>Security</h2><button data-pw="1">Change password</button><p><button data-reset="1">Reset phone link</button></p><p><a href="/privacy.html" style="color:var(--a)">Privacy policy</a></p><button id="out">Sign out</button><p><button data-gone="1" class="danger">Delete account</button></p>`;
 }else h='<h1>Users</h1>'+D.users.map(u=>`<div class="row top"><span>${esc(u.email)}<small>${u.payments} payments</small></span><button data-pause="${u.id}">${u.paused?'Resume':'Pause'}</button></div>`).join('');
 $('#app').innerHTML=h;
 if($('#day')){showDay();const c=$('.col.sel');if(c)$('#bars').scrollLeft=c.offsetLeft-$('#bars').offsetLeft-150}
 setTimeout(()=>document.querySelectorAll('[data-w]').forEach(i=>i.style.width=i.dataset.w+'%'),40)}
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f));
 if(f.id=='auth'){const c={email:v.email,password:v.pw};
  if(e.submitter.value=='up'){if(v.pw.length<8)return alert('Use at least 8 characters.');const d=ok(await db.auth.signUp({...c,options:{emailRedirectTo:location.origin}}));if(!d.session)return alert('Check your email to confirm, then sign in.')}else ok(await db.auth.signInWithPassword(c))}
 if(f.id=='sw'){const {data}=await db.auth.getSession();const res=await fetch('/api/splitwise',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({key:v.key})});const j=await res.json();if(!res.ok)return alert(j.error);SW=j;return swList()}
 if(f.id=='ren'){const x=D.tx.find(t=>t.id==f.dataset.id);ok(await db.from('labels').upsert({user_id:user.id,receiver:x.receiver,name:v.n.trim()}))}
 if(f.id=='spl'){const x=D.tx.find(t=>t.id==f.dataset.id),fr=[...new Set(v.f.split(',').map(cap).filter(Boolean))];if(!fr.length)return;const each=Math.round(x.amount/(fr.length+1)*100)/100;
  ok(await db.from('owed').insert(fr.map(friend=>({friend,amount:each,note:nameOf(x)+', '+x.day}))));ok(await db.from('tx').update({share:Math.round((x.amount-each*fr.length)*100)/100}).eq('id',x.id))}
 if(f.id=='npw'){ok(await db.auth.updateUser({password:v.pw}));alert('Password changed.')}
 if(f.id=='bud')ok(await db.from('budgets').upsert({user_id:user.id,name:v.n.trim(),amount:v.a}));
 if(f.id=='cash'){v.n=Object.keys(D.bud).find(k=>k.toLowerCase()==v.n.trim().toLowerCase())||v.n;const r='cash:'+v.n.trim();ok(await db.from('labels').upsert({user_id:user.id,receiver:r,name:v.n.trim()}));ok(await db.from('tx').insert({receiver:r,amount:v.a,day:new Date().toLocaleDateString('en-CA')}))}
 if(f.id=='sms'){const res=ok(await db.rpc('ingest',{p_token:D.p.token,p_sms:v.m})),m=v.m.match(/ on \d{2}-([a-z]{3})-(\d{2})/i);
  if(res=='added'&&m){const n='janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase())/3+1;month='20'+m[2]+'-'+String(n).padStart(2,'0');tab='Home'}
  alert({added:'Added. Showing its month.',duplicate:'Already added earlier.',ignored:'Not a recognised bank message.'}[res]||res)}
 if(f.id!='auth')$('#sheet').close();
 load()});
document.addEventListener('click',async e=>{if(e.target.closest('select'))return;const b=e.target.closest('button,[data-open]');if(!b)return;const d=b.dataset,t=id=>D.tx.find(x=>x.id==id);
 if(b.id=='eye'){const i=$('[name=pw]'),show=i.type=='password';i.type=show?'text':'password';b.textContent=show?'Hide password':'Show password';return}
 if(d.pick){$('#what').value=d.pick;$('#opts').hidden=true;$('#sheet [name=a]').focus();return}
 if(d.scan){Android.scan();alert('Checking messages…');return setTimeout(async()=>{await load()},5000)}
 if(d.day){pick=+d.day;return showDay()}
 if(b.id=='forgot'){const m=$('[name=email]').value.trim();if(!m)return alert('Enter your email first.');ok(await db.auth.resetPasswordForEmail(m,{redirectTo:location.origin}));return alert('If that account exists, a reset link is on its way.')}
 if(d.pw)return newPw();
 if(d.reset){if(!d.sure){d.sure=1;b.textContent='Tap again to reset';return}ok(await db.rpc('reset_token'));D=null;await load();return alert('Phone link reset.')}
 if(d.gone){if(!d.sure){d.sure=1;b.textContent='Tap again. This erases everything.';return}ok(await db.rpc('delete_me'));await db.auth.signOut({scope:'local'});window.Android?.connect('');D=null;return auth()}
 if(d.m){month=d.m;scrollTo(0,0);return draw()}
 if(d.retry)return load();
 if(d.x)return $('#sheet').close();
 if(d.tab){tab=d.tab;return draw()}
 if(b.id=='csv')return csv();
 if(d.sw!=null)return apply(SW[d.sw]);
 if(b.id=='out'){await db.auth.signOut();window.Android?.connect('');D=null;$('#add').hidden=true;return auth()}
 if(b.id=='add')return sheet('<h2>Add cash spend</h2><form id="cash"><input name="n" id="what" placeholder="What for? Pick or type" autocomplete="off" required><div id="opts">'+Object.keys(D.bud).map(n=>`<button type="button" data-pick="${esc(n)}">${esc(n)}</button>`).join('')+'</div><input name="a" type="number" inputmode="decimal" step="any" min="1" placeholder="Amount ₹" required><button class="p">Add spend</button></form><h2>Or paste a bank SMS</h2><form id="sms"><input name="m" placeholder="A/c X0000 debited by Rs…" required><button>Add from SMS</button></form>');
 if(d.budget)return sheet('<h2>Set a monthly budget</h2><form id="bud"><input name="n" placeholder="Name, e.g. Rickshaw" required><input name="a" type="number" min="1" placeholder="Limit ₹" required><button class="p">Save budget</button></form>');
 if(d.open){const x=t(d.open);return sheet(`<h2>${esc(nameOf(x))}, ${rs(x.amount)}</h2>${catSelect(x)}<h2>Or type a name</h2><form id="ren" data-id="${x.id}"><input name="n" value="${esc(nameOf(x))}" required><button class="p">Save name</button></form>`+(x.share==null?`<h2>Split with friends</h2><form id="spl" data-id="${x.id}"><input name="f" placeholder="Aman, Priya" required><button>Split equally</button></form>`:'')+`<h2></h2><button data-ig="${x.id}">${x.ignored?'Count in spending':'Ignore in spending'}</button><button class="danger" data-del="${x.id}" style="margin-top:10px">Delete</button>`)}
 if(d.delbud){if(!d.sure){d.sure=1;b.textContent='Tap again';return}ok(await db.from('budgets').delete().eq('name',d.delbud))}
 else if(d.ig)ok(await db.from('tx').update({ignored:!t(d.ig).ignored}).eq('id',d.ig));
 else if(d.del){if(!d.sure){d.sure=1;b.textContent='Tap again to delete';return}ok(await db.from('tx').delete().eq('id',d.del))}
 else if(d.paid)ok(await db.from('owed').update({settled:true}).in('id',d.paid.split(',')));
 else if(d.pause)ok(await db.rpc('admin_pause',{p_id:d.pause,p_paused:!D.users.find(u=>u.id==d.pause).paused}));
 else return;
 $('#sheet').close();load()});
['focusin','input','click'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target.id!='what')return;const q=e.type=='input'?e.target.value.toLowerCase():'';$('#opts').hidden=false;document.querySelectorAll('[data-pick]').forEach(b=>b.hidden=!b.dataset.pick.toLowerCase().includes(q))}));
document.addEventListener('change',e=>{const id=e.target.dataset.cat;if(!id||!e.target.value)return;const x=D.tx.find(t=>t.id==id);
 if(e.target.value=='__'){e.target.selectedIndex=0;sheet(`<h2>Name this payment</h2><form id="ren" data-id="${x.id}"><input name="n" placeholder="e.g. Snacks" required><button class="p">Save</button></form>`);return}
 label(x,e.target.value)});
document.addEventListener('change',e=>{if(e.target.id=='month'){month=e.target.value;draw()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&tab=='Home')load()});
const bad=new URLSearchParams(location.hash.slice(1)).get('error_description');
if(bad)alert(bad+'. Sign up again or sign in.');
load();
