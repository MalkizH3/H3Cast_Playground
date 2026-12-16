const assert=require("node:assert/strict"),fs=require("fs");
const { chromium }=require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
 const p=await br.newPage({viewport:{width:1360,height:875}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(6000);
 await p.goto(process.argv[2]);await p.waitForSelector('#list button');
 assert.equal(await p.locator('#list button').count(),9);
 await p.click('#take');await p.waitForFunction(()=>document.querySelector('#report').textContent.includes('Biblioteka x86'));
 await p.click('#back');await p.click('#jump');assert.match(await p.innerText('#step'),/1 \/ 53/);
 await p.click('#prev');
 if(process.env.HOTA_DATA){
 await p.setInputFiles('#folder',process.env.HOTA_DATA);
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('komplet'));
 assert.ok(await p.locator('#map image').count()>=9)
 }
 await p.click('#next');await p.waitForFunction(()=>document.querySelector('#step').textContent.includes('1 / 53'));
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#save')]);
 const v=JSON.parse(fs.readFileSync(await file.path()));assert.equal(v.index,1);assert.equal(v.state.stacks.length,9);
 await p.selectOption('#match','1');assert.equal(await p.locator('#list button').count(),17);
 await p.click('#end');await p.click('#take');assert.match(await p.innerText('#aim'),/zakończona/);
 await p.click('#back');assert.deepEqual(errors,[]);
 console.log('Chrome OK: two matches, playback, snapshot, native bridge, end state')
 }finally{await br.close()}
})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1})
