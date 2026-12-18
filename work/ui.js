const server=location.protocol==='http:'||location.protocol==='https:',localUser={name:'Agency',role:'Admin',manual:true}
let db,p,page=0,filter=-1,period=14,store,mode='Month',cursor=day(),range=30
const pages=['Overview','Campaigns','Content planner','Approvals','Lead CRM','Clients','Workspace','Creative library','Publishing','Analytics','Team & tasks','Agency overview','Client portal','Social inbox','Listening']
const icons=['layout-dashboard','megaphone','calendar-days','circle-check','users','boxes','settings','images','send','chart-no-axes-combined','list-checks','building-2','messages-square','inbox','radio']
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
if(!server&&db.products.some(x=>x.demo&&!x.messages)){db.products.forEach(sampleThread);await getLocal(db)}if(!server&&db.products.map(populateExamples).some(Boolean))await getLocal(db);p=db.products[db.idx||0];go(p&&location.hash==='#portal'?12:p&&location.hash==='#planner'?2:0)}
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
function reminders(){return p.posts.filter(x=>[1,5,7].includes(x.state)||x.state===3&&due(x)||x.state===6||x.syncError||x.notifyError)}
function alerts(){
modal('Reminders',postsList(reminders())+p.tasks.filter(t=>!t.done&&t.date<=day()).map(t=>'<p>'+esc(t.title)+' · '+esc(t.owner)+' · '+date(t.date)+'</p>').join(''),()=>dlg.close(),'Close')}
function render(){
recordPage()
let {pos,changed}=keepPlace();let navScroll=$('aside nav')?.clientHeight?$('aside nav').scrollTop:lastNavTop
let nav=guest()?[0,12,3,2,9]:creator()?[0,2,7,10,3,12,13]:!p?[0,5,6]:admin()?[0,11,5,1,2,12,7,3,8,13,14,9,4,10,6]:[0,2,12,1,7,3,8,13,14,9,4,10,6]
let count=p?.posts.filter(x=>[1,5].includes(x.state)).length
$('aside').id='sidePanel'
let sideMarkup='<div class="navhead">'+brand+'<button type="button" id="closeSide" title="Close sidebar" aria-label="Close sidebar" aria-controls="sidePanel" onclick="sidebarToggle(false)">'+icon('panel-left-close')+'</button></div><nav>'+nav.map(i=>(i===11&&!admin()?channelLinks()+'<small>Agency</small>':i===1&&!guest()?'<small>Marketing</small>':i===10&&admin()?channelLinks()+'<small>Operations</small>':'')+btn(icon(icons[i])+(i===0?dashboardTitle():pages[i])+(i===12?'<span class="msg-count"></span>':'')+(i===3&&count?'<span class="badge">'+count+'</span>':''),'go('+i+')',page===i?'active':'')).join('')+'</nav><div class="spacer"></div><div class="profile row"><div class="avatar">'+esc(db.user.name[0])+'</div><div class="grow"><b>'+esc(db.user.name)+'</b><small>'+(server?roleLabel():'Local workspace')+'</small></div>'+(server?btn(icon('log-out')+'<span class="sr">Sign out</span>','logout()','bare'):'')+'</div>'
updateShell(sideMarkup,'aside');$('aside nav').onscroll=e=>{if(e.target.isConnected)lastNavTop=e.target.scrollTop};let n=p?reminders().length+p.tasks.filter(t=>!t.done&&t.date<=day()).length:0
let clientHead=p?(db.products.length>1?clientPicker():'<div class="row" style="gap:9px">'+clientLogo(p)+'<b>'+esc(p.name)+'</b></div>'):''
let headMarkup='<div class="row">'+'<button id="openSide" type="button" class="menu" title="Open sidebar" aria-label="Open sidebar" aria-controls="sidePanel" onclick="event.stopPropagation();sidebarToggle(true)">'+icon('panel-left-open')+'</button>'+clientHead+'</div><div class="row">'+(p?btn(icon('bell')+'<span class="sr">Reminders</span>'+(n?' '+n:''),'alerts()','bare')+(manage()?btn(icon('notebook-pen')+' Plan campaign','strategy()'):creator()?btn(icon('upload')+' Upload creative','upload()'):''):'')+'</div>'
updateShell(headMarkup,'header');let action=[admin()?['client','product']:creator()?['post','post']:guest()?null:['campaign','campaign'],manage()?['campaign','campaign']:null,['post','post'],null,manage()?['lead','lead']:null,admin()?['client','product']:null,null,['asset','upload'],null,null,['task','task'],admin()?['client','product']:null][page]
let intro=['Leads by current stage · Last '+period+' days','Track progress against each campaign’s lead target.','Plan production and review upcoming deadlines.','Manager review comes before client sign-off.','Manage enquiries and sales outcomes.','Manage client briefs, brand assets and account details.','Access, automation and data export.','Reusable images and videos for '+(p?.name||''),'Approved posts, delivery checks and performance data.','Performance by publication date.','Workload, assignments and deadlines.','Compare client activity across your workspaces.'][page]
if(!p&&page===0)action=admin()?['client','product']:null;let pageHeading=page===0?dashboardTitle():pages[page];let title='<div class="between wrap"><div><h1>'+pageHeading+'</h1>'+([0,12,1,7,5,2,4,8,9,10,11,13,14].includes(page)?'':'<p>'+esc(intro)+'</p>')+'</div>'+(!guest()&&action?btn(icon('plus')+' New '+action[0],action[1]+'()','primary'):'')+'</div>'
let cf='<select aria-label="Campaign filter" onchange="filter=+this.value;render()"><option value="-1">All campaigns</option>'+opts((p?.campaigns||[]).map(x=>x.name),filter)+'</select>'
let views=[()=>p?home():card('Welcome to Start Smart','<p>Add your first client to see upcoming content, campaign performance and leads here.</p>',view(5,'Clients')),()=>card('Campaigns',campaigns()),()=>planner(cf),()=>card('Awaiting review',postsList(p.posts.filter(x=>[1,5].includes(x.state))))+card('Revision requests',postsList(p.posts.filter(x=>x.state===6))),()=>card('Leads',p.leads.map((l,i)=>filter>=0&&l.c!==filter?'':btn('<span class="grow">'+esc(l.name)+'<small>'+esc(p.campaigns[l.c].name)+' · '+date(l.date)+'</small></span><span class="pill gray">'+stages[l.stage]+'</span>'+icon('chevron-right'),'lead('+i+')','entry')).join('')||empty('No leads recorded.'),cf),clients,workspace,library,queue,analytics,team,agency,portal,()=>inbox(false),()=>inbox(true)]
$('#body').innerHTML=title+'<div class="stack">'+views[page]()+'</div>'
badge();syncNav();if($('aside nav').scrollTop!==navScroll)$('aside nav').scrollTop=navScroll;recoverScroll(pos,changed);if(page===12){if(changed){scrollFeed();mark()}else if($('#feed').scrollHeight-$('#feed').clientHeight-$('#feed').scrollTop<32)mark();$('#feed').onscroll=()=>{let f=$('#feed');if(f&&f.scrollHeight-f.clientHeight-f.scrollTop<32)mark()}}}
async function logout(){await api('logout',{});location.reload()}
function postsList(list,short=false){return list.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)).slice(0,short?4:undefined).map(x=>{
let a=p.assets.find(v=>v.id===x.asset)
return btn((a?.src.startsWith('data:image')?'<img class="thumb" src="'+a.src+'">':network(x.channel))+'<span class="grow"><b>'+esc(x.title)+'</b><small>'+esc(x.channel)+' · '+date(x.date)+(short?'':' · '+esc(x.time)+' · '+esc(x.owner||'Unassigned')+(x.auto?' · Auto':'')+(x.syncError?' · Metrics sync failed':'')+(x.notifyError?' · Reminder failed':'')+(x.state===3&&due(x)?' · Due now':''))+'</small></span>' +status(x),'post('+p.posts.indexOf(x)+')','entry')}).join('')||empty('No posts in this group.')}
function posts(){return postsList(p.posts.filter(x=>x.state!==4),true)}
function clients(){
let available=sampleBusinesses.filter(([name],i)=>!db.products.some(v=>v.sampleKey==='agency-sample-'+i||v.name.toLowerCase()===name.toLowerCase())).length
return (server&&admin()&&available?'<div class="row wrap">'+btn('Add '+available+' sample clients','act(&quot;examples&quot;,{},null,5)')+'<small>Fictional workspaces for testing. No sign-ins or connected accounts.</small></div>':'')+(db.products.map((v,i)=>card(esc(v.name)+(v.demo?' <span class="pill gray">Sample</span>':''),'<p>'+esc(v.value)+'</p><p>'+esc(v.audience)+'</p><small>'+esc(v.brand||'')+'</small><div class="row wrap">'+v.accounts.map(a=>'<span class="pill gray">'+network(a.channel)+' '+esc(a.channel+' · '+a.name)+'</span>').join('')+'</div>','<div class="row">'+(manage()?btn('Edit','product('+i+')'):'')+(v===p?'<span class="pill">Selected</span>':btn('Select','pick('+i+')','primary'))+'</div>')).join('')||card('Set up your first client','<p>Add a client to begin planning campaigns.</p>'))+(p&&manage()?card('Social accounts · '+esc(p.name),'<p>Save public handles only. Delivery requires a configured connector.</p>',btn('Add account','account()')):'')}
function account(){modal('Social account',named('Channel','channel',channels)+field('Account handle or reference','name'),d=>act('account',d))}
function fileData(file,max=8){check(file.size<=max*1024*1024,'Maximum size is '+max+' MB');return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)})}
function product(i=-1){let x=db.products[i]||{}
modal(i<0?'New client':'Edit client',field('Client or product name','name',x.name)+field('Target audience','audience',x.audience)+field('Product and customer problem','value',x.value,'area')+optional('Contact','contact',x.contact)+optional('Brand voice and guidelines','brand',x.brand,'area')+duo(field('Brand colour','color',x.color||'#353536','color'),'<label>Logo · 1 MB<input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>')+optional('Competitors and positioning notes','competitors',x.competitors,'area'),async d=>{if(d.image.size)d.logo=await fileData(d.image,1);delete d.image;await act('profile',d,x.id,5,-1)})}
function upload(){modal('Upload creative','<label>Image or video · up to 8 MB<input name="file" type="file" required accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm"></label>'+optional('Display name','name'),async d=>act('asset',{name:d.name||d.file.name,src:await fileData(d.file)}))}
function media(a){return !a?'':a.src.startsWith('data:video')?'<video preload="metadata" controls src="'+a.src+'"></video>':'<img loading="lazy" decoding="async" class="preview" alt="'+esc(a.name)+'" src="'+a.src+'">'}
function library(){return card('Assets','<div class="assets">'+(p.assets.map(a=>'<div>'+media(a)+'<b>'+esc(a.name)+'</b></div>').join('')||empty('Upload an image or video to attach it to a post.'))+'</div>','<a href="https://www.canva.com/" target="_blank" rel="noopener">Open Canva ↗</a>')}
function agency(){return card('Client performance',table(['Client','Campaigns','In review','Scheduled','Published','Reach','Leads'],db.products.map((v,i)=>{let m=stats(v,'0000','9999');return [btn(esc(v.name)+(v.demo?' · Sample':''),'pick('+i+')','link'),v.campaigns.length,v.posts.filter(t=>[1,5].includes(t.state)).length,v.posts.filter(t=>t.state===3).length,m.Published,m.Reach,v.leads.length]})))}
function owners(t){return named('Assigned to','owner',['',...new Set([...p.members.map(m=>m.name),t.owner].filter(Boolean))],t.owner||'')}
function task(i=-1){let x=p.tasks[i]||{};modal('Production task',field('Task','title',x.title)+owners(x)+duo(field('Deadline','date',x.date||day(1),'date'),sel('Progress','done',['Open','Done'],+!!x.done)),d=>act('task',d,i<0?null:i))}
function member(){modal('Team member',field('Name','name')+named('Responsibility','role',['Designer','Creator','Manager','Analyst']),d=>act('member',d))}
function team(){
let rows=p.members.map(m=>{let a=p.posts.filter(x=>x.owner===m.name),t=p.tasks.filter(x=>x.owner===m.name);return [esc(m.name),esc(m.role),t.filter(x=>!x.done).length,t.filter(x=>x.done).length,a.filter(x=>x.state!==4).length,a.filter(x=>x.state===4).length]})
return card('Team workload',table(['Member','Role','Open tasks','Done','Active posts','Published'],rows),manage()?btn('Add member','member()'):'')+card('Production tasks',p.tasks.map((t,i)=>btn('<span class="grow">'+esc(t.title)+'<small>'+esc(t.owner||'Unassigned')+' · '+date(t.date)+'</small></span><span class="pill '+(!t.done?'amber':'')+'">'+(t.done?'Done':t.date<day()?'Overdue':'Open')+'</span>','task('+i+')','entry')).join('')||empty('No tasks yet.'))+card('Content assignments',postsList(p.posts.filter(t=>t.state!==4)))}
function move(n){
let d=new Date(cursor+'T12:00')
cursor=mode==='Week'?day(n*7,cursor):iso(new Date(d.getFullYear(),d.getMonth()+n,1))
render()}
function queue(){
return card('Scheduled',postsList(p.posts.filter(x=>[3,8].includes(x.state))),'<small>'+(db.hook?'Webhook configured':'Manual publishing')+'</small>')+card('Approved and ready',postsList(p.posts.filter(x=>x.state===2)))+card('Needs attention',postsList(p.posts.filter(x=>x.state===7||x.syncError)))+card('Published',postsList(p.posts.filter(x=>x.state===4)))}
function transition(i,next){let x=p.posts[i]
let text=({1:'Submit for review',5:x.state===1?'Approve internally':'Send to client',6:'Request changes',2:x.state===5?'Approve for publishing':x.state===1?'Approve internally':'Return to approved',3:'Schedule post',4:'Confirm already published'})[next]
modal(text,'<p>'+esc(x.title)+' · '+date(x.date)+' '+x.time+'</p>'+(next===3?'<p>'+(due(x)?'This time has passed. Automatic delivery would run immediately. ':'')+'Manual scheduling adds a reminder only.</p>'+(db.hook&&x.account&&!p.demo?'<label class="row"><input type="checkbox" name="auto">Publish automatically via the configured webhook</label>':''):'')+(next===4?'<p>Only confirm if the post is already live. This records today as the publication date.</p>':'')+(next===6?field:optional)(next===6?'Requested changes':'Comment or approval reference','note','','area'),d=>act('transition',{...d,next},x.id),text)}
function post(i=-1,s=day(1)){if(i===-1)return compose(s);
if(!p.campaigns.length)return campaign()
let x=p.posts[i]||{},edit=!guest()&&![4,8].includes(x.state)&&(manage()||i<0||[0,6].includes(x.state))
let actions=[]
if([0,6].includes(x.state)&&!guest()){
if(p.workflow==='Client only')actions.push([5,'Send to client'])
else if(p.workflow!=='None')actions.push([1,'Submit for review'])
if(manage()&&['None','Optional'].includes(p.workflow))actions.push([3,'Schedule'])}
if(x.state===1&&manage())actions.push([(!p.workflow||p.workflow==='Two stages')?5:2,'Approve internally'],[6,'Request changes'])
if(x.state===5&&(guest()||!server))actions.push([2,server?'Approve':'Record client approval'],[6,'Request changes'])
if(manage()&&x.state===2)actions.push([3,'Schedule'])
if(manage()&&[3,7].includes(x.state))actions.push([2,'Unschedule'])
if(manage()&&[2,3,7].includes(x.state))actions.push([4,'Mark published'])
let top=i<0?'':'<div class="row wrap toolbar">'+status(x)+btn(icon('message-square')+' Discuss','discuss(&quot;'+x.id+'&quot;)')+actions.map(([n,t])=>btn(t,'transition('+i+','+n+')',n===6?'':'primary')).join('')+(x.state===4&&manage()?btn('Update metrics','measure('+i+')'):'')+'</div><small>'+(x.state===5&&server&&!guest()?'Waiting for the client to sign in.':edit?'Save changes before taking a workflow action. Material edits restart review.':'')+'</small>'
let history=(x.history||[]).slice().reverse().map(h=>'<details><summary>'+esc(states[h.state]+' · '+h.by+' · '+new Date(h.at).toLocaleString())+'</summary><p>'+esc(h.note)+'</p><b>'+esc(h.title)+'</b><p>'+esc([h.copy,h.tags,h.direction,h.owner,h.date,h.time].filter(Boolean).join(' · '))+'</p>'+media(p.assets.find(a=>a.id===h.asset))+'</details>').join('')
let asset=''
let body=edit?field('Post title','title',x.title)+duo(assign(x),named('Format','format',formats,x.format))+duo(named('Channel','channel',channels,x.channel),optional('Labels','label',x.label))+duo(field('Planned date','date',x.date||s,'date'),field('Time','time',x.time||'10:00','time'))+optional('Approval deadline','deadline',x.deadline,'date')+duo(owners(x),choice('Account','account',p.accounts.map(a=>({...a,name:a.channel+' · '+a.name})),x.account,'Manual'))+field('Caption','copy',x.copy,'area')+(server&&[0,6].includes(x.state)?'<div id="liveEdit">'+btn('Edit caption together','startLive('+i+')','link')+'</div>':'')+optional('Hashtags','tags',x.tags)+optional('First comment','first',x.first)+optional('Media description','alt',x.alt)+(db.ai?btn('Suggest caption and tags','suggest()','link'):'')+optional('Creative direction','direction',x.direction)+choice('Library asset','asset',p.assets,x.asset)+galleryPicker(x)+'<div id="preview"></div>'+optional('Canva or design URL','link',x.link,'url')+optional('Revision note','note'): '<p>'+esc([x.channel,x.format,x.date,x.time,x.owner].filter(Boolean).join(' · '))+'</p><h3>'+esc(x.title)+'</h3><p class="copy">'+esc(x.copy)+'</p><p>'+esc(x.tags||'')+'</p><p>'+esc(x.direction||'')+'</p>'+asset+(x.link?'<a target="_blank" rel="noopener" href="'+esc(x.link)+'">Open design ↗</a>':'')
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
function analytics(){
let r=report(p,day(1-range),day()),m=r.total
return card('Post performance','<div class="grid">'+['Published','Reach','Impressions','Engagement rate'].map(k=>'<div class="stat"><small>'+k+'</small><strong>'+m[k].toLocaleString()+'</strong></div>').join('')+'</div><p>'+m['With metrics']+' of '+m.Published+' published posts measured. Engagement is interactions divided by summed reach. Repeat viewers may be counted more than once.</p>','<div class="row wrap"><select onchange="range=+this.value;render()">'+[7,30,90].map(n=>'<option value="'+n+'" '+(range===n?'selected':'')+'>Last '+n+' days</option>').join('')+'</select>'+btn('Download PDF','reportFile()','primary')+'</div>')+card('Campaign breakdown',table(['Campaign',...Object.keys(m)],r.rows.map(v=>[esc(v.name),...Object.keys(m).map(k=>v[k])]).concat([['Total',...Object.values(m)]])))+card('Report archive',p.reports.map((r,i)=>btn(r.kind+(r.notifyError?' · Notification failed':'')+' · '+r.from+' – '+r.to+' '+icon('download'),'reportFile('+i+')','entry')).join('')||empty(server?'The server prepares reports for completed weeks and months.':'Run Start-Smart.cmd for recurring reports.'))+(guest()?'':comparison())}
function workspace(){
let auth=server?(admin()?card('Sign-in accounts',table(['User','Role','Client',''],db.users.map((v,i)=>[esc(v.name),v.role,esc(db.products.find(a=>a.id===v.client)?.name||'All clients'),v.name===db.user.name?'You':btn('Revoke','revoke('+i+')')])),p?btn('Add login','newUser()'):''):''):card('Single-user mode','<p>Open Start-Smart.cmd to use authenticated accounts and scheduled reports. The server has its own data store.</p>')
return auth+(manage()&&p?flowPanel():'')+card('Connections','<p>Instagram Graph API (auto-publish posts &amp; reels) · '+(db.meta?.instagram?'Connected':'Not configured')+'</p><p>Facebook Page API (auto-publish posts &amp; reels) · '+(db.meta?.facebook?'Connected':'Not configured')+'</p><p>Strategy drafting · '+(db.ai?'OpenAI available':'Local templates')+'</p><p>Custom publishing webhook · '+(db.hook?'Active':'Manual')+'</p><p>Reminder and report webhook · '+(db.notify?'Configured':'Off')+'</p><p>Use public handles in Clients. API tokens belong in Render environment variables.</p>')+card('Workspace data','<p>Exports include client content and media. Store them privately.</p>',btn('Export JSON','backup()'))}
function newUser(){modal('New sign-in',field('Username','name')+field('Password · minimum 10 characters','password','','password')+named('Role','role',roles.slice(1))+named('Client','choice',db.products.map((v,i)=>i+1+' · '+v.name)),async d=>{d.client=db.products[parseInt(d.choice)-1].id;db=await api('user',d);p=db.products.find(t=>t.id===p.id);go(6)})}
async function revoke(i){if(confirm('Remove this sign-in and end access?')){db=await api('remove',{id:db.users[i].id});p=db.products.find(t=>t.id===p.id);go(6)}}
async function suggest(){
let f=dlg.querySelector('form'),d=Object.fromEntries(new FormData(f));$('#notice').textContent='Drafting…'
try{let r=await api('draft',{count:1,brand:p.brand,name:p.name,audience:p.audience,product:p.value,channel:p.campaigns[d.c].channel,title:d.title,caption:d.copy,format:d.format})
if(!f.isConnected||!dlg.open)return
f.elements.copy.value=r.posts[0].copy;f.elements.tags.value=r.posts[0].tags||'';f.dispatchEvent(new Event('input'));$('#notice').textContent='Review the suggestion before saving.'}catch(e){warn(e)}}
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
