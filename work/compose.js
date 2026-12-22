let scratch={}
function visual(t){
let a=p.assets.find(v=>v.id===t.asset)
if(a)return a.src.startsWith('data:video')?media(a):'<img loading="lazy" decoding="async" class="photo" alt="'+esc(t.alt||a.name)+'" src="'+a.src+'">'
if(p.demo&&t.sampleArt&&/^#[0-9a-f]{6}$/i.test(p.color))return '<div class="poster" style="background:'+p.color+'"><b>'+esc(p.name)+'</b><strong style="font-size:7.6cqw;max-width:78%">'+esc(t.title)+'</strong><div class="motif" style="opacity:.28">'+Array.from({length:8},(_,i)=>'<i style="border-color:white;transform:rotate('+(i*22.5)+'deg)"></i>').join('')+'</div></div>'
if(!p.demo||!['Booking in three steps','A day with a founder','Live product walkthrough','December highlights','One link for every meeting','Meet the makers','Booking tips','A founder’s morning','Demo highlights','Feature digest','The calendar tour','One link'].includes(t.title))return ''
let idx=p.posts.findIndex(v=>v.id===t.id),type=Math.max(0,idx)%4
let text=idx>3?t.title:['Share a link.\nPick a time.\nYou’re booked.','A founder’s\nmorning','See a booking\nin action.','The monthly\nroundup'][type]
return '<div class="poster poster'+type+'"><b>Slotwise</b><strong>'+esc(text)+'</strong><div class="motif">'+Array.from({length:9},(_,i)=>'<i style="transform:rotate('+(i*20+type*12)+'deg)"></i>').join('')+'</div></div>'}
function mock(t){
let pic=slider(t),networkName=t.channel||'LinkedIn',vertical=['Instagram','TikTok','YouTube','Pinterest'].includes(networkName)
let copy='<div class="caption">'+esc(t.copy||'')+'<div class="tagline">'+esc(t.tags||'')+'</div></div>'
return '<div class="mock"><div class="row">'+(p.logo?'<img alt="" class="initial" src="'+p.logo+'">':'<div class="initial">'+esc(initials(p.name))+'</div>')+'<span class="grow"><b>'+esc(p.name)+'</b><small>'+esc(networkName)+' · '+esc(t.format||'Post')+'</small></span>'+network(networkName)+'</div>'+(vertical?pic+copy:copy+pic)+(t.first?'<div class="comment1"><small>First comment</small>'+esc(t.first)+'</div>':'')+'</div>'}
function teamFeedback(x,i){
if(guest())return ''
let h=(x.feedback||[]).map((v,n)=>'<div class="fb"><b>'+esc(v.by)+'</b> <small>'+esc(new Date(v.at).toLocaleDateString())+'</small>'+(v.quote?'<blockquote>'+esc(v.quote)+'</blockquote>':'')+'<p>'+esc(v.text)+'</p>'+(v.suggestion?'<p>'+esc(v.suggestion)+'</p>'+(!v.done?btn('Use caption','useSuggestion('+i+','+n+')','link'):''):'')+btn(v.done?'Reopen':'Resolve','resolveNote('+i+','+n+')','link')+'</div>').join('')
return '<div class="teamnotes"><h3>Team feedback</h3><small>Hidden from clients</small>'+h+'<div class="toolbar row wrap">'+btn('Add comment','teamNote('+i+')')+btn('Save template','templateFromPost('+i+')')+btn('Duplicate','duplicatePost('+i+')')+(server&&manage()&&[5,2,3,4].includes(x.state)?btn('Review link','shareLink('+i+')'):'')+'</div></div>'}
function teamNote(i){let t=p.posts[i]
modal('Team feedback',optional('Quoted text','quote')+field('Internal comment','text','','area')+optional('Suggested replacement caption','suggestion','','area'),async d=>{await act('feedback',d,t.id);post(i)},'Add comment')}
function useSuggestion(i,n){let f=dlg.querySelector('form');if(!f.elements.copy)return warn(Error('This post is locked. Duplicate it to create a new draft.'));f.elements.copy.value=p.posts[i].feedback[n].suggestion;f.elements.copy.dispatchEvent(new Event('input',{bubbles:true}));f.elements.copy.focus()}
async function resolveNote(i,n){let t=p.posts[i];await act('feedback',{resolve:t.feedback[n].id,text:'Resolve'},t.id);post(i)}
function templateFromPost(i){let t=p.posts[i];modal('Save post template',field('Template name','name',t.title),d=>act('template',{...t,name:d.name}))}
function compose(start=day(1)){
if(!p.campaigns.length)return campaign()
let c=filter>=0?filter:0,base=planChannel||p.campaigns[c].channel
scratch={base,active:base,shared:true,variants:{},targets:[base],form:null}
let slots=(p.slots||'').split(',').map(s=>s.trim()).filter(Boolean)
let body='<div class="destinations">'+channels.map((v,i)=>btn(network(v)+esc(v),'targetChannel('+i+')','destination')).join('')+'</div><div class="split-edit"><div><div id="variants"></div>'+((p.templates||[]).length?'<label>Template<select onchange="loadTemplate(this.value)"><option value="">Start from scratch</option>'+opts(p.templates.map(v=>v.name),-1)+'</select></label>':'')+
duo(field('Post title','title'),assign({c}))+duo(named('Format','format',formats),owners({}))+field('Caption','copy','','area')+(server?aiCaptionBar('suggestVariant()')+'<div id="aiSuggestions"></div>':'')+optional('Hashtags','tags')+duo(choice('Primary media','asset',p.assets),optional('Media description','alt'))+'<label>Upload to library<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onchange="uploadInPlace(this)"></label>'+galleryPicker({})+optional('First comment','first')+optional('Labels, separated by commas','label')+duo(field('Planned date','date',start,'date'),field('Time','time',slots[0]||'10:00','time'))+(slots.length?'<div class="row wrap">'+slots.map((v,i)=>btn(esc(v),'scratch.form.elements.time.value=this.innerText')).join('')+'</div>':'')+duo(named('Repeat as drafts','cadence',['Once','Daily','Weekly','Monthly']),field('Total occurrences','count',1,'number'))+optional('Approval deadline','deadline','','date')+optional('Canva or design URL','link','','url')+optional('Creative direction','direction')+'<div id="destAccounts"></div></div><div class="livePreview"><div class="between"><h3>Preview</h3><small id="length"></small></div><div id="live"></div></div></div>'
modal('Create post',body,async d=>{
remember()
let variants=scratch.targets.map(v=>({...d,...scratch.variants[scratch.shared?scratch.base:v],channel:v,account:d['ac'+channels.indexOf(v)]||''}))
let count=d.cadence==='Once'?1:+d.count
check(d.cadence==='Once'?+d.count===1:count>=2,'Use one occurrence for Once or at least two for a repeating post.')
cursor=d.date
await act('compose',{variants,count,cadence:d.cadence},null,2,-1)
resetPlan();focusPost=p.posts[p.posts.length-count*variants.length]?.id;render()
},'Save drafts')
dlg.className='wide-editor'
scratch.form=dlg.querySelector('form')
scratch.form.oninput=preview
scratch.form.elements.c.onchange=()=>{if(scratch.targets.length===1){scratch.targets=[p.campaigns[+scratch.form.elements.c.value].channel];scratch.active=scratch.targets[0];paintTargets()}}
paintTargets()}
const contentKeys=['copy','tags','asset','first','format','alt']
function remember(){let d=scratch.form.elements;scratch.variants[scratch.shared?scratch.base:scratch.active]={...Object.fromEntries(contentKeys.map(k=>[k,d[k].value])),gallery:getExtra()}}
function targetChannel(i){
let v=channels[i],s=scratch;remember()
if(s.targets.includes(v)){if(s.targets.length===1)return;s.targets=s.targets.filter(x=>x!==v)}
else s.targets.push(v)
switchPreview(s.targets.includes(v)?v:s.targets[0])}
function switchPreview(v){let s=scratch;remember();let prev=s.variants[s.shared?s.base:s.active]
s.active=v
let current=s.variants[s.shared?s.base:v]||prev
for(let k of contentKeys)s.form.elements[k].value=current[k]||'';dlg.querySelectorAll('.multi input').forEach(el=>el.checked=(current.gallery||[]).includes(el.value))
paintTargets()}
function syncToggle(yes){
let s=scratch;remember()
let current=s.variants[s.shared?s.base:s.active]
if(yes&&s.targets.length>1&&!confirm('Replace all variants with the current caption and media?')){paintTargets();return}
s.shared=yes;s.variants={[s.base]:{...current}}
for(let v of s.targets)s.variants[v]={...current}
paintTargets()}
function paintTargets(){
let s=scratch
document.querySelectorAll('.destination').forEach((b,i)=>b.setAttribute('aria-pressed',s.targets.includes(channels[i])))
$('#variants').innerHTML='<div class="row wrap">'+s.targets.map(v=>btn(v,'switchPreview(channels['+channels.indexOf(v)+'])',s.active===v?'chosen-mode':'')).join('')+'</div>'+(s.targets.length>1?'<label class="row"><input type="checkbox" '+(s.shared?'checked':'')+' onchange="syncToggle(this.checked)">Use the same content on every channel</label>':'')
let fields=Object.fromEntries(new FormData(s.form))
$('#destAccounts').innerHTML=s.targets.map(v=>choice(v+' account','ac'+channels.indexOf(v),p.accounts.filter(a=>a.channel===v),fields['ac'+channels.indexOf(v)],'Manual')).join('')
s.form.querySelector(':scope > .primary').textContent='Save '+(s.targets.length===1?'draft':s.targets.length+' variants')
preview()}
function preview(){
let s=scratch,d=Object.fromEntries(new FormData(s.form));remember()
$('#live').innerHTML=mock({...d,channel:s.active,gallery:getExtra()})
$('#length').textContent=Array.from([d.copy,d.tags].filter(Boolean).join(' ')).length+' characters'
refresh()}
function loadTemplate(i){if(i==='')return;let t=p.templates[i];for(let k of [...contentKeys,'label'])scratch.form.elements[k].value=t[k]||'';preview()}
async function suggestVariant(){let s=scratch,form=s.form,d=Object.fromEntries(new FormData(form)),channel=s.active,camp=p.campaigns[d.c]
let captionSource=dlg.querySelector('#aiCaptionSource')?.value||'both'
let host=$('#aiSuggestions')
if(host)host.innerHTML='<div class="ai-panel"><small>Generating captions ('+(captionSource==='website'?'from website':captionSource==='post'?'based on post':'from post + website')+')…</small></div>'
$('#length').textContent='Generating AI captions…'
try{
let r=await api('draft',{count:1,client:p.id,asset:d.asset||'',captionSource,name:p.name,brand:p.brand,audience:p.audience,product:p.value,website:p.website||p.brandKit?.website||'',campaignBrief:camp?.brief||'',channel,title:d.title,caption:d.copy,direction:d.direction,alt:d.alt,format:d.format})
if(form.isConnected&&s.active===channel){
renderAiPanel(r,true)
if(r.options?.[0]){form.elements.copy.value=r.options[0].copy;form.elements.tags.value=r.options[0].tags||'';preview()}}
}catch(e){if(host)host.innerHTML='<div class="ai-panel" style="color:#c62828">'+esc(e.message||'Could not generate captions.')+'</div>';warn(e);preview()}}
function parseCSV(str){
let rows=[],row=[],cell='',quoted=false
for(let i=0;i<str.length;i++){
let c=str[i]
if(c==='"'){if(quoted&&str[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
else if(!quoted&&c===','){row.push(cell.trim());cell=''}
else if(!quoted&&c==='\n'){row.push(cell.trim());rows.push(row);row=[];cell=''}
else cell+=c}
check(!quoted,'Unclosed quotation mark')
if(cell||row.length){row.push(cell.trim());rows.push(row)}
let keys=rows.shift()?.map(k=>k.replace(/^\uFEFF/,'').toLowerCase())
check(keys?.length&&rows.length,'Add a header and data rows.')
return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]||''])))}
function csvFile(name,headers,rows){
let csv=[headers,...rows].map(r=>r.map(v=>'"'+String(v??'').replace(/^[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n')
download(new Blob([csv],{type:'text/csv;charset=utf-8'}),name+'.csv')}
const postKeys=['title','channel','date','time','format','copy','tags','label','campaign']
function exportPosts(){csvFile('start-smart-posts',postKeys,visiblePlan().map(t=>postKeys.map(k=>k==='campaign'?p.campaigns[t.c].name:t[k])))}
function csvImport(social=false){
if(!social&&!p.campaigns.length)return campaign()
let keys=social?['author','channel','kind','text','sentiment','remoteid']:postKeys
modal(social?'Import conversations':'Import draft posts','<p>'+keys.join(', ')+'</p>'+btn('Download sample CSV','sampleCSV('+social+')','link')+(social?'':assign({}))+'<label>CSV file<input type="file" name="file" accept=".csv" required></label><small>Imports are checked before saving. No content will be published.</small>',async d=>{
let rows=parseCSV(await d.file.text())
if(social)return act('inbox',{entries:rows.map(t=>({...t,remoteId:t.remoteid}))})
let posts=rows.map((t,i)=>{
let c=t.campaign?p.campaigns.findIndex(v=>v.name===t.campaign):+d.c
check(c>=0,'Unknown campaign in row '+(i+2))
return {...t,c,time:t.time||'10:00',format:t.format||'Post'}})
await act('import',{posts});resetPlan();mode='List';render()
},'Import')}
function sampleCSV(social){return social?csvFile('inbox',['author','channel','kind','text','sentiment','remoteid'],[['Customer','Instagram','Comment','Can I see a demo?','Neutral','']]):csvFile('posts',postKeys,[['Product tour','Instagram',day(1),'10:00','Post','Watch our product tour.','','Launch','']])}

