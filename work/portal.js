let topic='',scope=-1,group='All',sending=false,polling=false
let mediaRecorder=null,voiceChunks=[],voiceStream=null,recording=false,recStarted=0,recTimer=null,pendingVoice=null
const drafts=new Map(),quotes=new Map()
const keyFor=()=>[db.user.id||'device',p.id,topic].join(':')
const deliverables=()=>p.progress||p.posts
const messages=()=>p.messages||[]
const readable=['In production','In review','Approved','Scheduled','Published','Client approval','Revisions','Delivery issue','Publishing','Founder approval']
const status=x=>'<span class="status stage'+x.state+'">'+esc(guest()?readable[x.state]:states[x.state])+'</span>'
const initials=name=>name.split(/\s+/).map(t=>t[0]).slice(0,2).join('').toUpperCase()
const fmtDur=s=>{let n=Math.max(0,Math.round(Number(s)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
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
function quoteBox(m){
let summary=m.text?m.text.slice(0,125)+(m.text.length>125?'…':''):(m.voice?'Voice note'+(m.voiceDuration?' ('+fmtDur(m.voiceDuration)+')':''):'')
return '<blockquote><b>'+esc(m.author)+'</b> '+esc(summary)+'</blockquote>'}
function voiceBubble(m){
if(!m.voice)return ''
return '<div class="voice-note"><span class="voice-meta">'+icon('mic')+' Voice note'+(m.voiceDuration?' · '+fmtDur(m.voiceDuration):'')+'</span><audio controls preload="metadata" src="'+esc(m.voice)+'"></audio></div>'}
function feed(){
let list=thread(topic),prev='',map=new Map(list.map(m=>[m.id,m]))
return list.map(m=>{
let at=new Date(m.at),label=iso(at)===day()?'Today':at.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),r=map.get(m.reply),line=prev!==label?'<div class="divider">'+label+'</div>':''
prev=label
return line+'<article><span class="initial '+(m.role==='Client'?'client':'')+'">'+esc(initials(m.author))+'</span><div class="grow"><div class="author"><b>'+esc(m.author)+'</b> <small>'+esc(m.role)+'</small><time>'+esc(at.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))+'</time></div>'+(r?quoteBox(r):'')+(m.text?'<div class="message">'+esc(m.text)+'</div>':'')+voiceBubble(m)+btn('Reply','replyTo('+messages().indexOf(m)+')','reply')+'</div></article>'
}).join('')||'<div class="no-chat"><h3>Start a conversation</h3><p>'+(server?'Send a message or record a voice note with the client and agency team.':'Open the server edition for conversations with signed-in clients.')+'</p></div>'}
function replyTo(i){
let k=keyFor(),m=messages()[i]
if(m)quotes.set(k,m.id);else quotes.delete(k)
$('#quoted').innerHTML=m?quoteBox(m)+btn(icon('x')+'<span class="sr">Cancel reply</span>','replyTo(-1)','bare'):''
$('#compose').focus({preventScroll:true})}
function voiceBarMarkup(){
if(recording){
let elapsed=Math.max(0,Math.floor((Date.now()-recStarted)/1000))
return '<div class="voice-bar recording"><span class="rec-dot"></span><b>Recording voice note · <span id="recTime">'+fmtDur(elapsed)+'</span></b><div class="row">'+btn('Stop','toggleVoice()','primary')+btn(icon('x')+'<span class="sr">Cancel</span>','clearVoice()','bare')+'</div></div>'}
if(pendingVoice){
return '<div class="voice-bar ready"><span class="voice-meta">'+icon('mic')+' Ready · '+fmtDur(pendingVoice.duration)+'</span><audio controls src="'+esc(pendingVoice.dataUrl)+'"></audio>'+btn(icon('x')+'<span class="sr">Remove voice note</span>','clearVoice()','bare')+'</div>'}
return ''}
function syncVoiceUI(){
let bar=$('#voicebar');if(bar)bar.innerHTML=voiceBarMarkup()
let micBtn=$('#voiceBtn')
if(micBtn){micBtn.classList.toggle('recording',recording);micBtn.innerHTML=icon('mic')+'<span>'+(recording?'Stop':'Voice note')+'</span>'}}
function stopStream(){
if(recTimer){clearInterval(recTimer);recTimer=null}
if(voiceStream){voiceStream.getTracks().forEach(t=>t.stop());voiceStream=null}}
function clearVoice(){
if(recording&&mediaRecorder&&mediaRecorder.state!=='inactive'){mediaRecorder.onstop=null;mediaRecorder.stop()}
recording=false;mediaRecorder=null;voiceChunks=[];pendingVoice=null;stopStream();syncVoiceUI()}
async function toggleVoice(){
let notice=$('#chatnotice')
if(recording){
recording=false
if(mediaRecorder&&mediaRecorder.state!=='inactive')mediaRecorder.stop()
syncVoiceUI()
return}
if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){
if(notice)notice.textContent='Voice recording is not supported in this browser.'
return}
try{
voiceStream=await navigator.mediaDevices.getUserMedia({audio:true})
let mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported?.(t))
voiceChunks=[]
mediaRecorder=mime?new MediaRecorder(voiceStream,{mimeType:mime}):new MediaRecorder(voiceStream)
mediaRecorder.ondataavailable=e=>{if(e.data&&e.data.size>0)voiceChunks.push(e.data)}
mediaRecorder.onstop=()=>{
let duration=Math.max(1,Math.round((Date.now()-recStarted)/1000))
let blob=new Blob(voiceChunks,{type:mediaRecorder?.mimeType||'audio/webm'})
stopStream()
if(blob.size>4*1024*1024){if($('#chatnotice'))$('#chatnotice').textContent='Voice note exceeded 4 MB limit.';return}
let reader=new FileReader()
reader.onload=()=>{pendingVoice={dataUrl:reader.result,duration};syncVoiceUI();if($('#chatnotice'))$('#chatnotice').textContent='Voice note ready. Press Send.'}
reader.readAsDataURL(blob)}
recStarted=Date.now();recording=true;pendingVoice=null
mediaRecorder.start(250)
recTimer=setInterval(()=>{let el=$('#recTime');if(el)el.textContent=fmtDur(Math.floor((Date.now()-recStarted)/1000))},500)
syncVoiceUI()
if(notice)notice.textContent='Recording… click Stop when finished.'
}catch(err){
stopStream();recording=false;syncVoiceUI()
if(notice)notice.textContent='Microphone unavailable: '+(err?.message||'Permission denied.')}}
function chat(){
let k=keyFor(),reply=messages().find(m=>m.id===quotes.get(k)),x=p.posts.find(t=>t.id===topic)
return '<section id="discussion"><div class="chattop"><div class="between"><h2>Messages</h2><small id="sync">'+(server?'Shared with team and client':'Local preview')+'</small></div><select id="topic" aria-label="Discussion" onchange="showConversation(deliverables().findIndex(t=>t.id===this.value))">'+subjectOptions()+'</select>'+(x?btn((x.state===5?'Review deliverable':'View deliverable')+icon('arrow-up-right'),'post('+p.posts.indexOf(x)+')','link'):'')+'</div><div id="feed" role="log" aria-live="polite">'+feed()+'</div><form class="compose" onsubmit="sendMessage(event)"><div id="quoted">'+(reply?quoteBox(reply)+btn(icon('x'),'replyTo(-1)','bare'):'')+'</div><div id="voicebar">'+voiceBarMarkup()+'</div><textarea id="compose" maxlength="4000" rows="2" aria-label="Message" oninput="drafts.set(keyFor(),this.value)" placeholder="Write a message or record a voice note…" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key===&quot;Enter&quot;)this.form.requestSubmit()">'+esc(drafts.get(k)||'')+'</textarea><div class="between wrap"><small id="chatnotice">'+(server?'Text &amp; voice notes are shared on this client account.':'Saved on this device')+'</small><div class="row"><button type="button" id="voiceBtn" class="voice-trigger '+(recording?'recording':'')+'" onclick="toggleVoice()">'+icon('mic')+'<span>'+(recording?'Stop':'Voice note')+'</span></button><button class="primary" '+(sending?'disabled':'')+'>Send '+icon('send')+'</button></div></div></form></section>'}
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
function portal(){
let {all,live,sets,sorted}=filteredItems()
let handles=(p.accounts||[]).length?'<section class="card portal-handles"><div class="between wrap" style="margin-bottom:10px"><b>'+esc(p.name)+' · Social handles</b>'+(manage()?btn(icon('plus')+' Connect handle','connectAccount()','link'):'')+'</div><div class="handle-ribbon">'+p.accounts.map(a=>manage()?btn(network(a.channel)+'<span>'+esc(a.channel)+' · '+esc(a.name)+'</span>'+(a.connected?'<span class="pill">Live</span>':''),'directPublishModal(&quot;'+a.id+'&quot;)','handle-chip'):'<span class="pill '+(a.connected?'':'gray')+'">'+network(a.channel)+' '+esc(a.channel+' · '+a.name)+'</span>').join('')+'</div></section>':''
return handles+'<div class="portal"><section class="progress"><div class="between wrap"><h2>Deliverables</h2><select aria-label="Select campaign" onchange="scope=+this.value;group=&quot;All&quot;;render()"><option value="-1">All campaigns</option>'+opts(p.campaigns.map(t=>t.name),scope)+'</select></div><div class="between"><span>'+live+' of '+all.length+' published</span><b>'+(all.length?Math.round(live/all.length*100)+'%':'')+'</b></div><progress max="'+(all.length||1)+'" value="'+live+'"></progress><div class="tabs">'+Object.keys(sets).map((s,i)=>btn(s+' '+sets[s].length,'group=&quot;'+s+'&quot;;render()',group===s?'selected':'')).join('')+'</div><div id="items">'+listItems(sorted)+'</div></section>'+chat()+'</div>'}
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
if(recording){notice.textContent='Stop recording your voice note before sending.';return}
if(!text&&!pendingVoice){notice.textContent='Write a message or record a voice note before sending.';return}
let a={client,topic,text,reply:quotes.get(k)||'',id:uid(),send:true,after:messages().length}
if(pendingVoice){a.voice=pendingVoice.dataUrl;a.voiceDuration=pendingVoice.duration}
sending=true;field.readOnly=true;form.querySelector('.primary').disabled=true;notice.textContent='Sending…'
try{
if(server){
let r=await api('conversation',a)
if(p.id===client){let existing=new Set(messages().map(m=>m.id));p.messages=messages().concat(r.messages.filter(m=>!existing.has(m.id)))}}
else{
let copy=structuredClone(db),v=copy.products.find(w=>w.id===client)
let localMsg={id:a.id,topic:a.topic,reply:a.reply,text,author:db.user.name,user:'local',role:'Agency',at:new Date().toISOString()}
if(pendingVoice){localMsg.voice=pendingVoice.dataUrl;localMsg.voiceDuration=pendingVoice.duration}
v.messages=[...(v.messages||[]),localMsg]
await getLocal(copy);if(p.id===client){p.messages=v.messages}}
drafts.delete(k);quotes.delete(k);pendingVoice=null
if(page===12&&keyFor()===k){$('#compose').value='';$('#quoted').innerHTML='';syncVoiceUI();scrollFeed();updateChat();scrollFeed();mark();$('#compose').focus({preventScroll:true})}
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
