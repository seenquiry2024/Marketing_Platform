let selected=new Set(),planChannel='',stageFilter='',tagFilter='',query='',hideWeekends=false,firstSunday=false,compact=false,focusPost='',showFilters=false
mode='Feed'
const planModes=['Feed','Month','Week','List','Grid']
const flows=['Three stages','Two stages','Manager only','Client only','Optional','None']
function network(n){
let i=channels.indexOf(n),src=marks[i]
return '<span class="network '+(src?'brandLogo':'documentIcon')+'" title="'+esc(n)+'">'+(src?'<img draggable="false" alt="" src="'+src+'">':icon(({Email:'mail',Blog:'file-pen-line',Universal:'files'})[n]||'file'))+'</span>'}
function resetPlan(){selected.clear();stageFilter=tagFilter=planChannel=query=focusPost='';filter=-1;mode='Feed';cursor=day()}
function changeView(i){
mode=planModes[i]
if(mode==='Grid')planChannel='Instagram'
else if(planChannel==='Instagram'&&lastGrid)planChannel=''
lastGrid=mode==='Grid';selected.clear();render()}
let lastGrid=false
function slimSelect(values,active,caption,set){
return '<select aria-label="'+esc(caption)+'" onchange="'+set+'=this.value;selected.clear();render()"><option value="">'+esc(caption)+'</option>'+values.map(v=>'<option '+(active===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'}
function viewsKey(){return 'plans:'+p.id+':'+(db.user.id||'local')}
function saved(){return JSON.parse(localStorage.getItem(viewsKey())||'[]')}
function saveFilter(){modal('Save this view',field('Name','name'),d=>{
let set=saved().filter(x=>x.name!==d.name)
set.push({name:d.name,stageFilter,tagFilter,planChannel,query,filter,mode,hideWeekends,firstSunday,compact})
localStorage.setItem(viewsKey(),JSON.stringify(set));dlg.close();render()})}
function chooseView(i){if(i==='')return;({stageFilter,tagFilter,planChannel,query,filter,mode,hideWeekends,firstSunday,compact}=saved()[i]);selected.clear();render()}
function viewToolbar(cf){
let labels=[...new Set(p.posts.flatMap(x=>(x.label||'').split(',').map(s=>s.trim()).filter(Boolean)))]
let actions=!guest()?btn(icon('upload')+' Import','csvImport()')+btn(icon('sticky-note')+' Note','calendarNote()'):''
let active=!!(planChannel||stageFilter||tagFilter||query||filter>=0)
return '<div class="plannerBar"><div class="modebar">'+planModes.map((t,i)=>btn(icon(['rows-2','calendar-days','calendar-range','list','grid-3x3'][i])+t,'changeView('+i+')',mode===t?'chosen-mode':'')).join('')+'</div><div class="row wrap">'+actions+btn(icon('sliders-horizontal')+' Filters'+(active?' •':''),'showFilters=!showFilters;render()',showFilters?'chosen-mode':'')+'</div></div>'+
(showFilters?'<div class="filters row wrap"><input type="search" id="word" aria-label="Search content" placeholder="Search content" value="'+esc(query)+'" oninput="searchPlan(this)">'+cf+(mode==='Grid'?'':slimSelect(channels,planChannel,'All channels','planChannel'))+slimSelect(states,stageFilter,'All statuses','stageFilter')+slimSelect(labels,tagFilter,'All labels','tagFilter')+btn('Save view','saveFilter()')+(saved().length?'<select aria-label="Saved views" onchange="chooseView(this.value)"><option value="">Saved views</option>'+opts(saved().map(v=>v.name),-1)+'</select>':'')+btn('Reset','resetPlan();render()','link')+'</div>':'')}
function searchPlan(el){let i=el.selectionStart;query=el.value;selected.clear();render();$('#word').focus({preventScroll:true});$('#word').setSelectionRange(i,i)}
function visiblePlan(){return p.posts.filter(t=>(filter<0||filter===t.c)&&(!planChannel||t.channel===planChannel)&&(!stageFilter||states[t.state]===stageFilter)&&(!tagFilter||(t.label||'').split(',').map(s=>s.trim()).includes(tagFilter))&&[t.title,t.copy,t.tags,t.owner,t.label].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))}
function planner(cf){
let list=visiblePlan(),future=list.filter(t=>t.state!==4),past=list.filter(t=>t.state===4).reverse()
let body=mode==='Feed'?feedView(future.concat(past)):mode==='Grid'?gridView(list.slice().reverse()):mode==='List'?listView(list):calendarView(list)
return '<div class="planner">'+viewToolbar(cf)+body+'</div>'}
function noPlan(){return '<div class="emptyPlan"><h2>No posts in this view</h2><p>Choose another channel or clear the filters.</p>'+btn('Show all posts','resetPlan();render()')+'</div>'}
function feedView(list){
if(!list.length)return noPlan()
let t=list.find(t=>t.id===focusPost)||list[0],i=p.posts.indexOf(t)
focusPost=t.id
let sidebar='<section class="feedrail"><div class="between"><h2>Posts</h2><small>'+list.length+'</small></div>'+list.map(x=>btn(network(x.channel)+'<span class="grow"><b>'+esc(x.title)+'</b><small>'+date(x.date)+' · '+esc(x.time)+'</small></span><span class="status stage'+x.state+'" title="'+states[x.state]+'"></span>','choosePost('+p.posts.indexOf(x)+')','railrow '+(x===t?'rail-active':'')).replace('<button ','<button data-i="'+p.posts.indexOf(x)+'" ')).join('')+'</section>'
return '<div class="feed-layout">'+sidebar+'<div class="stream">'+list.map(x=>{let n=p.posts.indexOf(x);return '<section class="feedCard" id="post-'+n+'"><div class="between wrap"><div>'+status(x)+'</div><small>'+date(x.date)+' · '+esc(x.time)+'</small></div>'+mock(x)+'<div class="barActions">'+btn(icon('message-square')+' Discussion '+(thread(x.id).length||''),'discuss(&quot;'+x.id+'&quot;)','bare')+(!guest()?btn(icon('copy')+'<span class="sr">Duplicate</span>','duplicatePost('+n+')','bare'):'')+btn(guest()?'Review':'Open post','post('+n+')')+'</div></section>'}).join('')+'</div><section class="contextPanel">' +detailPanel(t,i)+'</section></div>'}
function detailPanel(t,i){return '<h2>Post details</h2><p><b>'+esc(t.title)+'</b></p>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+'<dl><dt>Campaign</dt><dd>'+esc(p.campaigns[t.c].name)+'</dd><dt>Publish date</dt><dd>'+esc(t.published||t.date)+' · '+esc(t.time)+'</dd>'+(t.owner?'<dt>Owner</dt><dd>'+esc(t.owner)+'</dd>':'')+(t.label?'<dt>Labels</dt><dd>'+esc(t.label)+'</dd>':'')+'</dl>'+btn(icon('message-square')+' Client discussion','discuss(&quot;'+t.id+'&quot;)')+(!guest()?btn(icon('lock')+' Team feedback','post('+i+')'):'')+(server&&manage()?[5,2,3,4].includes(t.state)?btn(icon('link')+' Review link','shareLink('+i+')'):'':'')+''}
function choosePost(i){focusOnly(i)}
function gridView(list){return '<div class="visualGrid"><div class="row">'+network('Instagram')+'<b>'+esc(p.name)+'</b><small>Instagram · newest first</small></div>'+(list.length?'<div class="tiles">'+list.map(t=>btn(visual(t)||'<div class="textTile">'+esc(t.title)+'</div>','post('+p.posts.indexOf(t)+')','tile')).join('')+'</div>':noPlan())+'</div>'}
function calendarView(list){
let d=new Date(cursor+'T12:00'),first=mode==='Week'?cursor:cursor.slice(0,8)+'01',start=day(-((new Date(first+'T12:00').getDay()+(firstSunday?0:6))%7),first)
let title=mode==='Week'?date(start)+' – '+date(day(6,start)):d.toLocaleDateString('en-US',{month:'long',year:'numeric'})
let html='<div class="scroll"><div class="calendar '+(compact?'compact':'')+'" style="grid-template-columns:repeat('+(hideWeekends?5:7)+',minmax(105px,1fr))">'
for(let i=0;i<7;i++){let dt=new Date(day(i,start)+'T12:00');if(!hideWeekends||![0,6].includes(dt.getDay()))html+='<b>'+dt.toLocaleDateString('en',{weekday:'short'})+'</b>'}
for(let i=0;i<(mode==='Week'?7:42);i++){
let s=day(i,start),events=list.filter(t=>t.date===s)
if(hideWeekends&&[0,6].includes(new Date(s+'T12:00').getDay()))continue
let notes=(p.memos||[]).map((m,n)=>s===m.date?btn(esc(m.text),'calendarNote('+n+')','memo memo'+['Sand','Blue','Green','Rose','Violet','Stone'].indexOf(m.color)):'').join('')
html+='<div class="cell '+(s===day()?'today':mode!=='Week'&&s.slice(0,7)!==first.slice(0,7)?'out':'')+'" data-day="'+s+'" ondragover="event.preventDefault()" ondrop="dropPost(event,this)">'+(guest()?s.slice(8):btn(s.slice(8),'post(-1,&quot;'+s+'&quot;)','bare'))+notes+events.map(t=>{
let n=p.posts.indexOf(t)
return '<button type="button" class="event e'+t.state+'" onclick="post('+n+')" draggable="'+(!guest()&&![4,8].includes(t.state))+'" ondragstart="event.dataTransfer.setData(&quot;text/plain&quot;,'+n+')"><small class="eventMeta">'+network(t.channel)+esc(t.time)+'<span class="sr">'+esc(t.channel)+'</span></small>'+esc(t.title)+'<small>'+states[t.state]+'</small></button>'}).join('')+'</div>'}
let options=[['Hide weekends','hideWeekends',hideWeekends],['Sunday first','firstSunday',firstSunday],['Compact','compact',compact]].map(([n,k,on])=>'<label class="row"><input type="checkbox" '+(on?'checked':'')+' onchange="'+k+'=this.checked;render()">'+n+'</label>').join('')
return '<div class="between wrap calnav"><div class="row">'+btn(icon('chevron-left')+'<span class="sr">Previous</span>','move(-1)')+'<h2>'+title+'</h2>'+btn(icon('chevron-right')+'<span class="sr">Next</span>','move(1)')+btn('Today','cursor=day();render()')+'</div><div class="row wrap">'+options+'</div></div>'+html+'</div></div>'}
function calendarNote(i=-1){
let m=p.memos?.[i]||{}
modal('Team calendar note',field('Date','date',m.date||cursor,'date')+field('Note · 160 characters','text',m.text,'area')+named('Colour','color',['Sand','Blue','Green','Rose','Violet','Stone'],m.color)+(i>=0?'<label class="row"><input type="checkbox" name="remove">Remove this note</label>':''),d=>{cursor=d.date;mode='Month';return act('memo',d,m.id)})}
async function dropPost(e,cell){
e.preventDefault();let i=e.dataTransfer.getData('text/plain')
if(!/^\d+$/.test(i)||guest()||!p.posts[i])return
let t=p.posts[i];if(t.date===cell.dataset.day)return
if(t.auto&&!confirm('Moving this post will pause automatic publishing. Continue?'))return
await act('shift',{date:cell.dataset.day},t.id)}
function listView(list){
selected=new Set(list.filter(t=>selected.has(t.id)).map(t=>t.id))
let rows=list.map(t=>['<input type="checkbox" aria-label="Select '+esc(t.title)+'" onchange="toggleSelection('+p.posts.indexOf(t)+',this.checked)" '+(selected.has(t.id)?'checked':'')+'>',btn(esc(t.title),'post('+p.posts.indexOf(t)+')','bare'),network(t.channel)+' '+esc(t.channel),status(t),esc(t.date+' '+t.time),esc(t.label||''),esc(t.owner||'')])
return '<div class="row wrap batch">'+btn(selected.size?'Clear selection':'Select all','toggleAll()')+'<b>'+selected.size+' selected</b>'+(selected.size?btn('Bulk actions','bulk()','primary'):'')+btn('Export CSV','exportPosts()')+'</div>'+(rows.length?table(['','Post','Channel','Status','Planned','Labels','Owner'],rows):noPlan())}
function toggleAll(){if(selected.size)selected.clear();else visiblePlan().forEach(t=>selected.add(t.id));render()}
function toggleSelection(i,on){if(on)selected.add(p.posts[i].id);else selected.delete(p.posts[i].id);render()}
function bulk(){
let actions=guest()?['Client approval','Request changes']:['Submit','Approve internally','Request changes','Schedule manually','Duplicate','Move dates','Set labels']
if(!server)actions.push('Client approval')
modal('Update '+selected.size+' posts',named('Action','action',actions)+optional('Comment or revision request','note')+optional('Move by days','days','1')+optional('Labels','label')+'<p>Posts must be eligible for the same action. Moving an automatic post pauses delivery.</p>',async d=>{
let command={'Duplicate':'duplicate','Move dates':'shift','Set labels':'relabel'}[d.action]||'transition'
let next={'Submit':p.workflow==='Client only'?5:1,'Approve internally':p.workflow==='Three stages'?9:!p.workflow||p.workflow==='Two stages'?5:2,'Founder approve':5,'Request changes':6,'Schedule manually':3,'Client approval':2}[d.action]
let list=visiblePlan().filter(t=>selected.has(t.id))
if(d.action==='Client approval')check((guest()||!server)&&list.every(t=>t.state===5),'Choose posts awaiting client review.')
if(d.action==='Approve internally')check(manage()&&list.every(t=>t.state===1),'Choose posts awaiting internal review.')
if(command==='shift')check(Number.isInteger(+d.days),'Use a whole number of days')
await act('batch',{...d,action:command,next,ids:list.map(t=>t.id)});selected.clear();render()
},'Apply to selection')}
function duplicatePost(i){let t=p.posts[i];modal('Duplicate as draft',field('New date','date',day(1),'date'),d=>act('duplicate',d,t.id),'Create draft')}
function flowPanel(){return card('Approval workflow','<p>'+esc(p.workflow||'Two stages')+' · '+esc(p.slots||'No saved times')+'</p>',btn('Configure','editFlow()'))}
function editFlow(){modal('Approval workflow',named('Approval steps','workflow',flows,p.workflow||'Two stages')+'<p>Three stages blocks each handoff sequentially: Manager (Level 1) → Founder (Level 2) → Client (Level 3). Two stages requires manager review and client sign-off.</p>'+optional('Publishing times, e.g. 09:00, 14:30','slots',p.slots),d=>act('preferences',d))}

