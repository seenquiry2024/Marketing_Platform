const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
process.env.SMART_PORT='4298'
process.env.SMART_DATA=fs.mkdtempSync('./work/discuss-')
const {server}=require('../outputs/server.cjs')
const url='http://127.0.0.1:4298'
;(async()=>{
server.listen(4298,'127.0.0.1')
let b=await chromium.launch({executablePath:process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'})
let t=await b.newPage(),c=await b.newPage()
try{
let errors=[]
for(let a of [t,c]){a.on('pageerror',e=>errors.push(e.message));a.setDefaultTimeout(9500)}
async function login(a,n){await a.goto(url);await a.fill('[name=name]',n);await a.fill('[name=password]','test-login-only');await a.click('form .primary');await a.waitForSelector('nav')}
await login(t,'Agency')
let another=await t.evaluate(async()=>{
await act('profile',{name:'Other',audience:'test',value:'test'})
let other=p.id
await act('profile',{name:'Studio',audience:'teams',value:'work'})
await act('campaign',{name:'Winter shoot',brief:'PRIVATE',channel:'Instagram',target:25},null,1)
await act('task',{title:'PRIVATE',owner:'Maya',date:day()})
let item={c:0,title:'Reel',date:day(1),time:'16:00',format:'Reel',copy:'Approved by manager'}
await act('post',item);await act('post',{...item,title:'Not ready',copy:'PRIVATE'})
let id=p.posts[0].id
await act('transition',{next:1},id);await act('transition',{next:5},id)
await api('user',{name:'Client',role:'Client',client:p.id,password:'test-login-only'})
go(12);return other})
await t.click('#clientButton');await t.locator('#clientOptions button').filter({hasText:'Other'}).click()
assert.equal(await t.textContent('h1'),'Client portal')
assert.equal(await t.locator('#items .deliverable').count(),0)
await t.click('#clientButton');await t.locator('#clientOptions button').filter({hasText:'Studio'}).click()
assert.equal(await t.textContent('h1'),'Client portal')
assert.equal(await t.locator('#items .deliverable').count(),2)
await login(c,'Client')
await c.click('nav > button[onclick="go(3)"]')
await c.goBack()
await c.waitForSelector('#discussion')
await c.goForward()
await c.waitForFunction(()=>page===3)
await c.goBack()
await c.waitForSelector('#discussion')
assert.equal(await c.locator('#items .deliverable').count(),2)
assert.equal(await c.evaluate(()=>JSON.stringify(db).includes('PRIVATE')),false)
assert.equal(await c.evaluate(async client=>{try{await api('conversation',{client});return false}catch{return true}},another),true)
await c.fill('#compose','Check timing');await c.click('.compose button.primary')
await t.waitForSelector('text=Check timing')
await t.click('button.reply');await t.fill('#compose','Friday');await t.click('.compose .primary')
await c.waitForSelector('text=Friday')
await c.click('.deliverable:first-child .discuss')
await c.fill('#compose','Proof looks good.');await c.click('.compose .primary')
await t.click('.deliverable:first-child .discuss')
await t.waitForSelector('text=Proof looks good.')
await c.click('.review');await c.getByRole('button',{name:'Approve',exact:true}).click();await c.click('form > .primary')
await t.waitForFunction(()=>p.posts[0].state===2)
await c.reload();await c.waitForSelector('text=Friday')
assert.deepEqual(errors,[])
console.log('Passed two-way conversation, topic, reply, progress, approval, privacy, isolation and reload')
}catch(e){console.error(e,await c.locator('body').innerText());process.exitCode=1}finally{server.close();await b.close()}})()
