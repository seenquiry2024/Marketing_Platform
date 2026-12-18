function galleryPicker(x){
return '<details class="moremedia"><summary>Additional images and videos</summary><p>Choose up to nine additional assets. The primary asset appears first.</p><div class="multi">'+(p.assets.map(a=>'<label><input type="checkbox" value="'+esc(a.id)+'" '+(x.gallery?.includes(a.id)?'checked':'')+'>'+esc(a.name)+'</label>').join('')||empty('Add files to the creative library first.'))+'</div></details>'}
function getExtra(){return [...dlg.querySelectorAll('.multi input:checked')].map(v=>v.value)}
function slider(t){
let pics=[...new Set([t.asset,...(t.gallery||[])].filter(Boolean))]
if(pics.length<2)return visual({...t,asset:pics[0]||''})
return '<div class="slider"><div class="slides">'+pics.map(id=>'<div>'+visual({...t,asset:id})+'</div>').join('')+'</div><div class="slideSteps">'+btn(icon('chevron-left')+'<span class="sr">Previous slide</span>','slide(this,-1)','bare')+'<small>1 / '+pics.length+'</small>'+btn(icon('chevron-right')+'<span class="sr">Next slide</span>','slide(this,1)','bare')+'</div></div>'}
function slide(el,dir){
let steps=el.parentElement,slides=steps.previousElementSibling,n=slides.children.length,i=(+(slides.dataset.slide||0)+dir+n)%n
slides.dataset.slide=i
for(let j=0;j<n;j++){let v=slides.children[j];v.style.display=i===j?'block':'none';v.querySelector('video')?.pause()}
steps.querySelector('small').textContent=(i+1)+' / '+n}
async function uploadInPlace(input){
let file=input.files[0]
if(!file)return
let client=p.id,form=scratch.form
let d={name:file.name,src:await fileData(file)}
check(form.isConnected&&p.id===client)
let obj={op:'asset',client,rev:db.rev,d},next
if(server)next=await api('action',obj)
else{next=structuredClone(db);apply(next.products,localUser,obj);await getLocal(next)}
if(!form.isConnected||p.id!==client)return
db=next;p=db.products.find(v=>v.id===client)
let a=p.assets.at(-1),select=form.elements.asset
select.add(new Option(a.name,a.id,false,true))
let ids=getExtra()
dlg.querySelector('.moremedia').outerHTML=galleryPicker({gallery:ids})
input.value=''
preview()
}
function startLive(i){
let t=p.posts[i],form=dlg.querySelector('form'),field=form.elements.copy,panel=$('#liveEdit'),base={client:p.id,post:t.id,version:t.history.length},text=t.copy,rev=0,ended=false
if(field.value!==text){warn(Error('Save this caption first, then reopen it to collaborate.'));return}
panel.innerHTML='<small>Joining shared draft…</small>'
async function loop(){
if(!dlg.open||!form.isConnected||ended)return
let val=field.value
try{
let r=await api('caption-room',{...base,rev,...(text!==val?{text:val}:{})})
if(!dlg.open||!form.isConnected)return
if(r.conflict||(val!==field.value&&text!==r.text&&val!==r.text)){
panel.innerHTML='<p>Two people edited this caption. Choose which version to keep.</p><blockquote>'+esc(r.text)+'</blockquote><div class="row">'+btn('Use shared version','','take-shared')+btn('Keep mine','','keep-own')+'</div>'
let resume=use=>{rev=r.rev;text=r.text;if(use){field.value=text;field.dispatchEvent(new Event('input',{bubbles:true}))}loop()}
panel.querySelector('.take-shared').onclick=()=>resume(true)
panel.querySelector('.keep-own').onclick=()=>resume(false)
return}
if(field.value===val&&val!==r.text){field.value=r.text;field.dispatchEvent(new Event('input',{bubbles:true}))}
rev=r.rev;text=r.text
panel.innerHTML='<small>Editing together · '+esc(r.people.join(', '))+'</small><small>Save the post to keep the shared caption.</small>'
setTimeout(loop,1200)
}catch(e){ended=true;panel.innerHTML='<small>'+esc(e.message)+'</small>'}}
loop()}
