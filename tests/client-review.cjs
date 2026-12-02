const {chromium} = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.HAL_REVIEW_URL || 'http://127.0.0.1:8093';
const out='.local-tests/client-review'; fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({reducedMotion:'reduce'});
 const page=await context.newPage(); const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const report=[];
 const excluded=new Set(['admin.html','dashboard.html','enterprise.html','executive.html']);
 const pages=fs.readdirSync('.').filter(name=>name.endsWith('.html')&&!excluded.has(name));
 for(const width of [320,375,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const file of pages){
   const response=await page.goto(base+'/'+file,{waitUntil:'networkidle',timeout:60000});
   assert.equal(response.status(),200,file);
   await page.locator('body').waitFor();
   const issue=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,
    broken:[...document.images].filter(i=>i.getAttribute('src')===''||(i.complete&&i.naturalWidth===0)).map(i=>i.getAttribute('src')),
    emptyHeadings:[...document.querySelectorAll('h1,h2,h3')].filter(n=>!n.textContent.trim()).length,
    title:document.title,described:!!document.querySelector('meta[name="description"]'),
    canonical:!!document.querySelector('link[rel="canonical"]')}));
   report.push({file,width,...issue});
   assert.ok(issue.scroll<=width+1,JSON.stringify({file,width,...issue}));
   assert.deepEqual(issue.broken,[],file+' broken images');
   assert.equal(issue.emptyHeadings,0,file+' empty headings');
   assert.ok(issue.described&&issue.canonical,file+' SEO metadata');
   if(width===375||width===1440) await page.screenshot({path:out+'/'+file.replace('.html','')+'-'+width+'.png',fullPage:true});
  }
  console.log('Layout checks passed at '+width+'px ('+pages.length+' public pages)');
 }
 await page.setViewportSize({width:375,height:812});
 await page.goto(base+'/index.html',{waitUntil:'networkidle'});
 await page.locator('[data-hero-go]').click();
 assert.ok(page.url().endsWith('/index.html'));
 assert.match(await page.locator('#hero-phone-error').innerText(),/10-digit/);
 await page.locator('#hero-phone').fill('5123456789');await page.locator('[data-hero-go]').click();assert.ok(page.url().endsWith('/index.html'));
 await page.locator('[data-menu-open]').click();
 assert.equal(await page.locator('#mobile-menu').getAttribute('aria-hidden'),'false');
 assert.deepEqual(await page.locator('#mobile-menu nav a').allTextContents(),['Home','About','Electronics Rates','Blog','Contact','Terms','Book a pickup','Login']);
 await page.keyboard.press('Escape');assert.equal(await page.locator('#mobile-menu').getAttribute('aria-hidden'),'true');
 await page.locator('#hero-phone').fill('9876543210');await page.locator('[data-hero-go]').click();
 await page.waitForURL('**/booking.html?phone=9876543210');
 await page.waitForFunction(()=>!document.getElementById('pickup-fields').disabled);
 assert.equal(await page.locator('#guest-phone').inputValue(),'9876543210');
 await page.locator('#pickup-name').fill('QA Test');
 await page.locator('[data-category][value="ewaste"]').check();
 await page.locator('#qty-ewaste').fill('2');
 await page.locator('#pickup-address').fill('Test address — do not submit');
 await page.locator('#pickup-city').fill('Greater Noida');
 await page.locator('#pickup-pincode').fill('201308');
 await page.locator('#place-order').click();
 const whatsapp=await page.locator('#guest-send').getAttribute('href');
 assert.match(whatsapp,/^https:\/\/wa.me\/918851644415\?text=/);
 const body=new URL(whatsapp).searchParams.get('text');assert.match(body,/QA Test/);assert.match(body,/2 pieces/);
 assert.match(await page.locator('#pickup-status').innerText(),/Nothing has been submitted/);
 // A disconnected API must still produce a usable request form.
 await page.route('**/api/pickup.php?**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"Unavailable"}'}));
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>!document.getElementById('pickup-fields').disabled);
 await page.unroute('**/api/pickup.php?**');
 await page.goto(base+'/rate-card.html',{waitUntil:'networkidle'});
 assert.ok(await page.locator('.estimate-summary').evaluate(n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'Collapsed estimator must be fully inside the viewport, including an empty cart');
 assert.deepEqual(await page.locator('.category-section').evaluateAll(nodes=>nodes.map(n=>n.id)),['appliances','ewaste']);
 await page.evaluate(()=>{estimateItems={};addToEstimate('Desktop Computer CPU',400,'unit',11);addToEstimate('Laptop (Dead / Scrap)',400,'unit',1);});
 assert.equal(await page.locator('#cartItemCount').innerText(),'2 items chosen');
 assert.ok(await page.locator('#estimatorCart').evaluate(n=>n.getBoundingClientRect().height<=innerHeight*.6+1));
 assert.equal(await page.locator('.floating-actions').evaluate(n=>getComputedStyle(n).visibility),'hidden');
 await page.screenshot({path:out+'/estimator-expanded-375.png',fullPage:true});
 await page.goto(base+'/contact.html',{waitUntil:'networkidle'});
 await page.locator('button[onclick="openCallbackModal()"]').click();
 assert.ok(await page.locator('#callback-overlay').isVisible());
 assert.ok(await page.locator('#cb-time').isVisible());
 await page.screenshot({path:out+'/callback-375.png'});
 await page.goto(base+'/blog.html',{waitUntil:'networkidle'});
 const links=await page.locator('.article-card h3 a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
 assert.equal(new Set(links).size,8);
 await page.locator('[data-filter="ewaste"]').click();assert.equal(await page.locator('.article-card:visible').count(),8);
 for(const href of links){await page.goto(base+'/'+href,{waitUntil:'networkidle'});const schema=await page.locator('script[type="application/ld+json"]').allTextContents();schema.forEach(JSON.parse);assert.ok(await page.locator('.article-content h2').count()>=3);}
 for(const api of ['account','pickup']){const r=await context.request.get(base+'/api/'+api+'.php?action=session');assert.equal(r.status(),200);assert.equal((await r.json()).accountReady,false);}
 // Exercise the restored illustrations with ordinary motion preferences as well.
 await page.emulateMedia({reducedMotion:'no-preference'});
 for(const width of [375,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto(base+'/index.html',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.glass-widget').parentElement).opacity==='1');
  const visual=await page.evaluate(()=>{
   const input=document.getElementById('hero-phone').getBoundingClientRect();
   const outer=document.querySelector('.glass-widget');const circles=[...document.querySelectorAll('.circle-outer')];
   const cards=[...document.querySelectorAll('.step-card > div:last-child')].map(n=>n.getBoundingClientRect());
   return {input:{x:input.x,right:input.right,width:input.width,height:input.height},border:parseFloat(getComputedStyle(outer).borderTopWidth),
    drift:getComputedStyle(document.querySelector('.hero-bg .float-1')).animationName,
    rings:circles.map(n=>getComputedStyle(n.querySelector('.circle-mid')).animationName),
    cardHeights:cards.map(n=>n.height)};
  });
  assert.ok(visual.border>=1.5,'Hero outline must be visible');assert.ok(visual.input.x>=0&&visual.input.right<=width&&visual.input.width>100&&visual.input.height>=44);
  assert.equal(visual.drift,'hero-drift');assert.ok(visual.rings.every(name=>name==='step-breathe'));
  assert.ok(Math.max(...visual.cardHeights)-Math.min(...visual.cardHeights)<=1,'Step cards must align');
  await page.screenshot({path:out+'/hero-motion-'+width+'.png'});
  await page.locator('section:has(.step-card)').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'/steps-motion-'+width+'.png'});
 }
 assert.deepEqual(errors,[],errors.join('\n'));
 fs.writeFileSync(out+'/report.json',JSON.stringify({layouts:report.length,functional:'passed',errors,report},null,2));
 await browser.close();console.log('PASS: '+report.length+' page/viewport checks; booking fallback, phone validation, navigation, estimator, callback, 8 articles, session APIs.');
})().catch(e=>{console.error(e);process.exit(1);});
