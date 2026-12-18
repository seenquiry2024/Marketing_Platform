function home(){
let next=p.posts.filter(t=>t.state!==4).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5)
let total=p.posts.length,live=p.posts.filter(t=>t.state===4).length
let rows=next.map(t=>'<div class="upcoming"><div class="when"><small>'+date(t.date).split(' ')[0]+'</small><b>'+new Date(t.date+'T12:00').getDate()+'</b></div>'+btn('<b>'+esc(t.title)+'</b><small>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+' · '+esc(t.time)+'</small>','post('+p.posts.indexOf(t)+')','name-link')+status(t)+btn(icon('message-square')+'<span class="sr">Discuss '+esc(t.title)+'</span>','discuss(&quot;'+t.id+'&quot;)','bare')+'</div>').join('')
let groups=[['In production',[0,6],2],['Internal review',[1],3],['Client approval',[5],12],['Approved',[2],8],['Scheduled',[3,8],8],['Published',[4],8],['Delivery issue',[7],8]]
let counts=groups.map(([name,s,idx],i)=>{let n=p.posts.filter(t=>s.includes(t.state)).length;return !n&&i===6?'':btn('<span class="status stage'+s[0]+'">'+name+'</span><b>'+n+'</b>',idx===12?'resetPortal();group=&quot;Approval&quot;;go(12)':'go('+idx+')','count')}).join('')
let summary='<div class="between overview-total"><span>'+live+' of '+total+' published</span><b>'+(total?Math.round(100*live/total)+'%':'')+'</b></div><progress max="'+(total||1)+'" value="'+live+'"></progress>'+counts
let series=offset=>Array.from({length:period},(_,i)=>p.leads.filter(l=>l.date===day(i+1-period-offset)).length)
let leads=p.leads.filter(l=>l.date>=day(1-period)&&l.date<=day())
let key=['Total leads','Qualified','Demos booked','Deals won'].map((k,i)=>'<div><span>'+k+'</span><b>'+(i?leads.filter(t=>t.stage===[0,2,3,4][i]).length:leads.length)+'</b></div>').join('')
let range='<select aria-label="Reporting period" onchange="period=+this.value;render()">'+[7,14,21].map(n=>'<option value="'+n+'" '+(period===n?'selected':'')+'>Last '+n+' days</option>').join('')+'</select>'
return '<div class="worktop">'+card('Upcoming content',rows||empty('No upcoming posts. Create a campaign to start planning.'),view(2,'Calendar'))+card('Production status',summary,view(12,'Client portal'))+'</div>'+card('Lead activity','<div class="numbers">'+key+'</div><div class="legend row"><i></i>Current period <i></i>Previous period</div>'+'<div id="trend"></div>',range)+card('Campaign performance',campaigns(),view(1))}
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
