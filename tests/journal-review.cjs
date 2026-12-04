const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.HAL_REVIEW_URL||'http://127.0.0.1:8098';
const imported=fs.readdirSync('.').filter(n=>n.endsWith('.html')&&fs.readFileSync(n,'utf8').includes('journal-article'));
(async()=>{
 assert.equal(imported.length,8);
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const width of [375,768,1440]){
   await page.setViewportSize({width,height:1000});
   await page.goto(base+'/blog.html',{waitUntil:'networkidle'});
   assert.equal(await page.locator('.article-card').count(),16);
   for(const [tag,count] of [['selling-scrap',3],['scrap-rates',3],['recycling',2],['ewaste',8],['all',16]]){
    const button=page.locator('[data-filter="'+tag+'"]');await button.click();
    assert.equal(await page.locator('.article-card:visible').count(),count);
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[aria-pressed="true"]').count(),1);
   }
   const columns=await page.locator('#articles-grid').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length);
   assert.equal(columns,width===375?1:width===768?2:3);
   await page.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode()));});
   await page.screenshot({path:'.local-tests/journal-list-'+width+'.png',fullPage:true});
   for(const file of imported){
    await page.goto(base+'/'+file,{waitUntil:'networkidle'});
    await page.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode()));});
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('.journal-related-card').count(),3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflow');
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://www.halsolution.com/'+file);
    const schema=await page.locator('script[type="application/ld+json"]').allTextContents();schema.forEach(JSON.parse);
    for(const table of await page.locator('.journal-table').all()){
     assert.equal(await table.getAttribute('tabindex'),'0');
     assert.ok(await table.evaluate(n=>n.getBoundingClientRect().right<=innerWidth),'Table stays inside viewport');
     if(width===375){await table.evaluate(n=>n.scrollLeft=100);assert.ok(await table.evaluate(n=>n.scrollLeft>0),'Mobile table scrolls');}
    }
    if(file==='blog-selling-scrap-online.html')await page.screenshot({path:'.local-tests/journal-article-'+width+'.png',fullPage:true});
   }
   await page.goto(base+'/blog.html?category=scrap-rates',{waitUntil:'networkidle'});
   assert.equal(await page.locator('.article-card:visible').count(),3);
   console.log('Journal checks passed at '+width+'px');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: Eight imported articles, 16 listing cards, categories, metadata, images, related links and responsive tables.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
