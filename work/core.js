const channels=['LinkedIn','Instagram','Email','YouTube','Facebook','X','WhatsApp','Pinterest','Blog','Threads','TikTok','Google Business Profile','Universal']
const stages=['New','Contacted','Qualified','Demo booked','Won','Lost']
const states=['Draft','Internal review','Approved','Scheduled','Published','Client review','Changes requested','Failed','Sending','Founder review']
const formats=['Post','Reel','Story','Carousel','Video','Blog','Newsletter','Short','Article','Document']
const metrics=['Reach','Impressions','Likes','Comments','Shares','New followers','Website visits']
const roles=['Admin','Manager','Creator','Client']
const uid=()=>crypto.randomUUID()
function iso(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function day(n=0,base=iso(new Date())){let d=new Date(base+'T12:00');d.setDate(d.getDate()+n);return iso(d)}
function check(ok,message='Action not permitted'){if(!ok)throw Error(message)}
function clean(v){return typeof v==='string'?v.trim():''}
function take(d,keys){return Object.fromEntries(keys.split(' ').map(k=>[k,clean(d[k])]))}
function normalize(p){
p.id??=uid();p.assets??=[];p.members??=[];p.accounts??=[];p.tasks??=[];p.reports??=[];p.meetings??=[]
for(let x of p.posts){x.id??=uid();x.history??=[];x.time??='10:00';x.format??='Post';x.channel??=p.campaigns[x.c].channel;x.owner??='';x.auto??=false}
return p}
function record(x,by,note=''){x.history.push({by,note,at:new Date().toISOString(),state:x.state,...take(x,'title copy format tags direction asset date time owner account channel label first alt link')})}
const due=x=>new Date(x.date+'T'+x.time).getTime()<=Date.now()
function numbers(obj){return Object.fromEntries(metrics.map(k=>{let n=Number(obj[k]||0);check(Number.isSafeInteger(n)&&n>=0,'Use whole numbers for metrics');return [k,n]}))}
const sampleBusinesses=[
['Sharmas','#1f4e5f','Specialty spices, pantry essentials, and festive gift boxes','Home cooks and festive gifters','Warm family-brand voice with recipe tips','Ritu Sharma','Festive spice launch','Everyday recipes','Order gift box','Save the recipe','Three spices for weeknight meals','Keep roasted cumin, Kashmiri chilli and cardamom on the front shelf for ten-minute dinners.','Inside the Sharmas packing room','Every festive box is packed fresh each Tuesday. Reserve yours before Friday noon.','Quick chai masala guide','Freshly crushed ginger and green cardamom make the difference. How do you brew yours?','Can we highlight the free delivery threshold in the caption?'],
['Swati','#6d3b5b','Handcrafted contemporary ethnic wear and studio tailoring','Working women and festive shoppers','Refined editorial tone highlighting fabric and fit','Swati Verma','Autumn festive edit','Studio fittings','Book a fitting','Browse lookbook','Draped for all-day comfort','Lightweight handloom silk tailored for long celebrations without heavy lining.','Behind the embroidery frame','Each border takes fourteen hours of handwork in our studio before final fitting.','Styling one kurta three ways','Pair it with tailored trousers for work, or add a woven dupatta for evening dinners.','Please add the studio booking link in the first comment.'],
['Aarav Studio','#284b63','Boutique architectural and interior photography for hospitality brands','Hotel founders and interior architects','Crisp visual storytelling with lighting details','Aarav Kapoor','Hospitality showcase','Lighting breakdowns','Book a shoot','View portfolio','Morning light in the courtyard','We timed the shoot for 7:15 AM so natural shadows frame the stone archway.','Before and after color grade','Subtle warmth preserves true wood tones without losing architectural detail.','Preparing a space for shoot day','Clear tabletop cables, steam linens, and keep one organic accent per frame.','Could we tag the architect in the LinkedIn version?'],
['Mango & Mill','#713b25','Neighbourhood bakery offering sourdough and seasonal pastries','Weekend brunch customers','Warm, with tasting notes and pickup times','Mira Rao','Saturday bake','Bread classes','Reserve a loaf','Join a class','The Saturday sourdough','Our sesame loaves come out of the oven at 8 on Saturday. Reserve yours for pickup before noon.','A first loaf from scratch','Bring a mixing bowl and leave with dough ready to bake. Our beginner class covers folding, shaping and proofing.','When to slice fresh bread','Give the crumb time to set before you cut the first slice. What do you put on yours?','Can we show the pickup window in the first frame?'],
['Loomfield Studio','#374e74','Small-batch woven home textiles','Homeowners and interior designers','Use material details and natural light','Dev Iyer','Indigo collection','Inside the workshop','Shop the collection','Request a swatch','Indigo at the table','Two shades of indigo, one reversible runner. See how it looks against oak and walnut.','From thread to cloth','Watch our weavers set up a new stripe pattern. Request a swatch to compare the texture at home.','Three ways to layer linen','Start with a plain tablecloth, add a narrow runner and fold a contrasting napkin into each setting.','Please include the reverse side in the carousel.'],
['Trailnest Stays','#254c3e','Independent hillside cabins for short breaks','Families and weekend travellers','Calm descriptions and practical travel details','Leena Das','Weekend stays','Local trails','Check availability','Save the map','Two nights in the hills','Arrive on Friday, walk to the orchard on Saturday and leave time for a slow breakfast on Sunday.','From cabin to orchard','Our illustrated map marks the trail entrance and the shaded picnic stop. Save a copy before your visit.','Packing for the hills','Bring a light layer for the veranda and a book for the window seat.','Can we include the arrival time alongside the cabin photos?'],
['Paperwing Learning','#5d447b','Project-based design courses with mentor feedback','College students and early-career designers','Show student work and explain the process','Asha Menon','Portfolio lab','Mentor sessions','View the syllabus','Reserve a seat','One project, three drafts','See how a rough sketch became a case study through three rounds of mentor feedback.','Portfolio office hours','Bring one unfinished project and one question. We will review structure, images and the story behind your decisions.','Choosing your first case study','Pick a project where you can explain a decision you changed and why.','Could the first slide mention that unfinished projects are welcome?'],
['Trellis Works','#385444','Workspace design and installation for small teams','Studio founders and office managers','Use floor plans and clear measurements','Arjun Bose','Small office makeovers','Planning clinics','Request a layout','Book a consultation','Room for six desks','We moved storage to one wall and kept the window line clear. Swipe through the new six-person layout.','A floor plan review','Bring a sketch of your office to our planning clinic. We will mark circulation routes and quieter spots for calls.','What belongs by the window?','Compare a shared worktable and a reading corner in the same strip of daylight.','Please show the before and after floor plans at the same scale.'],
['Northline Cycles','#78332f','City bicycles, repairs and group rides','Everyday commuters and first-time cyclists','Friendly workshop voice and real route details','Rohan Nair','City commuter range','Sunday rides','Book a test ride','Join the ride','Built for the weekday','Take the commuter model around our test loop and compare upright and flat handlebars.','The riverside loop','Join our Sunday group for a relaxed riverside ride. The route map includes our meeting point and rest stops.','Inside the workshop','Meet the mechanic who keeps our demo bikes ready for the next test ride.','Can you pin the route map in the first comment?'],
['Framehouse Films','#30384a','Short brand films and product photography','Independent brands and creative directors','Use still frames, shot lists and production notes','Sara Khan','Product film reel','Studio bookings','View the reel','Request a shoot date','A product in motion','Our tabletop reel follows a ceramic cup from the first pour to the last lift. Watch the lighting change between shots.','Bring a brief to the studio','Tell us the product size, the final format and the feeling you want. We will suggest a shot list.','How we lit the opening shot','A white reflector brought the edge of the cup back into view. Compare both takes.','Please keep the behind-the-scenes cut under thirty seconds.'],
['Root & Rain','#28575a','Indoor plant nursery and hands-on gardening workshops','Apartment residents and new plant owners','Approachable language with useful room examples','Neha Shah','Balcony garden','Potting workshops','Browse starter kits','Sign up for a workshop','A garden on one shelf','Our starter kit pairs three small pots with a narrow wooden tray. Measure your balcony shelf before choosing a size.','Repotting at the nursery','Bring a small houseplant to our potting bench. We will help you choose a container and demonstrate the process.','Meet our nursery team','See how we arrange plants by light levels so you can find a match for your room.','Could we add the tray dimensions to the caption?'],
['Stacklane Cloud','#403d70','Project tracking software for distributed teams','Operations leads and product managers','Concise product walkthroughs with clear use cases','Kiran Roy','Release dashboard','Workflow demos','Try the dashboard','Book a demo','One screen for release day','Group tasks by owner and see which approvals are still pending before the release meeting.','A live handover demo','Watch a designer pass work to an engineer without losing the original brief. Bring a workflow you want to try.','A shorter weekly update','Filter by changes since Monday and share just the decisions that need attention.','Please show the approval filter before the release summary.']
]
function addSampleClients(products){
let count=0
sampleBusinesses.forEach(([name,color,value,audience,brand,contact,first,second,goal,goal2,t1,c1,t2,c2,t3,c3,question],i)=>{
let key='agency-sample-'+i
if(products.some(v=>v.sampleKey===key||v.name.trim().toLowerCase()===name.toLowerCase()))return
let primary=[3,4,6,8].includes(i)?'LinkedIn':'Instagram',other=i%2?'YouTube':'Email'
let owner=['Maya','Jay','Priya'][i%3],reviewer=['Alex','Sam','Anika'][i%3]
let campaigns=[{name:first,channel:primary,goal,brief:c1,target:30+i*5},{name:second,channel:other,goal:goal2,brief:c2,target:20+i*3}]
let launches=[
[t1,c1,0,5,2,primary,'Carousel'],
[t2,c2,1,i%2?1:3,4,other,other==='Email'?'Newsletter':'Video'],
[t3,c3,0,[2,0,1][i%3],6,'Instagram','Reel'],
[first+' preview',c1.split('. ')[0]+'. '+goal+'.',0,4,-2,primary,'Post'],
[second+' invitation',c2.split('. ')[0]+'. '+goal2+'.',1,4,-6,other,other==='Email'?'Newsletter':'Video'],
[t3+' · first look',c3,0,4,-11,'Instagram','Post']
]
let posts=launches.slice(0,4+i%3).map(([title,copy,c,state,offset,channel,format],j)=>{
let t={title,copy,c,state,date:day(offset),channel,format,label:campaigns[c].name,owner:j%2?reviewer:owner,time:['09:30','15:00','18:15'][j%3],sampleArt:true}
if(state===5)t.deadline=day(1)
if(state===4){t.published=t.date;t.metrics=numbers({Reach:830+229*i+89*j,Impressions:1430+342*i+154*j,Likes:35+13*i+j,Comments:7+i+j,Shares:4+i+j,'New followers':7+i,'Website visits':38+i*9+j})}
return t})
let leads=Array.from({length:12+4*i},(_,k)=>({name:'Sample enquiry '+(k+1),date:day(-((k*7+i)%27)),c:k%2,stage:[0,1,2,3,1,4,0,5][(k+i)%8],notes:''}))
let client=normalize({name,color,value,audience,brand,contact,demo:true,sampleKey:key,campaigns,posts,leads,members:[{name:owner,role:'Designer'},{name:reviewer,role:'Manager'}],tasks:[{id:uid(),title:'Finalize '+first+' reel cut',owner,date:day(),priority:'P1',category:'priority',notes:'Urgent client review — deliver within 6 hours.',dueAt:new Date(Date.now()+6*3600000).toISOString(),done:false},{id:uid(),title:'Design '+second+' carousel slides',owner,date:day(),priority:'P2',category:'priority',notes:'24-hour turnaround for tomorrow’s schedule.',dueAt:new Date(Date.now()+24*3600000).toISOString(),done:false},{id:uid(),title:'Organize brand asset folder for '+name,owner:reviewer,date:day(2),priority:'P3',category:'generic',notes:'Standard 48-hour housekeeping task.',dueAt:new Date(Date.now()+48*3600000).toISOString(),done:false}],messages:[]})
client.messages.push({id:uid(),user:'demo-'+i,author:contact,role:'Client',topic:posts[0].id,reply:'',text:question,at:new Date(Date.now()-(i+1)*3600000).toISOString()})
products.push(client);count++
})
return count}

// Sample records are generated once per explicitly marked demo client.
function populateExamples(p){
if(!p.demo||p.examplePack||!p.campaigns.length)return false
let index=sampleBusinesses.findIndex((v,i)=>p.sampleKey==='agency-sample-'+i)
if(index<0&&p.name!=='Slotwise')return false
let spec=sampleBusinesses[index]||['Slotwise','#274942','','','','Nina Patel','Self-service scheduling','Trial walkthrough','Book a demo','Start a trial','Meeting links','Share a calendar link.','Product clinic','Tour the booking flow.','Availability','Protect focus time.','Could you include the rescheduling step?']
let [title,detail,tip,ask,reply,rival]=[
['A calmer calendar','Keep Wednesdays free for project work. Block a weekly focus window before sharing your booking page.','Set a buffer between calls so a late finish never takes time from the next meeting.','Can my clients change a booking without emailing me?','Yes. The confirmation includes a link to choose another time.','Daymark Studio'],
['From oven to counter','By 7 am our first trays of cardamom buns are cooling on the rack. Stop by before the morning rush.','Slice the loaf before freezing so you can toast only what you need.','Can I reserve two seeded loaves for the weekend?','Yes, tell us your pickup time and we will set both aside.','Flour Yard'],
['A closer look at linen','The indigo stripe runs through the weave. Turn the fabric over to see the colours change places.','View fabric samples in daylight and under your dining room lights before choosing a shade.','Are there matching napkins for the indigo runner?','We have a set of four in the same stripe.','Woven House'],
['A slow morning in the hills','Breakfast baskets arrive at the cabin door with fruit from the orchard and fresh bread.','Download the trail map at reception before heading up to the lookout.','Is there a covered spot for breakfast when it rains?','Every cabin has a sheltered veranda with a table for two.','Orchard Ridge'],
['The first five slides','Show the original brief, an early sketch and one change you made after feedback. Save the finished piece for the reveal.','Give each case study a clear question that the final design answers.','Can I bring a half-finished project to the review?','Yes. Bring a sketch and the brief so the mentor can see your starting point.','Draftroom School'],
['Space between desks','The new storage wall makes room for two more workstations without narrowing the centre aisle.','Mark the footprint of each desk with paper before ordering furniture.','Can we arrange a review for our eight-person office?','Send the floor plan and the number of shared desks you need.','Common Desk Design'],
['The everyday commuter','A front basket leaves room on the rear rack for a bag. We tried both setups on the same city route.','Compare handlebar positions on a test ride before choosing a frame.','Is the Sunday ride suitable for first-time riders?','Our short loop has a relaxed pace and two planned stops.','City Spokes'],
['From sketch to final cut','Our latest tabletop shoot began with three pencil frames and a single moving light.','Sketch the final crop before filming so the product stays in view on vertical screens.','Can you deliver both vertical and landscape cuts?','Yes, we plan the framing for both versions during the shoot.','Lightbox Works'],
['A brighter windowsill','A pair of small clay pots and a shallow tray make a garden that fits on a narrow sill.','Measure the depth of the sill as well as the width before choosing a planter.','Does the workshop include a pot to take home?','Yes, the class includes a clay pot and a matching saucer.','Plant Corner'],
['A release in one view','Sort the release board by the person responsible and review only the changes that are waiting for approval.','Save a filtered view for each weekly handover so everyone sees the same list.','Can our reviewers see just their assigned tickets?','Choose the reviewer filter and save that view for the next release.','Sprintdock']
][((index+1)%10+10)%10]
let rand=n=>Math.floor(Math.random()*n),offset=index+1,ago=h=>new Date(Date.now()-h*3600000).toISOString()
let key=p.name.replace(/[^a-z0-9]/gi,''),who=p.members[0]?.name||'Priya',manager=p.members[1]?.name||'Kiran'
let people=['Anika Rao','Nikhil Sen','Kavya Shah','Ishaan Das','Leela Roy','Tara Bose','Neil Nair','Sana Karim','Aditi Mehta','Ravi Patel','Vani Jain','Ira Paul']
let person=i=>people[(i+offset)%people.length]
let topics=[title, spec[10],spec[12],spec[14]]
let set=p.campaigns.push({name:title,channel:'Instagram',brief:detail,goal:spec[8],target:22+rand(36)})-1
let label=['Behind the scenes','Community','How it works','New arrivals']
let social=['Instagram','Facebook','LinkedIn','X','Threads','TikTok','YouTube','Pinterest','Google Business Profile']
for(let channel of social)if(!p.accounts.some(v=>v.channel===channel))p.accounts.push({id:uid(),channel,name:'@'+key.toLowerCase()+'.demo'})
function art(k){
let safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let bg=[spec[1],'#f2e7d9','#1d2b3b','#e3eddf'][k],fg=k%2?'#232b2b':'#fffaf0',accent=['#f0ba74',spec[1],'#8ac5bd',spec[1]][k]
let lines=['']
for(let word of topics[k].split(' ')){let j=lines.length-1;if((lines[j]+' '+word).length>16)lines.push(word);else lines[j]=(lines[j]+' '+word).trim()}
let shape=[
'<circle cx="690" cy="240" r="200"/><circle cx="690" cy="240" r="130" fill="'+bg+'"/><path d="M480 240H900V430H480Z"/>',
'<path d="M485 435V210a135 135 0 01270 0v225Z"/><path fill="'+bg+'" d="M540 435V240a80 80 0 01160 0v195Z"/>',
Array.from({length:7},(_,i)=>'<rect x="'+(485+i*44)+'" y="'+(60+26*i)+'" width="32" height="380" rx="16"/>').join(''),
'<circle cx="610" cy="155" r="124"/><circle cx="730" cy="324" r="124"/><path fill="'+bg+'" d="M455 208H800V262H455Z"/>'
][k]
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" width="800" height="480"><rect width="800" height="480" fill="'+bg+'"/><g fill="'+accent+'">'+shape+'</g><g fill="'+fg+'" font-family="Arial,sans-serif"><text x="40" y="62" font-size="26" font-weight="700">'+safe(spec[0])+'</text>'+lines.map((line,i)=>'<text x="40" y="'+(310-(lines.length-i-1)*53)+'" font-weight="700" font-size="45" letter-spacing="-1">'+safe(line)+'</text>').join('')+'<text x="40" y="427" font-size="20">'+safe(spec[k%2?9:8])+' →</text></g></svg>'
return {name:topics[k]+' · '+['Cover','Feature','Invitation','Social card'][k],id:uid(),src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),sample:true}}
let designs=topics.map((_,i)=>art(i))
p.assets.push(...designs)
let copy=[detail,ask+' '+reply,tip,spec[11],spec[13],spec[15],detail+' '+spec[8]+'.',tip+' Save this for later.',spec[13]+' '+spec[9]+'.',reply+' '+spec[8]+'.',spec[11]+' '+spec[8]+'.',spec[15]+' What would you try first?']
let positions=[5,3,2,1,6,0,4,4,4,4,4,4],dates=[1,3,5,7,9,12,-1,-4,-7,-12,-17,-24]
let titles=[title,'A question from our community','One practical tip',spec[10]+' · short cut',spec[12]+' reminder',spec[14]+' · checklist','First look · '+title,'Save this idea','An invitation · '+spec[12],'Community answers',spec[10]+' · recap','Reader poll']
let posts=positions.map((state,i)=>{
let channel=social[[0,1,3,5,6,7,8,4,2,0,5,0][i]],date=day(dates[i]),owner=i%2?who:manager
let t={id:uid(),title:titles[i],channel,c:set,owner,date,time:['09:15','11:30','14:00','17:45','19:00'][rand(5)],state,auto:false,format:channel==='TikTok'||channel==='YouTube'?'Video':i===0?'Carousel':'Post',label:label[i%4],copy:copy[i],tags:'#'+key,asset:designs[i%4].id,gallery:i===0?[designs[1].id]:[],alt:designs[i%4].name,history:[],feedback:[]}
if(state===4){let reach=420+rand(3700);t.published=date;t.metrics=numbers({Reach:reach,Impressions:reach+260+rand(1500),Likes:32+rand(118),Comments:3+rand(29),Shares:2+rand(36),'New followers':1+rand(19),'Website visits':12+rand(110)})}
if(state===5||state===1)t.deadline=day(dates[i]-1)
let stages=state===6?[0,1,6]:[0,1,5,2,3,4].slice(0,[0,1,5,2,3,4].indexOf(state)+1)
stages.forEach((s,j)=>{record({...t,state:s},[who,manager,spec[5]][j%3],['Draft created','Ready for review',state===6?'Please add a clearer closing line.':'Ready for the client','Approved','Added to the schedule','Published'][j]);t.history.at(-1).at=new Date(day(j-stages.length,date<day()?date:day())+'T10:30').toISOString()})
if([6,1,5].includes(state))t.feedback.push({id:uid(),by:manager,at:ago(6+i),text:i===4?'Please check the last frame against the event details.':'Keep the first sentence visible before the caption expands.',suggestion:copy[i]+' '+spec[8]+'.',done:false})
return t})
p.posts.push(...posts)
p.tasks.push(...['Confirm the brief for '+title,'Prepare the cover for '+spec[10],'Check the short video subtitles','Get sign-off for '+spec[12],'Summarise replies to the poll'].map((title,i)=>({title,owner:i%2?who:manager,done:i===0,date:day([-4,-1,1,3,6][i])})))
p.messages??=[]
let texts=['Can we use the new cover for “'+title+'”?','Yes, I added it to the creative library. The first post has two slides ready for review.',spec[17],'I’ll make that change and send the revised draft here.','Please keep the opening line short enough to fit on mobile.','I’ll use the shorter version and keep the details in the caption.']
texts.forEach((text,i)=>p.messages.push({id:uid(),author:i%2?manager:spec[5],role:i%2?'Manager':'Client',user:'example'+i%2,topic:i<2?'':posts[i<4?0:4].id,text,reply:i%2?p.messages.at(-1).id:'',at:ago((6-i)*.02)}))
p.inbox??=[]
let entries=[ask,'Where can I find the details for '+spec[12].toLowerCase()+'?','Loved the post on '+title.toLowerCase()+'.','Is this available next week?',spec[0]+' answered my question about '+spec[10].toLowerCase()+'.','The new '+spec[0]+' guide made this much easier.','I would like more detail on '+spec[12].toLowerCase()+'.',spec[0]+' and '+rival+' both covered this topic recently.']
entries.forEach((text,i)=>p.inbox.push({id:uid(),author:person(i),text,channel:social[[0,1,5,2,4,3,8,6][i]],kind:i>=4?'Mention':i%2?'Comment':'DM',status:['Open','Open','Later','Done'][i%4],owner:i%2?manager:who,sentiment:['Neutral','Neutral','Positive','Neutral','Positive','Positive','Negative','Neutral'][i],reply:i===0?reply:i===3?'We’ll confirm the dates here shortly.':'',at:ago(i*3+1)}))
p.benchmarks??=[]
for(let i=0;i<3;i++)p.benchmarks.push({name:[rival,'Eastbank Studio','New Leaf Collective'][i],topic:[title,'Short tutorials','Community questions'][i],date:day(-3-i*4),channel:['Instagram','LinkedIn','Threads'][i],count:3+rand(6),interactions:130+rand(620)})
p.memos??=[];p.templates??=[]
for(let i=0;i<3;i++){
p.memos.push({id:uid(),by:manager,date:day([0,2,6][i]),text:['Client review at 3 pm','Check campaign links','Send the weekly recap'][i],color:['Sand','Blue','Green'][i]})
p.templates.push({name:titles[i],copy:copy[i],label:label[i],tags:'#'+key,format:'Post',asset:designs[i].id})}
for(let i=0;i<2;i++)p.reports.push({sample:true,kind:['Weekly sample','Monthly sample'][i],from:day(i?-29:-6),to:day(),filename:key+'-'+(i?'month':'week')+'-sample.pdf'})
p.leads.unshift(...people.map((_,i)=>({name:person(i),date:day(-i),notes:[ask,'Send details for '+spec[12],'Follow up about '+spec[10],'Requested a call next week'][i%4],c:set,stage:[0,2,3,1,4,5][i%6]})))
p.examplePack=1
return true}


