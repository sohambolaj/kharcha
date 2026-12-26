let G=null;const CODE=new URLSearchParams(location.search).get('join')||'';
const mineOf=e=>+(e.shares.find(s=>s.user_id==user.id)?.amount||0);
const who=(g,u)=>D.mem.find(m=>m.group_id==g&&m.user_id==u)?.name||'Former member';
const mine=(amount,day=new Date())=>D.tx.find(t=>t.share==null&&!t.ignored&&!t.receiver.includes(':')&&+t.amount==+amount&&Math.abs(new Date(t.day)-new Date(day))<=1728e5&&!D.gx.some(e=>e.tx_id==t.id));
async function fetchGroups(){
 const [g,m,x]=await Promise.all([db.from('groups').select(),db.from('members').select(),db.from('gx').select('*,shares(*)').order('id',{ascending:false})]);
 D.g=ok(g);D.mem=ok(m);D.gx=ok(x);
 // my share of group expenses counts as spending unless my own SMS payment already carries it
 D.all=[...D.tx,...D.gx.filter(e=>!e.settlement&&!(e.payer==user.id&&e.tx_id)&&mineOf(e)>0).map(e=>({receiver:'group:'+e.note,day:e.day,amount:mineOf(e),share:mineOf(e)}))]}
function balances(g){const b={};D.mem.filter(m=>m.group_id==g).forEach(m=>b[m.user_id]=0);
 D.gx.filter(e=>e.group_id==g&&e.confirmed).forEach(e=>{b[e.payer]=(b[e.payer]||0)+ +e.amount;e.shares.forEach(s=>b[s.user_id]=(b[s.user_id]||0)- +s.amount)});
 for(const k in b)b[k]=Math.round(b[k]*100)/100;return b}
const net=v=>v>0?'gets '+rs(v):v<0?'owes '+rs(-v):'settled';
const btn=(f,label,data='',cls='')=>`<button data-f="${f}" ${data} class="${cls}">${label}</button>`;
const row=(a,b,c='')=>`<div class="row top"><span style="flex:1">${a}<small>${b}</small></span>${c}</div>`;
function friendsView(){
 const g=D.g.find(x=>x.id==G);if(g)return groupView(g);
 const owed=mineSide=>{const list=D.owed.filter(o=>o.i_owe==mineSide),by={};list.forEach(o=>(by[cap(o.friend)]??=[]).push(o));
  return Object.entries(by).map(([n,l])=>row(`${esc(n)} <b>${rs(l.reduce((a,o)=>a+ +o.amount,0))}</b>`,l.map(o=>esc(o.note||'')).join('<br>'),btn('done',mineSide?'Paid':'Received',`data-ids="${l.map(o=>o.id).join()}"`))).join('')||'<small>Nothing pending</small>'};
 return '<h1>Friends</h1><h2>Groups</h2>'+D.g.map(x=>row(esc(x.name),'You: '+net(balances(x.id)[user.id]||0),btn('open','Open',`data-g="${x.id}"`))).join('')
  +`<p>${btn('new','New group','','p')}</p><p>${btn('join','Join with invite')}</p><h2>You owe</h2>${owed(true)}<p>${btn('friend','Friend paid for me')}</p><h2>Owes you</h2>${owed(false)}`}
