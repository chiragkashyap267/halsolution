window.HALCatalog.then(catalog => {
    const {items, groups, byId, money, rate, cart, saveCart, validQty, fillProducts, fillCategories} = catalog;
    const $ = id => document.getElementById(id);
    const clone = id => $(id).content.firstElementChild.cloneNode(true);
    const home = !!$('home-calculator');
    const prefix = home ? 'hp' : 'calc';
    const category = $(prefix+'-category'), product = $(home ? 'hp-calc-item' : 'calc-item-select');
    const weight = $(prefix+'-number'), slider = $(prefix+'-slider');
    const payout = $(home ? 'hp-payout' : 'calc-total-payout');
    const formula = $(home ? 'hp-calc-breakdown' : 'calc-formula');
    const book = document.querySelector('[data-book-estimate]');
    const add = document.querySelector('[data-add-estimate]');
    const presets = document.querySelectorAll('[data-qty]');
    const current = () => byId.get(product.value);
    const selection = document.createElement('p');
    selection.className = 'selection-detail';
    product.after(selection);
    const imagePath = id => 'images/products/'+id+'.svg';
    document.querySelectorAll('[data-catalog-count]').forEach(node => node.textContent = items.length);

    function calculate() {
        const item = current(), qty = weight.valueAsNumber;
        const valid = validQty(item, qty);
        if (valid) slider.value = qty;
        book.disabled = !valid;
        if (add) add.disabled = !valid;
        payout.textContent = valid ? money(qty * item.price) : '—';
        payout.classList.toggle('is-long-amount', payout.textContent.length > 9);
        $(prefix+'-qty-badge').textContent = valid ? qty+' '+item.unit : '—';
        formula.textContent = valid ? qty+' '+item.unit+' × '+rate(item) :
            (item.unit === 'kg' ? 'Enter 0.001 to 100,000 kg.' : 'Enter a whole quantity from 1 to 100,000.');
    }
    function selectItem() {
        const item = current(), kg = item.unit === 'kg';
        selection.textContent = item.name+' · '+rate(item);
        weight.min = weight.step = slider.min = slider.step = kg ? '0.001' : '1';
        weight.value = 1;
        $(prefix+'-unit-label').textContent = item.unit;
        document.querySelector('.calculator-weight-label label').textContent = kg ? 'Estimated weight' : 'Quantity';
        presets.forEach(btn => {
            btn.hidden = !kg && Number(btn.dataset.qty) < 1;
            btn.textContent = btn.dataset.qty+' '+item.unit;
        });
        calculate();
    }
    function selectGroup(id, itemId) {
        category.value = id;
        fillProducts(product, id);
        if (itemId) product.value = itemId;
        selectItem();
    }
    function openCalculator(item) {
        selectGroup(item.category, item.id);
        $(home ? 'home-calculator' : 'scrap-calculator').scrollIntoView({block:'center'});
        weight.focus({preventScroll:true});
        weight.select();
    }
    fillCategories(category);
    category.disabled = false;
    selectGroup(groups[0].id);
    category.onchange = () => selectGroup(category.value);
    product.onchange = selectItem;
    weight.oninput = calculate;
    slider.oninput = () => { weight.value = slider.value; calculate(); };
    presets.forEach(btn => btn.onclick = () => { weight.value = btn.dataset.qty; calculate(); });
    const checkout = () => { saveCart(); location.href = 'booking.html'; };
    book.onclick = () => {
        cart.set(product.value, weight.valueAsNumber);
        checkout();
    };
    function populate(card, item, price) {
        const img = card.querySelector('img');
        img.addEventListener('error', () => img.src = imagePath(item.category), {once:true});
        img.src = item.img;
        img.alt = item.name;
        const unit = price.querySelector('span');
        unit.textContent = '/'+item.unit;
        price.replaceChildren(money(item.price), unit);
    }
    if (home) {
        const popular = $('popular-template');
        const featured = ['hal-smartphone-android-iphone-with-battery','hal-laptop-complete-dead',
            'hal-desktop-cpu-tower-complete','hal-split-ac-indoor-outdoor-unit',
            'hal-refrigerator-single-door','hal-inverter-ups-unit-without-battery'];
        const choices = new Set([...featured.map(id => byId.get(id)).filter(Boolean), ...items]);
        for (const item of [...choices].slice(0,6)) {
            const card = clone('popular-template');
            card.dataset.homeProduct = item.id;
            card.querySelector('h3').textContent = item.name;
            populate(card, item, card.querySelector('p'));
            card.onclick = () => openCalculator(item);
            popular.parentElement.append(card);
        }
        for (const group of groups) {
            const link = document.createElement('a'), icon = document.createElement('img');
            link.href = 'rate-card.html#'+group.id;
            icon.src = imagePath(group.id);
            icon.alt = '';
            const count = document.createElement('small');
            count.textContent = group.items.length+(group.items.length === 1 ? ' item' : ' items');
            link.append(icon, group.name, count);
            $('home-categories').append(link);
        }
        return;
    }

    const drawer = $('cartItems'), summary = document.querySelector('.estimate-summary');
    const empty = $('emptyCartMsg');
    function expand(open) {
        drawer.classList.toggle('hidden', !open);
        $('cartAction').classList.toggle('hidden', !open || !cart.size);
        summary.setAttribute('aria-expanded', String(open));
        $('cartToggleIcon').className = 'fas fa-chevron-'+(open ? 'down' : 'up')+' text-xs text-hal-200';
    }
    function renderCart(open) {
        let total = 0;
        drawer.replaceChildren();
        if (!cart.size) drawer.append(empty);
        for (const [id, qty] of cart) {
            const item = byId.get(id);
            const row = document.createElement('div');
            row.className = 'estimate-row';
            row.innerHTML = '<div class="estimate-row-info"><strong></strong><p></p></div>'+
                '<div class="estimate-controls"><button type="button" class="dec-btn">−</button><span></span>'+
                '<button type="button" class="inc-btn">+</button></div><strong class="estimate-row-total"></strong>';
            row.querySelector('strong').textContent = item.name;
            row.querySelector('p').textContent = rate(item);
            row.querySelector('span').textContent = qty+' '+item.unit;
            row.querySelector('.estimate-row-total').textContent = money(item.price*qty);
            total += item.price*qty;
            for (const [selector, label, delta] of [['.dec-btn','Decrease',-1],['.inc-btn','Increase',1]]) {
                const button = row.querySelector(selector);
                button.setAttribute('aria-label', label+' quantity for '+item.name);
                button.onclick = () => changeQty(id, delta);
            }
            drawer.append(row);
        }
        $('cartTotal').textContent = money(total);
        $('cartTotal').classList.toggle('is-long-amount', $('cartTotal').textContent.length > 9);
        $('cartItemCount').textContent = cart.size+(cart.size === 1 ? ' item' : ' items')+' chosen';
        expand(open && cart.size > 0);
    }
    function changeQty(id, amount) {
        const qty = Number(((cart.get(id) || 0)+amount).toFixed(3));
        if (qty <= 0) cart.delete(id);
        else if (qty <= 100000) cart.set(id, qty);
        else return alert('The maximum quantity per item is 100,000.');
        saveCart();
        renderCart(true);
    }
    add.onclick = () => changeQty(product.value, weight.valueAsNumber);
    summary.onclick = () => expand(drawer.classList.contains('hidden'));
    summary.onkeydown = event => {
        if (['Enter',' '].includes(event.key)) { event.preventDefault(); summary.click(); }
    };
    $('cart-book').onclick = checkout;
    renderCart(false);

    const filter = $('browse-category'), search = $('searchInput');
    fillCategories(filter, 'All categories');
    const sections = [];
    for (const group of groups) {
        const section = clone('section-template');
        section.id = group.id;
        section.querySelector('.category-copy h2').textContent = group.name;
        section.querySelector('.category-icon img').src = imagePath(group.id);
        const entry = document.createElement('li'), link = document.createElement('a');
        link.href = '#'+group.id;
        const count = document.createElement('span');
        count.textContent = group.items.length;
        link.append(group.name, count);
        link.onclick = () => { filter.value = ''; search.value = ''; applyFilter(); };
        entry.append(link);
        $('category-links').append(entry);
        const grid = section.querySelector('.grid');
        for (const item of group.items) {
            const card = clone('product-template');
            card.dataset.productId = item.id;
            card.dataset.category = item.category;
            card.dataset.name = [group.name, item.name, item.description].join(' ').toLowerCase();
            populate(card, item, card.querySelector('.item-price'));
            card.querySelector('.item-name').textContent = item.name;
            card.querySelector('.product-info > p').textContent = item.description;
            const badge = card.querySelector('.product-badge');
            badge.textContent = item.badge;
            badge.hidden = !item.badge;
            const calc = card.querySelector('.product-calculate'), plus = card.querySelector('.product-add');
            calc.setAttribute('aria-label', 'Calculate '+item.name);
            plus.setAttribute('aria-label', 'Add '+item.name+' to estimate');
            calc.onclick = () => openCalculator(item);
            plus.onclick = () => changeQty(item.id, 1);
            grid.append(card);
        }
        sections.push(section);
        $('product-groups').append(section);
    }
    function applyFilter() {
        const words = search.value.trim().toLowerCase().split(/\s+/);
        let matches = 0;
        for (const section of sections) {
            let count = 0;
            for (const card of section.querySelectorAll('.product-card')) {
                card.hidden = (filter.value && section.id !== filter.value) || !words.every(w => card.dataset.name.includes(w));
                if (!card.hidden) count++;
            }
            section.hidden = !count;
            section.querySelector('.category-copy p').textContent = count+(count === 1 ? ' product' : ' products');
            matches += count;
        }
        $('no-search-results').classList.toggle('hidden', matches > 0);
    }
    search.oninput = filter.onchange = applyFilter;
    $('clear-search').onclick = () => { search.value = filter.value = ''; applyFilter(); };
    applyFilter();
    function openSection() {
        const hash = location.hash.slice(1);
        const target = {ewaste:'desktops', appliances:'large-appliances'}[hash] || hash;
        const section = sections.find(s => s.id === target);
        if (!section) return;
        search.value = filter.value = '';
        applyFilter();
        section.scrollIntoView();
    }
    window.addEventListener('hashchange', openSection);
    openSection();
}).catch(error => {
    console.error(error);
    const status = document.getElementById('site-status');
    status.className = 'field-help';
    status.textContent = 'Rates could not be loaded. Please refresh or contact us for a quote.';
    document.querySelector('main, #home-calculator')?.prepend(status);
});
