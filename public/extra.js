let OLD=[],ASK=[],chan;
const same=(a,b)=>Math.abs(a-b)<.005, apart=(a,b)=>Math.abs(new Date(a)-new Date(b))/864e5;
function repayments(){
 const debts=[],by={};
 D.owed.filter(o=>o.i_owe).forEach(o=>(by[cap(o.friend)]??=[]).push(o));
 for(const [n,l] of Object.entries(by))debts.push({who:n,amt:l.reduce((a,o)=>a+ +o.amount,0),ids:l.map(o=>o.id)});
 OLD.forEach(o=>debts.push({who:o.friend,amt:+o.amount,ids:[o.id],day:o.settled_on}));
 D.g.forEach(g=>{const b=balances(g.id),me=b[user.id]||0;if(me<0)for(const [u,v] of Object.entries(b))if(v>0)debts.push({who:who(g.id,u),amt:Math.min(v,-me),g:g.id,to:u})});
 D.gx.filter(e=>e.settlement&&e.payer==user.id&&!e.tx_id).forEach(e=>debts.push({who:who(e.group_id,e.shares[0]?.user_id),amt:+e.amount,gx:e.id,day:e.day}));
 return D.tx.filter(t=>!t.ignored&&!t.not_repay&&t.share==null&&!t.receiver.includes(':')).map(t=>({t,d:debts.find(d=>same(d.amt,t.amount)&&apart(t.day,d.day||new Date())<=(d.day?3:7))})).filter(x=>x.d)}
const catOf=t=>D.names[t.receiver]?nameOf(t):null;
const words=r=>r.toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2);
function suggest(t,pool=D.tx){const score={},w=words(t.receiver);
 pool.forEach(x=>{const c=catOf(x);if(!c||x.id==t.id)return;const s=words(x.receiver).filter(a=>w.includes(a)).length*3+(Math.abs(x.amount-t.amount)<=.1*t.amount?1:0);if(s)score[c]=(score[c]||0)+s});
 const best=Object.entries(score).sort((a,b)=>b[1]-a[1])[0];return best&&best[1]>=2?best[0]:null}
function insights(){
 const [y,m]=month.split('-').map(Number),prev=new Date(Date.UTC(y,m-2)).toISOString().slice(0,7);
 const list=k=>D.all.filter(t=>!t.ignored&&t.day.startsWith(k)),val=t=>+(t.share??t.amount),group=l=>l.reduce((o,t)=>(o[nameOf(t)]=(o[nameOf(t)]||0)+val(t),o),{});
 const now=list(month),a=group(now),b=group(list(prev)),out=[];if(!now.length)return '';
 const up=Object.keys(a).filter(k=>b[k]&&a[k]>b[k]).sort((x,z)=>(a[z]-b[z])-(a[x]-b[x]))[0];
 if(up)out.push(`${up} is up ${rs(Math.round(a[up]-b[up]))} on last month.`);
 const end=now.filter(t=>[0,6].includes(new Date(t.day).getDay())).reduce((s,t)=>s+val(t),0),total=now.reduce((s,t)=>s+val(t),0);
 out.push(`Weekends are ${Math.round(end/total*100)||0}% of spending.`);
 const big=now.reduce((p,t)=>val(t)>val(p)?t:p);out.push(`Biggest: ${rs(val(big))} on ${nameOf(big)}.`);
 const known=D.tx.filter(catOf),tries=known.map(t=>[suggest(t),catOf(t)]).filter(p=>p[0]);
 if(tries.length>=5)out.push(`Category suggestions matched ${tries.filter(p=>p[0]==p[1]).length} of ${tries.length} past payments.`);
 return '<h2>Insights</h2>'+out.map(o=>`<div class="row">${esc(o)}</div>`).join('')}
function extras(){
 const app=$('#app');ASK=repayments();
 if(['Home','Payments','Friends'].includes(tab))app.insertAdjacentHTML('afterbegin',ASK.slice(0,3).map((x,i)=>`<div class="row"><b>Was ${rs(x.t.amount)} to ${esc(x.t.receiver)} paying ${esc(x.d.who)} back?</b><div class="top"><button class="p" data-z="yes" data-i="${i}">Yes</button><button data-z="no" data-i="${i}">No</button></div></div>`).join(''));
 if(tab=='Home')app.insertAdjacentHTML('beforeend',insights());
 if(tab=='Payments')app.querySelectorAll('[data-open]').forEach(el=>{const t=D.tx.find(x=>x.id==el.dataset.open),s=!D.names[t.receiver]&&suggest(t);
  if(s)el.children[1].insertAdjacentHTML('beforeend',`<button data-z="use" data-id="${t.id}" data-c="${esc(s)}">Use “${esc(s)}”</button>`)});
 if(tab=='Account'&&window.Android?.locked)$('#out').insertAdjacentHTML('beforebegin',`<p><button data-z="lock">App lock: ${Android.locked()?'On':'Off'}</button></p>`)}
const bubble=m=>`<div class="row" data-m-id="${m.id}"><small>${esc(who(m.group_id,m.user_id))}, ${new Date(m.created).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</small>${esc(m.body)}</div>`;
function addMsg(m){const l=$('#msgs');if(!l||l.querySelector(`[data-m-id="${m.id}"]`))return;l.insertAdjacentHTML('beforeend',bubble(m));l.scrollTop=l.scrollHeight}
async function chat(g){
 sheet(`<h2>Group chat</h2><div id="msgs" style="max-height:45vh;overflow:auto"></div><form data-f="chat" data-g="${g}"><input name="body" maxlength="500" placeholder="Message" required autocomplete="off"><button class="p">Send</button></form>`);
 chan=db.channel('g'+g).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'group_id=eq.'+g},p=>addMsg(p.new)).subscribe();
 ok(await db.from('messages').select().eq('group_id',g).order('id',{ascending:false}).limit(100)).reverse().forEach(addMsg)}
document.getElementById('sheet').addEventListener('close',()=>{if(chan){db.removeChannel(chan);chan=null}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.dataset.f!='chat')return;e.preventDefault();const i=f.elements.body,body=i.value.trim();if(!body)return;i.value='';
 addMsg(ok(await db.from('messages').insert({group_id:f.dataset.g,body}).select().single()))});
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-z]');if(!b)return;e.stopImmediatePropagation();const d=b.dataset;
 if(d.z=='chat')return chat(d.g);
 if(d.z=='lock'){Android.setLock(!Android.locked());return setTimeout(draw,300)}
 if(d.z=='use')return label(D.tx.find(x=>x.id==d.id),d.c);
 const {t,d:o}=ASK[d.i];
 if(d.z=='no')ok(await db.from('tx').update({not_repay:true}).eq('id',t.id));
 else if(o.gx)ok(await db.rpc('link_payment',{p_gx:o.gx,p_tx:t.id}));
 else if(o.g)ok(await db.rpc('settle',{p_group:o.g,p_from:user.id,p_to:o.to,p_amount:o.amt,p_tx:t.id}));
 else{ok(await db.from('owed').update({settled:true,paid_tx:t.id,settled_on:t.day}).in('id',o.ids));ok(await db.from('tx').update({ignored:true}).eq('id',t.id))}
 load()},true);
