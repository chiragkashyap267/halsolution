const{chromium}=require('@playwright/test'),assert=require('node:assert/strict');
const base=process.env.HAL_REVIEW_URL;assert.ok(base&&['localhost','127.0.0.1'].includes(new URL(base).hostname));
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),payloads=[];
 await page.route('**/api/pickup.php?action=guest',route=>{payloads.push(route.request().postDataJSON());return route.fulfill({status:503,contentType:'application/json',body:'{"error":"Temporarily unavailable."}'});});
 await page.goto(base+'/booking.html',{waitUntil:'networkidle'});await page.waitForFunction(()=>!document.getElementById('pickup-fields').disabled);
 for(const[id,value]of Object.entries({'guest-phone':'9876543210','pickup-name':'Outage test only','pickup-address':'Local test address','pickup-city':'Greater Noida','pickup-pincode':'201308'}))await page.locator('#'+id).fill(value);
 await page.locator('#pickup-category').selectOption('laptops');
 await page.locator('#pickup-product').selectOption('hal-laptop-complete-dead');
 await page.locator('#add-pickup-product').click();await page.locator('#place-order').click();await page.locator('#guest-send').waitFor({state:'visible'});
 assert.match(await page.locator('#pickup-status').innerText(),/could not confirm/);assert.match(await page.locator('#guest-send').getAttribute('href'),/^https:\/\/wa.me\//);assert.equal(await page.locator('#pickup-fields').evaluate(n=>n.disabled),true);
 const retry=page.waitForResponse(r=>r.url().includes('action=guest'));await page.locator('#place-order').click();await retry;await page.waitForFunction(()=>document.getElementById('place-order').textContent==='Retry pickup request');assert.equal(payloads.length,2);assert.deepEqual(payloads[0],payloads[1]);
 console.log('PASS: Failed guest submission offers WhatsApp without claiming success; retry preserves the exact request key and payload.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
