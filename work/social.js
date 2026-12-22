let queueFilter='Open',inboxSearch='',tone='',inChannel='',inboxCategory='All',quickChannel='All'
let modalRecorder=null,modalChunks=[],modalStream=null,modalRecording=false,modalRecStart=0,modalVoice=null
const kinds=['Comment','DM','Mention','Email','Call'],sentiments=['Neutral','Positive','Negative','Unrated'],inboxCategories=['Discussions','Approvals','Complaints','Grievances']
const inboxChannels=[...channels,'Outlook','Phone']
const quickChannelFilters=[
{id:'All',label:'All sources',match:()=>true},
{id:'ig-dm',label:'Instagram DMs',match:t=>t.channel==='Instagram'&&t.kind==='DM'},
{id:'email',label:'Email & Outlook',match:t=>['Email','Outlook'].includes(t.channel)||t.kind==='Email'},
{id:'youtube',label:'YouTube',match:t=>t.channel==='YouTube'},
{id:'phone',label:'Phone',match:t=>t.channel==='Phone'||t.kind==='Call'}
]
function resolveCategory(t){
if(t.category==='Discussion')return 'Discussions'
if(inboxCategories.includes(t.category))return t.category
if(t.sentiment==='Negative')return 'Grievances'
if(/complain|refund|broken|issue/i.test(t.text||''))return 'Complaints'
if(/approv|sign[- ]?off|confirm/i.test(t.text||''))return 'Approvals'
return 'Discussions'}
function categoryPill(cat){
let cls=cat==='Grievances'?'cat-grievances':cat==='Complaints'?'cat-complaints':cat==='Approvals'?'cat-approvals':'cat-discussion'
return '<span class="pill '+cls+'">'+esc(cat)+'</span>'}
function stopModalAudio(){
if(modalRecording&&modalRecorder&&modalRecorder.state!=='inactive'){modalRecorder.onstop=null;modalRecorder.stop()}
modalRecording=false;modalRecorder=null;modalChunks=[]
if(modalStream){modalStream.getTracks().forEach(t=>t.stop());modalStream=null}}
function resetModalVoice(){stopModalAudio();modalVoice=null}
function renderModalVoice(){
let box=$('#modalVoiceBox');if(!box)return
if(modalRecording){box.innerHTML='<div class="voice-bar recording"><span class="rec-dot"></span><b>Recording audio note…</b>'+btn('Stop','toggleModalVoice()','primary')+'</div>';return}
if(modalVoice){box.innerHTML='<div class="voice-bar ready"><span class="voice-meta">'+icon('mic')+' Audio · '+fmtDur(modalVoice.duration)+'</span><audio controls src="'+esc(modalVoice.dataUrl)+'"></audio>'+btn(icon('x'),'resetModalVoice();renderModalVoice()','bare')+'</div>';return}
box.innerHTML=btn(icon('mic')+' Record audio note','toggleModalVoice()','voice-trigger')}
async function toggleModalVoice(){
if(modalRecording){modalRecording=false;if(modalRecorder&&modalRecorder.state!=='inactive')modalRecorder.stop();renderModalVoice();return}
if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){if($('#notice'))$('#notice').textContent='Audio recording is not supported in this browser.';return}
try{
modalStream=await navigator.mediaDevices.getUserMedia({audio:true})
let mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported?.(t))
modalChunks=[]
modalRecorder=mime?new MediaRecorder(modalStream,{mimeType:mime}):new MediaRecorder(modalStream)
modalRecorder.ondataavailable=e=>{if(e.data&&e.data.size>0)modalChunks.push(e.data)}
modalRecorder.onstop=()=>{
let duration=Math.max(1,Math.round((Date.now()-modalRecStart)/1000))
let blob=new Blob(modalChunks,{type:modalRecorder?.mimeType||'audio/webm'})
stopModalAudio()
let reader=new FileReader()
reader.onload=()=>{modalVoice={dataUrl:reader.result,duration};renderModalVoice()}
reader.readAsDataURL(blob)}
modalRecStart=Date.now();modalRecording=true;modalVoice=null
modalRecorder.start(250);renderModalVoice()
}catch(err){stopModalAudio();if($('#notice'))$('#notice').textContent='Microphone unavailable: '+(err?.message||'Permission denied.')}}
function inbox(listen){
let qf=quickChannelFilters.find(f=>f.id===quickChannel)||quickChannelFilters[0]
let base=(p.inbox||[]).filter(t=>(t.kind==='Mention')===listen&&(listen||qf.match(t))&&(!inChannel||inChannel===t.channel)&&(!tone||tone===t.sentiment)&&[t.text,t.author,t.owner,t.channel,resolveCategory(t)].join(' ').toLowerCase().includes(inboxSearch.toLowerCase()))
let catTabs=listen?'':'<div class="tabs inbox-cat-tabs">'+['All',...inboxCategories].map(c=>{let n=base.filter(t=>c==='All'||resolveCategory(t)===c).length;return btn(c+' <span class="tab-count">'+n+'</span>','inboxCategory=&quot;'+c+'&quot;;render()',inboxCategory===c?'selected':'')}).join('')+'</div>'
let chanPills=listen?'':'<div class="row wrap channel-pills">'+quickChannelFilters.map(f=>btn(f.label,'quickChannel=&quot;'+f.id+'&quot;;render()',quickChannel===f.id?'pill-active':'')).join('')+'</div>'
let group=listen||inboxCategory==='All'?base:base.filter(t=>resolveCategory(t)===inboxCategory)
let tabs='<div class="tabs">'+['Open','Later','Done','All'].map(q=>btn(q+' '+group.filter(t=>q==='All'||t.status===q).length,'queueFilter=&quot;'+q+'&quot;;render()',queueFilter===q?'selected':'')).join('')+'</div>'
let list=group.filter(t=>queueFilter==='All'||t.status===queueFilter)
let head='<div class="row wrap">'+btn(icon('plus')+(listen?' Add mention':' Add conversation'),'newEntry('+listen+')','primary')+btn('Import CSV','csvImport(true)')+btn('Export','exportInbox('+listen+')')+(manage()&&db.inboxHook&&!p.demo?btn('Sync now','syncInbox()','primary'):'')+'</div><p>'+(db.inboxHook&&!p.demo?'Connector configured. '+(p.synced?'Last sync '+esc(new Date(p.synced).toLocaleString()):'Sync to fetch new items.'):'Audio-enabled inbox organized across Discussions, Approvals, Complaints, and Grievances — filterable by Instagram DMs, Email/Outlook, YouTube, and Phone.')+'</p>'
return head+card(listen?'Brand and competitor mentions':'Audio & Social Inbox',catTabs+chanPills+'<div class="row wrap filters"><input id="searchInbox" placeholder="Search author, keyword, channel or owner" value="'+esc(inboxSearch)+'" oninput="inboxSearch=this.value;render();document.getElementById(&quot;searchInbox&quot;).focus({preventScroll:true})">'+slimSelect(inboxChannels,inChannel,'All channels','inChannel')+slimSelect(sentiments,tone,'All sentiment','tone')+'</div>'+tabs+list.map(t=>{let cat=resolveCategory(t);return btn(network(t.channel)+'<span class="grow"><b>'+esc(t.author)+'</b> · '+esc(t.channel)+' · '+esc(t.kind)+(listen?'':' '+categoryPill(cat))+(t.voice?' <span class="pill gray">Audio</span>':'')+'<small>'+esc(t.text||'Audio message')+'</small></span><small>'+esc(t.owner||'Unassigned')+' · '+esc(t.sentiment||'Unrated')+'</small>'+icon('chevron-right'),'entryDetails('+p.inbox.indexOf(t)+')','entry')}).join('')+(list.length?'':empty('No matching items in this category.')))}
function newEntry(listen){
resetModalVoice()
modal(listen?'Add a mention':'Add conversation / audio note',field('Author','author')+duo(named('Channel','channel',inboxChannels),named('Type','kind',listen?['Mention']:['DM','Comment','Email','Call']))+(listen?'':named('Category','category',inboxCategories,inboxCategory==='All'?'Discussions':inboxCategory))+optional('Message or summary','text','','area')+(listen?'':'<div id="modalVoiceBox" style="margin:10px 0"></div>')+named('Sentiment','sentiment',sentiments,'Unrated'),d=>{if(modalRecording)throw Error('Stop recording before saving.');if(!d.text&&!modalVoice)throw Error('Enter a message or record an audio note.');if(modalVoice){d.voice=modalVoice.dataUrl;d.voiceDuration=modalVoice.duration}resetModalVoice();queueFilter='Open';inboxSearch=inChannel=tone='';return act('inbox',{entries:[d]})},'Save')
if(!listen)renderModalVoice()}
function entryDetails(i){
let t=p.inbox[i],cat=resolveCategory(t)
modal(t.kind+' · '+t.channel,'<div class="row wrap" style="margin-bottom:8px"><b>'+esc(t.author)+'</b>'+(t.kind==='Mention'?'':categoryPill(cat))+'</div>'+(t.text?'<p>'+esc(t.text)+'</p>':'')+(t.voice?voiceBubble(t):'')+duo(owners(t),named('Status','status',['Open','Later','Done'],t.status))+duo(named('Category','category',inboxCategories,cat),named('Sentiment','sentiment',sentiments,t.sentiment||'Unrated'))+(t.attempt?'<p>'+esc(t.reply)+'</p><small>'+(t.delivered?'Delivered':'Delivery unconfirmed. Verify on the platform.')+'</small>':optional(t.kind==='Mention'?'Internal response notes':'Draft reply','reply',t.reply,'area')+(db.ai?btn('Draft a response','autoReply('+i+')','link'):'')+(t.reply&&db.inboxHook&&manage()&&t.remoteId&&t.kind!=='Mention'&&!p.demo?btn('Send saved reply','syncInbox('+i+')'):'')+'<small>Saving keeps this response in Start Smart.</small>'),d=>act('triage',{...d,reply:t.attempt?t.reply:d.reply},t.id))}
async function autoReply(i){let f=dlg.querySelector('form');$('#notice').textContent='Drafting…'
let r=await api('draft',{count:1,name:p.name,product:p.value,task:'Draft a reply for manual review. Do not promise outcomes.',message:p.inbox[i].text});if(f.isConnected){f.elements.reply.value=r.posts[0].copy;$('#notice').textContent='Review the draft before saving.'}}
async function syncInbox(i){
let t=p.inbox?.[i],client=p.id
if(t&&!confirm('Send the previously saved reply to '+t.author+'?\n\n'+t.reply))return
let data=await api('inbox-sync',{client,id:t?.id})
if(client!==p.id)return
db=data;p=db.products.find(x=>x.id===client);go(page)}
function exportInbox(listen){
let keys=['author','channel','kind','category','text','sentiment','remoteId','status','owner','reply']
csvFile(listen?'mentions':'inbox',keys,(p.inbox||[]).filter(t=>(t.kind==='Mention')===listen).map(t=>keys.map(k=>k==='category'?resolveCategory(t):t[k])))}
function shareLink(i){
modal('Guest review','<p>Anyone with the link can read this version and leave a comment for seven days. A guest cannot approve or view other posts. Creating a link replaces the previous one.</p><p>Only people who can reach this server can open the link.</p>'+btn('Revoke existing link','issueLink('+i+',true)'),()=>issueLink(i,false),'Create review link')}
async function issueLink(i,revoke){
let r=await api('review-link',{post:p.posts[i].id,client:p.id,revoke})
if(revoke){dlg.close();return}
modal('Review link','<label>Share this link<input readonly onclick="this.select()" value="'+esc(location.origin+'/#review-'+r.token)+'"></label>'+btn('Copy link','copyLink()'),()=>dlg.close(),'Done')}
async function copyLink(){await navigator.clipboard.writeText(dlg.querySelector('input').value);$('#notice').textContent='Link copied.'}
async function publicPage(token){
$('aside').remove();$('main').style.margin='0';$('main').innerHTML='<section class="sharepage">'+brand+'<div id="share"></div></section>'
try{
let r=await api('shared-review',{token});p=r
$('#share').innerHTML='<h1>'+esc(r.post.title)+'</h1><p>'+esc(r.post.date+' '+r.post.time)+'</p>'+mock(r.post)+'<form>'+field('Your name','author')+field('Comment for the agency and client','comment','','area')+'<button class="primary">Leave comment</button><p id="notice"></p></form>'
refresh()
$('form').onsubmit=async e=>{e.preventDefault();let f=e.target;f.querySelector('button').disabled=true;try{await api('shared-review',{token,...Object.fromEntries(new FormData(f))});f.reset();$('#notice').textContent='Your comment was added to the client discussion.'}catch(err){$('#notice').textContent=err.message}finally{f.querySelector('button').disabled=false}}
}catch(e){$('#share').textContent=e.message}}
