// ========================================
// ANALİTİK & DÖNÜŞÜM TAKİBİ (O1: GA4 & O2: Clarity)
// ========================================

const ANALYTICS_CONFIG = {
    ga4Id: 'G-MYS9TYC3NC',    // Google Analytics 4 Ölçüm Kimliği
    clarityId: 'zjdccj6118'   // Microsoft Clarity Proje ID
};

const WHATSAPP_PHONE = '905519482274';
const OWNER_EXCLUDE_KEY = 'ks_exclude_analytics';
const BEACON_EVENTS = {
    phone_click: true,
    whatsapp_click: true,
    whatsapp_order_submit: true,
    wholesale_whatsapp_submit: true,
    contact_whatsapp_submit: true
};

/**
 * Site sahibinin kendi cihazını (?benim=1 / ?benim=0) analitikten hariç tutmasını yönetir
 */
function checkOwnerAnalyticsExclusion() {
    try {
        const params = new URLSearchParams(window.location.search);
        const flag = params.get('benim');
        if (flag === '1' || flag === '0') {
            if (flag === '1') {
                localStorage.setItem(OWNER_EXCLUDE_KEY, '1');
            } else {
                localStorage.removeItem(OWNER_EXCLUDE_KEY);
            }
            params.delete('benim');
            const cleanUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '') + window.location.hash;
            if (window.history && window.history.replaceState) {
                window.history.replaceState({}, document.title, cleanUrl);
            }
            const showStatusToast = function() {
                const toast = document.createElement('div');
                toast.className = 'ks-owner-toast';
                toast.textContent = flag === '1'
                    ? 'Bu cihaz analitikten hariç tutuldu (GA4 & Clarity kapalı)'
                    : 'Analitik takibi bu cihazda tekrar açıldı';
                document.body.appendChild(toast);
                setTimeout(function() { toast.remove(); }, 4000);
            };
            if (document.body) {
                showStatusToast();
            } else {
                document.addEventListener('DOMContentLoaded', showStatusToast, { once: true });
            }
        }
        return localStorage.getItem(OWNER_EXCLUDE_KEY) === '1';
    } catch (e) {
        return false;
    }
}

/**
 * GA4 ve Microsoft Clarity betiklerini yalnızca canlı alan adında (ve sahip hariç) yükler
 */