function apply(data,u,a){
let {op,d={},client,id}=a,p=data.find(x=>x.id===client),admin=u.role==='Admin',manager=admin||u.role==='Manager',external=u.role==='Client',by=u.name+' · '+u.role
check(admin||u.client===client)
if(op==='examples'){check(admin);addSampleClients(data);data.forEach(populateExamples);return}
if(op==='profile'){
check(admin||manager&&p)
let v=take(d,'name audience value color brand contact competitors website')
check(v.name&&v.audience&&v.value,'Complete the client brief')
if(v.color)check(/^#[a-f0-9]{6}$/i.test(v.color))
if(d.logo)check(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(d.logo))
if(d.logo)v.logo=d.logo
if(!p){check(admin);p=normalize({campaigns:[],posts:[],leads:[]});data.push(p)}
Object.assign(p,v);return p.id}
check(p)
let x=p.posts.find(t=>t.id===id)
if(op==='batch'){
check(Array.isArray(d.ids)&&d.ids.length&&d.ids.length<=150&&['transition','shift','duplicate','relabel'].includes(d.action),'Select up to 150 posts')
for(let key of new Set(d.ids))apply(data,u,{client,id:key,op:d.action,d:{next:d.next,note:d.note,date:d.date,label:d.label,days:d.days}})
return}
if(op==='preferences'){
check(!external&&manager&&['Three stages','Two stages','Manager only','Client only','Optional','None'].includes(d.workflow))
check(!d.slots||d.slots.split(',').every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t.trim())),'Enter 24-hour times separated by commas.')
p.workflow=d.workflow;p.slots=clean(d.slots);return}
if(op==='memo'){
check(!external&&clean(d.date)&&clean(d.text)&&d.text.length<=160)
p.memos??=[]
let m=p.memos.find(v=>v.id===id)
if(m){check(m.by===u.name||manager);if(d.remove){p.memos=p.memos.filter(v=>v.id!==id);return}}
else{m={by:u.name,id:uid()};p.memos.push(m)}
Object.assign(m,take(d,'date text color'));return}
if(op==='feedback'){
check(!external&&x&&clean(d.text),'Write a team comment first.')
x.feedback??=[]
if(id&&d.resolve){let z=x.feedback.find(v=>v.id===d.resolve);check(z);z.done=!z.done;return}
x.feedback.push({id:uid(),at:new Date().toISOString(),by:u.name,...take(d,'text suggestion quote')});return}
if(op==='inbox'){
check(!external&&Array.isArray(d.entries)&&d.entries.length<=300)
p.inbox??=[]
const inboxCats=['Discussions','Approvals','Complaints','Grievances']
const inboxChannels=[...channels,'Outlook','Phone']
for(let r of d.entries){
let entry=take(r,'channel kind author text sentiment remoteId category')
if(entry.category==='Discussion')entry.category='Discussions'
check(inboxChannels.includes(entry.channel)&&['Comment','DM','Mention','Email','Call'].includes(entry.kind)&&(entry.text||r.voice)&&entry.author,'Check channel, type, author and message')
if(r.voice){check(/^data:audio\/[a-z0-9.+-]+(?:;[^;,=]+=[^;,]+)*;base64,[a-zA-Z0-9+/=]+$/i.test(r.voice)&&r.voice.length<6000000,'Invalid audio note');entry.voice=r.voice;entry.voiceDuration=Math.max(0,Math.min(600,Math.round(Number(r.voiceDuration)||0)))}
if(!inboxCats.includes(entry.category))entry.category=entry.sentiment==='Negative'?'Grievances':/complain|refund|broken|issue/i.test(entry.text)?'Complaints':/approv|sign[- ]?off|confirm/i.test(entry.text)?'Approvals':'Discussions'
if(entry.remoteId&&p.inbox.some(v=>v.channel===entry.channel&&v.remoteId===entry.remoteId))continue
p.inbox.unshift({...entry,id:uid(),status:'Open',owner:'',reply:'',at:new Date().toISOString()})}
return}
if(op==='triage'){
let z=p.inbox?.find(v=>v.id===id);check(!external&&z&&(!z.attempt||z.reply===d.reply)&&['Open','Later','Done'].includes(d.status))
if(d.category==='Discussion')d.category='Discussions'
if(d.category&&!['Discussions','Approvals','Complaints','Grievances'].includes(d.category))delete d.category
Object.assign(z,take(d,'status owner reply sentiment category'));return}
if(op==='meeting'){
check(!external&&clean(d.title))
p.meetings??=[]
if(d.remove&&id){p.meetings=p.meetings.filter(m=>m.id!==id);return}
let entry={...take(d,'title date attendees summary actions source transcript'),by:u.name,at:new Date().toISOString()}
if(d.voice){check(/^data:audio\/[a-z0-9.+-]+(?:;[^;,=]+=[^;,]+)*;base64,[a-zA-Z0-9+/=]+$/i.test(d.voice)&&d.voice.length<6000000,'Invalid voice recording');entry.voice=d.voice;entry.voiceDuration=Math.max(0,Math.min(600,Math.round(Number(d.voiceDuration)||0)))}
if(id){let existing=p.meetings.find(m=>m.id===id);check(existing);Object.assign(existing,entry)}
else p.meetings.unshift({...entry,id:uid()})
return}
if(op==='deletePost'){
check(manager&&x&&![4,8].includes(x.state),'Only non-published posts can be deleted or cancelled')
p.posts=p.posts.filter(v=>v.id!==x.id)
return}
if(op==='template'){
check(!external&&clean(d.name)&&clean(d.copy))
p.templates??=[];p.templates.push(take(d,'name copy tags first alt format asset label'));return}
if(op==='shift'||op==='relabel'){
check(!external&&x&&(manager||[0,6].includes(x.state))&&![4,8].includes(x.state))
if(op==='shift'){
let date=d.date||day(+d.days,x.date)
check(/^\d{4}-\d{2}-\d{2}$/.test(date)&&!isNaN(Date.parse(date)),'Invalid date')
if(x.deadline)x.deadline=day(Math.round((Date.parse(date)-Date.parse(x.date))/86400000),x.deadline)
x.date=date
if(x.state===3&&x.auto){x.state=2;x.auto=false}
}else x.label=clean(d.label)
record(x,by,op==='shift'?'Moved to '+x.date:'Updated labels');return}
if(op==='duplicate'){
check(!external&&x);let v=draft({...x,date:d.date||day(1,x.date),deadline:''});add(v);return}
if(op==='import'){
check(!external&&Array.isArray(d.posts)&&d.posts.length>0&&d.posts.length<=150,'Add between 1 and 150 rows.')
for(let t of d.posts)add(draft(t))
return}


