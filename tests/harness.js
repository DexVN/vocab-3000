// Test harness: loads the app page in headless Chromium with a fake clock.
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const fs=require('fs');
const HOST='https://appassets.androidplatform.net';
let browser;
async function launch(){const spc=(await import('/tmp/chromerun/node_modules/@sparticuz/chromium/build/index.js')).default;
  browser=await chromium.launch({executablePath:'/tmp/chromium',args:spc.args});return browser}
// Expose the app's internals to tests without changing the shipped file.
function instrument(html){
  const marker='boot();\n}\n</script>';
  if(!html.includes(marker))throw new Error('boot marker not found');
  return html.replace(marker,'boot();\nwindow.__T={get S(){return S},set S(v){S=v},get cur(){return cur},get shown(){return shown},get curType(){return curType},get W(){return W},sched,pick,counts,next,grade,reveal,fmt,dk,dayStart,today,mergeIn,streak,status,newCap};\n}\n</script>');
}
async function open(root,{time,state,android=false,claudeMock=null,viewport={width:393,height:790},touch=false}={}){
  const ctx=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,permissions:['clipboard-read','clipboard-write']});
  const page=await ctx.newPage();
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  page.calls=[];
  await page.exposeFunction('__rec',(...a)=>{page.calls.push(a)});
  await page.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.origin!==HOST)return r.abort();
    let p=u.pathname==='/'?'/index.html':u.pathname;const f=root+p;if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
    let body=fs.readFileSync(f);if(p==='/index.html')body=instrument(body.toString());
    const ct=p.endsWith('.html')?'text/html':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.json')?'application/json':'font/woff2';
    r.fulfill({status:200,contentType:ct,body})});
  await page.clock.install({time:time??new Date('2026-12-16T09:00:00').getTime()});
  await page.addInitScript(({state,android,claudeMock})=>{
    if(state&&!sessionStorage.getItem('seeded')){localStorage.setItem('vocab3000:v1',JSON.stringify(state));sessionStorage.setItem('seeded','1')}
    if(android){window.AndroidTTS={voices:()=>'[{"name":"en-us-x-iol-local","lang":"en-US"}]',speak:(t,r,v)=>window.__rec('speak',t,r,v),stop:()=>window.__rec('stop')};
      window.AndroidApp={copy:t=>{window.__rec('copy',t.length);return true},paste:()=>'',isDark:()=>false}}
    if(claudeMock){window.__store=claudeMock;window.__writes=[];
      const col={get:async()=>({metadata:{fromCache:false},docs:Object.entries(window.__store).map(([id,x])=>({id,data:()=>JSON.parse(JSON.stringify(x))}))}),
        doc:id=>({set:async x=>{window.__writes.push(id);window.__store[id]=JSON.parse(JSON.stringify(x))}})};
      window.claude={use:async k=>k==='db'?{collection:()=>col}:{id:async()=>'u1'}}}
  },{state,android,claudeMock});
  await page.goto(HOST+'/index.html');
  await page.waitForFunction(()=>window.__T&&window.__T.W.length>3000,null,{timeout:15000});
  await page.clock.runFor(50);
  return page;
}
module.exports={launch,open,get browser(){return browser}};
