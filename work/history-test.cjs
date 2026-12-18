const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'})
try{
const t=await b.newPage(),errors=[]
t.setDefaultTimeout(3500);t.on('pageerror',e=>errors.push(e.message))
await t.goto(require('url').pathToFileURL(process.cwd()+'/outputs/Orbit.html').href)
await t.waitForSelector('#trend')
const nav=i=>t.click('nav > button[onclick="go('+i+')"]')
const back=async(i,forward=false)=>{
await (forward?t.goForward():t.goBack())
await t.waitForFunction(i=>page===i&&document.querySelector('h1').textContent===pages[i],i)}
await nav(1);await nav(2)
await t.click('.modebar button:nth-child(3)')
await t.click('.calnav button:nth-of-type(2)')
const week=await t.textContent('.calnav h2')
await nav(9);await nav(9)
await t.click('#clientButton');await t.locator('#clientOptions button').nth(1).click()
await back(2)
assert.equal(await t.textContent('.calnav h2'),week)
assert.equal(await t.evaluate(()=>p.name),'Mango & Mill')
await back(2)
assert.equal(await t.evaluate(()=>mode),'Feed')
await back(1);await back(0);await back(1,true);await back(2,true);await back(2,true)
assert.equal(await t.textContent('.calnav h2'),week)
await nav(12);await nav(3);await back(12);await back(2);await back(12,true)
await t.reload();await t.waitForSelector('#trend')
assert.deepEqual(errors,[])
console.log('Passed Back, Forward, planner week, client switch, repeated page, branching, startup')
}finally{await b.close()}})()