function initAnalytics() {
    if (checkOwnerAnalyticsExclusion()) {
        return;
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return;
    }
    if (ANALYTICS_CONFIG.ga4Id && /^G-[A-Z0-9]+$/i.test(ANALYTICS_CONFIG.ga4Id)) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function() { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', ANALYTICS_CONFIG.ga4Id, { anonymize_ip: true });

        const gaScript = document.createElement('script');
        gaScript.async = true;
        gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ANALYTICS_CONFIG.ga4Id)}`;
        document.head.appendChild(gaScript);
    }

    if (ANALYTICS_CONFIG.clarityId && /^[a-z0-9]+$/i.test(ANALYTICS_CONFIG.clarityId)) {
        (function(c, l, a, r, i, t, y) {
            c[a] = c[a] || function() { (c[a].q = c[a].q || []).push(arguments); };
            t = l.createElement(r);
            t.async = 1;
            t.src = 'https://www.clarity.ms/tag/' + i;
            y = l.getElementsByTagName(r)[0];
            y.parentNode.insertBefore(t, y);
        })(window, document, 'clarity', 'script', ANALYTICS_CONFIG.clarityId);
    }
}

/**
 * Dönüşüm olaylarını GA4 ve Microsoft Clarity'ye iletir
 * @param {string} eventName
 * @param {Object} params
 */
function trackEvent(eventName, params) {
    const payload = Object.assign({ page_path: window.location.pathname }, params || {});
    if (BEACON_EVENTS[eventName]) {
        payload.transport_type = 'beacon';
    }
    try {
        if (typeof window.gtag === 'function') {
            window.gtag('event', eventName, payload);
        }
        if (typeof window.clarity === 'function') {
            window.clarity('event', eventName);
        }
    } catch (e) {
        // Analitik yüklenmemişse veya engellenmişse sessizce geç
    }
}

initAnalytics();

// ========================================
// SEPET SİSTEMİ YAPILANDIRMASI & FONKSİYONLARI
// ========================================

const CART_STORAGE_KEY = 'kocaelisuluk_cart';
const LEGACY_CART_STORAGE_KEY = 'sifakaynagi_cart';
const DELIVERY_STORAGE_KEY = 'kocaelisuluk_delivery';
const SHIPPING_COST = 250;
const MIN_SHIPPING_ORDER = 1000;
const FREE_SHIPPING_THRESHOLD = 2500;

/**
 * Ürünü sepete ekler
 * @param {Object} product - { id, name, price, quantity }
 */
function addToCart(product) {
    let cart = getCart();
    const existingProductIndex = cart.findIndex(item => item.id === product.id);

    if (existingProductIndex !== -1) {
        cart[existingProductIndex].quantity += product.quantity;
        cart[existingProductIndex].price = product.price;
    } else {
        cart.push(product);
    }

    saveCart(cart);
    return cart;
}

/**
 * Tarayıcının localStorage'ından sepet bilgilerini çeker (eski anahtarı otomatik taşır)
 * @returns {Array} Sepet dizisi
 */
function getCart() {
    checkAndClearOldCart();

    let cartData = localStorage.getItem(CART_STORAGE_KEY);
    if (!cartData) {
        const legacyData = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
        if (legacyData) {
            localStorage.setItem(CART_STORAGE_KEY, legacyData);
            localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
            cartData = legacyData;
        }
    }

    if (cartData) {
        try {
            return JSON.parse(cartData);
        } catch (error) {
            console.error('Sepet verisi okunamadı:', error);
            return [];
        }
    }
    return [];
}

/**
 * Sepet dizisini localStorage'a kaydeder
 * @param {Array} cart - Kaydedilecek sepet dizisi
 */
function saveCart(cart) {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
        localStorage.setItem('lastCartUpdate', Date.now().toString());
    } catch (error) {
        console.error('Sepet kaydedilemedi:', error);
    }
}

/**
 * Seçili teslimat yöntemini döndürür ('kargo' | 'elden')
 */
function getDeliveryMethod() {
    const saved = localStorage.getItem(DELIVERY_STORAGE_KEY);
    return saved === 'elden' ? 'elden' : 'kargo';
}

/**
 * Teslimat yöntemini kaydeder
 * @param {string} method - 'kargo' | 'elden'
 */
function setDeliveryMethod(method) {
    try {
        localStorage.setItem(DELIVERY_STORAGE_KEY, method === 'elden' ? 'elden' : 'kargo');
    } catch (error) {
        console.error('Teslimat yöntemi kaydedilemedi:', error);
    }
}

/**
 * Otomatik sepet temizleme fonksiyonu (3 saatte bir)
 */
function checkAndClearOldCart() {
    const lastCartUpdate = localStorage.getItem('lastCartUpdate');
    const now = Date.now();
    const threeHours = 3 * 60 * 60 * 1000;

    if (!lastCartUpdate || (now - parseInt(lastCartUpdate, 10)) > threeHours) {
        localStorage.removeItem(CART_STORAGE_KEY);
        localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
        localStorage.setItem('lastCartUpdate', now.toString());
    }
}

/**
 * Sepet tutar özetini hesaplar
 * @param {Array} cart
 */
function calculateCartTotals(cart) {
    const subtotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
    const deliveryMethod = getDeliveryMethod();

    if (subtotal <= 0) {
        return {
            subtotal: 0,
            shippingFee: 0,
            finalTotal: 0,
            deliveryMethod,
            isBelowMinShipping: false,
            remainingForMinShipping: MIN_SHIPPING_ORDER,
            isFreeShipping: true,
            remainingForFreeShipping: FREE_SHIPPING_THRESHOLD
        };
    }

    const isBelowMinShipping = deliveryMethod === 'kargo' && subtotal < MIN_SHIPPING_ORDER;
    const remainingForMinShipping = Math.max(0, MIN_SHIPPING_ORDER - subtotal);
    const isFreeShipping = deliveryMethod === 'elden' || subtotal >= FREE_SHIPPING_THRESHOLD;
    const shippingFee = (isFreeShipping || isBelowMinShipping) ? 0 : SHIPPING_COST;
    const finalTotal = subtotal + shippingFee;
    const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

    return {
        subtotal,
        shippingFee,
        finalTotal,
        deliveryMethod,
        isBelowMinShipping,
        remainingForMinShipping,
        isFreeShipping,
        remainingForFreeShipping
    };
}

/**
 * Tutarları kuruşsuz ve binlik noktalı biçimde döndürür (ör. 1.425 TL)
 */
function formatTL(amount) {
    return `${Math.round(amount).toLocaleString('tr-TR')} TL`;
}

/**
 * + / - butonuna tıklandığında kısa yeşil yanıp sönme efekti verir
 */
function flashQtyButton(btn) {
    if (!btn) return;
    btn.classList.remove('qty-btn-flash');
    void btn.offsetWidth;
    btn.classList.add('qty-btn-flash');
    btn.blur();
    setTimeout(function() {
        btn.classList.remove('qty-btn-flash');
    }, 380);
}

/**
 * Sepet arayüzünü günceller
 */
function updateCartUI(options) {
    const cart = getCart();
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);

    const cartItemCount = document.getElementById('cart-item-count');
    if (cartItemCount) {
        cartItemCount.textContent = totalItems;
        cartItemCount.style.display = totalItems > 0 ? 'inline-block' : 'none';
    }

    const cartModalBody = document.getElementById('cart-modal-body');
    const cartTotalPrice = document.getElementById('cart-total-price');
    const checkoutBtn = document.getElementById('checkout-whatsapp-btn');

    if (cart.length === 0) {
        if (cartModalBody) {
            cartModalBody.innerHTML = '<p class="text-muted text-center py-3 mb-0">Sepetiniz şu anda boş.</p>';
        }
        if (cartTotalPrice) {
            cartTotalPrice.textContent = '0 TL';
        }
        if (checkoutBtn) {
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'WhatsApp ile Siparişi Tamamla';
        }
        return;
    }

    const totals = calculateCartTotals(cart);

    if (cartModalBody) {
        let cartHTML = '';

        cart.forEach(item => {
            const itemTotal = formatTL(item.price * item.quantity);
            cartHTML += `
                <div class="d-flex justify-content-between align-items-center cart-item mb-2" data-product-id="${item.id}">
                    <div>
                        <h6 class="mb-1 text-success">${item.name}</h6>
                        <div class="d-flex align-items-center text-muted small">
                            <button type="button" class="btn btn-sm btn-outline-secondary quantity-decrease me-2" aria-label="Adet azalt">-</button>
                            <span>${item.quantity} Adet × ${item.price} TL</span>
                            <button type="button" class="btn btn-sm btn-outline-secondary quantity-increase ms-2" aria-label="Adet artır">+</button>
                        </div>
                    </div>
                    <div class="d-flex align-items-center">
                        <span class="cart-item-price me-2">${itemTotal}</span>
                        <button type="button" class="btn btn-sm remove-from-cart-btn" aria-label="Ürünü sepetten çıkar">
                            <i class="bi bi-trash3"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        const kargoSelected = totals.deliveryMethod === 'kargo';
        const eldenSelected = totals.deliveryMethod === 'elden';
        const kargoBadge = totals.subtotal >= FREE_SHIPPING_THRESHOLD
            ? '<span class="badge bg-success">ÜCRETSİZ</span>'
            : (totals.subtotal < MIN_SHIPPING_ORDER
                ? `<span class="badge bg-warning text-dark">Min. ${MIN_SHIPPING_ORDER.toLocaleString('tr-TR')} TL</span>`
                : `<span class="badge bg-warning text-dark">+${SHIPPING_COST} TL</span>`);

        let shippingProgressHTML = '';
        if (kargoSelected) {
            if (totals.isBelowMinShipping) {
                const minPercent = Math.min(99, Math.round((totals.subtotal / MIN_SHIPPING_ORDER) * 100));
                const topUpItem = cart[cart.length - 1];
                const unitsNeeded = Math.max(5, Math.ceil((totals.remainingForMinShipping / topUpItem.price) / 5) * 5);
                shippingProgressHTML = `
                    <div class="cart-min-shipping-alert mt-2 p-2 p-sm-3 rounded-3">
                        <div class="d-flex justify-content-between align-items-center small mb-1">
                            <span class="fw-semibold text-dark">
                                <i class="bi bi-exclamation-triangle-fill text-warning me-1"></i>Canlı kargo (min. 1.000 TL) için <strong>${totals.remainingForMinShipping.toLocaleString('tr-TR')} TL</strong> daha ekleyin
                            </span>
                            <span class="fw-bold text-warning-emphasis ms-2">%${minPercent}</span>
                        </div>
                        <div class="progress mb-2" style="height: 5px;">
                            <div class="progress-bar bg-warning" role="progressbar" style="width: ${minPercent}%" aria-valuenow="${minPercent}" aria-valuemin="0" aria-valuemax="100"></div>
                        </div>
                        <div class="d-flex flex-wrap gap-2">
                            <button type="button" class="btn btn-sm btn-warning text-dark fw-semibold cart-quick-topup-btn" data-product-id="${topUpItem.id}" data-add-qty="${unitsNeeded}">
                                <i class="bi bi-plus-circle-fill me-1"></i>+${unitsNeeded} Adet ${topUpItem.name}
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-success fw-semibold cart-switch-elden-btn">
                                <i class="bi bi-geo-alt-fill me-1"></i>Elden Teslim'e Geç
                            </button>
                        </div>
                    </div>
                `;
            } else if (totals.remainingForFreeShipping > 0) {
                const progressPercent = Math.min(100, Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100));
                shippingProgressHTML = `
                    <div class="cart-shipping-banner mt-2 rounded-3">
                        <div class="d-flex justify-content-between align-items-center small mb-1">
                            <span><i class="bi bi-truck text-success me-1"></i>Ücretsiz kargo için <strong>${totals.remainingForFreeShipping.toLocaleString('tr-TR')} TL</strong> daha ekleyin</span>
                            <span class="fw-bold text-success ms-2">%${progressPercent}</span>
                        </div>
                        <div class="progress" style="height: 6px;">
                            <div class="progress-bar bg-success" role="progressbar" style="width: ${progressPercent}%" aria-valuenow="${progressPercent}" aria-valuemin="0" aria-valuemax="100"></div>
                        </div>
                    </div>
                `;
            } else {
                shippingProgressHTML = `
                    <div class="cart-shipping-banner is-free mt-2 rounded-3">
                        <div class="small mb-0">
                            <strong>Tebrikler🎉</strong> 2.500 TL ve üzeri siparişinizde kargo <strong>ÜCRETSİZ</strong>
                        </div>
                    </div>
                `;
            }
        }

        const shippingLineLabel = eldenSelected
            ? 'Elden Teslim'
            : 'Kargo Ücreti';
        const shippingLineValue = eldenSelected
            ? '<span class="text-success fw-bold">Ücretsiz</span>'
            : (totals.shippingFee === 0
                ? '<span class="text-success fw-bold">Ücretsiz</span>'
                : `<span class="fw-bold text-dark">+${formatTL(totals.shippingFee)}</span>`);
        const shippingSummaryRowHTML = totals.isBelowMinShipping
            ? ''
            : `
                <div class="d-flex justify-content-between small text-muted mt-1">
                    <span>${shippingLineLabel}</span>
                    ${shippingLineValue}
                </div>
            `;

        cartHTML += `
            <div class="cart-delivery-box mt-2 pt-2 border-top">
                <div class="fw-bold small text-dark mb-2">
                    <i class="bi bi-geo-alt-fill text-success me-1"></i>Teslimat Yöntemi Seçiniz
                </div>
                <div class="row g-2">
                    <div class="col-6">
                        <label class="cart-delivery-option ${kargoSelected ? 'active' : ''} ${totals.isBelowMinShipping ? 'below-min' : ''}">
                            <input type="radio" name="deliveryMethod" value="kargo" class="form-check-input me-2" ${kargoSelected ? 'checked' : ''}>
                            <div class="w-100 min-w-0">
                                <div class="d-flex justify-content-between align-items-center flex-wrap gap-1">
                                    <span class="fw-bold small text-dark">Canlı Kargo</span>
                                    ${kargoBadge}
                                </div>
                            </div>
                        </label>
                    </div>
                    <div class="col-6">
                        <label class="cart-delivery-option ${eldenSelected ? 'active' : ''}">
                            <input type="radio" name="deliveryMethod" value="elden" class="form-check-input me-2" ${eldenSelected ? 'checked' : ''}>
                            <div class="w-100 min-w-0">
                                <div class="d-flex justify-content-between align-items-center flex-wrap gap-1">
                                    <span class="fw-bold small text-dark">Elden Teslim</span>
                                </div>
                                <div class="text-muted cart-delivery-sub">Darıca / Gebze · Alt limit yok</div>
                            </div>
                        </label>
                    </div>
                </div>
                ${shippingProgressHTML}
            </div>

            <div class="cart-summary-box mt-2 p-2 p-sm-3 rounded-3 bg-light border">
                <div class="d-flex justify-content-between small text-muted">
                    <span>Ürünler Ara Toplam</span>
                    <span class="fw-semibold text-dark">${formatTL(totals.subtotal)}</span>
                </div>
                ${shippingSummaryRowHTML}
            </div>
        `;

        cartModalBody.innerHTML = cartHTML;

        if (options && options.flashProductId && options.flashType) {
            const btnClass = options.flashType === 'inc' ? '.quantity-increase' : '.quantity-decrease';
            const targetBtn = cartModalBody.querySelector(`.cart-item[data-product-id="${options.flashProductId}"] ${btnClass}`);
            if (targetBtn) {
                flashQtyButton(targetBtn);
            }
        }
    }

    if (cartTotalPrice) {
        cartTotalPrice.textContent = formatTL(totals.finalTotal);
    }
    if (checkoutBtn) {
        if (totals.isBelowMinShipping) {
            checkoutBtn.disabled = true;
            checkoutBtn.innerHTML = `<i class="bi bi-lock-fill me-1"></i>Kargo Alt Limiti: ${MIN_SHIPPING_ORDER.toLocaleString('tr-TR')} TL`;
        } else {
            checkoutBtn.disabled = false;
            checkoutBtn.textContent = 'WhatsApp ile Siparişi Tamamla';
        }
    }
}

