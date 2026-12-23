const savedScroll=new Map(),iconCache=new Map()
let activeEntry='',activePageKey=''
function recordPage(){
const key=page===2?[page,mode,planChannel].join(':'):String(page)
const state={startSmart:true,page,client:p?.id,filter}
if(page===2)Object.assign(state,{mode,planChannel,cursor})
if(page===12)Object.assign(state,{group,scope,topic})
if(page===13||page===14)state.queueFilter=queueFilter
const entry=JSON.stringify(state)
if(entry===activeEntry)return
if(!activeEntry)history.scrollRestoration='manual'
if(activeEntry&&activePageKey!==key)history.pushState(state,'')
else history.replaceState(state,'')
activeEntry=entry
activePageKey=key
}
window.addEventListener('popstate',({state})=>{
if(!db?.user||!state?.startSmart)return
activeEntry=''
const target=state.page
if(!pages[target]||(guest()&&![0,12,7,3,2,9].includes(target))||(creator()&&![0,15,2,7,10,9,3,12,13].includes(target))||(target===15&&!admin()&&!creator())||(!p&&![0,5,6].includes(target)))return go(0)
// Client changes stay in effect when navigating through previous pages.
const sameClient=state.client===p?.id
if(target===2){
selected.clear()
;({mode,planChannel,cursor}=state)
lastGrid=mode==='Grid'
}
if(target===12){
group=state.group
scope=sameClient&&p.campaigns[state.scope]?state.scope:-1
topic=sameClient&&deliverables().some(t=>t.id===state.topic)?state.topic:''
}
if(target===13||target===14)queueFilter=state.queueFilter
go(target,sameClient&&p?.campaigns[state.filter]?state.filter:-1)
})
let lastRoute='',lastMode='',lastThread='',sidebarKey='',headerKey='',lastNavTop=0
function fastIcon(n){
if(!iconCache.has(n)){
let name=n.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('')
let node=lucide.createElement(lucide.icons[name]||lucide.icons.File)
node.setAttribute('class','lucide lucide-'+n)
node.setAttribute('aria-hidden','true')
iconCache.set(n,node.outerHTML)}
return iconCache.get(n)}
function scrollState(){
let nested={}
for(let key of ['.feedrail','.contextPanel','#items','#feed','.tabs','.modebar','.scroll']){
let el=$(key)
if(el)nested[key]=[el.scrollLeft,el.scrollTop]}
return {top:scrollY,nested,thread:lastThread}}
function recoverScroll(pos,threadChanged){
for(let [key,[x,y]] of Object.entries(pos?.nested||{})){
let node=$(key)
if(node&&!(key==='#feed'&&threadChanged)){node.scrollTop=y;node.scrollLeft=x}}
let y=pos?.top||0
if(Math.abs(scrollY-y)>1)window.scrollTo({top:y,behavior:'instant'})
}
function smoothTo(el,block='start'){
el?.scrollIntoView({block,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function keepPlace(){
let id=[p?.id,page,page===2?mode:'',page===2?planChannel:'',filter].join(':')
if(lastRoute)savedScroll.set(lastRoute,scrollState())
let pos=savedScroll.get(id)
if(id!==lastRoute&&page===2&&lastMode!==mode)pos=null
lastRoute=id;lastMode=mode
let changed=pos?.thread!==topic
lastThread=topic
return {pos,changed}}
function focusOnly(n){
let t=p.posts[n],target=$('#post-'+n)
if(!t||!target)return
focusPost=t.id
let old=$('.rail-active'),active=$('.feedrail [data-i="'+n+'"]')
old?.classList.remove('rail-active')
active?.classList.add('rail-active')
let panel=$('.contextPanel')
if(panel)panel.innerHTML=detailPanel(t,n)
smoothTo(target)}
function updateShell(html,kind){
let target=$(kind)
if(kind==='aside'){
let key=html.replaceAll('active','').replace(/<details class="channels" (open)?/g,'<details class="channels" ')
if(key===sidebarKey){
for(let b of target.querySelectorAll('nav > button')){
b.classList.toggle('active',b.getAttribute('onclick')==='go('+page+')')}
for(let b of target.querySelectorAll('.channelLink')){
let idx=Number(b.getAttribute('onclick').match(/\d+/)[0])
b.classList.toggle('active',page===2&&channels[idx]===planChannel)}
return}
sidebarKey=key
}else{
if(html===headerKey)return
headerKey=html}
target.innerHTML=html
}

