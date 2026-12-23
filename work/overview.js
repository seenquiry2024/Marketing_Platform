let founderQuery=''
function founderDashboard(){
let clients=db.products
let filtered=clients.filter(v=>!founderQuery||[v.name,v.audience,v.value,v.contact].join(' ').toLowerCase().includes(founderQuery.toLowerCase()))
let totalCampaigns=clients.reduce((n,v)=>n+v.campaigns.length,0)
let totalLeads=clients.reduce((n,v)=>n+v.leads.length,0)
let totalWon=clients.reduce((n,v)=>n+v.leads.filter(l=>l.stage===4).length,0)
let totalReview=clients.reduce((n,v)=>n+v.posts.filter(t=>[1,9,5].includes(t.state)).length,0)
let totalTasks=clients.reduce((n,v)=>n+v.tasks.filter(t=>!t.done).length,0)
let totalReach=clients.reduce((n,v)=>n+stats(v,'0000','9999').Reach,0)
let banner='<section class="card role-banner founder"><div class="between wrap"><div><span class="role-tag">Founder · Start Smart</span><h2>Executive command center</h2><p>Consolidated visibility across all '+clients.length+' client projects, revenue pipeline, 3-level approvals, and team delivery.</p></div><div class="row wrap">'+btn(icon('plus')+' Assign task','task(-1)','primary')+btn(icon('list-checks')+' Today’s tasks','openDailyTasksPopup()')+btn(icon('plus')+' New client','product()')+btn(icon('mic')+' Meeting minutes','go(10)')+btn(icon('settings')+' Manage logins','go(6)')+'</div></div></section>'
let kpis='<section class="card"><div class="numbers exec-grid"><div><span>Active projects</span><b>'+clients.length+'</b></div><div><span>Active campaigns</span><b>'+totalCampaigns+'</b></div><div><span>Pipeline leads</span><b>'+totalLeads+'</b></div><div><span>Deals won</span><b>'+totalWon+'</b></div><div><span>Awaiting sign-off</span><b>'+totalReview+'</b></div><div><span>Open team tasks</span><b>'+totalTasks+'</b></div><div><span>Total reach</span><b>'+totalReach.toLocaleString()+'</b></div></div></section>'
let searchBar='<div class="row wrap" style="margin-bottom:10px"><input id="founderSearch" placeholder="Search '+clients.length+' projects by client, niche, or contact…" value="'+esc(founderQuery)+'" oninput="founderQuery=this.value;render();document.getElementById(&quot;founderSearch&quot;).focus({preventScroll:true})"></div>'
let portfolio=card('Client portfolio ('+filtered.length+' of '+clients.length+')',searchBar+table(['Client','Campaigns','In review','Scheduled','Published','Leads',''],filtered.map(v=>{let i=clients.indexOf(v),m=stats(v,'0000','9999');return ['<span class="row" style="gap:8px;align-items:center">'+clientLogo(v)+btn(esc(v.name),'pick('+i+')','link')+'</span>',v.campaigns.length,v.posts.filter(t=>[1,9,5].includes(t.state)).length,v.posts.filter(t=>t.state===3).length,m.Published,v.leads.length,v===p?'<span class="pill">Active</span>':btn('Open','pick('+i+')')]})),view(5,'Manage clients'))
let attention=[]
for(let i=0;i<clients.length;i++){
let v=clients[i]
for(let t of v.posts)if([1,9,5,7].includes(t.state))attention.push({client:v,idx:i,post:t})
}
let radar=attention.slice(0,5).map(({client,idx,post})=>'<div class="upcoming"><div class="when"><small>'+date(post.date).split(' ')[0]+'</small><b>'+new Date(post.date+'T12:00').getDate()+'</b></div>'+btn('<b>'+esc(post.title)+'</b><small>'+esc(client.name)+' · '+esc(post.channel)+' · '+esc(post.format)+'</small>','pick('+idx+').then(()=>go(3))','name-link')+status(post)+'</div>').join('')
let allTasks=allTasksAcrossClients()
let todayPrioTasks=allTasks.filter(x=>!x.task.done&&(x.isToday||x.task.category==='priority'||x.prio.code==='P1'))
let genericTasks=allTasks.filter(x=>!x.task.done&&x.task.category==='generic'&&!x.isToday&&x.prio.code!=='P1')
let completedTasks=allTasks.filter(x=>x.task.done).sort((a,b)=>(b.task.completedAt||b.task.date||'').localeCompare(a.task.completedAt||a.task.date||''))
let todayCard=card('Today’s & priority tasks ('+todayPrioTasks.length+')',prioLegend()+(todayPrioTasks.slice(0,8).map(x=>renderTaskItem(x,true,false)).join('')||empty('No urgent or today tasks open.')),'<div class="row wrap">'+btn(icon('plus')+' Assign task','task(-1)','primary')+btn('Open pop-up','openDailyTasksPopup()')+'</div>')
let genericCard=card('Generic task list ('+genericTasks.length+')',(genericTasks.slice(0,8).map(x=>renderTaskItem(x,true,false)).join('')||empty('No generic tasks queued.')),view(10,'All tasks'))
let completedCard=card('Completed tasks history ('+completedTasks.length+')',(completedTasks.slice(0,8).map(x=>renderTaskItem(x,true,false)).join('')||empty('No completed tasks yet.')),view(10,'Full history'))
let clientOverview=p?standardOverview():''
return banner+kpis+'<div class="worktop">'+todayCard+genericCard+'</div>'+completedCard+'<div class="worktop">'+portfolio+card('Approvals & delivery radar',radar||empty('All client deliverables are on track.'),view(3,'Review queue'))+'</div>'+clientOverview
}