/**
 * Sepetten ürün silme fonksiyonu
 */
function removeFromCart(productId) {
    const cart = getCart();
    const updatedCart = cart.filter(item => item.id !== productId);
    saveCart(updatedCart);
    updateCartUI();
}

/**
 * WhatsApp sipariş mesajı oluşturma fonksiyonu
 */
function generateWhatsAppMessage() {
    const cart = getCart();

    if (cart.length === 0) {
        return 'Merhaba, sipariş vermek istiyorum.';
    }

    const totals = calculateCartTotals(cart);
    let message = 'Merhaba, sipariş vermek istiyorum:\n\n';

    cart.forEach((item) => {
        const itemTotal = formatTL(item.price * item.quantity);
        message += `🔸 ${item.name}\n`;
        message += `   Adet: ${item.quantity} × ${item.price} TL = ${itemTotal}\n\n`;
    });

    message += `Ara Toplam: ${formatTL(totals.subtotal)}\n`;
    if (totals.deliveryMethod === 'elden') {
        message += `Elden Teslim (Ücretsiz)\n`;
    } else if (totals.shippingFee === 0) {
        message += `Kargo (Ücretsiz)\n`;
    } else {
        message += `Kargo (+${formatTL(totals.shippingFee)})\n`;
    }
    message += `\nGenel Toplam: *${formatTL(totals.finalTotal)}*`;

    return message;
}

