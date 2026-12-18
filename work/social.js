let queueFilter='Open',inboxSearch='',tone='',inChannel='',inboxCategory='All'
const kinds=['Comment','DM','Mention'],sentiments=['Neutral','Positive','Negative','Unrated'],inboxCategories=['Grievances','Discussion','Approvals']
function resolveCategory(t){
if(inboxCategories.includes(t.category))return t.category
if(t.sentiment==='Negative')return 'Grievances'
if(/approv|sign[- ]?off|confirm/i.test(t.text||''))return 'Approvals'
return 'Discussion'}
function categoryPill(cat){
let cls=cat==='Grievances'?'cat-grievances':cat==='Approvals'?'cat-approvals':'cat-discussion'
return '<span class="pill '+cls+'">'+esc(cat)+'</span>'}
function inbox(listen){
let base=(p.inbox||[]).filter(t=>(t.kind==='Mention')===listen&&(!inChannel||inChannel===t.channel)&&(!tone||tone===t.sentiment)&&[t.text,t.author,t.owner,resolveCategory(t)].join(' ').toLowerCase().includes(inboxSearch.toLowerCase()))
let catTabs=listen?'':'<div class="tabs inbox-cat-tabs">'+['All',...inboxCategories].map(c=>{let n=base.filter(t=>c==='All'||resolveCategory(t)===c).length;return btn(c+' <span class="tab-count">'+n+'</span>','inboxCategory=&quot;'+c+'&quot;;render()',inboxCategory===c?'selected':'')}).join('')+'</div>'
let group=listen||inboxCategory==='All'?base:base.filter(t=>resolveCategory(t)===inboxCategory)
let tabs='<div class="tabs">'+['Open','Later','Done','All'].map(q=>btn(q+' '+group.filter(t=>q==='All'||t.status===q).length,'queueFilter=&quot;'+q+'&quot;;render()',queueFilter===q?'selected':'')).join('')+'</div>'
let list=group.filter(t=>queueFilter==='All'||t.status===queueFilter)
let head='<div class="row wrap">'+btn(icon('plus')+(listen?' Add mention':' Add conversation'),'newEntry('+listen+')','primary')+btn('Import CSV','csvImport(true)')+btn('Export','exportInbox('+listen+')')+(manage()&&db.inboxHook&&!p.demo?btn('Sync now','syncInbox()','primary'):'')+'</div><p>'+(db.inboxHook&&!p.demo?'Connector configured. '+(p.synced?'Last sync '+esc(new Date(p.synced).toLocaleString()):'Sync to fetch new items.'):'Organize incoming messages across Grievances, Discussion, and Approvals.')+'</p>'
return head+card(listen?'Brand and competitor mentions':'Inbox · Grievances, Discussion & Approvals',catTabs+'<div class="row wrap filters"><input id="searchInbox" placeholder="Search author, keyword or owner" value="'+esc(inboxSearch)+'" oninput="inboxSearch=this.value;render();document.getElementById(&quot;searchInbox&quot;).focus({preventScroll:true})">'+slimSelect(channels,inChannel,'All channels','inChannel')+slimSelect(sentiments,tone,'All sentiment','tone')+'</div>'+tabs+list.map(t=>{let cat=resolveCategory(t);return btn(network(t.channel)+'<span class="grow"><b>'+esc(t.author)+'</b> · '+esc(t.kind)+(listen?'':' '+categoryPill(cat))+'<small>'+esc(t.text)+'</small></span><small>'+esc(t.owner||'Unassigned')+' · '+esc(t.sentiment||'Unrated')+'</small>'+icon('chevron-right'),'entryDetails('+p.inbox.indexOf(t)+')','entry')}).join('')+(list.length?'':empty('No matching items in this category.')))}
function newEntry(listen){modal(listen?'Add a mention':'Add conversation',field('Author','author')+duo(named('Channel','channel',channels),named('Type','kind',listen?['Mention']:kinds.slice(0,2)))+(listen?'':named('Category','category',inboxCategories,inboxCategory==='All'?'Discussion':inboxCategory))+field('Message','text','','area')+named('Sentiment','sentiment',sentiments,'Unrated'),d=>{queueFilter='Open';inboxSearch=inChannel=tone='';return act('inbox',{entries:[d]})},'Save')}
function entryDetails(i){
let t=p.inbox[i],cat=resolveCategory(t)
modal(t.kind+' · '+t.channel,'<div class="row wrap" style="margin-bottom:8px"><b>'+esc(t.author)+'</b>'+(t.kind==='Mention'?'':categoryPill(cat))+'</div><p>'+esc(t.text)+'</p>'+duo(owners(t),named('Status','status',['Open','Later','Done'],t.status))+duo(named('Category','category',inboxCategories,cat),named('Sentiment','sentiment',sentiments,t.sentiment||'Unrated'))+(t.attempt?'<p>'+esc(t.reply)+'</p><small>'+(t.delivered?'Delivered':'Delivery unconfirmed. Verify on the platform.')+'</small>':optional(t.kind==='Mention'?'Internal response notes':'Draft reply','reply',t.reply,'area')+(db.ai?btn('Draft a response','autoReply('+i+')','link'):'')+(t.reply&&db.inboxHook&&manage()&&t.remoteId&&t.kind!=='Mention'&&!p.demo?btn('Send saved reply','syncInbox('+i+')'):'')+'<small>Saving keeps this response in Start Smart.</small>'),d=>act('triage',{...d,reply:t.attempt?t.reply:d.reply},t.id))}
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
