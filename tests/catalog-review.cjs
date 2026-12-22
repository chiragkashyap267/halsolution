// Disposable preview only. The verified UI session is simulated, with real API tests in test_pickups.py.
const {chromium} = require('@playwright/test');
const assert = require('node:assert/strict');
const catalog = require('../content-defaults.json');
const base = process.env.HAL_REVIEW_URL;
assert.equal(new URL(base).hostname, '127.0.0.1');
(async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({reducedMotion:'reduce'});
        page.setDefaultTimeout(6000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', msg => { if (msg.type() === 'error' && msg.text().includes('Error:')) errors.push(msg.text()); });
        await page.route('https://**/*', route => route.abort());
        const find = selector => page.locator(selector);
        async function visit(file) {
            await page.goto(base+'/'+file);
            await page.waitForFunction(() => window.HALCatalog?.then(data => data.items.length === 87));
        }
        async function fits() {
            const [width, scroll] = await page.evaluate(() => [innerWidth,document.documentElement.scrollWidth]);
            assert.ok(scroll <= width+1, page.url()+' '+scroll+' > '+width);
        }
        for (const width of [320,375,768,1024,1440]) {
            await page.setViewportSize({width,height:850});
            await visit('index.html');
            await fits();
            assert.equal(await find('#home-categories a').count(),9);
            await find('#hp-category').selectOption('laptops');
            await find('#hp-number').fill('1.9');
            assert.equal(await find('#hp-payout').textContent(),'₹399');
            await find('[data-book-estimate]').click();
            await find('#pickup-category:enabled').waitFor();
            assert.equal(await find('#qty-hal-laptop-complete-dead').inputValue(),'1.9');
            await fits();
            await visit('rate-card.html');
            await fits();
            if (width === 375) await find('#scrap-calculator').screenshot({path:'.local-tests/catalog-calc.png'});
            if (width === 1440) {
                await find('#catalog').evaluate(n => n.scrollIntoView());
                await page.screenshot({path:'.local-tests/catalog-desktop.png'});
            }
            assert.equal(await find('.category-section').count(),9);
            assert.deepEqual(await find('.product-card').evaluateAll(cards => cards.map(card => [
                card.dataset.productId,card.dataset.category,card.querySelector('.item-name').textContent,
                card.querySelector('.item-price').textContent
            ])),catalog.products.map(p => [p.id,p.category,p.name,'₹'+p.price.toLocaleString('en-IN')+'/kg']));
            await find('#browse-category').selectOption('fans');
            assert.equal(await find('.product-card:visible').count(),6);
            await find('#browse-category').selectOption('');
            await find('#searchInput').fill('ram module');
            assert.equal(await find('.product-card:visible').count(),1);
            await find('.product-card:visible .product-calculate').click();
            assert.equal(await find('#calc-category').inputValue(),'parts');
            await find('#calc-number').fill('0.03');
            assert.equal(await find('#calc-total-payout').textContent(),'₹75');
            await find('[data-add-estimate]').click();
            assert.equal(await find('#cartTotal').textContent(),'₹474');
            await find('#cart-book').click();
            await find('#pickup-category:enabled').waitFor();
            assert.equal(await find('#qty-hal-ram-module').inputValue(),'0.03');
            await find('#pickup-category').selectOption('laptops');
            await find('#pickup-product').selectOption('hal-laptop-battery-loose');
            await find('#add-pickup-product').click();
            await find('#qty-hal-laptop-battery-loose').fill('0.3');
            assert.equal(await find('#pickup-estimate').textContent(),'Estimated value: ₹510');
            await fits();
            if (width === 375) await find('#scrap-categories').screenshot({path:'.local-tests/catalog-pickup.png'});
            await find('.pickup-product-row button').last().click();
            assert.equal(await find('.pickup-product-row').count(),2);
            await page.evaluate(() => localStorage.clear());
            console.log('Category flow OK at', width);
        }
        await page.route('**/api/pickup.php?action=session', r => r.fulfill({json:{
            otpReady:true,verifiedPhone:'+919000000001',csrfToken:'mock',user:{name:'Local preview'}
        }}));
        await visit('booking.html');
        await find('#pickup-verified').waitFor();
        await find('#pickup-category').selectOption('mobiles');
        await find('#pickup-product').selectOption('hal-tablet');
        await find('#add-pickup-product').click();
        assert.match(await find('#pickup-items').innerText(), /Tablet/);
        assert.deepEqual(errors,[]);
        console.log('Verified session picker OK');
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