/**
 * Sepeti tamamen temizleme fonksiyonu
 */
function clearCart() {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    localStorage.setItem('lastCartUpdate', Date.now().toString());
    updateCartUI();
}

/**
 * Ürün adetini artırma fonksiyonu (varsayılan 5'er 5'er)
 */
function increaseQuantity(productId, delta) {
    const step = (typeof delta === 'number' && delta > 0) ? delta : 5;
    const cart = getCart();
    const productIndex = cart.findIndex(item => item.id === productId);

    if (productIndex !== -1) {
        cart[productIndex].quantity += step;
        saveCart(cart);
        updateCartUI({ flashProductId: productId, flashType: 'inc' });
    }
}

/**
 * Ürün adetini azaltma fonksiyonu (5'er 5'er)
 */
function decreaseQuantity(productId) {
    const cart = getCart();
    const productIndex = cart.findIndex(item => item.id === productId);

    if (productIndex !== -1) {
        if (cart[productIndex].quantity <= 5) {
            cart.splice(productIndex, 1);
        } else {
            cart[productIndex].quantity = Math.max(5, cart[productIndex].quantity - 5);
        }

        saveCart(cart);
        updateCartUI({ flashProductId: productId, flashType: 'dec' });
    }
}

/**
 * Form çıktısını WhatsApp'a yönlendirir ve kopyalanabilir onay kutusu gösterir (O3)
 */
