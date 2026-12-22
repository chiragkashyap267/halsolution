(() => {
    const status = document.getElementById('pickup-status');
    const phoneForm = document.getElementById('phone-form');
    const otpForm = document.getElementById('otp-form');
    const bookingForm = document.getElementById('pickup-form');
    const fields = document.getElementById('pickup-fields');
    const authPanel = document.getElementById('pickup-auth');
    const verifiedPanel = document.getElementById('pickup-verified');
    let csrf = '', verifiedPhone = null, pin = null, requestKey = '', cooldownUntil = 0;
    let submission = null, guestMode = false, guestSubmission = null, guestSaving = false;
    const selected = new Map();
    const pickupItems = () => Array.from(selected.values(), ({product, input}) => ({
        category: product.category, productId: product.id,
        quantity: input.value === '' ? null : input.valueAsNumber
    }));
    function itemSummary(items) {
        return items.map(({productId, quantity}) => {
            const {product, categoryName} = selected.get(productId);
            return categoryName+' / '+product.name+(quantity === null ? '' : ' ('+quantity+' '+product.unit+')');
        }).join(', ');
    }
    function enableGuestBooking() {
        guestMode = true;
        authPanel.hidden = true;
        if (!bookingForm) {
            const alternative = document.createElement('section'); alternative.className = 'service-alternative';
            const text = document.createElement('p'); text.textContent = 'SMS sign-in is unavailable right now. You can request collection without an account.';
            const link = document.createElement('a'); link.href = 'booking.html'; link.textContent = 'Request pickup on WhatsApp';
            alternative.append(text, link); authPanel.after(alternative); message(); return;
        }
        fields.disabled = false;
        document.getElementById('guest-phone-row').hidden = false;
        document.getElementById('guest-phone').required = true;
        document.getElementById('place-order').disabled = false;
        document.getElementById('place-order').textContent = 'Submit pickup request';
        document.getElementById('otp-setup-note').hidden = true;
        requestKey = newKey();
        message('No sign-in needed. Submit your details to HAL Solution. Our team will contact you to confirm the pickup and quote.');
    }
    function setupCatalog(catalog) {
        const {categories, byId, fillCategories, fillProducts, validQty, money, rate, cart} = catalog;
        const category = document.getElementById('pickup-category'), product = document.getElementById('pickup-product');
        const add = document.getElementById('add-pickup-product'), list = document.getElementById('pickup-items');
        const hint = document.getElementById('product-status'), estimate = document.getElementById('pickup-estimate');
        fillCategories(category, 'Choose a category');
        category.disabled = false;
        function refreshProducts() {
            fillProducts(product, category.value, 'Choose a product');
            for (const option of product.options) option.disabled = selected.has(option.value);
            add.disabled = true;
        }
        function refreshTotal() {
            let total = 0, weighed = 0;
            for (const {product, input} of selected.values()) {
                if (!validQty(product, input.valueAsNumber)) continue;
                total += input.valueAsNumber * product.price;
                weighed++;
            }
            hint.textContent = selected.size ? selected.size+(selected.size === 1 ? ' product added' : ' products added') : 'Add at least one product.';
            estimate.textContent = weighed ? 'Estimated value: '+money(total)+(weighed < selected.size ? ' for items with a quantity' : '') : '';
        }
        function addItem(item, qty = null) {
            if (selected.has(item.id)) return;
            const row = document.createElement('div');
            row.className = 'pickup-product-row';
            const info = document.createElement('div'), meta = document.createElement('small');
            const title = document.createElement('strong'), price = document.createElement('span');
            meta.textContent = categories[item.category];
            title.textContent = item.name;
            price.textContent = rate(item);
            info.append(meta, title, price);
            const label = document.createElement('label'), input = document.createElement('input');
            label.textContent = item.unit === 'kg' ? 'Approx. kg' : 'Quantity';
            input.type = 'number';
            input.min = input.step = item.unit === 'kg' ? '0.001' : '1';
            input.max = '100000';
            input.placeholder = 'Optional';
            input.className = 'account-input';
            input.id = 'qty-'+item.id;
            input.setAttribute('aria-label', item.name+' '+label.textContent);
            if (qty !== null) input.value = qty;
            input.oninput = refreshTotal;
            label.append(input);
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = 'Remove';
            remove.setAttribute('aria-label','Remove '+item.name);
            remove.onclick = () => {
                selected.delete(item.id);
                row.remove();
                refreshProducts();
                refreshTotal();
                category.focus();
                bookingForm.dispatchEvent(new Event('input'));
            };
            selected.set(item.id, {product:item, input, categoryName:categories[item.category]});
            row.append(info, label, remove);
            list.append(row);
        }
        category.onchange = () => { refreshProducts(); refreshTotal(); };
        product.onchange = () => {
            add.disabled = !product.value;
            refreshTotal();
            if (product.value) hint.textContent = product.selectedOptions[0].textContent;
        };
        add.onclick = () => {
            addItem(byId.get(product.value));
            refreshProducts();
            refreshTotal();
            product.focus();
            bookingForm.dispatchEvent(new Event('input'));
        };
        for (const [id, qty] of cart) addItem(byId.get(id), qty);
        refreshProducts();
        refreshTotal();
    }
    function clearSavedEstimate() {
        try { localStorage.removeItem('hal_estimate_v2'); } catch { /* Optional storage */ }
    }
    const message = (text = '', kind = '') => { status.textContent = text; status.dataset.kind = kind; };
    const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
    bookingForm?.addEventListener('input', () => {
        const prepared = document.getElementById('guest-send');
        if (prepared) { prepared.hidden = true; prepared.removeAttribute('href'); }
    });
    async function api(action, data) {
        const response = await fetch(`api/pickup.php?action=${action}`, {
            method: data === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
            headers: data === undefined ? {} : {'Content-Type': 'application/json', 'X-CSRF-Token': csrf},
            body: data === undefined ? undefined : JSON.stringify(data),
        });
        let result;
        try { result = await response.json(); } catch { throw new Error('Connection interrupted. Please try again.'); }
        if (!response.ok) { const error = new Error(result.error || 'Please try again.'); error.status = response.status; throw error; }
        if (result.csrfToken) csrf = result.csrfToken;
        return result;
    }
    function renderSession(result) {
        verifiedPhone = result.verifiedPhone;
        authPanel.hidden = Boolean(verifiedPhone);
        if (verifiedPanel) {
            verifiedPanel.hidden = !verifiedPhone;
            document.getElementById('verified-number').textContent = verifiedPhone || '';
        }
        if (fields) fields.disabled = !verifiedPhone;
        const placeOrder = document.getElementById('place-order');
        if (placeOrder) placeOrder.disabled = !verifiedPhone;
        if (result.user && bookingForm) {
            for (const key of ['name', 'address', 'city', 'pincode']) bookingForm.elements.namedItem(key).value = result.user[key] === 'Customer' ? '' : result.user[key] || '';
        }
        if (result.user?.phone) phoneForm.elements.phone.value = result.user.phone.replace(/^\+91/, '');
    }
    function cooldown() {
        const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
        const button = document.getElementById('resend-otp');
        button.disabled = left > 0;
        button.textContent = left ? `Resend in ${left}s` : 'Resend OTP';
    }
    async function sendOtp() {
        const result = await api('send-otp', {phone: phoneForm.elements.phone.value});
        otpForm.hidden = false;
        phoneForm.elements.phone.readOnly = true;
        phoneForm.querySelector('[type=submit]').hidden = true;
        document.getElementById('otp-number').textContent = phoneForm.elements.phone.value;
        cooldownUntil = Date.now() + result.retryAfter * 1000; cooldown();
        message(result.message, 'success'); otpForm.elements.code.focus();
    }
    phoneForm.addEventListener('submit', async event => {
        event.preventDefault(); const button = event.submitter; button.disabled = true; message('Sending OTP...');
        try { await sendOtp(); } catch (error) { message(error.message, 'error'); }
        finally { button.disabled = false; }
    });
    document.getElementById('resend-otp').addEventListener('click', async event => {
        event.currentTarget.disabled = true;
        try { await sendOtp(); } catch (error) { message(error.message, 'error'); }
        finally { cooldown(); }
    });
    document.getElementById('change-number').addEventListener('click', () => {
        otpForm.hidden = true; otpForm.reset(); phoneForm.elements.phone.readOnly = false;
        phoneForm.querySelector('[type=submit]').hidden = false; phoneForm.elements.phone.focus(); message();
    });
    otpForm.addEventListener('submit', async event => {
        event.preventDefault(); const button = event.submitter; button.disabled = true; message('Verifying...');
        try {
            const result = await api('verify-otp', {code: otpForm.elements.code.value}); renderSession(result);
            if (!bookingForm) return location.replace('booking.html');
            message('Mobile verified. Your account is ready. Choose your scrap below.', 'success');
            bookingForm.elements.name.focus();
        } catch (error) { message(error.message, 'error'); }
        finally { button.disabled = false; }
    });
    document.getElementById('verify-again')?.addEventListener('click', () => {
        authPanel.hidden = false; verifiedPanel.hidden = true; fields.disabled = true;
        otpForm.hidden = true; phoneForm.querySelector('[type=submit]').hidden = false; phoneForm.elements.phone.readOnly = false;
        phoneForm.elements.phone.focus();
    });
    document.getElementById('detect-location')?.addEventListener('click', event => {
        if (!navigator.geolocation) return message('Location is unavailable. Enter your full address.', 'error');
        const button = event.currentTarget; button.disabled = true;
        document.getElementById('location-status').textContent = 'Finding your location...';
        navigator.geolocation.getCurrentPosition(position => {
            pin = {latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy};
            document.getElementById('location-status').textContent = `Location pin added (accuracy about ${Math.round(pin.accuracy)} m). Add a house number or landmark for the collector.`;
            document.getElementById('clear-location').hidden = false; button.disabled = false;
        }, () => {
            document.getElementById('location-status').textContent = 'Could not detect location. Please enter your full address or try again.';
            button.disabled = false;
        }, {enableHighAccuracy: true, timeout: 15000, maximumAge: 0});
    });
    document.getElementById('clear-location')?.addEventListener('click', event => {
        pin = null; event.currentTarget.hidden = true; document.getElementById('location-status').textContent = 'Location pin removed.';
    });
    bookingForm?.addEventListener('submit', async event => {
        event.preventDefault();
        const button = event.submitter;
        if (!submission) {
            const data = guestMode && guestSubmission ? guestSubmission : Object.fromEntries(new FormData(bookingForm));
            const items = guestMode && guestSubmission ? guestSubmission.items : pickupItems();
            if (document.getElementById('pickup-product').value) {
                document.getElementById('add-pickup-product').focus();
                document.getElementById('product-status').textContent = 'Click Add product to include your selection before submitting.';
                return;
            }
            if (!items.length) {
                document.getElementById('pickup-category').focus();
                return message('Choose a category and add at least one product.', 'error');
            }
            if (!pin && (!data.address.trim() || !data.city.trim() || !data.pincode.trim())) return message('Enter your address, city and pincode, or detect your location.', 'error');
            if (guestMode) {
                if (guestSaving) return;
                if (!/^[6-9]\d{9}$/.test(data.guest_phone)) return message('Enter a valid 10-digit Indian mobile number.', 'error');
                guestSubmission ||= {...data,items,...(pin||{}),phone:data.guest_phone,request_key:requestKey};
                guestSaving=true;fields.disabled=true;button.disabled=true;button.textContent='Submitting…';
                try {
                    const result = await api('guest',guestSubmission);
                    clearSavedEstimate();
                    const config = await window.HALBusiness.catch(()=>({whatsapp:text=>'https://wa.me/918851644415?text='+encodeURIComponent(text)}));
                    const text = ['Electronics pickup request', 'Name: '+data.name, 'Phone: +91'+data.guest_phone,
                        'Reference: '+result.request.reference,
                        'Items: '+itemSummary(items),
                        'Address: '+[data.address,data.city,data.pincode].filter(Boolean).join(', '),
                        ...(pin ? ['Location: https://www.google.com/maps?q='+pin.latitude+','+pin.longitude] : []),
                        'Preferred date: '+(data.date||'Next available'), 'Preferred time: '+data.slot, 'Notes: '+(data.notes||'None'),
                        'Please confirm availability and the quote.'].join('\n');
                    const link = document.getElementById('guest-send'); link.href = config.whatsapp(text); link.hidden = false;
                    link.textContent='Also message us on WhatsApp';
                    message('Request received: '+result.request.reference+'. Our team can now see your details and will contact you to confirm availability and the quote. Sending a WhatsApp message is optional.', 'success');
                    button.textContent='Request received';
                    link.focus();
                } catch(error) {
                    button.disabled=false;button.textContent='Retry pickup request';
                    if([403,409,422,429].includes(error.status)){fields.disabled=false;guestSubmission=null;requestKey=newKey();}
                    message(error.message+' We could not confirm that your request was saved. Retry the same request or contact our team.','error');
                    const config=await window.HALBusiness.catch(()=>({whatsapp:text=>'https://wa.me/918851644415?text='+encodeURIComponent(text)}));
                    const alternative=['Pickup request','Name: '+data.name,'Phone: +91'+data.guest_phone,'Items: '+itemSummary(items),'Address: '+[data.address,data.city,data.pincode].filter(Boolean).join(', '),...(pin?['Location: https://www.google.com/maps?q='+pin.latitude+','+pin.longitude]:[]),'Preferred date: '+(data.date||'Next available'),'Preferred time: '+data.slot,'Notes: '+(data.notes||'None'),'Please check for an existing request from this number before scheduling.'].join('\n');
                    const fallback=document.getElementById('guest-send');fallback.href=config.whatsapp(alternative);fallback.textContent='Send request via WhatsApp instead';fallback.hidden=false;
                } finally {guestSaving=false;}
                return;
            }
            submission = {...data, items, ...(pin || {}), request_key: requestKey};
        }
        fields.disabled = true; button.disabled = true; button.textContent = 'Placing order...'; message('Saving your pickup request...');
        try {
            const result = await api('create', submission);
            clearSavedEstimate();
            bookingForm.hidden = true; verifiedPanel.hidden = true;
            const confirmation = document.getElementById('pickup-confirmation'); confirmation.hidden = false;
            document.getElementById('order-reference').textContent = result.order.reference;
            document.getElementById('order-summary').textContent = `${result.order.items.map(window.HALOrderItem).join(', ')} · ${result.order.date || 'Next available day'} · ${result.order.slot}`;
            document.getElementById('download-receipt').href = `api/receipt.php?reference=${encodeURIComponent(result.order.reference)}`;
            document.getElementById('notification-status').textContent = 'Your order is saved. To notify our team, open WhatsApp below and tap Send. You can also download your pickup receipt.';
            try {
                const actions = await window.HALOrderActions(result.order);
                const share = document.getElementById('share-order'); share.href = actions.whatsapp; share.hidden = false;
            } catch { document.getElementById('notification-status').textContent = 'Your order is saved and your receipt is ready. The WhatsApp link is unavailable. Please contact our team.'; }
            message(); confirmation.focus();
            submission = null; requestKey = newKey();
        } catch (error) {
            // Keep the exact payload on unknown outcomes; retry cannot create a second order.
            if ([401, 403, 422, 429].includes(error.status)) { submission = null; fields.disabled = false; }
            if (error.status === 401) { authPanel.hidden = false; fields.disabled = true; phoneForm.querySelector('[type=submit]').hidden = false; otpForm.hidden = true; }
            if (error.status === 403) message('Your session changed. Reload this page before trying again.', 'error');
            else message(error.message + (submission ? ' Retry to check or finish the same order.' : ''), 'error');
            // Keep form values frozen for an uncertain response, but allow the same request to retry.
            button.disabled = false;
        } finally { button.textContent = submission ? 'Retry same order' : 'Place pickup order'; }
    });
    // Submit stays available for safe retries even while the input fieldset is frozen.
    async function init() {
        if (bookingForm) {
            try { setupCatalog(await window.HALCatalog); }
            catch { return message('Products could not be loaded. Please refresh the page or contact us.', 'error'); }
        }
        if (bookingForm) {
            const date = bookingForm.elements.date;
            const today = new Date(Date.now()+19800000).toISOString().slice(0,10);
            const last = new Date(Date.now()+19800000+30*86400000).toISOString().slice(0,10);
            date.min = today; date.max = last;
        }
        const passedPhone = new URLSearchParams(location.search).get('phone');
        if (passedPhone && /^[6-9]\d{9}$/.test(passedPhone)) {
            phoneForm.elements.phone.value = passedPhone;
            if (bookingForm) document.getElementById('guest-phone').value = passedPhone;
        }
        try {
            const result = await api('session');
            if (!result.otpReady && !result.verifiedPhone) { enableGuestBooking(); return; }
            if (bookingForm) requestKey = newKey();
            renderSession(result);
            if (!bookingForm && result.verifiedPhone) return location.replace('booking.html');
            const otpReady = result.otpReady === true;
            document.getElementById('otp-setup-note').hidden = otpReady;
            const sendButton = phoneForm.querySelector('[type=submit]');
            sendButton.disabled = !otpReady;
            sendButton.textContent = otpReady ? 'Send OTP' : 'OTP setup pending';
            if (!result.user) {
                const passed = new URLSearchParams(location.search).get('phone');
                if (passed && /^(?:\+91)?[6-9][0-9]{9}$/.test(passed)) phoneForm.elements.phone.value = passed.replace(/^\+91/, '');
            }
            message();
        } catch (error) { enableGuestBooking(); }
    }
    setInterval(cooldown, 1000);
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
    init();
})();