function teamDashboard(){
let drafts=p.posts.filter(t=>t.state===0)
let revisions=p.posts.filter(t=>t.state===6)
let inReview=p.posts.filter(t=>[1,5].includes(t.state))
let allClientTasks=p.tasks.map((t,ti)=>({client:p,clientIdx:db.products.indexOf(p),task:t,taskIdx:ti,prio:prioMeta(t.priority),isToday:t.date<=day()}))
let openTasks=allClientTasks.filter(x=>!x.task.done).sort((a,b)=>a.prio.rank-b.prio.rank||a.task.date.localeCompare(b.task.date))
let doneTasks=allClientTasks.filter(x=>x.task.done).sort((a,b)=>(b.task.completedAt||b.task.date||'').localeCompare(a.task.completedAt||a.task.date||''))
let banner='<section class="card role-banner team"><div class="between wrap"><div><span class="role-tag">Creative Team · Designers &amp; Editors</span><h2>Production &amp; creative workspace</h2><p>Focused queue for '+esc(p.name)+' — craft drafts, resolve revisions, upload creative assets, and track P1/P2/P3 deadlines.</p></div><div class="row wrap">'+btn(icon('list-checks')+' Today’s tasks ('+openTasks.length+')','openDailyTasksPopup()','primary')+btn(icon('plus')+' New post','post()')+btn(icon('upload')+' Upload creative','upload()')+btn(icon('plus')+' Assign task','task(-1)')+'</div></div></section>'
let kpis='<section class="card"><div class="numbers exec-grid"><div><span>Revisions needed</span><b>'+revisions.length+'</b></div><div><span>Drafts in progress</span><b>'+drafts.length+'</b></div><div><span>In review</span><b>'+inReview.length+'</b></div><div><span>Open tasks</span><b>'+openTasks.length+'</b></div><div><span>Creative assets</span><b>'+p.assets.length+'</b></div></div></section>'
let priority=[...revisions,...drafts].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6)
let queueRows=priority.map(t=>'<div class="upcoming"><div class="when"><small>'+date(t.date).split(' ')[0]+'</small><b>'+new Date(t.date+'T12:00').getDate()+'</b></div>'+btn('<b>'+esc(t.title)+'</b><small>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+' · '+esc(t.owner||'Unassigned')+'</small>','post('+p.posts.indexOf(t)+')','name-link')+status(t)+btn(icon('message-square')+'<span class="sr">Discuss '+esc(t.title)+'</span>','discuss(&quot;'+t.id+'&quot;)','bare')+'</div>').join('')
let taskRows=prioLegend()+(openTasks.slice(0,6).map(x=>renderTaskItem(x,false,false)).join('')||empty('All production tasks are complete.'))+(doneTasks.length?'<details style="margin-top:12px"><summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--muted)">Completed tasks history ('+doneTasks.length+')</summary><div style="margin-top:6px">'+doneTasks.slice(0,6).map(x=>renderTaskItem(x,false,false)).join('')+'</div></details>':'')
let recentAssets=p.assets.slice(0,4).map(a=>'<div>'+media(a)+'<b>'+esc(a.name)+'</b></div>').join('')
let upcoming=p.posts.filter(t=>[2,3].includes(t.state)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5)
let schedRows=upcoming.map(t=>'<div class="upcoming"><div class="when"><small>'+date(t.date).split(' ')[0]+'</small><b>'+new Date(t.date+'T12:00').getDate()+'</b></div>'+btn('<b>'+esc(t.title)+'</b><small>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+' · '+esc(t.time)+'</small>','post('+p.posts.indexOf(t)+')','name-link')+status(t)+'</div>').join('')
return banner+kpis+'<div class="worktop">'+card('Priority queue · Revisions & drafts',queueRows||empty('No pending drafts or revisions. Create a post to get started.'),view(2,'Content planner'))+card('Assigned & priority tasks',taskRows,view(10,'All tasks'))+'</div><div class="worktop">'+card('Recent creative assets','<div class="assets">'+(recentAssets||empty('Upload images or videos for upcoming posts.'))+'</div>',view(7,'Brand kit & library'))+card('Approved & scheduled next',schedRows||empty('No upcoming scheduled posts yet.'),view(2,'Calendar'))+'</div>'
}

function clientDashboard(){
let all=p.progress||p.posts
let live=all.filter(t=>t.state===4).length
let waiting=p.posts.filter(t=>t.state===5)
let approved=p.posts.filter(t=>[2,3,8].includes(t.state))
let m=stats(p,'0000','9999')
let banner='<section class="card role-banner client"><div class="between wrap"><div class="row">'+clientLogo(p)+'<div><span class="role-tag">Client Brand Portal</span><h2>'+esc(p.name)+'</h2><p>Review deliverables awaiting your sign-off, message your agency team, and track campaign results.</p></div></div><div class="row wrap">'+btn(icon('messages-square')+' Open Client Portal','go(12)','primary')+btn(icon('chart-no-axes-combined')+' Reports & Analytics','go(9)')+'</div></div></section>'
let kpis='<section class="card"><div class="numbers exec-grid"><div><span>Awaiting your approval</span><b>'+waiting.length+'</b></div><div><span>Approved &amp; scheduled</span><b>'+approved.length+'</b></div><div><span>Published</span><b>'+live+'</b></div><div><span>Total reach</span><b>'+m.Reach.toLocaleString()+'</b></div></div><div class="between overview-total" style="margin-top:16px"><span>'+live+' of '+all.length+' deliverables published</span><b>'+(all.length?Math.round(100*live/all.length)+'%':'')+'</b></div><progress max="'+(all.length||1)+'" value="'+live+'"></progress></section>'
let signOffRows=waiting.map(t=>'<div class="upcoming"><div class="when"><small>'+date(t.date).split(' ')[0]+'</small><b>'+new Date(t.date+'T12:00').getDate()+'</b></div><div class="grow"><b>'+esc(t.title)+'</b><small>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+' · '+esc(t.time)+'</small></div><div class="row">'+btn('Review','post('+p.posts.indexOf(t)+')','primary')+btn(icon('message-square')+'<span class="sr">Discuss</span>','discuss(&quot;'+t.id+'&quot;)','bare')+'</div></div>').join('')
let msgs=(p.messages||[]).slice(-4).reverse().map(msg=>'<div class="entry" style="cursor:default"><span class="grow"><b>'+esc(msg.author)+'</b> <small style="display:inline">'+esc(msg.role)+'</small><p style="margin:4px 0 0">'+esc(msg.text)+'</p></span></div>').join('')
let activeCampaigns=p.campaigns.map(c=>'<div class="entry" style="cursor:default"><span class="grow"><b>'+esc(c.name)+'</b></span><span class="pill gray">'+network(c.channel)+' '+esc(c.channel)+'</span></div>').join('')
return banner+kpis+'<div class="worktop">'+card('Needs your sign-off',signOffRows||empty('You are all caught up! No deliverables waiting for approval.'),view(3,'All approvals'))+card('Recent agency messages',msgs||empty('No messages yet. Start a conversation in the Client Portal.'),view(12,'Open chat'))+'</div>'+card('Active campaigns',activeCampaigns||empty('Your agency will share active campaigns here.'),view(2,'Content calendar'))
}

let overviewCalCursor=day()
function shiftOverviewCal(months){
let d=new Date(overviewCalCursor+'T12:00')
overviewCalCursor=months===0?day():iso(new Date(d.getFullYear(),d.getMonth()+months,1))
render()}
function miniContentCalendar(){
let d=new Date(overviewCalCursor+'T12:00')
let year=d.getFullYear(),month=d.getMonth()
let monthLabel=d.toLocaleDateString('en-US',{month:'long',year:'numeric'})
let firstDay=new Date(year,month,1)
let startOffset=(firstDay.getDay()+6)%7
let gridStart=new Date(year,month,1-startOffset)
let todayStr=day()
let byDate=new Map()
for(let i=0;i<p.posts.length;i++){
let t=p.posts[i]
let k=t.date
if(!byDate.has(k))byDate.set(k,[])
byDate.get(k).push({t,i})
}
let navBar='<div class="gcal-bar between wrap"><div class="row" style="gap:6px"><button type="button" class="gcal-nav" onclick="shiftOverviewCal(-1)" aria-label="Previous month">'+icon('chevron-left')+'</button><button type="button" class="gcal-nav" onclick="shiftOverviewCal(1)" aria-label="Next month">'+icon('chevron-right')+'</button><b class="gcal-month">'+esc(monthLabel)+'</b></div><button type="button" class="gcal-today" onclick="shiftOverviewCal(0)">Today</button></div>'
let headers='<div class="gcal-head">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>'<span>'+w+'</span>').join('')+'</div>'
let cells=''
for(let k=0;k<35;k++){
let cur=new Date(gridStart.getFullYear(),gridStart.getMonth(),gridStart.getDate()+k)
let key=iso(cur)
let inMonth=cur.getMonth()===month
let isToday=key===todayStr
let items=(byDate.get(key)||[]).sort((a,b)=>(a.t.time||'').localeCompare(b.t.time||''))
let chips=items.slice(0,3).map(({t,i})=>{
let tone=t.state===4?'ev-live':(t.state===3||t.state===2||t.state===8)?'ev-sched':(t.state===1||t.state===5||t.state===9)?'ev-review':'ev-draft'
return '<button type="button" class="gcal-ev '+tone+'" onclick="event.stopPropagation();post('+i+')" title="'+esc(t.title+' · '+t.channel+' · '+t.time)+'"><span class="gcal-time">'+esc(t.time||'')+'</span><span class="gcal-ev-title">'+esc(t.title)+'</span></button>'
}).join('')+(items.length>3?'<span class="gcal-more">+'+(items.length-3)+' more</span>':'')
cells+='<div class="gcal-cell'+(inMonth?'':' gcal-out')+(isToday?' gcal-is-today':'')+'" onclick="if(!guest())post(-1,&quot;'+key+'&quot;)"><div class="gcal-num"><span>'+cur.getDate()+'</span></div><div class="gcal-evs">'+chips+'</div></div>'
}
return '<div class="gcal">'+navBar+headers+'<div class="gcal-grid">'+cells+'</div></div>'}

function standardOverview(){
let total=p.posts.length,live=p.posts.filter(t=>t.state===4).length
let groups=[['In production',[0,6],2],['Internal review',[1],3],['Client approval',[5],12],['Approved',[2],8],['Scheduled',[3,8],8],['Published',[4],8],['Delivery issue',[7],8]]
let counts=groups.map(([name,s,idx],i)=>{let n=p.posts.filter(t=>s.includes(t.state)).length;return !n&&i===6?'':btn('<span class="status stage'+s[0]+'">'+name+'</span><b>'+n+'</b>',idx===12?'resetPortal();group=&quot;Approval&quot;;go(12)':'go('+idx+')','count')}).join('')
let summary='<div class="between overview-total"><span>'+live+' of '+total+' published</span><b>'+(total?Math.round(100*live/total)+'%':'')+'</b></div><progress max="'+(total||1)+'" value="'+live+'"></progress>'+counts
let leads=p.leads.filter(l=>l.date>=day(1-period)&&l.date<=day())
let key=['Total leads','Qualified','Demos booked','Deals won'].map((k,i)=>'<div><span>'+k+'</span><b>'+(i?leads.filter(t=>t.stage===[0,2,3,4][i]).length:leads.length)+'</b></div>').join('')
let range='<select aria-label="Reporting period" onchange="period=+this.value;render()">'+[7,14,21].map(n=>'<option value="'+n+'" '+(period===n?'selected':'')+'>Last '+n+' days</option>').join('')+'</select>'
return '<div class="worktop">'+card('Upcoming content',miniContentCalendar(),view(2,'Full planner'))+card('Production status',summary,view(12,'Client portal'))+'</div>'+card('Lead activity','<div class="numbers">'+key+'</div><div class="legend row"><i></i>Current period <i></i>Previous period</div>'+'<div id="trend"></div>',range)+card('Campaign performance',campaigns(),view(1))
}

function home(){
if(guest())return clientDashboard()
if(creator())return teamDashboard()
if(admin())return founderDashboard()
return standardOverview()
}

function drawTrend(){
let host=$('#trend')
if(!host||page!==0)return
let series=offset=>Array.from({length:period},(_,i)=>p.leads.filter(l=>l.date===day(i+1-period-offset)).length)
host.innerHTML=graph(series(0),series(period),'#383a3d',Math.max(180,host.clientWidth-54),innerWidth<=815?101:133)}
window.addEventListener('resize',drawTrend)
function sampleThread(a){
if(!a.demo||a.messages)return
let post=a.posts.find(t=>t.state===5)
a.messages=[['Nina Patel','Client','Could we move the booking demo ahead of the newsletter? I’d like to share it with the sales team first.'],['Maya Chen','Manager','Yes. The demo is ready for review. Once you approve it, I’ll confirm the publishing time.']].map(([author,role,text],i)=>({id:uid(),user:'sample'+i,author,role,text,topic:'',at:new Date(Date.now()-(75-i*22)*60000).toISOString()}))
if(post)a.messages.push({id:uid(),user:'sample1',author:'Maya Chen',role:'Manager',text:'Could you check the wording of the invitation before we schedule this?',topic:post.id,at:new Date(Date.now()-8*60000).toISOString()})}