function handleWhatsAppFormSubmit(form, feedbackEl, message, eventName, eventParams) {
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(message)}`;
    trackEvent(eventName, eventParams);

    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

    if (feedbackEl) {
        feedbackEl.classList.remove('d-none');
        feedbackEl.innerHTML = `
            <div class="alert alert-success border-0 shadow-sm small mb-0 mt-3">
                <div class="fw-bold mb-1"><i class="bi bi-check-circle-fill me-1"></i>Talebiniz WhatsApp için hazırlandı!</div>
                <p class="mb-2">Yeni sekmede WhatsApp açılmadıysa aşağıdaki butondan açabilir veya mesajı kopyalayabilirsiniz.</p>
                <div class="d-flex flex-wrap gap-2">
                    <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm rounded-pill fw-bold">
                        <i class="bi bi-whatsapp me-1"></i>WhatsApp'ta Aç
                    </a>
                    <button type="button" class="btn btn-outline-success btn-sm rounded-pill fw-bold copy-form-msg-btn">
                        <i class="bi bi-clipboard me-1"></i>Mesajı Kopyala
                    </button>
                </div>
            </div>
        `;
        const copyBtn = feedbackEl.querySelector('.copy-form-msg-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', function() {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(message).then(function() {
                        copyBtn.innerHTML = '<i class="bi bi-check2 me-1"></i>Kopyalandı';
                    });
                }
            });
        }
    }
}

// ========================================
// SAYFA ETKİLEŞİMLERİ & OLAY DİNLEYİCİLERİ
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    updateCartUI();

    // Sepete Ekle butonları + GA4 add_to_cart event
    const addToCartButtons = document.querySelectorAll('.add-to-cart-btn');
    addToCartButtons.forEach(function(button) {
        let buttonTimer = null;

        button.addEventListener('click', function() {
            const productId = button.getAttribute('data-product-id');
            const productName = button.getAttribute('data-product-name');
            const productPrice = parseInt(button.getAttribute('data-product-price'), 10);

            const inputGroup = button.closest('.input-group');
            const quantityInput = inputGroup.querySelector('.quantity-input');
            const quantity = parseInt(quantityInput.value, 10) || 10;

            const product = {
                id: productId,
                name: productName,
                price: productPrice,
                quantity: quantity
            };

            addToCart(product);

            trackEvent('add_to_cart', {
                currency: 'TRY',
                value: productPrice * quantity,
                items: [{
                    item_id: productId,
                    item_name: productName,
                    price: productPrice,
                    quantity: quantity
                }]
            });

            if (buttonTimer) {
                clearTimeout(buttonTimer);
            }

            const originalText = button.innerHTML;
            button.disabled = true;
            button.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Eklendi';
            button.classList.add('added-to-cart');

            buttonTimer = setTimeout(function() {
                button.disabled = false;
                button.innerHTML = originalText;
                button.classList.remove('added-to-cart');
            }, 500);

            updateCartUI();
        });
    });

    // WhatsApp checkout butonu + GA4 whatsapp_order_submit event
    const checkoutBtn = document.getElementById('checkout-whatsapp-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', function() {
            try {
                const cart = getCart();
                const totals = calculateCartTotals(cart);
                if (totals.isBelowMinShipping) {
                    return;
                }
                const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
                const message = generateWhatsAppMessage();
                const whatsappUrl = `https://api.whatsapp.com/send?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(message)}`;

                trackEvent('whatsapp_order_submit', {
                    currency: 'TRY',
                    value: totals.finalTotal,
                    delivery_method: totals.deliveryMethod,
                    items_count: totalItems
                });

                window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

                const modal = bootstrap.Modal.getInstance(document.getElementById('cartModal'));
                if (modal) {
                    modal.hide();
                }
            } catch (error) {
                console.error('WhatsApp linki oluşturulurken hata:', error);
                alert('Bir hata oluştu. Lütfen tekrar deneyin.');
            }
        });
    }

    // Teslimat yöntemi değişikliği dinleyicisi
    document.addEventListener('change', function(e) {
        if (e.target && e.target.name === 'deliveryMethod') {
            setDeliveryMethod(e.target.value);
            updateCartUI();
        }
    });

    // Sepet modal içi ve ürün adet butonları
    document.addEventListener('click', function(e) {
        if (e.target.closest('.remove-from-cart-btn')) {
            const button = e.target.closest('.remove-from-cart-btn');
            const cartItem = button.closest('.cart-item');
            removeFromCart(cartItem.dataset.productId);
        }

        if (e.target.closest('.quantity-increase')) {
            const button = e.target.closest('.quantity-increase');
            const cartItem = button.closest('.cart-item');
            increaseQuantity(cartItem.dataset.productId);
        }

        if (e.target.closest('.quantity-decrease')) {
            const button = e.target.closest('.quantity-decrease');
            const cartItem = button.closest('.cart-item');
            decreaseQuantity(cartItem.dataset.productId);
        }

        if (e.target.closest('.cart-quick-topup-btn')) {
            const button = e.target.closest('.cart-quick-topup-btn');
            const productId = button.getAttribute('data-product-id');
            const addQty = parseInt(button.getAttribute('data-add-qty'), 10) || 5;
            increaseQuantity(productId, addQty);
        }

        if (e.target.closest('.cart-switch-elden-btn')) {
            setDeliveryMethod('elden');
            updateCartUI();
        }

        if (e.target.closest('.quantity-increase-btn')) {
            const button = e.target.closest('.quantity-increase-btn');
            const inputGroup = button.closest('.input-group');
            const quantityInput = inputGroup.querySelector('.quantity-input');
            const currentValue = parseInt(quantityInput.value, 10) || 10;
            quantityInput.value = currentValue + 5;
            flashQtyButton(button);
        }

        if (e.target.closest('.quantity-decrease-btn')) {
            const button = e.target.closest('.quantity-decrease-btn');
            const inputGroup = button.closest('.input-group');
            const quantityInput = inputGroup.querySelector('.quantity-input');
            const currentValue = parseInt(quantityInput.value, 10) || 10;
            if (currentValue > 5) {
                quantityInput.value = currentValue - 5;
            }
            flashQtyButton(button);
        }

        if (e.target && e.target.id === 'continue-shopping-btn') {
            const modal = bootstrap.Modal.getInstance(document.getElementById('cartModal'));
            if (modal) {
                modal.hide();
            }

            if (window.location.pathname !== '/urunler' && window.location.pathname !== '/urunler/') {
                window.location.href = '/urunler';
            }
        }
    });

    // O3: İletişim Hızlı Talep Formu (/iletisim)
    const contactForm = document.getElementById('contact-inquiry-form');
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const name = (document.getElementById('cf-name').value || '').trim();
            const city = (document.getElementById('cf-city').value || '').trim();
            const topic = document.getElementById('cf-topic').value;
            const delivery = document.getElementById('cf-delivery').value;
            const note = (document.getElementById('cf-note').value || '').trim();

            if (!name || !city) {
                contactForm.reportValidity();
                return;
            }

            let msg = `Merhaba, web sitesi iletişim formundan yazıyorum:\n\n`;
            msg += `👤 Ad Soyad: ${name}\n`;
            msg += `📍 İl / İlçe: ${city}\n`;
            msg += `📌 Konu: ${topic}\n`;
            msg += `🚚 Teslimat Tercihi: ${delivery}\n`;
            if (note) {
                msg += `📝 Not / Boy & Adet: ${note}\n`;
            }

            handleWhatsAppFormSubmit(
                contactForm,
                document.getElementById('contact-form-feedback'),
                msg,
                'contact_form_submit',
                { topic: topic, delivery_preference: delivery }
            );
        });
    }

    // O3 & B2: Toptan Klinik & Uygulayıcı Teklif Formu + Kademe Seçici (/toptan-suluk)
    const wholesaleForm = document.getElementById('wholesale-quote-form');
    if (wholesaleForm) {
        // B2: Tablodan tek tıkla kademe seçimi -> forma kaydır & otomatik seç
        document.querySelectorAll('.b2b-tier-select-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                const tierVal = btn.getAttribute('data-tier');
                const qtySel = document.getElementById('wf-qty');
                if (qtySel && tierVal) {
                    qtySel.value = tierVal;
                }
                const formWrap = document.getElementById('teklif-formu');
                if (formWrap) {
                    formWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const card = formWrap.querySelector('.bg-white');
                    if (card) {
                        card.classList.add('b2b-form-highlight');
                        setTimeout(function() { card.classList.remove('b2b-form-highlight'); }, 1500);
                    }
                }
                const nameInput = document.getElementById('wf-name');
                if (nameInput) {
                    setTimeout(function() { nameInput.focus(); }, 350);
                }
                trackEvent('wholesale_tier_select', { quantity_tier: tierVal });
            });
        });

        // B2: Hızlı boy oranı çipleri
        document.querySelectorAll('.b2b-ratio-chip').forEach(function(chip) {
            chip.addEventListener('click', function() {
                const sizeVal = chip.getAttribute('data-size');
                const sizeSel = document.getElementById('wf-size');
                if (sizeSel && sizeVal) {
                    sizeSel.value = sizeVal;
                }
                document.querySelectorAll('.b2b-ratio-chip').forEach(function(c) {
                    c.classList.remove('btn-success', 'text-white');
                    c.classList.add('btn-outline-secondary');
                });
                chip.classList.remove('btn-outline-secondary');
                chip.classList.add('btn-success', 'text-white');
            });
        });

        wholesaleForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const name = (document.getElementById('wf-name').value || '').trim();
            const city = (document.getElementById('wf-city').value || '').trim();
            const role = document.getElementById('wf-role').value;
            const qty = document.getElementById('wf-qty').value;
            const freqEl = document.getElementById('wf-frequency');
            const freq = freqEl ? freqEl.value : 'Tek Seferlik Alım';
            const size = document.getElementById('wf-size').value;
            const note = (document.getElementById('wf-note').value || '').trim();
            const branchEl = document.getElementById('wf-branch-pickup');
            const branchPickup = branchEl && branchEl.checked;

            if (!name || !city) {
                wholesaleForm.reportValidity();
                return;
            }

            let msg = `Merhaba, TOPTAN tıbbi sülük fiyat teklifi almak istiyorum:\n\n`;
            msg += `🏥 Ad Soyad / Kurum: ${name}\n`;
            msg += `📍 Şehir / İlçe: ${city}\n`;
            msg += `🩺 Uygulayıcı Türü: ${role}\n`;
            msg += `📦 Talep Edilen Kademe: ${qty}\n`;
            msg += `🔁 Gönderim Sıklığı: ${freq}\n`;
            msg += `📏 Boy Dağılımı: ${size}\n`;
            if (branchPickup) {
                msg += `🏢 Teslimat Notu: Kargo şubeden teslim almak istiyorum\n`;
            }
            if (note) {
                msg += `📝 Ek Not: ${note}\n`;
            }

            handleWhatsAppFormSubmit(
                wholesaleForm,
                document.getElementById('wholesale-form-feedback'),
                msg,
                'wholesale_quote_submit',
                { customer_role: role, quantity_tier: qty, frequency: freq, size_preference: size }
            );
        });
    }

    // B1: İnteraktif "Hangi Boy & Kaç Adet Almalıyım?" Hesaplayıcı (/urunler)
    const calcRoot = document.getElementById('suluk-hesaplayici');
    if (calcRoot) {
        const calcState = {
            area: 'genel',
            sessions: 3,
            people: 1,
            delivery: 'kargo'
        };

        const AREA_CONFIG = {
            yuz: {
                label: 'Yüz & Göz Çevresi',
                perSession: 10,
                mode: 'single',
                product: { id: 'sul-botoks-01', name: 'Botoks Boy Sülük', price: 65, short: 'Botoks Boy Verbana' }
            },
            genel: {
                label: 'Genel Vücut, Sırt & Hacamat',
                perSession: 10,
                mode: 'single',
                product: { id: 'sul-orta-03', name: 'Orta Boy Sülük', price: 80, short: 'Orta Boy Verbana' }
            },
            varis: {
                label: 'Varis & Bacak Dolaşımı',
                perSession: 8,
                mode: 'single',
                product: { id: 'sul-buyuk-04', name: 'Büyük Boy Sülük', price: 95, short: 'Büyük Boy Verbana' }
            },
            diz: {
                label: 'Diz Kireçlenmesi & Eklem',
                perSession: 10,
                mode: 'karma'
            }
        };

        function computeCalcPlan() {
            const cfg = AREA_CONFIG[calcState.area] || AREA_CONFIG.genel;
            const rawCount = cfg.perSession * calcState.sessions * calcState.people;
            let items = [];
            let totalQty = 0;
            let title = '';

            if (cfg.mode === 'karma') {
                totalQty = Math.max(10, rawCount);
                const ortaQty = Math.ceil((totalQty / 2) / 5) * 5;
                const buyukQty = Math.max(5, totalQty - ortaQty);
                totalQty = ortaQty + buyukQty;
                items = [
                    { id: 'sul-orta-03', name: 'Orta Boy Sülük', price: 80, quantity: ortaQty },
                    { id: 'sul-buyuk-04', name: 'Büyük Boy Sülük', price: 95, quantity: buyukQty }
                ];
                title = `${ortaQty} Orta + ${buyukQty} Büyük Boy Verbana`;
            } else {
                totalQty = rawCount;
                items = [
                    { id: cfg.product.id, name: cfg.product.name, price: cfg.product.price, quantity: totalQty }
                ];
                title = `${totalQty} Adet ${cfg.product.short}`;
            }

            const subtotal = items.reduce(function(sum, it) { return sum + (it.price * it.quantity); }, 0);
            const isBelowMinShipping = calcState.delivery === 'kargo' && subtotal < MIN_SHIPPING_ORDER;
            const remainingForMinShipping = Math.max(0, MIN_SHIPPING_ORDER - subtotal);
            const isFreeShipping = calcState.delivery === 'elden' || subtotal >= FREE_SHIPPING_THRESHOLD;
            const shippingFee = (isFreeShipping || isBelowMinShipping) ? 0 : SHIPPING_COST;
            const grandTotal = subtotal + shippingFee;
            const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

            return { cfg, items, totalQty, title, subtotal, isBelowMinShipping, remainingForMinShipping, isFreeShipping, shippingFee, grandTotal, remaining };
        }

        function renderCalc() {
            const plan = computeCalcPlan();
            const fmt = function(n) { return n.toLocaleString('tr-TR') + ' TL'; };

            const qtyBadge = document.getElementById('calc-total-qty-badge');
            const titleEl = document.getElementById('calc-rec-title');
            const descEl = document.getElementById('calc-rec-desc');
            const linesEl = document.getElementById('calc-breakdown-lines');
            const shipLabelEl = document.getElementById('calc-shipping-label');
            const shipValEl = document.getElementById('calc-shipping-value');
            const grandEl = document.getElementById('calc-grand-total');
            const tipEl = document.getElementById('calc-shipping-tip');
            const waEl = document.getElementById('calc-wa-link');

            if (qtyBadge) qtyBadge.textContent = `${plan.totalQty} Adet`;
            if (titleEl) titleEl.textContent = plan.title;
            if (descEl) {
                descEl.textContent = `${plan.cfg.label} için ${calcState.sessions} seans (${calcState.people} kişi) planına uygun ortalama canlı Verbana miktarı.`;
            }
            if (linesEl) {
                linesEl.innerHTML = plan.items.map(function(it) {
                    return `<div class="d-flex justify-content-between text-muted mb-1"><span>${it.name} (${it.quantity} × ${it.price} TL)</span><span class="fw-semibold text-dark">${fmt(it.price * it.quantity)}</span></div>`;
                }).join('');
            }
            if (shipLabelEl) {
                shipLabelEl.textContent = calcState.delivery === 'elden' ? 'Darıca / Gebze Elden Teslim' : '81 İle Canlı Termal Kargo';
            }
            if (shipValEl) {
                if (plan.isBelowMinShipping) {
                    shipValEl.innerHTML = `<span class="text-warning-emphasis fw-bold">Min. ${fmt(MIN_SHIPPING_ORDER)} gerekli</span>`;
                } else {
                    shipValEl.innerHTML = plan.shippingFee === 0
                        ? '<span class="text-success fw-bold">ÜCRETSİZ</span>'
                        : `<span class="fw-semibold text-dark">+${fmt(plan.shippingFee)}</span>`;
                }
            }
            if (grandEl) grandEl.textContent = fmt(plan.grandTotal);

            if (tipEl) {
                if (calcState.delivery === 'elden') {
                    tipEl.innerHTML = '<i class="bi bi-check-circle-fill text-success me-1"></i>Darıca teslimat noktamızdan kargo ücreti ve alt limit olmadan <strong>bizzat görerek</strong> teslim alabilirsiniz.';
                } else if (plan.isBelowMinShipping) {
                    tipEl.innerHTML = `<i class="bi bi-exclamation-triangle-fill text-warning me-1"></i>Canlı kargo gönderimleri en az <strong>${fmt(MIN_SHIPPING_ORDER)}</strong> üzeri siparişlerde yapılır (kalan: <strong>${fmt(plan.remainingForMinShipping)}</strong>). Seans sayısını artırabilir veya <strong>Elden Teslim</strong> seçebilirsiniz.`;
                } else if (plan.remaining === 0) {
                    tipEl.innerHTML = '<i class="bi bi-check-circle-fill text-success me-1"></i><strong>Tebrikler!</strong> 2.500 TL üzeri Türkiye geneli canlı termal kargo <strong>ÜCRETSİZ</strong>';
                } else if (plan.remaining <= 750) {
                    tipEl.innerHTML = `<i class="bi bi-stars text-success me-1"></i>Ücretsiz kargoya yalnızca <strong>${fmt(plan.remaining)}</strong> kaldı — ${SHIPPING_COST} TL kargo yerine ücretsiz kargolu hazır pakete geçebilirsiniz.`;
                } else {
                    tipEl.innerHTML = `<i class="bi bi-info-circle text-success me-1"></i>2.500 TL ve üzeri siparişlerde canlı kargo <strong>ücretsizdir</strong> (kalan: ${fmt(plan.remaining)}).`;
                }
            }

            if (waEl) {
                const delLine = calcState.delivery === 'elden'
                    ? 'Elden Teslim (Ücretsiz)'
                    : (plan.isBelowMinShipping
                        ? `Kargo (Min. ${fmt(MIN_SHIPPING_ORDER)})`
                        : (plan.shippingFee === 0 ? 'Kargo (Ücretsiz)' : `Kargo (+${fmt(plan.shippingFee)})`));
                const itemLines = plan.items.map(function(it) {
                    return `🔸 ${it.name}\n   Adet: ${it.quantity} × ${it.price} TL = ${fmt(it.price * it.quantity)}`;
                }).join('\n\n');
                const waMsg = `Merhaba, hesaplayıcıya göre sipariş/bilgi almak istiyorum:\n\n${itemLines}\n\nBölge: ${plan.cfg.label} (${calcState.sessions} Seans / ${calcState.people} Kişi)\nAra Toplam: ${fmt(plan.subtotal)}\n${delLine}\n\nGenel Toplam: *${fmt(plan.grandTotal)}*`;
                waEl.setAttribute('href', `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(waMsg)}`);
            }
        }

        // Bölge kartları
        calcRoot.querySelectorAll('.calc-option-card').forEach(function(card) {
            card.addEventListener('click', function() {
                calcState.area = card.getAttribute('data-area');
                calcRoot.querySelectorAll('.calc-option-card').forEach(function(c) { c.classList.remove('active'); });
                card.classList.add('active');
                const radio = card.querySelector('input[type="radio"]');
                if (radio) radio.checked = true;
                renderCalc();
            });
        });

        // Seans butonları
        calcRoot.querySelectorAll('[data-sessions]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                calcState.sessions = parseInt(btn.getAttribute('data-sessions'), 10) || 3;
                calcRoot.querySelectorAll('[data-sessions]').forEach(function(b) { b.classList.remove('active'); });
                btn.classList.add('active');
                renderCalc();
            });
        });

        // Kişi butonları
        calcRoot.querySelectorAll('[data-people]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                calcState.people = parseInt(btn.getAttribute('data-people'), 10) || 1;
                calcRoot.querySelectorAll('[data-people]').forEach(function(b) { b.classList.remove('active'); });
                btn.classList.add('active');
                renderCalc();
            });
        });

        // Teslimat butonları
        calcRoot.querySelectorAll('[data-delivery]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                calcState.delivery = btn.getAttribute('data-delivery') === 'elden' ? 'elden' : 'kargo';
                calcRoot.querySelectorAll('[data-delivery]').forEach(function(b) { b.classList.remove('active'); });
                btn.classList.add('active');
                renderCalc();
            });
        });

        // Tek tıkla sepete ekle
        const calcAddBtn = document.getElementById('calc-add-to-cart-btn');
        if (calcAddBtn) {
            calcAddBtn.addEventListener('click', function() {
                const plan = computeCalcPlan();
                plan.items.forEach(function(item) {
                    addToCart(item);
                });
                setDeliveryMethod(calcState.delivery);
                updateCartUI();

                trackEvent('calculator_add_to_cart', {
                    currency: 'TRY',
                    value: plan.grandTotal,
                    area: calcState.area,
                    sessions: calcState.sessions,
                    people: calcState.people,
                    delivery_method: calcState.delivery
                });

                const orig = calcAddBtn.innerHTML;
                calcAddBtn.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Sepete Eklendi!';
                setTimeout(function() { calcAddBtn.innerHTML = orig; }, 1200);

                const cartModalEl = document.getElementById('cartModal');
                if (cartModalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                    bootstrap.Modal.getOrCreateInstance(cartModalEl).show();
                }
            });
        }

        renderCalc();
    }

    // O1: WhatsApp & Telefon tıklama takibi (delegasyon + beacon ile tüm sayfalar)
    document.addEventListener('click', function(event) {
        const waBtn = event.target.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"]');
        if (waBtn) {
            const label = (waBtn.textContent || waBtn.getAttribute('aria-label') || 'WhatsApp').trim().slice(0, 60);
            const isFloating = waBtn.classList.contains('floating-whatsapp-btn');
            const ctaLoc = waBtn.getAttribute('data-cta-location')
                || (isFloating ? 'floating_fab' : (waBtn.closest('footer') ? 'footer' : 'inline_cta'));
            trackEvent('whatsapp_click', {
                link_text: label,
                cta_location: ctaLoc
            });

            try {
                const today = new Date().toISOString().slice(0, 10);
                const storageKey = 'ks_wa_clicks_' + today;
                const currentClicks = parseInt(localStorage.getItem(storageKey) || '0', 10) + 1;
                localStorage.setItem(storageKey, currentClicks);
            } catch (e) {
                // localStorage erişim koruması
            }
            return;
        }

        const telLink = event.target.closest('a[href^="tel:"]');
        if (telLink) {
            const ctaLoc = telLink.getAttribute('data-cta-location')
                || (telLink.closest('footer') ? 'footer' : (telLink.closest('.hero-section') ? 'hero' : 'inline_cta'));
            trackEvent('phone_click', {
                phone_number: (telLink.getAttribute('href') || '').replace('tel:', ''),
                cta_location: ctaLoc,
                link_text: (telLink.textContent || 'Telefon').trim().slice(0, 40)
            });
        }
    });

    // UX: Ürün görseline tıklandığında büyüterek önizleme ve hızlı sepete ekleme (ölü tıklamayı önler)
    const productImages = document.querySelectorAll('.product-card .product-image');
    if (productImages.length > 0) {
        const lightbox = document.createElement('div');
        lightbox.className = 'ks-image-lightbox';
        lightbox.setAttribute('role', 'dialog');
        lightbox.setAttribute('aria-modal', 'true');
        lightbox.setAttribute('aria-hidden', 'true');
        lightbox.innerHTML = ''
            + '<div class="ks-lightbox-dialog">'
            + '  <button type="button" class="ks-lightbox-close" aria-label="Kapat">&times;</button>'
            + '  <img src="" alt="" class="ks-lightbox-img">'
            + '  <div class="ks-lightbox-body">'
            + '    <div class="d-flex justify-content-between align-items-center mb-1">'
            + '      <strong class="ks-lightbox-title fs-5 text-dark"></strong>'
            + '      <span class="ks-lightbox-price fw-bold text-success fs-5"></span>'
            + '    </div>'
            + '    <p class="ks-lightbox-desc text-muted small mb-3"></p>'
            + '    <button type="button" class="btn btn-success w-100 fw-bold rounded-pill ks-lightbox-add">'
            + '      <i class="bi bi-cart-plus me-1"></i>Sepete Ekle'
            + '    </button>'
            + '  </div>'
            + '</div>';
        document.body.appendChild(lightbox);

        let activeCard = null;
        const closeLightbox = function() {
            lightbox.classList.remove('open');
            lightbox.setAttribute('aria-hidden', 'true');
            activeCard = null;
        };

        lightbox.querySelector('.ks-lightbox-close').addEventListener('click', closeLightbox);
        lightbox.addEventListener('click', function(e) {
            if (e.target === lightbox) closeLightbox();
        });
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && lightbox.classList.contains('open')) closeLightbox();
        });
        lightbox.querySelector('.ks-lightbox-add').addEventListener('click', function() {
            const cardBtn = activeCard ? activeCard.querySelector('.add-to-cart-btn') : null;
            closeLightbox();
            if (cardBtn) cardBtn.click();
        });

        productImages.forEach(function(imgWrap) {
            imgWrap.setAttribute('role', 'button');
            imgWrap.setAttribute('tabindex', '0');
            imgWrap.setAttribute('aria-label', 'Ürün görselini büyüt');

            const openFromCard = function() {
                const card = imgWrap.closest('.product-card');
                if (!card) return;
                const img = imgWrap.querySelector('img');
                const titleEl = card.querySelector('.product-title');
                const priceEl = card.querySelector('.product-price');
                const descEl = card.querySelector('.product-description');
                const addBtn = card.querySelector('.add-to-cart-btn');

                activeCard = card;
                const lbImg = lightbox.querySelector('.ks-lightbox-img');
                if (img) {
                    lbImg.src = img.currentSrc || img.src;
                    lbImg.alt = img.alt || (titleEl ? titleEl.textContent : 'Tıbbi Sülük');
                }
                lightbox.querySelector('.ks-lightbox-title').textContent = titleEl ? titleEl.textContent.trim() : '';
                lightbox.querySelector('.ks-lightbox-price').textContent = priceEl ? priceEl.textContent.trim() : '';
                lightbox.querySelector('.ks-lightbox-desc').textContent = descEl ? descEl.textContent.trim() : '';
                const lbAddBtn = lightbox.querySelector('.ks-lightbox-add');
                lbAddBtn.style.display = addBtn ? '' : 'none';

                lightbox.classList.add('open');
                lightbox.setAttribute('aria-hidden', 'false');
            };

            imgWrap.addEventListener('click', openFromCard);
            imgWrap.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openFromCard();
                }
            });
        });
    }

    // UX: Paket kartı özellik maddelerine dokunulduğunda sipariş butonunu vurgula (ölü tıklamayı önler, kaydırmayı bozmaz)
    document.querySelectorAll('.pkg-card').forEach(function(card) {
        let downX = 0;
        let downY = 0;
        card.addEventListener('pointerdown', function(e) {
            downX = e.clientX;
            downY = e.clientY;
        });
        card.addEventListener('click', function(e) {
            if (e.target.closest('a, button, input, select')) return;
            if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return;
            const cta = card.querySelector('a.btn, button.btn');
            if (!cta) return;
            card.classList.add('pkg-tap-active');
            cta.classList.add('btn-tap-pulse');
            cta.focus({ preventScroll: true });
            setTimeout(function() {
                card.classList.remove('pkg-tap-active');
                cta.classList.remove('btn-tap-pulse');
            }, 650);
        });
    });
});

