let topic='',scope=-1,group='All',sending=false,polling=false
const drafts=new Map(),quotes=new Map()
const keyFor=()=>[db.user.id||'device',p.id,topic].join(':')
const deliverables=()=>p.progress||p.posts
const messages=()=>p.messages||[]
const readable=['In production','In review','Approved','Scheduled','Published','Client approval','Revisions','Delivery issue','Publishing']
const status=x=>'<span class="status stage'+x.state+'">'+esc(guest()?readable[x.state]:states[x.state])+'</span>'
const initials=name=>name.split(/\s+/).map(t=>t[0]).slice(0,2).join('').toUpperCase()
function readKey(id){return 'seen:'+p.id+':'+(db.user.id||'local')+':'+id}
function unread(id=null){
if(!p)return 0
let seen=new Map()
return messages().reduce((n,m,i)=>{
if(!seen.has(m.topic))seen.set(m.topic,Number(localStorage.getItem(readKey(m.topic))))
return n+Number((id===null||id===m.topic)&&m.user!==(db.user.id||'local')&&i+1>seen.get(m.topic))},0)}
function mark(){
if(page!==12||document.hidden||dlg.open)return
localStorage.setItem(readKey(topic),String(messages().length));badge()}
function badge(){
let count=unread()
document.querySelectorAll('.msg-count').forEach(node=>node.textContent=count||'')
}
function resetPortal(){topic='';scope=-1;group='All'}
function thread(id){return messages().filter(m=>m.topic===id)}
function showConversation(i){
topic=i<0?'':deliverables()[i].id
if(page!==12)go(12)
else{render();if(innerWidth<1080)smoothTo($('#discussion'))}}
function discuss(id){resetPortal();showConversation(deliverables().findIndex(v=>v.id===id))}
function subjectOptions(){
let choices=[{id:'',title:'General discussion'},...deliverables()]
return choices.map(v=>{let n=unread(v.id);return '<option value="'+esc(v.id)+'" '+(v.id===topic?'selected':'')+'>'+esc(v.title)+(n&&topic!==v.id?' ('+n+' new)':'')+'</option>'}).join('')}
function quoteBox(m){return '<blockquote><b>'+esc(m.author)+'</b> '+esc(m.text.slice(0,125))+(m.text.length>125?'…':'')+'</blockquote>'}
function feed(){
let list=thread(topic),prev='',map=new Map(list.map(m=>[m.id,m]))
return list.map(m=>{
let at=new Date(m.at),label=iso(at)===day()?'Today':at.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),r=map.get(m.reply),line=prev!==label?'<div class="divider">'+label+'</div>':''
prev=label
return line+'<article><span class="initial '+(m.role==='Client'?'client':'')+'">'+esc(initials(m.author))+'</span><div class="grow"><div class="author"><b>'+esc(m.author)+'</b> <small>'+esc(m.role)+'</small><time>'+esc(at.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))+'</time></div>'+(r?quoteBox(r):'')+'<div class="message">'+esc(m.text)+'</div>'+btn('Reply','replyTo('+messages().indexOf(m)+')','reply')+'</div></article>'
}).join('')||'<div class="no-chat"><h3>Start a conversation</h3><p>'+(server?'Messages here are shared with the client and their agency team.':'Open the server edition for conversations with signed-in clients.')+'</p></div>'}
function replyTo(i){
let k=keyFor(),m=messages()[i]
if(m)quotes.set(k,m.id);else quotes.delete(k)
$('#quoted').innerHTML=m?quoteBox(m)+btn(icon('x')+'<span class="sr">Cancel reply</span>','replyTo(-1)','bare'):''
$('#compose').focus({preventScroll:true})}
function chat(){
let k=keyFor(),reply=messages().find(m=>m.id===quotes.get(k)),x=p.posts.find(t=>t.id===topic)
return '<section id="discussion"><div class="chattop"><div class="between"><h2>Messages</h2><small id="sync">'+(server?'Shared with team and client':'Local preview')+'</small></div><select id="topic" aria-label="Discussion" onchange="showConversation(deliverables().findIndex(t=>t.id===this.value))">'+subjectOptions()+'</select>'+(x?btn((x.state===5?'Review deliverable':'View deliverable')+icon('arrow-up-right'),'post('+p.posts.indexOf(x)+')','link'):'')+'</div><div id="feed" role="log" aria-live="polite">'+feed()+'</div><form class="compose" onsubmit="sendMessage(event)"><div id="quoted">'+(reply?quoteBox(reply)+btn(icon('x'),'replyTo(-1)','bare'):'')+'</div><textarea id="compose" maxlength="4000" rows="2" required aria-label="Message" oninput="drafts.set(keyFor(),this.value)" placeholder="Write a message…" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key===&quot;Enter&quot;)this.form.requestSubmit()">'+esc(drafts.get(k)||'')+'</textarea><div class="between"><small id="chatnotice">'+(server?'Everyone on this client account can read this.':'Saved on this device')+'</small><button class="primary" '+(sending?'disabled':'')+'>Send '+icon('send')+'</button></div></form></section>'}
function deliveryDate(t){
let review=[0,1,5,6].includes(t.state)&&t.deadline,at=review||t.published||t.date,late=t.state!==4&&at<day()
return '<span class="due-label '+(late?'late':'')+'">'+(late?'Overdue · ':review?'Approval due ':t.state===4?'Published ':'Planned ')+esc(new Date(at+'T12:00').toLocaleDateString('en-GB',{month:'short',day:'numeric',year:at.slice(0,4)!==day().slice(0,4)?'numeric':undefined}))+(!review&&t.state!==4?' · '+esc(t.time):'')+'</span>'}
function listItems(list){
return list.map(t=>{
let i=deliverables().indexOf(t),n=unread(t.id),j=p.posts.findIndex(v=>v.id===t.id)
return '<div class="deliverable '+(t.id===topic?'chosen':'')+'">'+btn('<b>'+esc(t.title)+'</b><small>'+network(t.channel)+' '+esc(t.channel)+' · '+esc(t.format)+'</small>'+deliveryDate(t),'showConversation('+i+')','name-link')+(j>=0&&t.state===5?btn('Review','post('+j+')','review'):status(t))+btn(icon('message-square')+'<span class="sr">Discuss '+esc(t.title)+'</span><span>'+(n||thread(t.id).length||'')+'</span>','showConversation('+i+')','discuss '+(n?'newmsg':''))+'</div>'}).join('')||empty('No deliverables in this view.')}
function filteredItems(){
let all=deliverables().filter(t=>scope<0||t.c===scope),live=all.filter(t=>t.state===4).length
let sets={'All':all,'Approval':all.filter(t=>t.state===5),'In progress':all.filter(t=>![4,5].includes(t.state)),'Published':all.filter(t=>t.state===4)}
let sorted=sets[group].slice().sort((a,b)=>(a.state===4)-(b.state===4)||(a.state===4?-1:1)*a.date.localeCompare(b.date))
return {all,live,sets,sorted}}
function portal(){let {all,live,sets,sorted}=filteredItems();return '<div class="portal"><section class="progress"><div class="between wrap"><h2>Deliverables</h2><select aria-label="Select campaign" onchange="scope=+this.value;group=&quot;All&quot;;render()"><option value="-1">All campaigns</option>'+opts(p.campaigns.map(t=>t.name),scope)+'</select></div><div class="between"><span>'+live+' of '+all.length+' published</span><b>'+(all.length?Math.round(live/all.length*100)+'%':'')+'</b></div><progress max="'+(all.length||1)+'" value="'+live+'"></progress><div class="tabs">'+Object.keys(sets).map((s,i)=>btn(s+' '+sets[s].length,'group=&quot;'+s+'&quot;;render()',group===s?'selected':'')).join('')+'</div><div id="items">'+listItems(sorted)+'</div></section>'+chat()+'</div>'}
function scrollFeed(){let f=$('#feed');if(f)f.scrollTop=f.scrollHeight}
function updateChat(){
badge()
if(page!==12)return
let f=$('#feed'),bottom=f.scrollHeight-f.clientHeight-f.scrollTop<60
f.innerHTML=feed()
if(bottom){scrollFeed();mark()}
$('#topic').innerHTML=subjectOptions()
let top=$('#items').scrollTop;$('#items').innerHTML=listItems(filteredItems().sorted);$('#items').scrollTop=top}
async function sendMessage(e){
e.preventDefault()
if(sending)return
let k=keyFor(),form=e.target,field=form.querySelector('textarea'),text=field.value.trim(),notice=form.querySelector('#chatnotice'),client=p.id
if(!text){notice.textContent='Write a message before sending.';return}
let a={client,topic,text,reply:quotes.get(k)||'',id:uid(),send:true,after:messages().length}
sending=true;field.readOnly=true;form.querySelector('.primary').disabled=true;notice.textContent='Sending…'
try{
if(server){
let r=await api('conversation',a)
if(p.id===client){let existing=new Set(messages().map(m=>m.id));p.messages=messages().concat(r.messages.filter(m=>!existing.has(m.id)))}}
else{
let copy=structuredClone(db),v=copy.products.find(w=>w.id===client)
v.messages=[...(v.messages||[]),{id:a.id,topic:a.topic,reply:a.reply,text,author:db.user.name,user:'local',role:'Agency',at:new Date().toISOString()}]
await getLocal(copy);if(p.id===client){p.messages=v.messages}}
drafts.delete(k);quotes.delete(k)
if(page===12&&keyFor()===k){$('#compose').value='';$('#quoted').innerHTML='';scrollFeed();updateChat();scrollFeed();mark();$('#compose').focus({preventScroll:true})}
notice.textContent=server?'Sent':'Saved on this device'
}catch(error){notice.textContent='Message not sent. '+error.message}
finally{sending=false;field.readOnly=false;if($('.compose .primary'))$('.compose .primary').disabled=false}}
async function poll(){
if(!server||!db?.user||!p||sending||polling||document.hidden)return
let client=p.id,after=messages().length
polling=true
try{let r=await api('conversation',{client,after})
if(p.id!==client||sending)return
if($('#sync'))$('#sync').textContent='Shared with team and client'
if(r.rev!==db.rev&&!dlg.open){
let rev=db.rev,next=await api('state')
if(!next.user)return location.reload()
if(!dlg.open&&p.id===client&&db.rev===rev&&!sending){
let active=document.activeElement===document.querySelector('#compose'),scroll=$('#items')?.scrollTop;if(!active&&document.activeElement?.matches('textarea,input,select'))return
db=next;p=db.products.find(v=>v.id===client)||db.products[0];render()
if(active&&$('#compose'))$('#compose').focus({preventScroll:true})
if($('#items'))$('#items').scrollTop=scroll||0}
}else if(r.messages.length&&after===messages().length){p.messages=messages().concat(r.messages);updateChat()}}
catch{if($('#sync'))$('#sync').textContent='Reconnecting…'}
finally{polling=false}}
setInterval(poll,4000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();if(page===12)mark()}})
