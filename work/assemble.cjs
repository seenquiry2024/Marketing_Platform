const fs=require('fs')
const read=f=>fs.readFileSync('work/'+f,'utf8'),s=read('app.html')
function part(a,b){let start=s.indexOf(a),end=s.indexOf(b,start+1);if(start<0||end<0)throw Error(a);return s.slice(start,end)}
const css=`
nav button{padding:9px 11px}nav{gap:2px}nav small{padding-top:14px}.brand{margin-bottom:21px}
.flow{display:grid;grid-template-columns:repeat(6,1fr);margin:20px 0 -5px;gap:1px;border:1px solid var(--b);background:var(--b);border-radius:12px;overflow:hidden}.flow button{border:0;border-radius:0;color:#4c6057;font-size:12px;gap:6px;padding:13px 9px}.flow svg.lucide{width:16px;color:var(--g)}.flow b{font-size:16px;color:#173c30}@media(max-width:1200px){.flow{grid-template-columns:repeat(3,1fr)}}@media(max-width:580px){.flow{grid-template-columns:repeat(2,1fr)}}
.nav button.active{font-weight:600}aside{padding-bottom:13px}
dialog{width:min(605px,95vw);max-height:92dvh}dialog h3{margin:17px 0 8px}input[type=color]{height:42px;padding:3px}input[type=checkbox]{width:auto}a{color:var(--g);text-decoration:none}
.card,.entry,details,dialog{overflow-wrap:anywhere}summary{cursor:pointer;font-weight:600}details{border-top:1px solid var(--b);padding:14px 0}details p,.copy{white-space:pre-line;margin-bottom:10px}form small{margin:8px 0}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:14px}.duo label{margin:7px 0;min-width:0}
.assets{display:grid;grid-template-columns:repeat(auto-fill,minmax(185px,1fr));gap:18px}.assets>div{min-width:0}.preview,video{width:100%;max-height:240px;object-fit:contain;border-radius:9px;background:#f6f7f7;margin:12px 0}.assets img,.assets video{height:170px}
.toolbar{margin:16px 0}.calendar{display:grid;grid-template-columns:repeat(7,minmax(108px,1fr));gap:1px;background:var(--b);border:1px solid var(--b);min-width:786px}
.calendar>b{background:#f4f7f5;padding:9px;font-size:12px;text-align:center;color:var(--m)}.cell{min-height:105px;background:white;padding:5px;font-size:12px}.cell .bare{padding:4px 6px}.cell.today .bare{background:var(--g);color:white}.cell.out{background:#fafbfa;color:#899691}
.event{width:100%;display:block;text-align:left;padding:5px 7px;border:none;border-radius:6px;color:#175d4b;background:#e3f5ec;margin:4px 0}.event small{font-size:10px;color:inherit}.e0{background:#eff1f3;color:#435264}.e1,.e5,.e6{background:#fff1d8;color:#855b18}.e7{background:#ffe5df;color:#993a28}.e4{background:#eee9ff;color:#584a88}
.login{max-width:420px;margin:12vh auto}.login .brand{margin:14px 0 32px}.login h2{text-align:center}.ico,.thumb{object-fit:cover}
header select{max-width:35vw}#body,.stack,.card{min-width:0}.stack{grid-template-columns:minmax(0,1fr)}.card .row.wrap{margin:8px 0}.card h2{max-width:100%}.card .row select{max-width:100%}
@media(max-width:610px){.duo{grid-template-columns:1fr;gap:0}.menu{padding:5px}header select{max-width:25vw}header .ico{display:none}dialog{padding:17px}.stat strong{font-size:21px}.card h2{font-size:16px}header button{font-size:12px}.profile{margin-top:10px}}
`
const lib=read('pdf-lib.js')
const core=read('core.js')
let js=part('const $=','function day')+part('const date=','const channels')+part('function sample','let db=')+part('const opts=','function art(')+part('const view=','function posts(')+part('function campaigns','function home()')+part('document.addEventListener','function product(')+part('function campaign(','function post(').replace('save(1,-1)','save(1,-1)')
js=js.replace(/if\(i<0\)p\.campaigns.push.*?save\(1,-1\)/,'return act("campaign",d,i<0?null:i,1,-1)').replace(/if\(i<0\)p\.leads.unshift.*?save\(4,-1\)/,'return act("lead",d,i<0?null:i,4,-1)')
js+='\nconst brand='+JSON.stringify(part('<div class="brand">','<nav>'))+'\n'+read('ui.js')+'\n'+read('overview.js')+'\n'+read('portal.js')+'\n'+read('planner.js')+'\n'+read('compose.js')+'\n'+read('social.js')+'\n'+read('extras.js')+'\n'+read('marks.js')+'\n'+read('sidebar.js')+'\n'+read('nav.js')+'\ninit()'
js=js.replace(/<span class="ico" style="background:'[\s\S]*?<\/span><b>/,'<b>').replace("Build with Strategist","Use campaign planner").replaceAll('#acbcb5','#aaa9a7').replaceAll('#75827d','#626362').replace('stop-opacity=".22"','stop-opacity=".07"')
new Function(core+'\n'+js)
fs.mkdirSync('outputs/lib',{recursive:true})
fs.writeFileSync('outputs/lib/core.cjs',core)
fs.writeFileSync('outputs/lib/pdf-lib.js',lib)
fs.copyFileSync('work/server.cjs','outputs/server.cjs')
const fontPath='work/node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2'
const fontData=fs.existsSync(fontPath)?fs.readFileSync(fontPath).toString('base64'):fs.readFileSync('outputs/Orbit.html','utf8').match(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/)[1]
const html=part('<!doctype','</style>')+css+read('finish.css').replace('FONTDATA',fontData)+read('planner.css')+read('sidebar.css')+read('motion.css')+part('</style>','<script src=')+[read('icons.js'),lib,core+'\n'+js].map(x=>'<script>\n'+x+'\n</script>').join('\n')+'</html>'
fs.writeFileSync('outputs/Orbit.html',html)