// ========================================
// NAVBAR SCROLL EFEKTİ
// ========================================

window.addEventListener('scroll', function() {
    const navbar = document.querySelector('.custom-navbar');
    if (navbar) {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }
});

// ========================================
// SEPET DEBUG FONKSİYONLARI
// ========================================

function showCart() {
    const cart = getCart();
    console.log('Mevcut sepet:', cart);
    return cart;
}

window.clearCart = clearCart;
window.showCart = showCart;

// ========================================
// MOBİL MENÜ KAYDIRMA & KAPATMA KONTROLLERİ
// ========================================

const navbarCollapse = document.getElementById('navbarNav');

if (navbarCollapse) {
    navbarCollapse.addEventListener('show.bs.collapse', function() {
        document.body.classList.add('body-no-scroll');
    });

    navbarCollapse.addEventListener('hide.bs.collapse', function() {
        document.body.classList.remove('body-no-scroll');
    });
}

let scrollTimeout;
document.addEventListener('scroll', function() {
    const isNavbarOpen = navbarCollapse && navbarCollapse.classList.contains('show');

    if (isNavbarOpen) {
        const bsCollapse = new bootstrap.Collapse(navbarCollapse, {
            toggle: false
        });
        bsCollapse.hide();

        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {}, 100);
    }
});

document.addEventListener('click', function(event) {
    const isNavbarOpen = navbarCollapse && navbarCollapse.classList.contains('show');
    const togglerButton = document.querySelector('.navbar-toggler');
    const isClickInsideNavbar = navbarCollapse && navbarCollapse.contains(event.target);
    const isClickOnToggler = togglerButton && togglerButton.contains(event.target);

    if (isNavbarOpen && !isClickInsideNavbar && !isClickOnToggler) {
        const bsCollapse = new bootstrap.Collapse(navbarCollapse, {
            toggle: false
        });
        bsCollapse.hide();
    }
});
