// One source for the rate card, both calculators and both pickup flows.
window.HALCatalog = window.HALContent.then(({categories, products}) => {
    const items = products.filter(p => p.active && Object.hasOwn(categories, p.category));
    const byId = new Map(items.map(p => [p.id, p]));
    const groups = Object.entries(categories).map(([id, name]) => ({
        id, name, items: items.filter(p => p.category === id)
    })).filter(group => group.items.length);
    if (!groups.length) throw new Error('No products available');
    const money = value => '₹' + value.toLocaleString('en-IN', {maximumFractionDigits:2});
    const rate = p => money(p.price) + '/' + p.unit;
    const validQty = (p, qty) => Number.isFinite(qty) && qty > 0 && qty <= 100000 &&
        (p.unit === 'kg' ? Number(qty.toFixed(3)) === qty : Number.isInteger(qty));
    function fillCategories(select, prompt) {
        select.replaceChildren(...(prompt ? [new Option(prompt, '')] : []),
            ...groups.map(g => new Option(g.name, g.id)));
    }
    function fillProducts(select, category, prompt) {
        const group = groups.find(g => g.id === category);
        const options = (group?.items || []).map(p => new Option(p.name + ' — ' + rate(p), p.id));
        select.replaceChildren(...(prompt ? [new Option(prompt, '')] : []), ...options);
        select.disabled = !group;
    }
    // Store only IDs, units and amounts. Prices always come from the current catalogue.
    const cart = new Map();
    try {
        const saved = JSON.parse(localStorage.getItem('hal_estimate_v2') || '[]');
        for (const {id, qty, unit} of saved) {
            const product = byId.get(id);
            if (product && unit === product.unit && validQty(product, qty)) cart.set(id, qty);
        }
    } catch { /* Storage can be unavailable in private browsing. */ }
    function saveCart() {
        const saved = Array.from(cart, ([id, qty]) => ({id, qty, unit:byId.get(id).unit}));
        try { localStorage.setItem('hal_estimate_v2', JSON.stringify(saved)); } catch { /* Optional */ }
    }
    return {items, byId, categories, groups, fillCategories, fillProducts, rate, money, validQty, cart, saveCart};
});
