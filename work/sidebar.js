const smallScreen=matchMedia('(max-width:1079px)')
function narrowNav(){return smallScreen.matches}
function syncNav(){
let side=$('aside')
if(!side||!$('#openSide'))return
let hidden=narrowNav()?!side.classList.contains('open'):localStorage.getItem('smartSidebar')==='hidden'
document.body.classList.toggle('navHidden',hidden)
$('#openSide').hidden=!hidden
$('#openSide').setAttribute('aria-expanded',String(!hidden))
$('#closeSide').setAttribute('aria-expanded',String(!hidden))
if(page===0)drawTrend()
}
function sidebarToggle(open){
let side=$('aside')
if(!side)return
if(!open)lastNavTop=$('aside nav')?.scrollTop||0;if(narrowNav())side.classList.toggle('open',open)
else localStorage.setItem('smartSidebar',open?'visible':'hidden')
syncNav()
if(open&&$('aside nav'))$('aside nav').scrollTop=lastNavTop
$(open?'#closeSide':'#openSide')?.focus({preventScroll:true})
}
smallScreen.addEventListener('change',()=>{$('aside')?.classList.remove('open');syncNav()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('aside')?.classList.contains('open')&&!dlg.open)sidebarToggle(false)})
function channelLinks(){
let order=[4,1,5,0,9,3,10,6,8,7]
return '<details class="channels" '+(localStorage.getItem('smartChannels')==='hide'?'':'open')+' ontoggle="if(this.isConnected)localStorage.setItem(&quot;smartChannels&quot;,this.open?&quot;show&quot;:&quot;hide&quot;)"><summary>Channels</summary>'+order.map(i=>{
let name=channels[i],n=p.posts.filter(t=>t.channel===name).length
return btn(network(name)+'<span class="grow">'+esc(name)+'</span>'+(n?'<span class="num">'+n+'</span>':''),'filterChannel('+i+')','channelLink '+(page===2&&planChannel===name?'active':''))
}).join('')+'</details>'}
function filterChannel(i){let was=page===2&&planChannel===channels[i];resetPlan();if(!was)planChannel=channels[i];showFilters=!was;go(2)}
const clientMarks=[
['254eae','<path d="M23 6H11a6 6 0 0 0 0 12h7a2 2 0 0 1 0 4H7l-3 4h14a6 6 0 0 0 0-12h-7a2 2 0 0 1 0-4h9z"/>'],
['ffce80','<path fill="#8b3916" d="M18 10C10 8 12 17 6 20c-4 4 7 10 14 5 7-5 5-14-2-15M16 9Q15 3 6 5q3 6 10 4M17 9Q19 3 26 4q-2 6-9 5"/>'],
['473969','<path fill="none" stroke="#f6d5bd" stroke-width="3" d="M7 22V10q0-8 6-2v16q6 6 6-2V8q6-6 6 2v12M4 16h24"/>'],
['184b40','<circle cx="22" cy="9" r="3.3" fill="#ffce81"/><path d="M3 24 13 7l6 10 3-4 7 11H15l-2-4h9l-1-2-2 2-6-6-6 10Z"/>'],
['c9bafa','<path fill="#3c236e" d="M3 13 29 5 18 27l-4-9 10-9-13 7zM11 19l3 4-3 3z"/>'],
['cee795','<path fill="#264935" d="M6 6h20v5H6zm0 7h9v13h-5v-8H6zm11 0h9v5h-4v8h-5z"/>'],
['bd4428','<path d="m3 24 9-16h5l2 9 5-9h5l-9 16h-5l-2-9-5 9z"/>'],
['27282e','<path d="M5 6h22v5H10v15H5zm8 8 11 6-11 6z"/>'],
['bde3dc','<path fill="#16524e" d="M15 26C5 26 5 18 5 14q11 0 10 12M17 26q0-12 11-12 0 12-11 12M16 4q-8 11 0 12 8-1 0-12"/>'],
['4846aa','<path d="m4 10 12-6 12 6-12 6zm0 6 4-2 8 4 8-4 4 2-12 6zm0 6 4-2 8 4 8-4 4 2-12 6z"/>']
]
const defaultClientLogos={
  'svadhyaya':'/logos/svadhyaya.png',
  'shardas stuti':'/logos/shardas-stuti.png',
  'start smart':'/logos/start-smart.png'
}
function clientLogo(v){
let key=(v?.name||'').trim().toLowerCase()
let src=v?.logo||defaultClientLogos[key]||''
let mark=v?.demo&&clientMarks[['Slotwise',...sampleBusinesses.map(b=>b[0])].indexOf(v.name)]
return '<span class="clientLogo" aria-hidden="true">'+(src?'<img alt="" src="'+esc(src)+'">':mark?'<svg viewBox="0 0 32 32" fill="white"><rect width="32" height="32" fill="#'+mark[0]+'"/>'+mark[1]+'</svg>':esc(initials(v?.name||'')))+'</span>'
}
function clientPicker(){
return '<button id="clientButton" popovertarget="clientOptions" aria-label="Current client, '+esc(p.name)+'">'+clientLogo(p)+'<span>'+esc(p.name)+'</span>'+icon('chevron-down')+'</button><div id="clientOptions" popover onbeforetoggle="positionClients(event)" ontoggle="if(event.newState===&quot;open&quot;)this.querySelector(&quot;[aria-current]&quot;).focus()" onkeydown="clientKeys(event)" role="group" aria-label="Switch client">'+db.products.map((v,i)=>'<button '+(v===p?'aria-current="true"':'')+' onclick="chooseClient('+i+')">'+clientLogo(v)+'<span>'+esc(v.name)+'</span>'+(v===p?icon('check'):'')+'</button>').join('')+'</div>'
}
function positionClients(e){
if(e.newState!=='open')return
let r=$('#clientButton').getBoundingClientRect(),s=e.target.style
s.left=Math.max(10,Math.min(r.left,innerWidth-300))+'px'
s.top=r.bottom+8+'px'
s.maxHeight=innerHeight-r.bottom-22+'px'
}
function chooseClient(i){
$('#clientOptions').hidePopover()
pick(i)
$('#clientButton').focus({preventScroll:true})
}
function clientKeys(e){
let rows=[...e.currentTarget.children],i=rows.indexOf(e.target),n=rows.length
let k=({ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1})[e.key]
if(e.key==='Tab')return e.currentTarget.hidePopover()
if(k!==undefined){e.preventDefault();rows[k].focus()}
}