function groupView(g){
 const b=balances(g.id),me=b[user.id]||0;
 return `<p>${btn('back','Back')}</p><h1>${esc(g.name)}</h1><h2>Balances</h2>`+Object.entries(b).map(([u,v])=>row(esc(who(g.id,u)),net(v),
   me<0&&v>0?btn('pay','I paid',`data-u="${u}" data-a="${Math.min(v,-me)}"`):me>0&&v<0?btn('got','Received',`data-u="${u}" data-a="${Math.min(me,-v)}"`):'')).join('')
  +`<p>${btn('exp','Add expense',`data-g="${g.id}"`,'p')}</p><p>${btn('invite','Invite friends')}</p><p><button data-z="chat" data-g="${g.id}">Group chat</button></p><h2>Activity</h2>`
  +D.gx.filter(e=>e.group_id==g.id).map(e=>{const del=e.created_by==user.id?btn('del','Delete',`data-id="${e.id}"`,'danger'):'',to=e.shares[0]?.user_id,t=!e.settlement&&e.payer==user.id&&!e.tx_id&&mine(e.amount,e.day);
   if(e.settlement)return row(`${esc(who(g.id,e.payer))} paid ${esc(who(g.id,to))} ${rs(e.amount)}`,e.confirmed?'Confirmed':'Waiting for confirmation',(!e.confirmed&&to==user.id?btn('ok','Confirm',`data-id="${e.id}"`):'')+del);
   return row(`${esc(e.note)} <b>${rs(e.amount)}</b>`,`${esc(who(g.id,e.payer))} paid, your share ${rs(mineOf(e))}, ${e.day}`,(t?btn('link','Link SMS',`data-id="${e.id}" data-tx="${t.id}"`):'')+(del&&btn('edit','Edit',`data-id="${e.id}"`))+del)}).join('')}
const form=(f,title,fields,save,data='')=>sheet(`<h2>${title}</h2><form data-f="${f}" ${data}>${fields}<button class="p">${save}</button></form>`);
const input=(n,ph,extra='')=>`<input name="${n}" placeholder="${ph}" aria-label="${ph}" ${extra}>`;
const money=(n,ph,extra='required')=>input(n,ph,`type="number" step="0.01" min="0" inputmode="decimal" ${extra}`);
const myName=()=>input('me','Your name in the group',`maxlength="40" required value="${esc(cap(user.email.split('@')[0].replace(/[._\d]+/g,' ')))}"`);
function expense(gid,txId,old){
 if(!gid){if(D.g.length>1)return sheet('<h2>Which group?</h2>'+D.g.map(x=>btn('exp',esc(x.name),`data-g="${x.id}" data-tx="${txId}"`)).join(''));gid=D.g[0].id}
 const t=D.tx.find(x=>x.id==txId),m=D.mem.filter(x=>x.group_id==gid);
 form('exp',old?'Edit expense':'Add expense',input('note','What for?',`maxlength="80" required value="${t?esc(nameOf(t)):''}"`)+money('amount','Total ₹',t?`required readonly value="${t.amount}"`:'required')
  +'<small>Paid by</small><select name="payer">'+m.map(x=>`<option value="${x.user_id}" ${x.user_id==user.id?'selected':''}>${esc(x.name)}</option>`).join('')+'</select><small>Shares: leave blank to split equally, 0 to leave out</small>'
  +m.map(x=>`<small>${esc(x.name)}</small>`+money('s_'+x.user_id,'Equal share','')).join(''),'Save',`data-g="${gid}" data-tx="${old?(old.tx_id||''):t?t.id:''}" data-day="${old?old.day:t?t.day:new Date().toLocaleDateString('en-CA')}" data-id="${old?old.id:''}"`);
 if(old){const el=$('#sheet form').elements;el.note.value=old.note;el.amount.value=old.amount;el.payer.value=old.payer;m.forEach(x=>el['s_'+x.user_id].value=old.shares.find(s=>s.user_id==x.user_id)?.amount??0)}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-f]:is(button)');if(!b||b.closest('form'))return;const d=b.dataset,f=d.f;
 if(f=='open'||f=='back'){G=d.g||null;return draw()}
 if(f=='new')return form('new','New group',input('name','Group name','maxlength="60" required')+myName(),'Create');
 if(f=='join')return form('join','Join a group',input('code','Invite link or code',`required value="${esc(CODE)}"`)+myName(),'Join');
 if(f=='friend')return form('friend','Friend paid for me',input('n','Friend’s name','maxlength="40" required')+input('what','What for?','maxlength="60" required')+money('a','Your share ₹'),'Add');
 if(f=='exp')return expense(d.g,d.tx);
 if(f=='edit'){const old=D.gx.find(x=>x.id==d.id);return expense(old.group_id,null,old)}
 if(f=='invite'){const link=location.origin+'/?join='+D.g.find(x=>x.id==G).invite;return sheet(`<h2>Invite link</h2><p style="overflow-wrap:anywhere">${esc(link)}</p>${btn('copy','Copy link',`data-l="${esc(link)}"`,'p')}<small>Anyone with this link can join. Friends using the app paste it under Join with invite.</small>`)}
 if(f=='copy'){await navigator.clipboard?.writeText(d.l);return alert('Link copied.')}
 if(f=='pay'||f=='got'){const t=f=='pay'&&mine(d.a);return form('settle',(f=='pay'?'You paid ':'You received from ')+esc(who(G,d.u)),money('a','Amount ₹',`required value="${d.a}"`)+(t?`<small>Your SMS payment to ${esc(t.receiver)} will be left out of spending.</small>`:''),'Save',`data-u="${d.u}" data-dir="${f}" data-tx="${t?t.id:''}"`)}
 if(f=='del'&&!d.sure){d.sure=1;b.textContent='Tap again';return}
 if(f=='del')ok(await db.rpc('delete_gx',{p_id:d.id}));
 if(f=='ok')ok(await db.rpc('confirm_payment',{p_id:d.id}));
 if(f=='link')ok(await db.rpc('link_tx',{p_gx:d.id,p_tx:d.tx}));
 if(f=='done')ok(await db.from('owed').update({settled:true,settled_on:new Date().toLocaleDateString('en-CA')}).in('id',d.ids.split(',')));
 load()});
