const server=location.protocol==='http:'||location.protocol==='https:',localUser={name:'Agency',role:'Admin',manual:true}
let db,p,page=0,filter=-1,period=14,store,mode='Month',cursor=day(),range=30
const pages=['Overview','Campaigns','Content planner','Approvals','Lead CRM','Clients','Workspace','Brand kit & library','Publishing','Analytics','Team & tasks','Agency overview','Client portal','Social inbox','Listening','AI content ideas']
const icons=['layout-dashboard','megaphone','calendar-days','circle-check','users','boxes','settings','images','send','chart-no-axes-combined','list-checks','building-2','messages-square','inbox','radio','sparkles']
const guest=()=>db.user.role==='Client',creator=()=>db.user.role==='Creator',manage=()=>['Admin','Manager'].includes(db.user.role),admin=()=>db.user.role==='Admin'
const roleLabel=()=>admin()?'Founder · Start Smart':creator()?'Creative Team':guest()?'Client Portal':db.user.role
const dashboardTitle=()=>admin()?'Founder dashboard':creator()?'Creative team dashboard':guest()?'Client dashboard':'Overview'
const btn=(t,action,cls='')=>'<button type="button" class="'+cls+'" onclick="'+action+'">'+t+'</button>'
const optional=(...arg)=>field(...arg).replaceAll('required','')
const named=(t,k,a,v)=>'<label>'+t+'<select name="'+k+'">'+a.map(s=>'<option '+(s===v?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
const choice=(t,k,a,v,empty='None')=>'<label>'+t+'<select name="'+k+'"><option value="">'+empty+'</option>'+a.map(x=>'<option value="'+esc(x.id)+'" '+(v===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>'
const duo=(a,b)=>'<div class="duo">'+a+b+'</div>'
const card=(title,html,action='')=>'<section class="card"><div class="between wrap"><h2>'+title+'</h2>'+action+'</div>'+html+'</section>'
const table=(keys,rows)=>'<div class="scroll"><table><tr>'+keys.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table></div>'
const chip=x=>'<span class="pill '+([1,5,6,7].includes(x.state)?'amber':x.state===0?'gray':'')+'">'+states[x.state]+'</span>'
function warn(e){let n=$('#notice');if(n&&dlg.open)n.textContent=e.message;else alert(e.message)}
window.addEventListener('unhandledrejection',e=>warn(e.reason))
async function api(route,data){
let res=await fetch('/'+route,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
if(res.status===401)location.reload()
if(res.ok&&route==='report')return res.blob()
let result=await res.json();check(res.ok,result.error);return result}
function indexed(){return new Promise((yes,no)=>{let r=indexedDB.open('StartSmartV2',1);r.onupgradeneeded=()=>r.result.createObjectStore('work');r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)})}
function getLocal(value){return new Promise((yes,no)=>{let tx=store.transaction('work',value?'readwrite':'readonly'),s=tx.objectStore('work'),req=value?s.put(value,'data'):s.get('data');tx.oncomplete=()=>yes(req.result);tx.onabort=()=>no(tx.error)})}
function demo(){
let a=sample();a.members=[{name:'Maya',role:'Designer'},{name:'Alex',role:'Creator'}];a.posts.forEach((t,i)=>t.owner=a.members[i%2].name);a.posts[2].state=5
for(let i=0;i<6;i++)a.posts.push({title:['Booking tips','A founder’s morning','Demo highlights','Feature digest','The calendar tour','One link'][i],state:4,c:i%4,date:day(-2-i*3),copy:['Choose the meeting length before sharing your booking link.','Reserve the first hour of the day for focused work.','Watch a booking appear on your calendar.','This month we added more flexible meeting times.','Adjust your availability before the week starts.','Send a single booking link to each new client.'][i],metrics:numbers({Reach:960+i*175,Impressions:1800+i*320,Likes:41+5*i,Comments:6+i,Shares:9+i,'New followers':12+i,'Website visits':35+i})})
return normalize(a)}
async function init(){
if(server){
if(location.hash.startsWith('#review-'))return publicPage(location.hash.slice(8));db=await api('state')
if(!db.user)return login(db.setup)}
else{
store=await indexed()
db=await getLocal()
if(!db){
db=JSON.parse(localStorage.getItem('orbitV1')||'null')||{products:[demo()],idx:0}
db.products.forEach(normalize);db.user=localUser;await getLocal(db)}}
if(!server&&!db.sampleClientsV1){addSampleClients(db.products);db.sampleClientsV1=true;await getLocal(db)}
if(!server&&db.products.some(x=>x.demo&&!x.messages)){db.products.forEach(sampleThread);await getLocal(db)}if(!server&&db.products.map(populateExamples).some(Boolean))await getLocal(db);p=db.products[db.idx||0];go(p&&location.hash==='#portal'?12:p&&location.hash==='#planner'?2:0)
if((admin()||creator())&&p){
let k='smartTaskBrief:'+(db.user?.name||db.user?.role||'')
try{
if(!sessionStorage.getItem(k)){
sessionStorage.setItem(k,'1')
setTimeout(()=>openDailyTasksPopup(),180)
}}catch{}}}
function login(first){
$('aside').style.display='none';$('main').style.margin=0
$('main').innerHTML='<div class="login card">'+brand+'<h2>'+(first?'Create agency administrator':'Sign in to your workspace')+'</h2><form>'+field('Username','name')+field('Password'+(first?' · 10+ characters':''),'password','','password')+'<p id="notice"></p><button class="primary">'+(first?'Create account':'Sign in')+'</button></form></div>'
$('form').onsubmit=async e=>{e.preventDefault();try{await api(first?'setup':'login',Object.fromEntries(new FormData(e.target)));location.reload()}catch(err){$('#notice').textContent=err.message}}}
function go(i,f=-1){if(i!==page)selected.clear();page=i;filter=f;dlg.close();$('aside').classList.remove('open');render()}
async function pick(i){
if(p===db.products[i])return
// Keep the current view, but drop selections and searches tied to the previous client.
topic='';scope=-1
selected.clear();focusPost=tagFilter=query=inboxSearch=''
p=db.products[i];db.idx=+i
go(page)
if(!server)await getLocal(db)}
async function act(op,d,id,next=page,f=filter){
let client=op==='profile'?id:p?.id,a={client,id,op,d,rev:db.rev}
if(op==='profile'){resetPortal();resetPlan()}if(server)db=await api('action',a)
else{let copy=structuredClone(db);apply(copy.products,localUser,a);await getLocal(copy);db=copy}
p=db.products.find(v=>v.id===client)||db.products.at(-1)
db.idx=db.products.indexOf(p)
if(!server&&op==='profile')await getLocal(db)
go(next,f)}
function reminders(){return p.posts.filter(x=>[1,9,5,7].includes(x.state)||x.state===3&&due(x)||x.state===6||x.syncError||x.notifyError)}
const isDark=()=>document.documentElement.dataset.theme==='dark'
function toggleTheme(){
let next=isDark()?'light':'dark'
document.documentElement.dataset.theme=next
localStorage.setItem('smartTheme',next)
let b=$('#themeToggle')
if(b){b.innerHTML=icon(next==='dark'?'sun':'moon')+'<span class="sr">'+(next==='dark'?'Switch to light mode':'Switch to dark mode')+'</span>';b.title=next==='dark'?'Switch to light mode':'Switch to dark mode'}
}
function alerts(){
modal('Reminders',postsList(reminders())+p.tasks.filter(t=>!t.done&&t.date<=day()).map(t=>'<p>'+esc(t.title)+' · '+esc(t.owner)+' · '+date(t.date)+'</p>').join(''),()=>dlg.close(),'Close')}
function render(){
recordPage()
let {pos,changed}=keepPlace();let navScroll=$('aside nav')?.clientHeight?$('aside nav').scrollTop:lastNavTop
let nav=guest()?[0,12,7,3,2,9]:creator()?[0,15,2,7,10,9,3,12,13]:!p?[0,5,6]:admin()?[0,11,5,15,1,2,12,7,3,8,13,14,9,4,10,6]:[0,2,12,1,7,3,8,13,14,9,4,10,6]
let count=p?.posts.filter(x=>[1,9,5].includes(x.state)).length
$('aside').id='sidePanel'
let sideMarkup='<div class="navhead">'+brand+'<button type="button" id="closeSide" title="Close sidebar" aria-label="Close sidebar" aria-controls="sidePanel" onclick="sidebarToggle(false)">'+icon('panel-left-close')+'</button></div><nav>'+nav.map(i=>(i===11&&!admin()?channelLinks()+'<small>Agency</small>':i===1&&!guest()?'<small>Marketing</small>':i===10&&admin()?channelLinks()+'<small>Operations</small>':'')+btn(icon(icons[i])+(i===0?dashboardTitle():pages[i])+(i===12?'<span class="msg-count"></span>':'')+(i===3&&count?'<span class="badge">'+count+'</span>':''),'go('+i+')',page===i?'active':'')).join('')+'</nav><div class="spacer"></div><div class="profile row"><button type="button" class="avatar" onclick="uploadProfileAvatar()" title="Update profile photo" style="padding:0;overflow:hidden;cursor:pointer">'+(db.user.avatar?'<img src="'+esc(db.user.avatar)+'" alt="" style="width:100%;height:100%;object-fit:cover;display:block">':esc(db.user.name[0]))+'</button><div class="grow"><b>'+esc(db.user.name)+'</b><small>'+(server?roleLabel():'Local workspace')+'</small></div>'+(server?btn(icon('log-out')+'<span class="sr">Sign out</span>','logout()','bare'):'')+'</div>'
updateShell(sideMarkup,'aside');$('aside nav').onscroll=e=>{if(e.target.isConnected)lastNavTop=e.target.scrollTop};let n=p?reminders().length+p.tasks.filter(t=>!t.done&&t.date<=day()).length:0
let clientHead=p?(db.products.length>1?clientPicker():'<div class="row" style="gap:9px">'+clientLogo(p)+'<b>'+esc(p.name)+'</b></div>'):''
let themeBtn='<button id="themeToggle" type="button" class="bare theme-toggle" title="'+(isDark()?'Switch to light mode':'Switch to dark mode')+'" aria-label="'+(isDark()?'Switch to light mode':'Switch to dark mode')+'" onclick="toggleTheme()">'+icon(isDark()?'sun':'moon')+'<span class="sr">Toggle theme</span></button>'
let headMarkup='<div class="row">'+'<button id="openSide" type="button" class="menu" title="Open sidebar" aria-label="Open sidebar" aria-controls="sidePanel" onclick="event.stopPropagation();sidebarToggle(true)">'+icon('panel-left-open')+'</button>'+clientHead+'</div><div class="row">'+themeBtn+(p?btn(icon('bell')+'<span class="sr">Reminders</span>'+(n?' '+n:''),'alerts()','bare')+(manage()?btn(icon('notebook-pen')+' Plan campaign','strategy()'):creator()?btn(icon('upload')+' Upload creative','upload()'):''):'')+'</div>'
updateShell(headMarkup,'header');let action=[null,manage()?['campaign','campaign']:null,['post','post'],null,manage()?['lead','lead']:null,admin()?['client','product']:null,null,['asset','upload'],null,null,['task','task'],admin()?['client','product']:null][page]
let intro=['Leads by current stage · Last '+period+' days','Track progress against each campaign’s lead target.','Plan production and review upcoming deadlines.','Manager review comes before client sign-off.','Manage enquiries and sales outcomes.','Manage client briefs, brand assets and account details.','Access, automation and data export.','Reusable images and videos for '+(p?.name||''),'Approved posts, delivery checks and performance data.','Performance by publication date.','Workload, assignments and deadlines.','Compare client activity across your workspaces.'][page]
if(!p&&page===0)action=admin()?['client','product']:null;let pageHeading=page===0?dashboardTitle():pages[page];let title='<div class="between wrap"><div><h1>'+pageHeading+'</h1>'+([0,12,1,7,5,2,4,8,9,10,11,13,14,15].includes(page)?'':'<p>'+esc(intro)+'</p>')+'</div>'+(!guest()&&action?btn(icon('plus')+' New '+action[0],action[1]+'()','primary'):'')+'</div>'
let cf='<select aria-label="Campaign filter" onchange="filter=+this.value;render()"><option value="-1">All campaigns</option>'+opts((p?.campaigns||[]).map(x=>x.name),filter)+'</select>'
let views=[()=>p?home():card('Welcome to Start Smart','<p>Add your first client to see upcoming content, campaign performance and leads here.</p>',view(5,'Clients')),()=>card('Campaigns',campaigns()),()=>planner(cf),()=>card('Awaiting review',postsList(p.posts.filter(x=>[1,9,5].includes(x.state))))+card('Revision requests',postsList(p.posts.filter(x=>x.state===6))),()=>card('Leads',p.leads.map((l,i)=>filter>=0&&l.c!==filter?'':btn('<span class="grow">'+esc(l.name)+'<small>'+esc(p.campaigns[l.c].name)+' · '+date(l.date)+'</small></span><span class="pill gray">'+stages[l.stage]+'</span>'+icon('chevron-right'),'lead('+i+')','entry')).join('')||empty('No leads recorded.'),cf),clients,workspace,library,queue,analytics,team,agency,portal,()=>inbox(false),()=>inbox(true),aiStudio]
$('#body').innerHTML=title+'<div class="stack">'+views[page]()+'</div>'
badge();syncNav();if($('aside nav').scrollTop!==navScroll)$('aside nav').scrollTop=navScroll;recoverScroll(pos,changed);if(page===12){if(changed){scrollFeed();mark()}else if($('#feed').scrollHeight-$('#feed').clientHeight-$('#feed').scrollTop<32)mark();$('#feed').onscroll=()=>{let f=$('#feed');if(f&&f.scrollHeight-f.clientHeight-f.scrollTop<32)mark()}}}
async function logout(){try{for(let k of Object.keys(sessionStorage))if(k.startsWith('smartTaskBrief'))sessionStorage.removeItem(k)}catch{}await api('logout',{});location.reload()}
function postsList(list,short=false){return list.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)).slice(0,short?4:undefined).map(x=>{
let a=p.assets.find(v=>v.id===x.asset)
return btn((a?.src&&(a.src.startsWith('data:image')||/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\//.test(a.src))?'<img class="thumb" src="'+esc(a.src)+'">':network(x.channel))+'<span class="grow"><b>'+esc(x.title)+'</b><small>'+esc(x.channel)+' · '+date(x.date)+(short?'':' · '+esc(x.time)+' · '+esc(x.owner||'Unassigned')+(x.auto?' · Auto':'')+(x.syncError?' · Metrics sync failed':'')+(x.notifyError?' · Reminder failed':'')+(x.state===3&&due(x)?' · Due now':''))+'</small></span>' +status(x),'post('+p.posts.indexOf(x)+')','entry')}).join('')||empty('No posts in this group.')}
function posts(){return postsList(p.posts.filter(x=>x.state!==4),true)}
function clients(){
let available=sampleBusinesses.filter(([name],i)=>!db.products.some(v=>v.sampleKey==='real-client-'+i||v.name.trim().toLowerCase()===name.toLowerCase())).length
let activeHandles=p?card('<span class="row" style="gap:10px;align-items:center">'+clientLogo(p)+'<span>Social handles &amp; direct publishing · '+esc(p.name)+'</span></span>',(p.accounts.length?'<div class="handle-list">'+p.accounts.map(a=>'<div class="handle-row"><div class="row">'+network(a.channel)+'<div><b>'+esc(a.channel)+' · '+esc(a.name)+'</b><small>'+(a.apiTarget?'ID: '+esc(a.apiTarget):'No API linked yet')+'</small></div></div><div class="row wrap"><span class="pill '+(a.connected?'':'gray')+'">'+(a.connected?'API Connected':'Handle only')+'</span>'+(manage()?btn(icon('send')+' Publish now','directPublishModal(&quot;'+a.id+'&quot;)',a.connected?'primary':'')+btn(a.connected?'Edit API':'Connect API','connectAccount(&quot;'+a.id+'&quot;)',a.connected?'':'primary'):'')+'</div></div>').join('')+'</div>':empty('Add this client’s Instagram, Facebook, LinkedIn, X, or WhatsApp handles to publish directly through Start Smart.')),manage()?btn(icon('plus')+' Add / Connect handle','connectAccount()','primary'):''):''
return activeHandles+(db.products.map((v,i)=>card('<span class="row" style="gap:10px;align-items:center">'+clientLogo(v)+'<span>'+esc(v.name)+'</span></span>','<p>'+esc(v.value)+'</p><p>'+esc(v.audience)+'</p><small>'+esc(v.brand||'')+(v.website?' · '+esc(v.website):'')+'</small><div class="row wrap">'+v.accounts.map(a=>'<span class="pill '+(a.connected?'':'gray')+'">'+network(a.channel)+' '+esc(a.channel+' · '+a.name)+(a.connected?' ✓':'')+'</span>').join('')+'</div>','<div class="row">'+(manage()?btn('Edit','product('+i+')'):'')+(v===p?'<span class="pill">Selected</span>':btn('Open profile','pick('+i+')','primary'))+'</div>')).join('')||card('Set up your first client','<p>Add a client to begin planning campaigns.</p>'))}
function account(){connectAccount()}
function connectAccount(id=''){
let existing=p.accounts.find(a=>a.id===id)||{}
let ch=existing.channel||'Instagram'
let labels={
Instagram:['Instagram Business Account ID','Meta Page Access Token (encrypted)'],
Facebook:['Facebook Page ID','Meta Page Access Token (encrypted)'],
LinkedIn:['LinkedIn Author URN (urn:li:organization:... or urn:li:person:...)','LinkedIn Access Token (encrypted)'],
X:['X Handle / Account Note (optional)','X Access Token or OAuth 2.0 User Token (encrypted)'],
WhatsApp:['WhatsApp Phone Number ID','WhatsApp Cloud Access Token (encrypted)']
}
let [tLabel,tokLabel]=labels[ch]||['Account / Page ID','API Access Token (encrypted)']
modal(id?'Connect API · '+esc(existing.name):'Add & connect client social handle',
duo(named('Platform','channel',['Instagram','Facebook','LinkedIn','X','WhatsApp',...channels.filter(c=>!['Instagram','Facebook','LinkedIn','X','WhatsApp'].includes(c))],ch),field('Handle / Display name','name',existing.name||''))+
optional(tLabel,'apiTarget',existing.apiTarget||'')+
optional(tokLabel,'apiToken','','password')+
optional('WhatsApp recipient numbers (comma-separated E.164, WhatsApp only)','apiExtra',existing.apiExtra||'')+
'<details><summary>X (Twitter) OAuth 1.0a keys (only needed for X media uploads)</summary>'+duo(optional('X API Key','apiKey','','password'),optional('X API Secret','apiKeySecret','','password'))+optional('X Access Token Secret','apiSecret','','password')+'</details>'+
'<small>Tokens are encrypted with AES-256-GCM in MongoDB and never sent back to the browser. Leave token blank to keep existing saved credentials.</small>'+
(id?'<div class="row wrap" style="margin-top:10px">'+(existing.connected?btn('Disconnect API','disconnectAccount(&quot;'+id+'&quot;)'):'')+btn('Remove handle','removeAccount(&quot;'+id+'&quot;)','danger-link')+'</div>':''),
async d=>{
let data=await api('account-connect',{client:p.id,id:id||undefined,...d})
db=data;p=db.products.find(v=>v.id===p.id)||db.products[0];dlg.close();go(page)
},'Save & connect')}
async function disconnectAccount(id){
if(!confirm('Clear saved API credentials for this handle?'))return
let data=await api('account-connect',{client:p.id,id,disconnect:true})
db=data;p=db.products.find(v=>v.id===p.id)||db.products[0];dlg.close();go(page)}
async function removeAccount(id){
if(!confirm('Remove this social handle from '+p.name+'?'))return
let data=await api('account-connect',{client:p.id,id,remove:true})
db=data;p=db.products.find(v=>v.id===p.id)||db.products[0];dlg.close();go(page)}
function directPublishModal(accountId){
let acc=p.accounts.find(a=>a.id===accountId)
if(!acc)return
let ready=p.posts.filter(x=>x.channel===acc.channel&&[2,3,7].includes(x.state))
let readyList=ready.length?'<h3>Publish an approved / scheduled post</h3>'+ready.map(x=>'<div class="upcoming"><div class="grow"><b>'+esc(x.title)+'</b><small>'+date(x.date)+' · '+esc(x.format)+'</small></div>'+btn(icon('send')+' Publish now','publishNow('+p.posts.indexOf(x)+')','primary')+'</div>').join(''):''
modal('Direct publish · '+esc(acc.channel)+' ('+esc(acc.name)+')',
(!acc.connected&&!channelConnected(acc.channel)?'<p id="notice" style="margin-bottom:10px">No API token connected for '+esc(acc.name)+' yet. Click Connect API first to publish directly.</p>':'')+
readyList+'<h3>Or compose & publish right now</h3>'+
duo(optional('Post title','title',acc.channel+' update'),named('Format','format',formats,acc.channel==='Instagram'?'Reel':'Post'))+
field('Caption','copy','','area')+
optional('Hashtags','tags')+
choice('Attach creative from library','asset',p.assets,'','None'),
async d=>{
let data=await api('publish-now',{client:p.id,quick:{...d,channel:acc.channel,account:acc.id}})
db=data;p=db.products.find(v=>v.id===p.id)||db.products[0];dlg.close();go(page)
},'Publish now to '+acc.channel)}
function fileData(file,max=8){check(file.size<=max*1024*1024,'Maximum size is '+max+' MB');return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)})}
function product(i=-1){let x=db.products[i]||{}
modal(i<0?'New client':'Edit client',field('Client or product name','name',x.name)+optional('Website URL (for AI captions & hashtags)','website',x.website,'url')+field('Target audience','audience',x.audience)+field('Product and customer problem','value',x.value,'area')+optional('Contact','contact',x.contact)+optional('Brand voice and guidelines','brand',x.brand,'area')+duo(field('Brand colour','color',x.color||'#353536','color'),'<label>Logo · 1 MB<input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>')+optional('Competitors and positioning notes','competitors',x.competitors,'area'),async d=>{if(d.image.size)d.logo=await fileData(d.image,1);delete d.image;await act('profile',d,x.id,5,-1)})}
function upload(){modal('Upload creative','<label>Image or video · up to 8 MB<input name="file" type="file" required accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm"></label>'+optional('Display name','name'),async d=>act('asset',{name:d.name||d.file.name,src:await fileData(d.file)}))}
function uploadProfileAvatar(){
if(!server)return
modal('Profile photo · '+esc(db.user.name),'<label>Upload profile picture (PNG / JPG / WebP · up to 1.5 MB)<input type="file" name="file" required accept="image/png,image/jpeg,image/webp,image/gif"></label>',async d=>{
let avatar=await fileData(d.file,1.5)
db=await api('profile-avatar',{avatar})
p=db.products.find(v=>v.id===p?.id)||db.products[0]
dlg.close()
if($('#notice'))$('#notice').textContent='Profile photo updated.'
render()},'Save photo')}
function media(a){if(!a||!a.src)return '';let s=a.src;if(s.startsWith('data:video')||/\.(mp4|webm)(\?|$)/i.test(s)||s.includes('/video/upload/'))return '<video preload="metadata" controls src="'+esc(s)+'"></video>';if(s.startsWith('data:application/pdf')||/\.pdf(\?|$)/i.test(s)||s.includes('/raw/upload/'))return '<div class="stat" style="align-items:center;justify-content:center;min-height:110px;text-align:center"><a href="'+esc(s)+'" target="_blank" rel="noopener" download="'+esc(a.name||'brand-guide.pdf')+'" class="link">Open / Download PDF ↗</a></div>';return '<img loading="lazy" decoding="async" class="preview" alt="'+esc(a.name)+'" src="'+esc(s)+'">'}
function clientBrandKitModal(){
let bk=p.brandKit||{}
let c1=bk.palette?.[0]?.hex||p.color||'#7a2e2e'
let c2=bk.palette?.[1]?.hex||'#c8a45d'
let c3=bk.palette?.[2]?.hex||'#f5f1ea'
modal('Update Brand Kit · '+esc(p.name),
'<label>Upload Brand Logo (PNG / JPG / WebP · up to 1.5 MB)<input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp,image/gif"></label>'+
'<div class="duo">'+field('Primary color','c1',c1,'color')+field('Secondary color','c2',c2,'color')+'</div>'+
optional('Accent / surface color','c3',c3,'color')+
optional('Brand voice & guidelines','voice',bk.voice||p.brand||'','area')+
optional('Typography / visual style','typography',bk.typography||'')+
optional('Brand hashtags','hashtags',bk.hashtags||''),
async d=>{
let payload={client:p.id,color:d.c1,voice:d.voice,brand:d.voice,typography:d.typography,hashtags:d.hashtags,palette:[{name:'Primary',hex:d.c1},{name:'Secondary',hex:d.c2},{name:'Surface',hex:d.c3||'#f5f1ea'}]}
if(d.logoFile?.size)payload.logo=await fileData(d.logoFile,1.5)
db=await api('client-brand-kit',payload)
p=db.products.find(v=>v.id===p.id)||db.products[0]
dlg.close()
if($('#notice'))$('#notice').textContent='Brand kit updated.'
render()},'Save Brand Kit')}
function clientUploadBrandAsset(){
modal('Add logo or brand asset','<label>Logo, image, PDF guide, or video (up to 8 MB)<input name="file" type="file" required accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,video/mp4,video/webm"></label>'+optional('Asset name','name'),async d=>{
let src=await fileData(d.file,8)
db=await api('client-brand-kit',{client:p.id,assetName:d.name||d.file.name,assetSrc:src})
p=db.products.find(v=>v.id===p.id)||db.products[0]
dlg.close()
if($('#notice'))$('#notice').textContent='Brand asset uploaded.'
render()},'Upload asset')}
let brandKitBusy=false
async function analyzeBrandWebsite(){
if(brandKitBusy||!p)return
let inp=$('#brandSiteUrl')
let url=(inp?.value||p.website||'').trim()
let statusEl=$('#brandKitStatus')
let btnEl=$('#brandAnalyzeBtn')
const setStatus=(msg,kind='info')=>{
if(statusEl)statusEl.innerHTML='<div style="margin:10px 0 0;padding:10px 12px;border-radius:10px;font-size:12.5px;font-weight:500;'+(kind==='ok'?'background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)':kind==='err'?'background:rgba(255,59,48,.12);color:#c62828;border:1px solid rgba(255,59,48,.28)':'background:rgba(0,113,227,.10);color:var(--accent);border:1px solid rgba(0,113,227,.22)')+'">'+esc(msg)+'</div>'}
if(!url){setStatus('Enter a company or client website URL first (e.g. https://example.com).','err');inp?.focus();return}
brandKitBusy=true
if(btnEl){btnEl.disabled=true;btnEl.innerHTML=icon('sparkles')+' Analyzing website…'}
setStatus('Scanning website content & generating Brand Kit + Reel/Post ideas with AI…','info')
try{
let r=await api('brand-kit-analyze',{client:p.id,website:url})
p.website=r.website||url
p.brandKit=r.brandKit
brandKitBusy=false
render()
let st=$('#brandKitStatus')
if(st)st.innerHTML='<div style="margin:10px 0 0;padding:10px 12px;border-radius:10px;font-size:12.5px;font-weight:500;background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)">✓ Website analyzed by '+esc(r.brandKit?.provider||'AI')+' ('+esc(r.brandKit?.model||'')+'). Brand Kit &amp; '+(r.brandKit?.ideas?.length||0)+' content ideas saved.</div>'
}catch(e){
brandKitBusy=false
if(btnEl&&btnEl.isConnected){btnEl.disabled=false;btnEl.innerHTML=icon('sparkles')+' Analyze website with AI'}
setStatus(e.message||'Could not analyze website right now.','err')}}
async function applyBrandKitToProfile(){
if(!p?.brandKit)return
try{
db=await api('brand-kit-apply',{client:p.id})
p=db.products.find(v=>v.id===p.id)||db.products[0]
if($('#notice'))$('#notice').textContent='Brand Kit applied to '+p.name+'’s client profile.'
render()
}catch(e){warn(e)}}
async function createDraftFromBrandIdea(idx){
let idea=p?.brandKit?.ideas?.[idx]
if(!idea||!p.campaigns.length)return
let ch=channels.includes(idea.channel)?idea.channel:p.campaigns[0].channel
let fmt=formats.includes(idea.format)?idea.format:'Post'
let cIdx=Math.max(0,p.campaigns.findIndex(c=>c.channel===ch))
await act('post',{c:cIdx,title:idea.title,copy:idea.hook,tags:idea.tags||'',direction:idea.direction||'',channel:ch,format:fmt,date:day(2),time:'10:00'},null,2,-1)}
function copyHex(hex){
navigator.clipboard?.writeText(hex).then(()=>{if($('#notice'))$('#notice').textContent='Copied '+hex+' to clipboard.'}).catch(()=>{})}
function library(){
let bk=p.brandKit||null
let swatches=bk?.palette?.length?'<div class="row wrap" style="gap:10px;margin:8px 0">'+bk.palette.map(c=>'<button type="button" onclick="copyHex(&quot;'+esc(c.hex)+'&quot;)" style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;font-size:12px"><span style="width:16px;height:16px;border-radius:999px;border:1px solid rgba(0,0,0,.15);background:'+esc(c.hex)+'"></span><b>'+esc(c.name)+'</b><small style="margin:0">'+esc(c.hex)+'</small></button>').join('')+'</div>':''
let pillars=bk?.pillars?.length?'<div class="row wrap" style="gap:8px;margin:8px 0">'+bk.pillars.map(x=>'<span class="pill">'+esc(x)+'</span>').join('')+'</div>':''
if(guest()){
let clientKitBody='<div style="display:grid;gap:14px">'+
'<div class="row" style="gap:12px;align-items:center">'+clientLogo(p)+'<div><b>'+esc(p.name)+' Brand Kit</b><small>Upload your logos, colors, guidelines, and brand files for your marketing team.</small></div></div>'+
(swatches?'<div><small style="font-weight:600">Brand colors (click to copy)</small>'+swatches+'</div>':'')+
'<div class="grid">'+
(bk?.voice||p.brand?'<div class="stat"><small>Brand voice &amp; guidelines</small><p>'+esc(bk?.voice||p.brand)+'</p></div>':'')+
(bk?.typography?'<div class="stat"><small>Visual &amp; typography style</small><p>'+esc(bk.typography)+'</p></div>':'')+
(bk?.hashtags?'<div class="stat"><small>Brand hashtags</small><p style="color:var(--accent)">'+esc(bk.hashtags)+'</p></div>':'')+
'</div>'+
(pillars?'<div><small style="font-weight:600">Brand pillars</small>'+pillars+'</div>':'')+
'</div>'
return card('Brand kit',clientKitBody,'<div class="row wrap">'+btn(icon('upload')+' Add logo / asset','clientUploadBrandAsset()','primary')+btn('Edit brand kit','clientBrandKitModal()')+'</div>')+card('Brand logos & assets','<div class="assets">'+(p.assets.map(a=>'<div>'+media(a)+'<b>'+esc(a.name)+'</b></div>').join('')||empty('Upload your brand logos, colour guides, PDFs, or reference photos for your agency team.'))+'</div>',btn(icon('plus')+' Upload asset','clientUploadBrandAsset()'))
}
let siteVal=p.website||bk?.website||''
let kitDetails=bk?
'<div style="margin-top:16px;display:grid;gap:14px">'+
'<div class="between wrap"><div><span class="role-tag">AI Brand Kit · '+esc(bk.provider||'AI')+(bk.model?' ('+esc(bk.model)+')':'')+'</span>'+(bk.analyzedAt?'<small style="display:inline;margin-left:8px">Updated '+date(bk.analyzedAt.slice(0,10))+'</small>':'')+'</div>'+(manage()?btn('Apply to client profile','applyBrandKitToProfile()'):'')+'</div>'+
(bk.summary?'<p style="margin:0">'+esc(bk.summary)+'</p>':'')+
(swatches?'<div><small style="font-weight:600">Color palette (click to copy)</small>'+swatches+'</div>':'')+
'<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">'+
(bk.voice?'<div class="stat"><small>Brand voice &amp; tone</small><p style="margin:6px 0 0;font-size:13px;line-height:1.45">'+esc(bk.voice)+'</p></div>':'')+
(bk.audience?'<div class="stat"><small>Target audience</small><p style="margin:6px 0 0;font-size:13px;line-height:1.45">'+esc(bk.audience)+'</p></div>':'')+
(bk.valueProp?'<div class="stat"><small>Value proposition</small><p style="margin:6px 0 0;font-size:13px;line-height:1.45">'+esc(bk.valueProp)+'</p></div>':'')+
(bk.typography?'<div class="stat"><small>Visual &amp; typography style</small><p style="margin:6px 0 0;font-size:13px;line-height:1.45">'+esc(bk.typography)+'</p></div>':'')+
'</div>'+
(pillars?'<div><small style="font-weight:600">Content pillars</small>'+pillars+'</div>':'')+
(bk.hashtags?'<div><small style="font-weight:600">Brand hashtag bank</small><p style="margin:4px 0 0;font-size:13px;color:var(--accent)">'+esc(bk.hashtags)+'</p></div>':'')+
'</div>':
'<p style="margin-top:12px"><small>Paste '+esc(p.name)+'’s website URL above and click <b>Analyze website with AI</b> to generate their Brand Kit (voice, audience, colors, pillars, hashtags) plus tailored Reel &amp; Post content ideas.</small></p>'
let kitIdeas=bk?.ideas?.length?card('Website-based Reel & Post ideas','<div class="ai-chat-ideas">'+bk.ideas.map((idea,ii)=>'<div class="ai-option"><div class="between wrap"><div><b>'+esc(idea.title)+'</b><small style="display:inline;margin-left:8px">'+esc(idea.channel)+' · '+esc(idea.format)+'</small></div>'+(p.campaigns.length?btn(icon('plus')+' Create draft','createDraftFromBrandIdea('+ii+')','primary'):'')+'</div><p>'+esc(idea.hook)+'</p><small>'+esc(idea.tags||'')+'</small>'+(idea.why?'<p class="ai-why"><b>Website angle:</b> '+esc(idea.why)+(idea.direction?' · <b>Visual:</b> '+esc(idea.direction):'')+'</p>':'')+'</div>').join('')+'</div>','<small>Generated from '+esc(bk.website)+'</small>'):''
let brandCard=card('Brand kit & AI website analyzer',
'<form onsubmit="event.preventDefault();analyzeBrandWebsite()" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><input id="brandSiteUrl" type="url" value="'+esc(siteVal)+'" placeholder="https://yourclientwebsite.com" style="flex:1 1 280px;margin:0">'+(server?'<button type="submit" id="brandAnalyzeBtn" class="primary" style="width:auto;margin:0" '+(brandKitBusy?'disabled':'')+'>'+icon('sparkles')+' '+(brandKitBusy?'Analyzing website…':'Analyze website with AI')+'</button>':'')+'</form><div id="brandKitStatus"></div>'+kitDetails,
siteVal?'<a href="'+esc(/^https?:\/\//i.test(siteVal)?siteVal:'https://'+siteVal)+'" target="_blank" rel="noopener">Visit site ↗</a>':'')
return brandCard+kitIdeas+card('Creative assets','<div class="assets">'+(p.assets.map(a=>'<div>'+media(a)+'<b>'+esc(a.name)+'</b></div>').join('')||empty('Upload an image or video to attach it to a post.'))+'</div>','<a href="https://www.canva.com/" target="_blank" rel="noopener">Open Canva ↗</a>')}
function agency(){return card('Client performance',table(['Client','Campaigns','In review','Scheduled','Published','Reach','Leads'],db.products.map((v,i)=>{let m=stats(v,'0000','9999');return [btn(esc(v.name)+(v.demo?' · Sample':''),'pick('+i+')','link'),v.campaigns.length,v.posts.filter(t=>[1,5].includes(t.state)).length,v.posts.filter(t=>t.state===3).length,m.Published,m.Reach,v.leads.length]})))}
function owners(t){return named('Assigned to','owner',['',...new Set([...p.members.map(m=>m.name),t.owner].filter(Boolean))],t.owner||'')}
const PRIORITIES={
P1:{code:'P1',label:'P1 · 6 hrs',sla:6,title:'P1 — High Priority (6 hours)',cls:'prio-p1',rank:1},
P2:{code:'P2',label:'P2 · 24 hrs',sla:24,title:'P2 — Medium Priority (24 hours)',cls:'prio-p2',rank:2},
P3:{code:'P3',label:'P3 · 48 hrs',sla:48,title:'P3 — Standard Priority (48 hours)',cls:'prio-p3',rank:3}
}
function prioMeta(code){return PRIORITIES[code]||PRIORITIES.P2}
function prioBadge(t){let m=prioMeta(t?.priority);return '<span class="prio-tag '+m.cls+'"><i class="prio-dot"></i>'+m.code+' · '+m.sla+'h</span>'}
function prioLegend(){return '<div class="prio-legend row wrap"><span class="prio-tag prio-p1"><i class="prio-dot"></i>P1 · 6h</span><span class="prio-tag prio-p2"><i class="prio-dot"></i>P2 · 24h</span><span class="prio-tag prio-p3"><i class="prio-dot"></i>P3 · 48h</span></div>'}
function allTasksAcrossClients(){
let out=[]
for(let ci=0;ci<db.products.length;ci++){
let c=db.products[ci]
for(let ti=0;ti<(c.tasks||[]).length;ti++){
let t=c.tasks[ti]
out.push({client:c,clientIdx:ci,task:t,taskIdx:ti,prio:prioMeta(t.priority),isToday:t.date<=day()})
}}
return out.sort((a,b)=>(+!!a.task.done)-(+!!b.task.done)||a.prio.rank-b.prio.rank||a.task.date.localeCompare(b.task.date))}
function renderTaskItem(x,showClient=false,inPopup=false){
let t=x.task,m=x.prio
let overdue=!t.done&&t.date<day()
let doneInfo=t.done?(t.completedAt?'Completed '+date(t.completedAt.slice(0,10))+(t.completedBy?' by '+esc(t.completedBy):''):'Completed'):''
let meta=[
showClient?esc(x.client.name):'',
esc(t.owner||'Unassigned'),
t.done?doneInfo:(overdue?'<span class="task-overdue">Overdue · '+date(t.date)+'</span>':'Due '+date(t.date)),
t.category==='generic'?'Generic':(x.isToday?'Today':'Priority')
].filter(Boolean).join(' · ')
return '<div class="task-row'+(t.done?' task-done':'')+'"><div class="task-main" onclick="task('+x.taskIdx+','+x.clientIdx+')"><div class="task-title-line"><span class="prio-dot '+m.cls+'" title="'+m.title+'"></span><b>'+esc(t.title)+'</b><span class="task-sla '+m.cls+'">'+m.code+' · '+m.sla+'h</span></div><small>'+meta+(t.notes?' — '+esc(t.notes.slice(0,80)):'')+'</small></div><button type="button" class="task-check" onclick="quickToggleTask('+x.clientIdx+','+x.taskIdx+','+(inPopup?'true':'false')+')">'+(t.done?'Reopen':'Done')+'</button></div>'}
async function quickToggleTask(clientIdx,taskIdx,reopenPopup=false){
let target=db.products[clientIdx];if(!target||!target.tasks[taskIdx])return
let t=target.tasks[taskIdx]
let d={title:t.title,owner:t.owner||'',date:t.date||day(),priority:t.priority||'P2',category:t.category||'priority',notes:t.notes||'',dueAt:t.dueAt||'',done:t.done?'0':'1'}
let prevClient=p
if(target!==p)p=target
await act('task',d,taskIdx,page,filter)
if(prevClient)p=db.products.find(v=>v.id===prevClient.id)||p
if(reopenPopup)openDailyTasksPopup()}
function task(i=-1,clientIdx=-1){
let targetClient=clientIdx>=0&&db.products[clientIdx]?db.products[clientIdx]:p
let x=targetClient?.tasks?.[i]||{}
let memberNames=[...new Set([...(targetClient?.members||[]).map(m=>m.name),...((db.users||[]).filter(u=>u.role==='Creator'||u.role==='Manager').map(u=>u.name)),x.owner].filter(Boolean))]
let clientSelect=admin()&&i<0?'<label>Client workspace<select name="clientIdx">'+db.products.map((c,ci)=>'<option value="'+ci+'" '+(c===targetClient?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>':''
let prioSelect='<label>Priority &amp; SLA<select name="priority"><option value="P1" '+((x.priority||'P2')==='P1'?'selected':'')+'>P1 — High Priority (6 hours · Red)</option><option value="P2" '+((x.priority||'P2')==='P2'?'selected':'')+'>P2 — Medium Priority (24 hours · Yellow)</option><option value="P3" '+((x.priority||'P2')==='P3'?'selected':'')+'>P3 — Standard Priority (48 hours · Blue)</option></select></label>'
let catSelect='<label>Task list<select name="category"><option value="priority" '+((x.category||'priority')==='priority'?'selected':'')+'>Today / Priority Task</option><option value="generic" '+((x.category||'priority')==='generic'?'selected':'')+'>Generic Task</option></select></label>'
modal(i<0?'Assign task':'Edit task',
clientSelect+
field('Task title','title',x.title)+
duo(named('Assign to (Creative Team)','owner',['',...memberNames],x.owner||''),prioSelect)+
duo(catSelect,field('Target date','date',x.date||day(),'date'))+
optional('Task instructions / notes','notes',x.notes,'area')+
sel('Progress','done',['Open','Done'],+!!x.done),
async d=>{
let chosen=d.clientIdx!=null?db.products[+d.clientIdx]:targetClient
delete d.clientIdx
let prev=p
if(chosen&&chosen!==p)p=chosen
await act('task',d,i<0?null:i)
if(prev)p=db.products.find(v=>v.id===prev.id)||p
},i<0?'Assign task':'Save task')}
function openDailyTasksPopup(){
if(!admin()&&!creator())return
let list=admin()?allTasksAcrossClients():(p.tasks||[]).map((t,ti)=>({client:p,clientIdx:db.products.indexOf(p),task:t,taskIdx:ti,prio:prioMeta(t.priority),isToday:t.date<=day()})).sort((a,b)=>(+!!a.task.done)-(+!!b.task.done)||a.prio.rank-b.prio.rank||a.task.date.localeCompare(b.task.date))
let open=list.filter(x=>!x.task.done)
let p1=open.filter(x=>x.prio.code==='P1').length
let p2=open.filter(x=>x.prio.code==='P2').length
let p3=open.filter(x=>x.prio.code==='P3').length
let todayPriority=open.filter(x=>x.isToday||x.task.category==='priority'||x.prio.code==='P1')
let genericList=open.filter(x=>x.task.category==='generic'&&!x.isToday&&x.prio.code!=='P1')
let title=admin()?'Founder Daily Task Briefing · '+date(day()):'Today’s Priority & Assigned Tasks · '+date(day())
let summary='<div class="task-brief-bar between wrap"><div class="row wrap" style="gap:14px"><span class="prio-badge prio-p1">P1 · 6 hrs: '+p1+'</span><span class="prio-badge prio-p2">P2 · 24 hrs: '+p2+'</span><span class="prio-badge prio-p3">P3 · 48 hrs: '+p3+'</span></div>'+(admin()||manage()?btn(icon('plus')+' Assign task','task(-1)','primary'):'')+'</div>'
let completedList=list.filter(x=>x.task.done).sort((a,b)=>(b.task.completedAt||b.task.date||'').localeCompare(a.task.completedAt||a.task.date||''))
let body=summary+
'<div class="task-popup-scroll">'+
'<div class="task-popup-section"><h3>Today’s &amp; Priority Tasks ('+todayPriority.length+')</h3>'+(todayPriority.length?todayPriority.map(x=>renderTaskItem(x,admin(),true)).join(''):empty('No P1/P2 or today tasks pending!'))+'</div>'+
'<div class="task-popup-section" style="margin-top:18px"><h3>Generic Task List ('+genericList.length+')</h3>'+(genericList.length?genericList.map(x=>renderTaskItem(x,admin(),true)).join(''):empty('No generic tasks queued.'))+'</div>'+
(completedList.length?'<details class="task-popup-section" style="margin-top:18px"><summary style="cursor:pointer;font-size:13px;font-weight:600;color:var(--muted)">Completed tasks history ('+completedList.length+')</summary><div style="margin-top:8px">'+completedList.slice(0,15).map(x=>renderTaskItem(x,admin(),true)).join('')+'</div></details>':'')+
'</div>'
modal(title,body,()=>dlg.close(),'Got it')
dlg.className='wide-editor task-brief-modal'}
function member(){modal('Team member',field('Name','name')+named('Responsibility','role',['Designer','Creator','Manager','Analyst']),d=>act('member',d))}
let editingMeetingIdx=-1
function todaysMom(){
let idx=(p.meetings||[]).findIndex(m=>m.date===day())
meetingModal(idx,'Wispr Flow')}
async function generateMom(){
let f=dlg.querySelector('form');if(!f)return
let d=Object.fromEntries(new FormData(f))
let existingVoice=editingMeetingIdx>=0?(p.meetings?.[editingMeetingIdx]?.voice||''):''
let voice=modalVoice?.dataUrl||existingVoice||''
let statusEl=dlg.querySelector('#momStatus')
let genBtn=dlg.querySelector('#momGenBtn')
const setStatus=(msg,kind='info')=>{
if(statusEl)statusEl.innerHTML='<div style="margin:6px 0 12px;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:500;'+(kind==='ok'?'background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)':kind==='err'?'background:rgba(255,59,48,.12);color:#c62828;border:1px solid rgba(255,59,48,.28)':'background:rgba(0,113,227,.10);color:var(--accent);border:1px solid rgba(0,113,227,.22)')+'">'+esc(msg)+'</div>'
if($('#notice'))$('#notice').textContent=msg}
if(!d.transcript?.trim()&&!voice){setStatus('Click the Wispr Flow box and dictate (Ctrl+Win / Fn), paste notes, or record audio first.','err');return}
if(genBtn){genBtn.disabled=true;genBtn.innerHTML=icon('sparkles')+' Generating MOM…'}
setStatus('Analyzing transcript with Gemini AI…','info')
try{
let r=await api('mom-generate',{client:p.id,date:d.date||day(),transcript:d.transcript||'',voice})
if(!f.isConnected||!dlg.open)return
if(r.title)f.elements.title.value=r.title
if(r.attendees)f.elements.attendees.value=r.attendees
if(r.summary)f.elements.summary.value=r.summary
if(r.actions)f.elements.actions.value=r.actions
setStatus('✓ MOM generated by '+(r.provider||'AI')+' ('+(r.model||'')+') — fields filled below. Review and click Save MOM.','ok')
f.elements.summary?.scrollIntoView({behavior:'smooth',block:'center'})
}catch(e){
setStatus(e.message||'Could not generate MOM right now.','err')
}finally{
if(genBtn&&genBtn.isConnected){genBtn.disabled=false;genBtn.innerHTML=icon('sparkles')+' Generate MOM with AI'}}}
function copyMom(){
let f=dlg.querySelector('form');if(!f)return
let d=Object.fromEntries(new FormData(f))
let text=[
d.title||'Minutes of Meeting',
'Date: '+(d.date||day())+(d.attendees?' | Attendees: '+d.attendees:''),
d.summary?'\nSummary & Decisions:\n'+d.summary:'',
d.actions?'\nAction Items:\n'+d.actions:''
].filter(Boolean).join('\n')
navigator.clipboard?.writeText(text).then(()=>{
let statusEl=dlg.querySelector('#momStatus')
if(statusEl)statusEl.innerHTML='<div style="margin:6px 0 12px;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:500;background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)">✓ Formatted MOM copied to clipboard.</div>'
}).catch(()=>{})}
function toggleMomEmailBox(){
let box=dlg.querySelector('#momEmailPanel')
if(!box)return
box.hidden=!box.hidden
if(!box.hidden)box.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function downloadMomPdf(){
let f=dlg.querySelector('form');if(!f)return
let d=Object.fromEntries(new FormData(f))
let bytes=await momPdf({title:d.title,date:d.date||day(),source:d.source,attendees:d.attendees,summary:d.summary,actions:d.actions},p.name)
let safe=(p.name||'Client').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')
download(new Blob([bytes],{type:'application/pdf'}),'Start-Smart-'+safe+'-MOM-'+(d.date||day())+'.pdf')
let st=dlg.querySelector('#momStatus')
if(st)st.innerHTML='<div style="margin:6px 0 12px;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:500;background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)">✓ MOM PDF downloaded.</div>'}
async function sendMomNow(){
let f=dlg.querySelector('form');if(!f)return
let d=Object.fromEntries(new FormData(f))
let mode=dlg.querySelector('#momDeliveryMode')?.value||'both'
let to=(dlg.querySelector('#momMailTo')?.value||'').trim()
let cc=(dlg.querySelector('#momMailCc')?.value||'').trim()
let note=(dlg.querySelector('#momMailNote')?.value||'').trim()
let st=dlg.querySelector('#momStatus')
let sendBtn=dlg.querySelector('#momSendBtn')
const setSt=(msg,kind='info')=>{if(st)st.innerHTML='<div style="margin:6px 0 12px;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:500;'+(kind==='ok'?'background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)':kind==='err'?'background:rgba(255,59,48,.12);color:#c62828;border:1px solid rgba(255,59,48,.28)':'background:rgba(0,113,227,.10);color:var(--accent);border:1px solid rgba(0,113,227,.22)')+'">'+esc(msg)+'</div>'}
if(!d.summary?.trim()&&!d.actions?.trim()){setSt('Generate or enter the MOM summary / action items first.','err');return}
if(mode==='download'||mode==='both')await downloadMomPdf()
if(mode==='download')return
if(!to){setSt('Enter recipient email address(es) first.','err');dlg.querySelector('#momMailTo')?.focus();return}
if(sendBtn){sendBtn.disabled=true;sendBtn.textContent='Sending MOM…'}
setSt('Sending MOM email from '+(db.mailerInfo?.founderEmail||'shriram.hr@seenterprises.in')+'…','info')
try{
let r=await api('mom-send',{client:p.id,to,cc,note,title:d.title,date:d.date||day(),source:d.source,attendees:d.attendees,summary:d.summary,actions:d.actions})
setSt('✓ MOM emailed from '+(db.mailerInfo?.founderEmail||'shriram.hr@seenterprises.in')+' to '+r.to+' (PDF attached).','ok')
}catch(e){
setSt(e.message||'Could not send MOM email.','err')
}finally{
if(sendBtn&&sendBtn.isConnected){sendBtn.disabled=false;sendBtn.innerHTML=icon('send')+' Send MOM'}}}
function meetingModal(i=-1,defaultSource='Wispr Flow'){
editingMeetingIdx=i
let m=p.meetings?.[i]||{}
let mailInfo=db.mailerInfo||{founderEmail:'shriram.hr@seenterprises.in',configured:false}
let founderEmail=mailInfo.founderEmail||'shriram.hr@seenterprises.in'
let detectedEmail=(p.contact||'').match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0]||''
resetModalVoice()
modal(i<0?'Daily MOM · Wispr Flow & Voice':'Update MOM · '+date(m.date||day()),
'<div class="notice" style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:var(--surface-2);font-size:12.5px"><b>Wispr Flow → MOM:</b> 1) Click the dictation box below &amp; press your Wispr Flow hotkey (<b>Ctrl+Win</b> on Windows / <b>Fn</b> on Mac) — or record audio. 2) Click <b>Generate MOM with AI</b>. 3) Review, click <b>Save MOM</b>, or <b>Email / PDF MOM</b>.</div>'+
'<label>Wispr Flow dictation / raw meeting transcript<textarea name="transcript" rows="5" placeholder="Cursor is ready — press your Wispr Flow hotkey (Ctrl+Win / Fn) and speak your meeting notes, or paste a transcript…">'+esc(m.transcript||'')+'</textarea></label>'+
'<div class="row wrap" style="margin:10px 0 6px"><div id="modalVoiceBox"></div>'+(server?'<button type="button" id="momGenBtn" class="primary" onclick="generateMom()">'+icon('sparkles')+' Generate MOM with AI</button>':'')+btn('Copy MOM','copyMom()')+(server?btn(icon('send')+' Email / PDF MOM','toggleMomEmailBox()'):btn(icon('download')+' PDF','downloadMomPdf()'))+'</div><div id="momStatus"></div>'+
'<div id="momEmailPanel" hidden style="margin:8px 0 14px;padding:14px;border-radius:14px;background:var(--surface-2);border:1px solid rgba(15,23,42,.08)">'+
'<div class="between wrap" style="margin-bottom:8px"><b style="font-size:13px">Send MOM via Outlook</b><small style="margin:0">From: '+esc(founderEmail)+(mailInfo.configured?' · Ready':' · Configure mail')+'</small></div>'+
'<label>Delivery option<select id="momDeliveryMode"><option value="email">Send Email with PDF to Client / Team</option><option value="both">Download PDF &amp; Send Email</option><option value="download">Download PDF only</option></select></label>'+
'<div class="duo"><label>To (comma-separated for multiple)<input id="momMailTo" type="text" value="'+esc(detectedEmail)+'" placeholder="client@company.com, team@seenterprises.in"></label><label>CC (optional)<input id="momMailCc" type="text" placeholder="cc@company.com"></label></div>'+
'<label>Optional cover note<input id="momMailNote" type="text" placeholder="Hi team, here are the minutes and action items from today’s call."></label>'+
'<div class="row wrap" style="margin-top:8px"><button type="button" id="momSendBtn" class="primary" style="width:auto;margin:0" onclick="sendMomNow()">'+icon('send')+' Send MOM</button><button type="button" style="width:auto;margin:0" onclick="downloadMomPdf()">'+icon('download')+' Download PDF</button></div>'+
'</div>'+
field('Meeting title','title',m.title||(p.name+' · Daily MOM ('+day()+')'))+
duo(field('Date','date',m.date||day(),'date'),named('Capture source','source',['Wispr Flow','Direct recording','Typed notes'],m.source||defaultSource))+
optional('Attendees','attendees',m.attendees)+
optional('Summary & key decisions','summary',m.summary,'area')+
optional('Action items & owners','actions',m.actions,'area')+
(m.voice?voiceBubble(m):''),
d=>{if(modalRecording)throw Error('Stop recording before saving.');if(modalVoice){d.voice=modalVoice.dataUrl;d.voiceDuration=modalVoice.duration}else if(m.voice){d.voice=m.voice;d.voiceDuration=m.voiceDuration}resetModalVoice();return act('meeting',d,m.id||null)},'Save MOM')
renderModalVoice()
if(i<0)setTimeout(()=>dlg.querySelector('textarea[name="transcript"]')?.focus(),40)}
function team(){
let rows=p.members.map(m=>{let a=p.posts.filter(x=>x.owner===m.name),t=p.tasks.filter(x=>x.owner===m.name);return [esc(m.name),esc(m.role),t.filter(x=>!x.done).length,t.filter(x=>x.done).length,a.filter(x=>x.state!==4).length,a.filter(x=>x.state===4).length]})
let minutes=(p.meetings||[]).map((m,i)=>{let sum=(m.summary||'').trim();return btn('<span class="grow"><b>'+esc(m.title)+'</b><small>'+date(m.date)+' · '+esc(m.source||'Notes')+(m.attendees?' · '+esc(m.attendees):'')+'</small>'+(sum?'<p style="margin:5px 0 0">'+esc(sum.slice(0,140)+(sum.length>140?'…':''))+'</p>':'')+'</span>'+(m.voice?'<span class="pill gray">Audio</span>':'')+icon('chevron-right'),'meetingModal('+i+')','entry')}).join('')||empty('No meeting minutes recorded yet. Record directly or paste from Wispr Flow.')
let cIdx=db.products.indexOf(p)
let sortedTasks=(p.tasks||[]).map((t,ti)=>({client:p,clientIdx:cIdx,task:t,taskIdx:ti,prio:prioMeta(t.priority),isToday:t.date<=day()})).sort((a,b)=>(+!!a.task.done)-(+!!b.task.done)||a.prio.rank-b.prio.rank||a.task.date.localeCompare(b.task.date))
let openTasks=sortedTasks.filter(x=>!x.task.done)
let prioTasks=openTasks.filter(x=>x.isToday||x.task.category==='priority'||x.prio.code==='P1')
let genTasks=openTasks.filter(x=>x.task.category==='generic'&&!x.isToday&&x.prio.code!=='P1')
let doneTasks=sortedTasks.filter(x=>x.task.done).sort((a,b)=>(b.task.completedAt||b.task.date||'').localeCompare(a.task.completedAt||a.task.date||''))
return card('Today’s & priority tasks ('+prioTasks.length+')',prioLegend()+(prioTasks.map(x=>renderTaskItem(x,false,false)).join('')||empty('No priority tasks open.')),'<div class="row wrap">'+btn(icon('plus')+' Assign task','task(-1)','primary')+btn('Daily pop-up','openDailyTasksPopup()')+'</div>')+card('Generic task list ('+genTasks.length+')',genTasks.map(x=>renderTaskItem(x,false,false)).join('')||empty('No generic tasks queued.'),btn(icon('plus')+' Add generic task','task(-1)'))+card('Completed tasks history ('+doneTasks.length+')',doneTasks.map(x=>renderTaskItem(x,false,false)).join('')||empty('No completed tasks yet.'))+card('Meeting minutes & Wispr Flow MOM',minutes,'<div class="row wrap">'+btn(icon('mic')+((p.meetings||[]).some(m=>m.date===day())?' Update today’s MOM':' Today’s MOM (Wispr Flow)'),'todaysMom()','primary')+btn(icon('plus')+' New meeting','meetingModal()')+'</div>')+card('Team workload',table(['Member','Role','Open tasks','Done','Active posts','Published'],rows),manage()?btn('Add member','member()'):'')+card('Content assignments',postsList(p.posts.filter(t=>t.state!==4)))}
function move(n){
let d=new Date(cursor+'T12:00')
cursor=mode==='Week'?day(n*7,cursor):iso(new Date(d.getFullYear(),d.getMonth()+n,1))
render()}
function channelConnected(ch){
let pub=db.publishers||db.meta||{}
let perClient=p?.accounts?.some(a=>a.channel===ch&&a.connected)
return !!(perClient||db.hook||(ch==='Instagram'&&pub.instagram)||(ch==='Facebook'&&pub.facebook)||(ch==='LinkedIn'&&pub.linkedin)||(ch==='X'&&pub.x)||(ch==='WhatsApp'&&pub.whatsapp))}
function publishNow(i){
let x=p.posts[i],client=p.id
if(!x)return
let acc=p.accounts.find(a=>a.id===x.account)||p.accounts.find(a=>a.channel===x.channel&&a.connected)||p.accounts.find(a=>a.channel===x.channel)
let ready=channelConnected(x.channel)
let snippet=(x.copy||'').trim()
modal('Publish directly to '+esc(x.channel),
'<div class="confirm-preview">'+
'<div class="between wrap"><div class="row">'+network(x.channel)+'<div><b>'+esc(x.title)+'</b><small>'+esc(p.name)+(acc?' · '+esc(acc.name):'')+' · '+esc(x.format||'Post')+'</small></div></div><span class="pill '+(ready?'':'amber')+'">'+(ready?'API Ready':'API Not Linked')+'</span></div>'+
(snippet?'<p class="confirm-copy">'+esc(snippet.slice(0,220)+(snippet.length>220?'…':''))+'</p>':'')+
(x.tags?'<small class="confirm-tags">'+esc(x.tags)+'</small>':'')+
'</div>'+
(ready?'<p class="confirm-note">This will post immediately to <b>'+esc(x.channel)+'</b> without opening the app, mark it Published, and notify the client in the portal.</p>':'<p class="confirm-note">No '+esc(x.channel)+' API token is connected for <b>'+esc(p.name)+'</b> yet. Connect it first under Clients → Social handles.</p>'+btn('Connect '+esc(x.channel)+' API','connectAccount(&quot;'+(acc?.id||'')+'&quot;)','link')),
async ()=>{
let data=await api('publish-now',{client,post:x.id})
db=data;p=db.products.find(v=>v.id===client)||db.products[0];dlg.close();go(page)
},'Publish to '+x.channel+' now')}
function cancelPost(i){
let x=p.posts[i]
if(!x||!confirm('Cancel and delete "'+x.title+'"? This cannot be undone.'))return
return act('deletePost',{},x.id)}
function queue(){
let sched=p.posts.filter(x=>[3,8].includes(x.state)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))
let schedRows=sched.map(x=>{let idx=p.posts.indexOf(x);return '<div class="upcoming"><div class="when"><small>'+date(x.date).split(' ')[0]+'</small><b>'+new Date(x.date+'T12:00').getDate()+'</b></div>'+btn('<b>'+esc(x.title)+'</b><small>'+network(x.channel)+' '+esc(x.channel)+' · '+esc(x.time)+(x.auto?' · Auto-publish':' · Manual')+'</small>','post('+idx+')','name-link')+status(x)+(manage()&&x.state===3?'<div class="row">'+(server&&channelConnected(x.channel)?btn('Publish now','publishNow('+idx+')','primary'):'')+btn('Mark published','transition('+idx+',4)','link')+btn('Delete','cancelPost('+idx+')','danger-link')+'</div>':'')+'</div>'}).join('')||empty('No scheduled posts.')
let pub=db.publishers||db.meta||{}
let liveList=['Instagram','Facebook','LinkedIn','X','WhatsApp'].filter(k=>pub[k.toLowerCase()])
return card('Scheduled',schedRows,'<small>'+(liveList.length?'Connected: '+liveList.join(', '):db.hook?'Webhook configured':'Manual publishing')+'</small>')+card('Approved and ready',postsList(p.posts.filter(x=>x.state===2)))+card('Needs attention',postsList(p.posts.filter(x=>x.state===7||x.syncError)))+card('Published',postsList(p.posts.filter(x=>x.state===4)))}
function transition(i,next){let x=p.posts[i]
let text=({1:'Submit for Level 1 review',9:'Approve Level 1 → Founder review',5:x.state===9?'Founder approve → Client review':x.state===1?'Approve internally':'Send to client',6:'Request changes',2:x.state===5?'Approve for publishing':x.state===1?'Approve internally':'Return to approved',3:'Schedule post',4:'Confirm already published'})[next]
modal(text,'<p>'+esc(x.title)+' · '+date(x.date)+' '+x.time+'</p>'+(next===3?'<p>'+(due(x)?'This time has passed. Automatic delivery would run immediately. ':'')+'Manual scheduling adds a reminder only.</p>'+(db.hook&&x.account&&!p.demo?'<label class="row"><input type="checkbox" name="auto">Publish automatically at scheduled time (notifies client &amp; agency)</label>':''):'')+(next===4?'<p>Only confirm if the post is already live. This records today as the publication date.</p>':'')+(next===6?field:optional)(next===6?'Requested changes':'Comment or approval reference','note','','area'),d=>act('transition',{...d,next},x.id),text)}
function post(i=-1,s=day(1)){if(i===-1)return compose(s);
if(!p.campaigns.length)return campaign()
let x=p.posts[i]||{},edit=!guest()&&![4,8].includes(x.state)&&(manage()||i<0||[0,6].includes(x.state))
let actions=[]
if([0,6].includes(x.state)&&!guest()){
if(p.workflow==='Client only')actions.push([5,'Send to client'])
else if(p.workflow!=='None')actions.push([1,'Submit for review'])
if(manage()&&['None','Optional'].includes(p.workflow))actions.push([3,'Schedule'])}
if(x.state===1&&manage())actions.push([p.workflow==='Three stages'?9:(!p.workflow||p.workflow==='Two stages')?5:2,p.workflow==='Three stages'?'Approve → Founder (L2)':'Approve internally'],[6,'Request changes'])
if(x.state===9&&admin())actions.push([5,'Founder approve → Client (L3)'],[6,'Request changes'])
if(x.state===5&&(guest()||!server))actions.push([2,server?'Approve':'Record client approval'],[6,'Request changes'])
if(manage()&&x.state===2)actions.push([3,'Schedule'])
if(manage()&&[3,7].includes(x.state))actions.push([2,'Unschedule'])
if(manage()&&[2,3,7].includes(x.state))actions.push([4,'Mark published'])
let top=i<0?'':'<div class="row wrap toolbar">'+status(x)+btn(icon('message-square')+' Discuss','discuss(&quot;'+x.id+'&quot;)')+actions.map(([n,t])=>btn(t,'transition('+i+','+n+')',n===6?'':'primary')).join('')+(server&&manage()&&[2,3,7].includes(x.state)&&channelConnected(x.channel)?btn(icon('send')+' Publish now','publishNow('+i+')','primary'):'')+(x.state===4&&manage()?btn('Update metrics','measure('+i+')'):'')+(manage()&&![4,8].includes(x.state)?btn('Delete post','cancelPost('+i+')','danger-link'):'')+'</div><small>'+(x.state===9&&!admin()?'Waiting for Founder (Level 2) approval before sending to client.':x.state===5&&server&&!guest()?'Waiting for the client (Level 3) to sign in.':edit?'Save changes before taking a workflow action. Material edits restart review.':'')+'</small>'
let history=(x.history||[]).slice().reverse().map(h=>'<details><summary>'+esc(states[h.state]+' · '+h.by+' · '+new Date(h.at).toLocaleString())+'</summary><p>'+esc(h.note)+'</p><b>'+esc(h.title)+'</b><p>'+esc([h.copy,h.tags,h.direction,h.owner,h.date,h.time].filter(Boolean).join(' · '))+'</p>'+media(p.assets.find(a=>a.id===h.asset))+'</details>').join('')
let asset=''
let body=edit?field('Post title','title',x.title)+duo(assign(x),named('Format','format',formats,x.format))+duo(named('Channel','channel',channels,x.channel),optional('Labels','label',x.label))+duo(field('Planned date','date',x.date||s,'date'),field('Time','time',x.time||'10:00','time'))+optional('Approval deadline','deadline',x.deadline,'date')+duo(owners(x),choice('Account','account',p.accounts.map(a=>({...a,name:a.channel+' · '+a.name})),x.account,'Manual'))+field('Caption','copy',x.copy,'area')+(server&&[0,6].includes(x.state)?'<div id="liveEdit">'+btn('Edit caption together','startLive('+i+')','link')+'</div>':'')+optional('Hashtags','tags',x.tags)+optional('First comment','first',x.first)+optional('Media description','alt',x.alt)+(server?aiCaptionBar('suggest()')+'<div id="aiSuggestions"></div>':'')+optional('Creative direction','direction',x.direction)+choice('Library asset','asset',p.assets,x.asset)+galleryPicker(x)+'<div id="preview"></div>'+optional('Canva or design URL','link',x.link,'url')+optional('Revision note','note'): '<p>'+esc([x.channel,x.format,x.date,x.time,x.owner].filter(Boolean).join(' · '))+'</p><h3>'+esc(x.title)+'</h3><p class="copy">'+esc(x.copy)+'</p><p>'+esc(x.tags||'')+'</p><p>'+esc(x.direction||'')+'</p>'+asset+(x.link?'<a target="_blank" rel="noopener" href="'+esc(x.link)+'">Open design ↗</a>':'')
modal(i<0?'New post':'Content editor',top+'<div class="split-edit"><div>'+body+'</div><div><div id="postview">'+mock(x)+'</div>'+teamFeedback(x,i)+'</div></div>'+(history?'<h3>Version and approval history</h3>'+history:''),d=>{if(!edit)return dlg.close();cursor=d.date;d.gallery=getExtra();return act('post',d,x.id,page===0?2:page,filter)},edit?'Save post':'Close')
dlg.className='wide-editor';if(edit)dlg.querySelector('form').oninput=e=>{dlg.querySelectorAll('.toolbar button').forEach(b=>b.disabled=true);$('#postview').innerHTML=mock({...x,...Object.fromEntries(new FormData(e.currentTarget)),gallery:getExtra()});refresh()}
}
function measure(i){let x=p.posts[i];modal('Post metrics','<p>'+esc(x.title)+'</p>'+metrics.map(k=>field(k,k,x.metrics?.[k]||0,'number').replace('min="1"','min="0"')).join(''),d=>act('metrics',d,x.id))}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
async function reportFile(i){
let r=p.reports[i],blob=r?.sample?new Blob([await pdf(report(p,r.from,r.to))],{type:'application/pdf'}):r?await api('report',{client:p.id,filename:r.filename}):new Blob([await pdf(report(p,day(1-range),day()))],{type:'application/pdf'})
download(blob,r?.filename||'Start-Smart-'+day()+'.pdf')}
function benchmark(i=-1){
let x=p.benchmarks?.[i]||{}
modal('Competitor snapshot',field('Competitor','name',x.name)+named('Channel','channel',channels,x.channel)+field('Observation date','date',x.date||day(),'date')+duo(field('Posts observed','count',x.count||1,'number'),field('Likes + comments + shares','interactions',x.interactions||0,'number').replace('min="1"','min="0"'))+field('Content angle or opportunity','topic',x.topic),d=>act('benchmark',d,i<0?null:i))}
function comparison(){
let rows=(p.benchmarks||[]).map((x,i)=>{
let own=p.posts.filter(t=>t.channel===x.channel&&t.state===4&&t.metrics&&(t.published||t.date)>=day(1-range)&&(t.published||t.date)<=day())
return [btn(esc(x.name),'benchmark('+i+')','link'),network(x.channel)+' '+esc(x.channel),date(x.date),x.count,(x.interactions/x.count).toFixed(1),own.length?(own.reduce((v,t)=>v+t.metrics.Likes+t.metrics.Comments+t.metrics.Shares,0)/own.length).toFixed(1):'—',esc(x.topic)]})
return card('Competitor comparison','<p>Compare interactions per post from your observations with measured posts on the same channel in the selected period.</p>'+(rows.length?table(['Competitor','Channel','Observed','Posts','Their average','Our average','Opportunity'],rows):''),btn('Add observation','benchmark()'))}
function exportReportModal(){
let fromDate=day(1-range),toDate=day()
let rep=report(p,fromDate,toDate),d=rep.delivery||{}
let mailInfo=db.mailerInfo||{founderEmail:'shriram.hr@seenterprises.in',configured:false}
let founderEmail=mailInfo.founderEmail||'shriram.hr@seenterprises.in'
let detectedEmail=(p.contact||'').match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0]||''
let defaultSubject=p.name+' — Performance & Delivery Report ('+fromDate+' to '+toDate+')'
let defaultNote='Hi '+p.name+' team,\n\nPlease find attached your performance & delivery report for '+fromDate+' to '+toDate+'.\n• Deliverables completed: '+d.postsDone+'/'+d.postsPlanned+' ('+d.postCompletionPct+'%)\n• On-time deadline adherence: '+d.onTimePct+'%\n• Team tasks completed: '+d.tasksDone+'/'+d.tasksGiven+' ('+d.taskCompletionPct+'%)\n• Overall status: '+d.verdict+'\n\nWarm regards,\nShriram · Start Smart'
modal('Download or Email Performance Report',
'<div class="notice" style="margin-bottom:12px;padding:10px 12px;border-radius:12px;background:var(--surface-2);font-size:12.5px"><b>Includes:</b> All engagement &amp; reach metrics, Activities Given vs. Done comparison, Deadline adherence (On-time vs. Delayed), and P1/P2/P3 task SLA performance.</div>'+
'<label>Delivery option<select name="deliveryMode" onchange="let f=this.form;let box=f.querySelector(&quot;#emailReportFields&quot;);if(box)box.style.display=this.value===&quot;download&quot;?&quot;none&quot;:&quot;block&quot;"><option value="both">Download PDF &amp; Send Email to Client</option><option value="download">Download PDF only</option><option value="email">Send Email to Client only</option></select></label>'+
'<div id="emailReportFields">'+
'<div style="margin:6px 0 10px;font-size:12.5px;color:var(--muted)"><b>Sender email:</b> '+esc(founderEmail)+' '+(mailInfo.configured?'<span class="pill" style="margin-left:6px">SMTP Ready</span>':'<span class="pill amber" style="margin-left:6px">Set SMTP_* in .env</span>')+'</div>'+
duo(optional('Client email (To)','to',detectedEmail,'email'),optional('CC (optional)','cc','','email'))+
optional('Email subject','subject',defaultSubject)+
optional('Cover note to client','note',defaultNote,'area')+
'</div><div id="reportSendStatus"></div>',
async formData=>{
let mode=formData.deliveryMode||'both'
let st=dlg.querySelector('#reportSendStatus')
const setSt=(msg,kind='info')=>{if(st)st.innerHTML='<div style="margin:8px 0 0;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:500;'+(kind==='ok'?'background:rgba(52,199,89,.14);color:#1b7f37;border:1px solid rgba(52,199,89,.32)':kind==='err'?'background:rgba(255,59,48,.12);color:#c62828;border:1px solid rgba(255,59,48,.28)':'background:rgba(0,113,227,.10);color:var(--accent);border:1px solid rgba(0,113,227,.22)')+'">'+esc(msg)+'</div>'}
if(mode==='download'||mode==='both'){
await reportFile()
}
if(mode==='email'||mode==='both'){
if(!formData.to||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.to.trim())){
setSt('Enter a valid client email address to send the report.','err')
throw Error('Enter a valid client email address.')
}
setSt('Sending report from '+founderEmail+' to '+formData.to+'…','info')
let res=await api('report-send',{client:p.id,from:fromDate,toDate,to:formData.to.trim(),cc:(formData.cc||'').trim(),subject:formData.subject,note:formData.note})
if($('#notice'))$('#notice').textContent='Report emailed from '+founderEmail+' to '+res.to+'.'
}else{
if($('#notice'))$('#notice').textContent='Performance & delivery PDF downloaded.'
}
dlg.close()
},'Run export')}
function analytics(){
let r=report(p,day(1-range),day()),m=r.total,d=r.delivery||{}
let verdictCls=d.verdict==='On Track'?'prio-p3':d.verdict==='Needs Attention'?'prio-p2':'prio-p1'
let deliveryCard=card('Activities given vs. done & deadline performance',
'<div class="between wrap" style="margin-bottom:12px"><span class="prio-badge '+verdictCls+'">Performance verdict: '+esc(d.verdict||'On Track')+' ('+(d.score??100)+'%)</span><small>Period: '+esc(r.from)+' to '+esc(r.to)+'</small></div>'+
'<div class="grid">'+
'<div class="stat"><small>Deliverables (Done / Given)</small><strong>'+(d.postsDone||0)+' / '+(d.postsPlanned||0)+'</strong><small>'+(d.postCompletionPct??100)+'% completed · '+(d.postsPending||0)+' pending</small></div>'+
'<div class="stat"><small>Deadline adherence</small><strong>'+(d.onTimePct??100)+'%</strong><small>'+(d.postsOnTime||0)+' on time · '+(d.postsDelayed||0)+' delayed · '+(d.postsOverdue||0)+' overdue</small></div>'+
'<div class="stat"><small>Team tasks (Done / Given)</small><strong>'+(d.tasksDone||0)+' / '+(d.tasksGiven||0)+'</strong><small>'+(d.taskCompletionPct??100)+'% completed · '+(d.tasksOverdue||0)+' overdue</small></div>'+
'<div class="stat"><small>Priority SLA breakdown</small><strong style="font-size:15px">P1: '+(d.p1Done||0)+'/'+(d.p1Given||0)+' · P2: '+(d.p2Done||0)+'/'+(d.p2Given||0)+' · P3: '+(d.p3Done||0)+'/'+(d.p3Given||0)+'</strong><small>6h (Red) · 24h (Yellow) · 48h (Blue)</small></div>'+
'</div>'+
((r.activityComparison||[]).length?'<div style="margin-top:14px">'+table(['Deliverable','Channel','Planned date','Actual','Deadline status'],r.activityComparison.map(x=>[esc(x.title),network(x.channel)+' '+esc(x.channel),date(x.planned),x.actual==='Pending'?'Pending':date(x.actual),'<span class="prio-badge '+(x.status==='On time'?'prio-p3':x.status==='Delayed'||x.status==='Overdue'?'prio-p1':'prio-p2')+'">'+esc(x.status)+'</span>']))+'</div>':''),
'<div class="row wrap"><select onchange="range=+this.value;render()">'+[7,30,90].map(n=>'<option value="'+n+'" '+(range===n?'selected':'')+'>Last '+n+' days</option>').join('')+'</select>'+(guest()?btn('Download PDF','reportFile()','primary'):btn(icon('send')+' Download / Email client','exportReportModal()','primary')+btn(icon('download')+' PDF','reportFile()'))+'</div>')
return deliveryCard+card('Post performance metrics','<div class="grid">'+['Published','Reach','Impressions','Engagement rate'].map(k=>'<div class="stat"><small>'+k+'</small><strong>'+m[k].toLocaleString()+'</strong></div>').join('')+'</div><p>'+m['With metrics']+' of '+m.Published+' published posts measured. Engagement is interactions divided by summed reach. Repeat viewers may be counted more than once.</p>')+card('Campaign breakdown (Given vs. Published)',table(['Campaign','Given',...Object.keys(m)],r.rows.map(v=>[esc(v.name),v.Planned??v.Published,...Object.keys(m).map(k=>v[k])]).concat([['Total',d.postsPlanned||0,...Object.values(m)]])))+card('Report archive',p.reports.map((r,i)=>btn(r.kind+(r.notifyError?' · Notification failed':'')+' · '+r.from+' – '+r.to+' '+icon('download'),'reportFile('+i+')','entry')).join('')||empty(server?'The server prepares reports for completed weeks and months.':'Run Start-Smart.cmd for recurring reports.'))+(guest()?'':comparison())}
function workspace(){
let auth=server?(admin()?card('Sign-in accounts',table(['User','Role','Client',''],db.users.map((v,i)=>[esc(v.name),v.role,esc(db.products.find(a=>a.id===v.client)?.name||'All clients'),v.name===db.user.name?'You':btn('Revoke','revoke('+i+')')])),p?btn('Add login','newUser()'):''):''):card('Single-user mode','<p>Open Start-Smart.cmd to use authenticated accounts and scheduled reports. The server has its own data store.</p>')
let pub=db.publishers||db.meta||{}
let aiInfo=db.aiInfo||{};
let dpdpCard=server&&admin()&&p?card('Privacy & DPDP Act 2023 Compliance','<p>Manage personal data rights (Right to Access &amp; Right to Erasure) for <b>'+esc(p.name)+'</b>. All social API tokens are encrypted at rest with AES-256-GCM, sessions use HttpOnly SameSite=Strict cookies, and security events are logged in MongoDB AuditLog.</p>','<div class="row wrap">'+btn('Export personal data (Sec. 11)','dpdpExport()')+btn('Erase personal data (Sec. 12)','dpdpErase()')+'</div>'):''
return auth+(manage()&&p?flowPanel():'')+dpdpCard+card('Direct Publishing & AI Models','<p>AI Post Analyzer &amp; Captions · <b>'+(aiInfo.enabled?esc(aiInfo.provider+' ('+aiInfo.model+')'):'Not configured — set GEMINI_API_KEY or OPENAI_API_KEY')+'</b></p><p>Instagram Graph API (Posts, Reels &amp; Carousels) · <b>'+(pub.instagram?'Connected':'Per-client or env')+'</b></p><p>Facebook Page API (Posts, Photos &amp; Videos) · <b>'+(pub.facebook?'Connected':'Per-client or env')+'</b></p><p>LinkedIn Posts API (Posts &amp; Images) · <b>'+(pub.linkedin?'Connected':'Per-client or env')+'</b></p><p>X / Twitter API v2 (Posts &amp; Media) · <b>'+(pub.x?'Connected':'Per-client or env')+'</b></p><p>WhatsApp Cloud API (Messages, Images &amp; Videos) · <b>'+(pub.whatsapp?'Connected':'Per-client or env')+'</b></p><p>Custom publishing webhook · '+(db.hook?'Active':'Manual')+'</p><p>Reminder and report webhook · '+(db.notify?'Configured':'Off')+'</p><small>Connect per-client social APIs under Clients → Social handles, and set GEMINI_API_KEY or OPENAI_API_KEY on Render for multimodal AI post analysis.</small>')+card('Workspace data','<p>Exports include client content and media. Store them privately.</p>',btn('Export JSON','backup()'))}
async function dpdpExport(){
if(!p)return
try{
let data=await api('dpdp-export',{client:p.id})
download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'DPDP-Export-'+p.name.replace(/[^a-z0-9]+/gi,'-')+'-'+day()+'.json')
if($('#notice'))$('#notice').textContent='DPDP personal data export downloaded.'
}catch(e){warn(e)}}
async function dpdpErase(){
if(!p)return
if(!confirm('Permanently erase personal contacts, leads, messages, inbox, meeting recordings, and AI chats for '+p.name+' under DPDP Act Section 12? This cannot be undone.'))return
try{
let r=await api('dpdp-erase',{client:p.id})
db=await api('state');p=db.products.find(v=>v.id===p.id)||db.products[0]
if($('#notice'))$('#notice').textContent=r.message||'Personal data erased.'
render()
}catch(e){warn(e)}}
function newUser(){modal('New sign-in',field('Username','name')+field('Password · minimum 10 characters','password','','password')+named('Role','role',roles.slice(1))+named('Client','choice',db.products.map((v,i)=>i+1+' · '+v.name)),async d=>{d.client=db.products[parseInt(d.choice)-1].id;db=await api('user',d);p=db.products.find(t=>t.id===p.id);go(6)})}
async function revoke(i){if(confirm('Remove this sign-in and end access?')){db=await api('remove',{id:db.users[i].id});p=db.products.find(t=>t.id===p.id);go(6)}}
let aiChatBusy=false
function getAiHistory(){
if(!p)return []
if(!Array.isArray(p.aiChat))p.aiChat=[]
return p.aiChat}
async function createDraftFromChatIdea(msgIdx,ideaIdx){
let history=getAiHistory()
let idea=history[msgIdx]?.ideas?.[ideaIdx]
if(!idea||!p.campaigns.length)return
let ch=channels.includes(idea.channel)?idea.channel:p.campaigns[0].channel
let fmt=formats.includes(idea.format)?idea.format:'Post'
let cIdx=Math.max(0,p.campaigns.findIndex(c=>c.channel===ch))
await act('post',{c:cIdx,title:idea.title,copy:idea.hook,tags:idea.tags||'',direction:idea.direction||'',channel:ch,format:fmt,date:day(2),time:'10:00'},null,2,-1)}
async function clearAiChat(){
if(!p)return
if(server){
try{await api('content-ideas-clear',{client:p.id})}catch(e){return warn(e)}
}
p.aiChat=[]
render()}
async function sendAiPrompt(customPrompt=''){
if(aiChatBusy||!p)return
let input=$('#aiChatInput')
let prompt=(customPrompt||input?.value||'').trim()
if(!prompt)return
let history=getAiHistory()
let conv=history.filter(m=>!m.error).map(m=>({role:m.role,text:m.text}))
history.push({role:'user',text:prompt,by:db.user?.name||'',at:new Date().toISOString()})
if(input)input.value=''
aiChatBusy=true
render()
let feedEl=$('#aiChatFeed');if(feedEl)feedEl.scrollTop=feedEl.scrollHeight
try{
let r=await api('content-ideas',{client:p.id,prompt,conversation:conv})
if(Array.isArray(r.history)){
p.aiChat=r.history
}else{
history.push({role:'assistant',text:r.reply,ideas:r.ideas||[],provider:r.provider,model:r.model,at:new Date().toISOString()})
}
}catch(e){
history.push({role:'assistant',error:true,text:e.message||'Could not generate recommendations right now.',at:new Date().toISOString()})
}finally{
aiChatBusy=false
render()
let f=$('#aiChatFeed');if(f)f.scrollTop=f.scrollHeight
$('#aiChatInput')?.focus()}}
function aiStarters(){
if(!p)return []
return [
'Analyze '+p.name+'’s content history and suggest 5 fresh post ideas',
'Recommend 3 high-retention Instagram Reels for this week',
'What LinkedIn posts would best convert '+p.name+'’s audience?',
'Spot content gaps from our past posts and suggest formats we haven’t tried'
]}
function sendAiStarter(idx){
let s=aiStarters()[idx]
if(s)sendAiPrompt(s)}
function getSavedAiChats(){
if(!p)return []
if(!Array.isArray(p.savedAiChats))p.savedAiChats=[]
return p.savedAiChats}
function saveAiChatModal(){
let history=getAiHistory().filter(m=>!m.error)
if(!history.length){warn(Error('Start a conversation first before saving.'));return}
let firstUser=history.find(m=>m.role==='user')?.text||'Strategy chat'
let defTitle=firstUser.slice(0,56)+(firstUser.length>56?'…':'')
modal('Save AI chat',field('Chat title','title',defTitle)+'<p><small>Saves all '+history.length+' messages and generated content ideas under '+esc(p.name)+' so your team can reload them anytime.</small></p>',async d=>{
if(server){
let r=await api('content-ideas-save',{client:p.id,title:d.title,messages:history})
p.savedAiChats=r.saved||[]
}else{
getSavedAiChats().unshift({id:uid(),title:d.title||defTitle,savedBy:db.user?.name||'Team',savedAt:new Date().toISOString(),messages:structuredClone(history)})
}
if($('#notice'))$('#notice').textContent='AI chat saved to '+p.name+'.'
render()},'Save chat')}
function openSavedAiChats(){
let saved=getSavedAiChats()
let list=saved.length?saved.map((s,i)=>'<div class="ai-option" style="margin-bottom:10px"><div class="between wrap"><div><b>'+esc(s.title)+'</b><small style="display:block;margin-top:2px">'+date((s.savedAt||'').slice(0,10))+' · '+(s.messages?.length||0)+' messages'+(s.savedBy?' · Saved by '+esc(s.savedBy):'')+'</small></div><div class="row wrap">'+btn('Load chat','loadSavedAiChat('+i+')','primary')+btn('Delete','deleteSavedAiChat('+i+')')+'</div></div></div>').join(''):empty('No saved AI chats yet for '+esc(p.name)+'.')
modal('Saved AI chats · '+esc(p.name),list,()=>dlg.close(),'Close')}
async function loadSavedAiChat(idx){
let s=getSavedAiChats()[idx];if(!s||!p)return
if(server){
try{
let r=await api('content-ideas-load',{client:p.id,id:s.id})
p.aiChat=r.history||structuredClone(s.messages||[])
}catch(e){return warn(e)}
}else{
p.aiChat=structuredClone(s.messages||[])
}
dlg.close()
if($('#notice'))$('#notice').textContent='Loaded saved chat "'+s.title+'".'
render()}
async function deleteSavedAiChat(idx){
let s=getSavedAiChats()[idx];if(!s||!p)return
if(server){
try{
let r=await api('content-ideas-delete-saved',{client:p.id,id:s.id})
p.savedAiChats=r.saved||[]
}catch(e){return warn(e)}
}else{
p.savedAiChats.splice(idx,1)
}
openSavedAiChats()
render()}
function aiStudio(){
if(!admin()&&!creator())return card('Access restricted','<p>AI Content Recommendations are available for the Founder and Creative Team only.</p>')
if(!p)return card('Select a client','<p>Choose a client workspace first to analyze their content history and chat with the AI Strategist.</p>',view(5,'Clients'))
let history=getAiHistory()
let saved=getSavedAiChats()
let info=db.aiInfo||{}
let starters=aiStarters()
let bubbles=history.length?history.map((m,mi)=>{
if(m.role==='user')return '<div class="ai-msg user"><div class="ai-bubble user">'+esc(m.text)+'</div></div>'
let cards=(m.ideas||[]).length?'<div class="ai-chat-ideas">'+m.ideas.map((idea,ii)=>'<div class="ai-option"><div class="between wrap"><div><b>'+esc(idea.title)+'</b><small style="display:inline;margin-left:8px">'+esc(idea.channel)+' · '+esc(idea.format)+'</small></div>'+(p.campaigns.length?btn(icon('plus')+' Create draft','createDraftFromChatIdea('+mi+','+ii+')','primary'):'')+'</div><p>'+esc(idea.hook)+'</p><small>'+esc(idea.tags||'')+'</small>'+(idea.why?'<p class="ai-why"><b>Why:</b> '+esc(idea.why)+(idea.direction?' · <b>Visual:</b> '+esc(idea.direction):'')+'</p>':'')+'</div>').join('')+'</div>':''
return '<div class="ai-msg assistant"><span class="ai-avatar">'+icon('sparkles')+'</span><div class="ai-bubble assistant'+(m.error?' ai-error':'')+'"><div class="ai-bubble-text">'+esc(m.text)+'</div>'+cards+(m.provider?'<small class="ai-meta">'+esc(m.provider+' · '+m.model)+'</small>':'')+'</div></div>'
}).join(''):'<div class="ai-empty"><div class="ai-empty-ico">'+icon('sparkles')+'</div><h2>AI Content Strategist · '+esc(p.name)+'</h2><p>I analyze '+p.posts.length+' posts in '+esc(p.name)+'’s content history, performance metrics, and brand voice to recommend fresh content ideas.</p><div class="ai-prompts">'+starters.map((s,si)=>btn(esc(s),'sendAiStarter('+si+')','ai-prompt-chip')).join('')+'</div></div>'
let thinking=aiChatBusy?'<div class="ai-msg assistant"><span class="ai-avatar">'+icon('sparkles')+'</span><div class="ai-bubble assistant ai-thinking">Analyzing '+p.posts.length+' posts in '+esc(p.name)+'’s history…</div></div>':''
let validMsgs=history.filter(m=>!m.error).length
return '<section class="card ai-studio"><div class="ai-studio-head between wrap"><div class="row">'+clientLogo(p)+'<div><b>AI Content Strategist · '+esc(p.name)+'</b><small>'+p.posts.length+' historical posts · '+(info.enabled?esc(info.provider+' ('+info.model+')'):'Set GEMINI_API_KEY or OPENAI_API_KEY')+(validMsgs?' · '+validMsgs+' messages':'')+'</small></div></div><div class="row wrap">'+(saved.length?btn('Saved chats ('+saved.length+')','openSavedAiChats()'):'')+(validMsgs?btn('Save chat','saveAiChatModal()','primary'):'')+(history.length?btn('Clear chat','clearAiChat()'):'')+'</div></div><div id="aiChatFeed" class="ai-chat-feed" role="log" aria-live="polite">'+bubbles+thinking+'</div><form class="ai-composer" onsubmit="event.preventDefault();sendAiPrompt()"><textarea id="aiChatInput" rows="2" placeholder="Ask for Reel hooks, LinkedIn ideas, content gaps, or a weekly plan for '+esc(p.name)+'…" onkeydown="if(event.key===&quot;Enter&quot;&amp;&amp;!event.shiftKey){event.preventDefault();sendAiPrompt()}"></textarea><button class="primary" '+(aiChatBusy?'disabled':'')+'>'+icon('send')+' Send</button></form></section>'}
function aiCaptionBar(fn){
let hasSite=Boolean(p?.website||p?.brandKit?.website)
return '<div class="row wrap" style="margin:8px 0;gap:8px;align-items:center"><select id="aiCaptionSource" aria-label="AI caption source" style="width:auto;min-width:170px;margin:0"><option value="both">Source: Post + Website</option><option value="website">Source: From Website'+(hasSite?'':' (add in Brand Kit)')+'</option><option value="post">Source: Based on Post</option></select>'+btn(icon('sparkles')+' Generate AI captions',fn,'link')+'</div>'}
let lastAiOptions=[]
function applyAiOption(idx,isCompose=false){
let opt=lastAiOptions[idx];if(!opt)return
let f=isCompose?scratch.form:dlg.querySelector('form')
if(!f||!f.isConnected)return
f.elements.copy.value=opt.copy
if(f.elements.tags)f.elements.tags.value=opt.tags||''
if(isCompose)preview()
else f.dispatchEvent(new Event('input'))
if($('#notice'))$('#notice').textContent='Applied "'+opt.style+'" caption. Review before saving.'}
function renderAiPanel(r,isCompose=false){
let host=$('#aiSuggestions');if(!host)return
lastAiOptions=r.options||[]
let srcLabel=r.captionSource==='website'?'From Website':r.captionSource==='post'?'Based on Post':'Post + Website'
host.innerHTML='<div class="ai-panel"><div class="between wrap"><span class="role-tag">AI Analysis · '+esc(r.provider||'AI')+' ('+esc(r.model||'')+')</span><div class="row wrap"><span class="pill">'+esc(srcLabel)+'</span>'+(r.analyzedVisual?'<span class="pill">Visual analyzed</span>':'')+'</div></div><p class="ai-summary">'+esc(r.analysis||'')+'</p><div class="ai-options">'+lastAiOptions.map((o,idx)=>'<div class="ai-option"><div class="between wrap"><b>'+esc(o.style)+'</b>'+btn('Use caption','applyAiOption('+idx+','+isCompose+')','primary')+'</div><p>'+esc(o.copy)+'</p><small>'+esc(o.tags||'')+'</small></div>').join('')+'</div></div>'}
async function suggest(){
let f=dlg.querySelector('form'),d=Object.fromEntries(new FormData(f))
let camp=p.campaigns[d.c]
let captionSource=dlg.querySelector('#aiCaptionSource')?.value||'both'
let host=$('#aiSuggestions')
if(host)host.innerHTML='<div class="ai-panel"><small>Generating captions ('+(captionSource==='website'?'from website':captionSource==='post'?'based on post':'from post + website')+')…</small></div>'
$('#notice').textContent='Generating AI captions…'
try{let r=await api('draft',{count:1,client:p.id,asset:d.asset||'',captionSource,brand:p.brand,name:p.name,audience:p.audience,product:p.value,website:p.website||p.brandKit?.website||'',campaignBrief:camp?.brief||'',channel:d.channel||camp?.channel||'Instagram',title:d.title,caption:d.copy,direction:d.direction,alt:d.alt,format:d.format})
if(!f.isConnected||!dlg.open)return
renderAiPanel(r,false)
if(r.options?.[0]){f.elements.copy.value=r.options[0].copy;f.elements.tags.value=r.options[0].tags||'';f.dispatchEvent(new Event('input'))}
$('#notice').textContent='AI generated '+(r.options?.length||1)+' caption options.'}catch(e){if(host)host.innerHTML='<div class="ai-panel" style="color:#c62828">'+esc(e.message||'Could not generate captions.')+'</div>';warn(e)}}
function strategy(){
modal('Campaign planner','<p>'+esc(p.name)+' · '+esc(p.audience)+'</p>'+field('Campaign focus or prompt','name','Product walkthrough')+duo(named('Channel','channel',channels),field('Start date','date',day(1),'date'))+duo(sel('Plan length','length',['7 days · 3 posts','30 days · 10 posts','30 days · daily'],0),field('Lead target','target',25,'number'))+field('Call to action','goal','Book a demo')+sel('Drafting method','mode',db.ai?['Template','OpenAI · send brief and brand notes']:['Local template'],0),async(d,f)=>{
let count=[3,10,30][d.length],topics=['The problem','Product walkthrough','Invitation','A common question','Behind the scenes','A practical tip','Workflow checklist','A closer look','Audience Q&A','Next steps']
let {name,audience,value,brand,competitors}=p
let result={brief:'Introduce '+name+' to '+audience+' on '+d.channel+'. Use '+d.name+' to explain the problem, show one workflow and invite a response. Aim for '+d.target+' enquiries. '+(brand||''),posts:Array.from({length:count},(_,i)=>({title:topics[i%10]+' · '+d.name+(i>=10?' '+(1+Math.floor(i/10)):''),copy:[audience+', what’s the hardest part of your workflow?','Here’s how '+name+' works. '+value+'.',value+'. '+d.goal+'.','What would you like to know about '+name+'?','We built '+name+' for '+audience+'. Here’s why.', 'Start with one task you repeat every day. Could '+name+' help?', 'What does your routine look like before and after '+name+'?',value+'. Which step would you try first?', 'Ask us about '+d.name+'. We’ll answer your questions.', 'Ready to try '+name+'? '+d.goal+'.'][i%10],format:({Instagram:['Reel','Carousel','Story'][i%3],YouTube:'Video',Email:'Newsletter',Blog:'Blog'})[d.channel]||'Post',tags:['Email','Blog'].includes(d.channel)?'':'#'+name.replace(/\s/g,'')+' #'+d.name.replace(/\s/g,''),direction:['Show the customer problem in one frame.','Record a short product demo.','End with a clear invitation.'][i%3]}))}
if(+d.mode){$('#notice').textContent='Drafting your campaign…';result=await api('draft',{name,value,brand,audience,competitors,observations:p.benchmarks,count,...d});if(!f.isConnected||!dlg.open)return}
check(result.posts?.length===count&&result.posts.every(x=>x.title&&x.copy),'Incomplete plan. Please try again.')
let fields=result.posts.map((t,i)=>'<details '+(!i?'open':'')+'><summary>'+esc(t.title)+'</summary>'+field('Topic','title'+i,t.title)+duo(field('Date','date'+i,day(i*([3,3,1][d.length]),d.date),'date'),named('Format','format'+i,formats,t.format))+field('Caption','copy'+i,t.copy,'area')+optional('Hashtags','tags'+i,t.tags)+optional('Creative direction','direction'+i,t.direction)+'</details>').join('')
modal('Review campaign',field('Strategy','brief',result.brief,'area')+fields,v=>{d.brief=v.brief;d.posts=result.posts.map((t,i)=>Object.fromEntries(['title','copy','format','date','tags','direction'].map(k=>[k,v[k+i]]).concat([['time','10:00']])));cursor=d.date;mode='List';return act('campaign',d,null,2,p.campaigns.length)},'Create campaign and '+count+' drafts')
},'Generate plan')}