if(external)check(op==='transition'&&x?.state===5)
if(op==='member'||op==='account'){
check(manager&&clean(d.name));if(op==='account'){check(channels.includes(d.channel));p.accounts.push({...take(d,'channel name'),id:uid()})}
else p.members.push(take(d,'name role'));return}
if(op==='asset'){
check(/^data:(image\/(png|jpeg|webp|gif)|video\/(mp4|webm));base64,[a-zA-Z0-9+/=]+$/.test(d.src)&&d.src.length<12000000,'Upload an image or MP4/WebM up to 8 MB')
p.assets.push({name:clean(d.name),src:d.src,id:uid()});return}
if(['campaign','lead','task','benchmark'].includes(op)&&id!=null)check(Number.isInteger(id)&&id>=0&&id<(p[({campaign:'campaigns',lead:'leads',task:'tasks',benchmark:'benchmarks'})[op]]||[]).length)
if(op==='benchmark'){
let t={...take(d,'name channel topic date'),count:+d.count,interactions:+d.interactions}
check(t.name&&channels.includes(t.channel)&&Number.isSafeInteger(t.count)&&t.count>0&&Number.isSafeInteger(t.interactions)&&t.interactions>=0)
p.benchmarks??=[];if(id==null)p.benchmarks.push(t);else p.benchmarks[id]=t;return}
if(op==='task'){
let prio=['P1','P2','P3'].includes(d.priority)?d.priority:'P2'
let slaHours=prio==='P1'?6:prio==='P2'?24:48
let cat=d.category==='generic'?'generic':'priority'
let existing=id!=null?p.tasks[id]:null
let done=d.done==='1'||d.done===true
let t={
id:existing?.id||uid(),
...take(d,'title owner date notes'),
priority:prio,
category:cat,
slaHours,
dueAt:d.dueAt||existing?.dueAt||new Date(Date.now()+slaHours*3600000).toISOString(),
assignedBy:existing?.assignedBy||by,
done,
completedAt:done?(existing?.completedAt||new Date().toISOString()):'',
completedBy:done?(existing?.completedBy||by):''
}
check(t.title&&t.date)
if(id==null)p.tasks.unshift(t);else p.tasks[id]=t
return}
if(op==='lead'){let l={...take(d,'name notes date'),stage:+d.stage,c:+d.c};check(l.name&&p.campaigns[l.c]&&stages[l.stage]);if(id==null)p.leads.unshift(l);else p.leads[id]=l;return}
function draft(t){
let z={...take(t,'title date time format copy tags direction owner asset account link deadline label first alt channel'),c:+t.c}
check(z.title&&z.copy&&p.campaigns[z.c]&&formats.includes(z.format)&&/^\d{4}-\d\d-\d\d$/.test(z.date)&&/^\d\d:\d\d$/.test(z.time),'Check title, caption, date and format')
z.channel=z.channel||p.campaigns[z.c].channel;check(channels.includes(z.channel)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(z.time)&&!isNaN(Date.parse(z.date)),'Check channel, time and date')
if(z.deadline)check(/^\d{4}-\d\d-\d\d$/.test(z.deadline)&&z.deadline<=z.date,'Set the approval deadline on or before the planned date.');if(z.link)check(/^https:\/\//i.test(z.link),'Use an HTTPS design link')
z.gallery=Array.isArray(t.gallery)?[...new Set(t.gallery.filter(v=>v!==z.asset))]:[]
check(z.gallery.length<=9&&z.gallery.every(id=>p.assets.some(v=>v.id===id)),'Select up to nine additional assets.')
if(z.asset)check(p.assets.some(v=>v.id===z.asset))
if(z.account)check(p.accounts.some(v=>v.id===z.account&&v.channel===z.channel),'Choose an account matching the campaign channel')
return z}
function add(z){let t={...z,id:uid(),state:0,auto:false,history:[]};record(t,by,'Created');p.posts.push(t)}
if(op==='campaign'){
let v={...take(d,'name channel brief goal'),target:+d.target}
check(channels.includes(v.channel)&&v.name&&v.target>0&&Number.isSafeInteger(v.target))
if(id!=null){check(!p.posts.some(t=>t.c===id)||p.campaigns[id].channel===v.channel,'Create a separate campaign for a different channel.');p.campaigns[id]=v}
else {let c=p.campaigns.push(v)-1;if(d.posts){check(d.posts.length<=30);for(let t of d.posts)add(draft({...t,c}))}}return}
if(op==='compose'){
check(!external&&Array.isArray(d.variants)&&d.variants.length&&d.variants.length<=12)
let n=Number(d.count||1);check(Number.isInteger(n)&&n>0&&n<=30&&d.variants.length*n<=150,'Use up to 30 occurrences and 150 total drafts')
for(let t of d.variants){
let v=draft(t)
for(let i=0;i<n;i++){
let date=day(i*(d.cadence==='Weekly'?7:1),v.date)
if(d.cadence==='Monthly'){
let dt=new Date(v.date+'T12:00'),start=new Date(dt.getFullYear(),dt.getMonth()+i,1)
start.setDate(Math.min(dt.getDate(),new Date(start.getFullYear(),start.getMonth()+1,0).getDate()));date=iso(start)}
add({...v,date,deadline:v.deadline?day(Math.round((Date.parse(date)-Date.parse(v.date))/86400000),v.deadline):''})}}
return}
if(op==='post'){
let z=draft(d)
if(!id)return add(z)
check(x&&![4,8].includes(x.state))
let changed=JSON.stringify(x.gallery||[])!==JSON.stringify(z.gallery)||['title','copy','format','c','asset','tags','link','account','direction','channel','alt','first'].some(k=>(x[k]??'')!==z[k])
check(manager||[0,6].includes(x.state))
if(changed&&x.state!==0){x.state=['Client only','None'].includes(p.workflow)?0:1;x.auto=false}
Object.assign(x,z);record(x,by,clean(d.note)||'Saved');return}
check(x)
if(op==='metrics'){check(manager&&x.state===4);x.metrics=numbers(d);return}
if(op==='transition'){
let next=+d.next,note=clean(d.note)
let flow=p.workflow||'Two stages'
let start=flow==='None'?[3]:flow==='Optional'?[1,3]:flow==='Client only'?[5]:[1]
let afterInternal=flow==='Three stages'?[9,6]:flow==='Two stages'?[5,6]:[2,6]
check(({0:start,1:afterInternal,9:[5,6],5:[2,6],6:start,2:[3,4],3:[2,4],7:[2,4]})[x.state]?.includes(next),'Invalid workflow step')
if(x.state===9)check(admin,'Founder approval is required at level 2')
if(next===3)check(manager)
check(manager||[0,6].includes(x.state)||external)
if(x.state===5&&u.role!=='Local')check(external||admin&&u.manual,'A client login is required for sign-off')
if(next===6)check(note,'Describe the changes needed')
if(next===3){check(!d.auto||x.account&&!p.demo,'Automatic publishing requires a real client and a matching account');x.auto=!!d.auto;x.job=uid()}
if(next===2)x.auto=false
if(next===4)x.published=day()
x.state=next;record(x,by,note);return}
throw Error('Unknown action')}
function stats(p,from,to,c=-1){
let posts=p.posts.filter(x=>x.state===4&&(x.published||x.date)>=from&&(x.published||x.date)<=to&&(c<0||x.c===c))
let m=Object.fromEntries(metrics.map(k=>[k,posts.reduce((n,x)=>n+(x.metrics?.[k]||0),0)]))
return {Published:posts.length,'With metrics':posts.filter(x=>x.metrics).length,...m,'Engagement rate':m.Reach?((m.Likes+m.Comments+m.Shares)*100/m.Reach).toFixed(2)+'%':'—'}}
function report(p,from,to){
let today=day()
let periodPosts=(p.posts||[]).filter(x=>(x.date>=from&&x.date<=to)||(x.published&&x.published>=from&&x.published<=to))
let postsDone=periodPosts.filter(x=>x.state===4)
let postsOnTime=postsDone.filter(x=>!x.published||x.published<=x.date)
let postsDelayed=postsDone.filter(x=>x.published&&x.published>x.date)
let postsOverdue=periodPosts.filter(x=>x.state!==4&&x.date<today)
let periodTasks=(p.tasks||[]).filter(t=>t.date>=from&&t.date<=to||!t.done)
let tasksDone=periodTasks.filter(t=>t.done)
let tasksOverdue=periodTasks.filter(t=>!t.done&&t.date<today)
let byPrio=code=>({
given:periodTasks.filter(t=>(t.priority||'P2')===code).length,
done:periodTasks.filter(t=>(t.priority||'P2')===code&&t.done).length
})
let p1=byPrio('P1'),p2=byPrio('P2'),p3=byPrio('P3')
let postCompletionPct=periodPosts.length?Math.round(100*postsDone.length/periodPosts.length):100
let onTimePct=postsDone.length?Math.round(100*postsOnTime.length/postsDone.length):100
let taskCompletionPct=periodTasks.length?Math.round(100*tasksDone.length/periodTasks.length):100
let score=Math.round((postCompletionPct+onTimePct+taskCompletionPct)/3)
let verdict=score>=80&&tasksOverdue.length===0?'On Track':score>=55?'Needs Attention':'Behind Schedule'
let periodLeads=(p.leads||[]).filter(l=>l.date>=from&&l.date<=to)
let delivery={
postsPlanned:periodPosts.length,
postsDone:postsDone.length,
postsPending:periodPosts.length-postsDone.length,
postsOnTime:postsOnTime.length,
postsDelayed:postsDelayed.length,
postsOverdue:postsOverdue.length,
postCompletionPct,
onTimePct,
tasksGiven:periodTasks.length,
tasksDone:tasksDone.length,
tasksOverdue:tasksOverdue.length,
taskCompletionPct,
p1Given:p1.given,p1Done:p1.done,
p2Given:p2.given,p2Done:p2.done,
p3Given:p3.given,p3Done:p3.done,
leadsTotal:periodLeads.length,
dealsWon:periodLeads.filter(l=>l.stage===4).length,
score,
verdict
}
let activityComparison=periodPosts.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(0,25).map(x=>({
title:x.title,
channel:x.channel,
format:x.format,
planned:x.date,
actual:x.state===4?(x.published||x.date):'Pending',
status:x.state===4?(!x.published||x.published<=x.date?'On time':'Delayed'):(x.date<today?'Overdue':'In progress')
}))
return {
name:p.name,
from,
to,
total:stats(p,from,to),
delivery,
activityComparison,
rows:p.campaigns.map((c,i)=>({
name:c.name,
Planned:periodPosts.filter(x=>x.c===i).length,
...stats(p,from,to,i)
}))
}}
async function pdf(r){
const lib=typeof module==='object'?require('./pdf-lib.js'):PDFLib
let doc=await lib.PDFDocument.create(),font=await doc.embedFont('Helvetica'),bold=await doc.embedFont('Helvetica-Bold'),page,y
function text(t,x,size=10.5,b=false){page.drawText(String(t??'').replace(/[^\x20-\x7e\u00a0-\u00ff\u2014]/g,'?'),{x,y,size,font:b?bold:font,color:lib.rgb(.11,.12,.14)})}
function start(){page=doc.addPage([595,842]);y=795;text('START SMART  /  PERFORMANCE & DELIVERY REPORT',42,10,true);y-=34;text(r.name.slice(0,42),42,20,true);y-=22;text(r.from+'  to  '+r.to+(r.delivery?.verdict?'   |   Verdict: '+r.delivery.verdict+' ('+r.delivery.score+'%)':''),42,10.5);y-=28}
function ensure(need=60){if(y<need)start()}
start()
if(r.delivery){
let d=r.delivery
text('1. ACTIVITIES GIVEN VS. DONE & DEADLINE PERFORMANCE',42,11,true);y-=20
let dRows=[
['Content deliverables (Done / Given)',d.postsDone+' / '+d.postsPlanned+' ('+d.postCompletionPct+'%)'],
['Deadline adherence (On-time / Delayed)',d.postsOnTime+' on time, '+d.postsDelayed+' delayed ('+d.onTimePct+'% on-time)'],
['Overdue deliverables',String(d.postsOverdue)],
['Team tasks (Done / Given)',d.tasksDone+' / '+d.tasksGiven+' ('+d.taskCompletionPct+'%) | '+d.tasksOverdue+' overdue'],
['Priority SLA (P1 6h / P2 24h / P3 48h)','P1: '+d.p1Done+'/'+d.p1Given+'  |  P2: '+d.p2Done+'/'+d.p2Given+'  |  P3: '+d.p3Done+'/'+d.p3Given],
['Leads generated / Deals won',d.leadsTotal+' leads  |  '+d.dealsWon+' won']
]
for(let [k,v] of dRows){ensure(55);text(k,42,10);text(v,285,10,true);y-=18}
y-=14
}
ensure(140);text('2. PERFORMANCE METRICS SUMMARY',42,11,true);y-=20
for(let [k,v] of Object.entries(r.total)){ensure(55);text(k,42,10);text(v,285,10.5,true);y-=18}
y-=8;text('Engagement = (likes + comments + shares) / summed post reach (measured posts only).',42,9);y-=24
ensure(90);text('3. CAMPAIGN BREAKDOWN (GIVEN VS. PUBLISHED)',42,11,true);y-=20
function head(){text('Campaign',42,9.5,true);text('Given',225,9.5,true);text('Done',268,9.5,true);text('Reach',318,9.5,true);text('Impr.',388,9.5,true);text('Eng.',468,9.5,true);y-=18}
head()
for(let a of r.rows){if(y<55){start();head()}text(a.name.slice(0,28),42,9.5);text(a.Planned??a.Published,225,9.5);text(a.Published,268,9.5);text(a.Reach,318,9.5);text(a.Impressions,388,9.5);text(a['Engagement rate'],468,9.5);y-=18}
if((r.activityComparison||[]).length){
y-=14;ensure(90);text('4. DELIVERABLE DEADLINE COMPARISON',42,11,true);y-=20
function actHead(){text('Deliverable',42,9.5,true);text('Channel',245,9.5,true);text('Planned',325,9.5,true);text('Actual',400,9.5,true);text('Deadline',480,9.5,true);y-=18}
actHead()
for(let item of r.activityComparison){if(y<55){start();actHead()}text(item.title.slice(0,30),42,9);text(item.channel.slice(0,12),245,9);text(item.planned,325,9);text(item.actual,400,9);text(item.status,480,9,true);y-=17}
}
return doc.save()}
async function momPdf(mom,clientName=''){
const lib=typeof module==='object'?require('./pdf-lib.js'):PDFLib
let doc=await lib.PDFDocument.create(),font=await doc.embedFont('Helvetica'),bold=await doc.embedFont('Helvetica-Bold'),page,y
function sanitize(s){return String(s??'').replace(/[^\x20-\x7e\u00a0-\u00ff\u2014]/g,'?')}
function start(){page=doc.addPage([595,842]);y=795;page.drawText('START SMART  /  MINUTES OF MEETING (MOM)',{x:42,y,size:10,font:bold,color:lib.rgb(.11,.12,.14)});y-=30}
function wrapLines(str,maxChars=82){
let out=[]
for(let para of sanitize(str).split(/\r?\n/)){
let words=para.trim().split(/\s+/).filter(Boolean)
if(!words.length){out.push('');continue}
let line=''
for(let w of words){
if((line+' '+w).trim().length>maxChars){if(line)out.push(line);line=w}
else line=(line?line+' ':'')+w
}
if(line)out.push(line)
}
return out}
function drawLines(lines,size=10.5,isBold=false,gap=16){
for(let l of lines){
if(y<55)start()
if(l)page.drawText(l,{x:42,y,size,font:isBold?bold:font,color:lib.rgb(.11,.12,.14)})
y-=gap
}}
start()
drawLines([sanitize(mom.title||(clientName+' · Minutes of Meeting')).slice(0,68)],18,true,24)
drawLines([sanitize('Client: '+(clientName||'—')+'   |   Date: '+(mom.date||day())+'   |   Source: '+(mom.source||'Wispr Flow'))],10,false,18)
if(mom.attendees)drawLines(wrapLines('Attendees: '+mom.attendees,84),10,false,16)
y-=10
if(mom.summary){
drawLines(['SUMMARY & KEY DECISIONS'],11,true,18)
drawLines(wrapLines(mom.summary,82),10.5,false,16)
y-=10
}
if(mom.actions){
drawLines(['ACTION ITEMS & OWNERS'],11,true,18)
drawLines(wrapLines(mom.actions,82),10.5,false,16)
}
return doc.save()}
if(typeof module==='object')module.exports={populateExamples,apply,day,normalize,record,roles,due,report,pdf,momPdf,numbers,check,uid,clean,metrics}