document.addEventListener('submit',async e=>{const el=e.target,f=el.dataset.f;if(f==null||f=='chat')return;e.preventDefault();const v=Object.fromEntries(new FormData(el)),d=el.dataset;
 if(f=='new')G=ok(await db.rpc('create_group',{p_name:v.name.trim(),p_me:v.me.trim()}));
 if(f=='join'){G=ok(await db.rpc('join_group',{p_code:v.code.trim().split('join=').pop(),p_me:v.me.trim()}));history.replaceState(null,'','/')}
 if(f=='friend'){const r='friend:'+v.what.trim();ok(await db.from('labels').upsert({user_id:user.id,receiver:r,name:v.what.trim()}));
  ok(await db.from('tx').insert({receiver:r,amount:v.a,share:v.a,day:new Date().toLocaleDateString('en-CA')}));ok(await db.from('owed').insert({friend:cap(v.n),amount:v.a,note:v.what.trim(),i_owe:true}))}
 if(f=='settle')ok(await db.rpc('settle',{p_group:G,p_from:d.dir=='pay'?user.id:d.u,p_to:d.dir=='pay'?d.u:user.id,p_amount:v.a,p_tx:d.tx||null}));
 if(f=='exp'){const total=Math.round(v.amount*100),keys=Object.keys(v).filter(k=>k.startsWith('s_')),blank=keys.filter(k=>v[k]===''),rest=total-keys.reduce((a,k)=>a+Math.round((v[k]||0)*100),0);
  if(rest<0||(!blank.length&&rest))return alert('Shares must add up to the total.');
  const s={},each=blank.length?Math.floor(rest/blank.length):0;
  keys.forEach(k=>{const c=v[k]===''?each+(k==blank[0]?rest-each*blank.length:0):Math.round(v[k]*100);if(c)s[k.slice(2)]=c/100});
  const linked=D.tx.find(x=>x.id==d.tx&&+x.amount==+v.amount),t=v.payer==user.id?(linked||(!d.id&&!d.tx&&mine(v.amount,d.day)))?.id:null;
  ok(await db.rpc(d.id?'edit_expense':'add_expense',{...(d.id&&{p_id:d.id}),p_group:d.g,p_payer:v.payer,p_note:v.note.trim(),p_amount:total/100,p_day:d.day,p_shares:s,p_tx:t||null}));G=d.g;tab='Friends'}
 $('#sheet').close();load()});
