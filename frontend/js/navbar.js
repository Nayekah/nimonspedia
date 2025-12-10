
(function() {
    'use strict';

    // Format currency
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    };

    // Get cart count
    function getCartCount() {
        return AjaxUtils.get(API_BASE_URL + '/cart', {
            credentials: true
        })
        .then(function(response) {
            if (response.data.success && response.data.data) {
                const stores = response.data.data.stores || [];
                let uniqueItems = 0;
                stores.forEach(function(store) {
                    uniqueItems += store.items.length;
                });
                return uniqueItems;
            }
            return 0;
        })
        .catch(function() {
            return 0;
        });
    }

    // Update cart badge
    function updateCartBadge(count) {
        const targets = [
            document.getElementById('cartBadge'),
            document.getElementById('cartBadgeMobile')
        ];
        const parsedCount = parseInt(count, 10);
        const normalizedCount = Number.isFinite(parsedCount) ? Math.max(0, parsedCount) : 0;
        const text = normalizedCount > 99 ? '99+' : String(normalizedCount);

        targets.forEach(function(badge) {
            if (!badge) return;
            badge.textContent = text;
            if (normalizedCount > 0) {
                badge.classList.add('show');
            } else {
                badge.classList.remove('show');
            }
        });
    }

    // Show top-up modal
    function showTopupModal() {
        const modal = document.getElementById('topupModal');
        if (modal) {
            modal.classList.remove('hidden');
            document.getElementById('topupAmount').value = '';
        }
    }

    // Close top-up modal
    function closeTopupModal() {
        const modal = document.getElementById('topupModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    // Handle quick amount click
    function handleQuickAmount(event) {
        if (event.target.classList.contains('quick-amount-btn')) {
            const amount = event.target.dataset.amount;
            document.getElementById('topupAmount').value = amount;
        }
    }

    // Handle top-up
    function handleTopup() {
        const amountInput = document.getElementById('topupAmount');
        const submitBtn = document.getElementById('topupSubmitBtn');
        
        const amount = parseInt(amountInput.value);
        
        if (!amount || isNaN(amount)) {
            showTopupToast('Masukkan jumlah yang valid', 'error');
            return;
        }
        
        if (amount < 10000) {
            showTopupToast('Jumlah top-up minimal Rp 10.000', 'error');
            return;
        }
        
        if (amount > 10000000) {
            showTopupToast('Jumlah top-up maksimal Rp 10.000.000', 'error');
            return;
        }
        
        submitBtn.disabled = true;
        const btnText = submitBtn.querySelector('.btn-text');
        const btnLoading = submitBtn.querySelector('.btn-loading');
        if (btnText) btnText.classList.add('hidden');
        if (btnLoading) btnLoading.classList.remove('hidden');
        
        AjaxUtils.post(API_BASE_URL + '/user/topup', { amount: amount }, {
            credentials: true
        })
        .then(function(response) {
            if (response.data.success) {
                closeTopupModal();
                // Update balance display
                const newBalance = response.data.data.new_balance;
                const balanceDisplay = document.getElementById('userBalance');
                if (balanceDisplay) {
                    balanceDisplay.textContent = formatCurrency(newBalance);
                }
                // Trigger custom event for other pages to listen
                window.dispatchEvent(new CustomEvent('balanceUpdated', { detail: { balance: newBalance } }));
                // Show success toast notification
                showTopupToast('Top-up berhasil! Saldo baru: ' + formatCurrency(newBalance));
            } else {
                showTopupToast(response.data.message || 'Top-up gagal', 'error');
            }
        })
        .catch(function(error) {
            showTopupToast(error.data?.message || 'Terjadi kesalahan', 'error');
        })
        .finally(function() {
            submitBtn.disabled = false;
            if (btnText) btnText.classList.remove('hidden');
            if (btnLoading) btnLoading.classList.add('hidden');
        });
    }

    function getFeatureFlags() {
        return AjaxUtils.get(API_BASE_URL + '/user/feature-flags', {
            credentials: true
        })
        .then(function(response) {
            console.log('[Feature Flags] Raw response:', response);
            if (response.data.success && response.data.data) {
                var rawFlags = response.data.data.flags;
                console.log('[Feature Flags] Raw flags:', rawFlags);
                var flags = {};
                for (var key in rawFlags) {
                    if (rawFlags.hasOwnProperty(key)) {
                        flags[key] = typeof rawFlags[key] === 'object' ? rawFlags[key].enabled : rawFlags[key];
                        console.log('[Feature Flags] ' + key + ':', rawFlags[key], '->', flags[key]);
                    }
                }
                console.log('[Feature Flags] Processed flags:', flags);
                return flags;
            }
            console.log('[Feature Flags] No data, returning defaults');
            return {
                checkout_enabled: true,
                chat_enabled: true,
                auction_enabled: true
            };
        })
        .catch(function(error) {
            console.error('[Feature Flags] Error:', error);
            return {
                checkout_enabled: true,
                chat_enabled: true,
                auction_enabled: true
            };
        });
    }

    function enforcePageAccess(featureFlags) {
        const pathname = window.location.pathname;

        console.log('[Page Access] Checking access for:', pathname, 'with flags:', featureFlags);

        if (!featureFlags.checkout_enabled && pathname === '/checkout') {
            console.log('[Page Access] Blocking checkout page access');
            window.location.href = '/feature-disabled?feature=checkout_enabled';
            return;
        }

        if (!featureFlags.auction_enabled && (pathname === '/auctions' || pathname.startsWith('/auction'))) {
            console.log('[Page Access] Blocking auction page access');
            window.location.href = '/feature-disabled?feature=auction_enabled';
            return;
        }

        if (!featureFlags.chat_enabled && pathname.startsWith('/chat')) {
            console.log('[Page Access] Blocking chat page access');
            window.location.href = '/feature-disabled?feature=chat_enabled';
            return;
        }
    }

    // Show toast notification for top-up success
    function showTopupToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast-notification-nav ${type}`;
        toast.textContent = message;

        document.body.appendChild(toast);

        setTimeout(function() {
            toast.classList.add('slide-out-to-top');
            setTimeout(function() {
                if (document.body.contains(toast)) {
                    document.body.removeChild(toast);
                }
            }, 300);
        }, 4000);
    }

    // Render Guest Navbar
    function renderGuestNavbar() {
        const template = document.getElementById('guestNavbarTemplate');
        if (!template) return;
        return template.content.cloneNode(true);
    }

    // Render Buyer Navbar
    function renderBuyerNavbar(user, cartCount, featureFlags) {
        const template = document.getElementById('buyerNavbarTemplate');
        if (!template) return;

        const clone = template.content.cloneNode(true);

        console.log('[Buyer Navbar] Feature flags received:', featureFlags);

        if (featureFlags && !featureFlags.auction_enabled) {
            console.log('[Buyer Navbar] Hiding auction link');
            const auctionLink = clone.querySelector('a[href="/auctions"]');
            if (auctionLink) {
                auctionLink.style.display = 'none';
                console.log('[Buyer Navbar] Auction link hidden successfully');
            } else {
                console.warn('[Buyer Navbar] Auction link not found in template');
            }
        }

        if (featureFlags && !featureFlags.chat_enabled) {
            console.log('[Buyer Navbar] Hiding chat link');
            const chatLink = clone.querySelector('a[href="/chat"]');
            if (chatLink) {
                chatLink.style.display = 'none';
                console.log('[Buyer Navbar] Chat link hidden successfully');
            } else {
                console.warn('[Buyer Navbar] Chat link not found in template');
            }
        }

        if (featureFlags && !featureFlags.checkout_enabled) {
            console.log('[Buyer Navbar] Hiding checkout link');
            const checkoutLink = clone.querySelector('a[href="/checkout"]');
            if (checkoutLink) checkoutLink.style.display = 'none';
            const mobileCheckoutLink = clone.querySelector('.buyer-mobile-nav-item[data-nav-target="checkout"]');
            if (mobileCheckoutLink) mobileCheckoutLink.style.display = 'none';
        }
        
        // Set cart badge
        const cartBadge = clone.getElementById('cartBadge');
        if (cartBadge) {
            cartBadge.textContent = cartCount;
            if (cartCount > 0) {
                cartBadge.classList.add('show');
            }
        }
        
        // Set balance
        const balanceDisplay = clone.querySelector('[data-balance]');
        if (balanceDisplay) {
            balanceDisplay.textContent = formatCurrency(user.balance || 0);
        }
        
        // Set user name
        const userName = clone.querySelector('[data-user-name]');
        if (userName) {
            userName.textContent = user.name;
        }
        
        // Setup event listeners
        setTimeout(function() {
            setupBuyerNavbarListeners();
        }, 0);
        
        return clone;
    }

    // Setup event listeners for buyer navbar
    function setupBuyerNavbarListeners() {
        // Topup modal trigger
        const balanceDisplay = document.querySelector('.balance-display[data-action="topup"]');
        if (balanceDisplay) {
            balanceDisplay.addEventListener('click', showTopupModal);
        }
        
        // User menu toggle
        const menuBtn = document.querySelector('[data-action="toggle-menu"]');
        if (menuBtn) {
            menuBtn.addEventListener('click', toggleUserMenu);
        }
        
        // Modal close buttons
        const closeButtons = document.querySelectorAll('[data-action="close-modal"]');
        closeButtons.forEach(function(btn) {
            btn.addEventListener('click', closeTopupModal);
        });
        
        // Topup submit
        const submitBtn = document.querySelector('[data-action="submit-topup"]');
        if (submitBtn) {
            submitBtn.addEventListener('click', handleTopup);
        }
        
        // Logout button in dropdown
        const logoutBtn = document.querySelector('.user-menu-dropdown [data-action="logout"]');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }

        const mobileCartBtn = document.querySelector('.buyer-mobile-fab[data-action="open-cart"]');
        if (mobileCartBtn) {
            mobileCartBtn.addEventListener('click', function() {
                window.location.href = '/cart';
            });
        }
    }

    function determineBuyerMobileNavTarget(pathname) {
        if (!pathname || pathname === '/') {
            return 'products';
        }

        if (pathname.startsWith('/cart')) {
            return 'cart';
        }

        if (pathname.startsWith('/checkout')) {
            return 'checkout';
        }

        if (pathname.startsWith('/order-history')) {
            return 'order-history';
        }

        if (pathname.startsWith('/profile')) {
            return 'profile';
        }

        if (pathname.startsWith('/products') || pathname.startsWith('/product-detail') || pathname.startsWith('/store-detail')) {
            return 'products';
        }

        return 'products';
    }

    function setActiveBuyerMobileNav() {
        const navItems = document.querySelectorAll('[data-nav-target]');
        if (!navItems.length) {
            return;
        }

        const activeTarget = determineBuyerMobileNavTarget(window.location.pathname);

        navItems.forEach(function(item) {
            const target = item.getAttribute('data-nav-target');
            if (!target) return;

            const isActive = target === activeTarget && activeTarget;

            if (isActive) {
                item.classList.add('active');
                if (item.tagName === 'A') {
                    item.setAttribute('aria-current', 'page');
                }
            } else {
                item.classList.remove('active');
                if (item.tagName === 'A') {
                    item.removeAttribute('aria-current');
                }
            }

            if (target === 'cart' && item.tagName === 'BUTTON') {
                item.setAttribute('aria-pressed', isActive ? 'true' : 'false');
            }
        });
    }

    function setupBuyerMobileLayout(cartCount) {
        updateCartBadge(cartCount);

        const mobileNav = document.querySelector('.buyer-mobile-bottom-nav');
        if (!mobileNav) {
            return;
        }

        if (document.body) {
            document.body.classList.add('with-mobile-nav');
        }

        setActiveBuyerMobileNav();
    }

    // Render Seller Navbar
    function renderSellerNavbar(user, featureFlags) {
        const template = document.getElementById('sellerNavbarTemplate');
        if (!template) return;

        const clone = template.content.cloneNode(true);

        console.log('[Seller Navbar] Feature flags received:', featureFlags);

        if (featureFlags && !featureFlags.auction_enabled) {
            console.log('[Seller Navbar] Hiding auction link');
            const auctionLink = clone.querySelector('a[href="/auctions"]');
            if (auctionLink) {
                auctionLink.style.display = 'none';
                console.log('[Seller Navbar] Auction link hidden successfully');
            } else {
                console.warn('[Seller Navbar] Auction link not found in template');
            }
        }

        if (featureFlags && !featureFlags.chat_enabled) {
            console.log('[Seller Navbar] Hiding chat link');
            const chatLink = clone.querySelector('a[href="/chat"]');
            if (chatLink) {
                chatLink.style.display = 'none';
                console.log('[Seller Navbar] Chat link hidden successfully');
            } else {
                console.warn('[Seller Navbar] Chat link not found in template');
            }
        }
        
        // Set balance
        // Set balance
        const balanceDisplay = clone.querySelector('[data-balance]');
        if (balanceDisplay) {
            balanceDisplay.textContent = formatCurrency(user.balance || 0);
        }
 
        const userName = clone.querySelector('[data-user-name]');
        if (userName) {
            userName.textContent = user.name || 'Seller';
        }
        
        setTimeout(function() {
            const menuBtn = document.querySelector('.seller-nav .user-menu-btn[data-action="toggle-menu"]');
            if (menuBtn) {
                menuBtn.addEventListener('click', toggleSellerMenu);
            }
            
            const notifBtn = document.querySelector('[data-action="open-notification-settings"]');
            if (notifBtn) {
                notifBtn.addEventListener('click', function() {
                    openSellerNotificationModal(user);
                });
            }
            
            const logoutBtn = document.querySelector('#sellerMenuDropdown [data-action="logout"]');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', logout);
            }
        }, 0);
        
        return clone;
    }
    
    function toggleSellerMenu() {
        const dropdown = document.getElementById('sellerMenuDropdown');
        if (dropdown) {
            dropdown.classList.toggle('show');
        }
    }
    
    function openSellerNotificationModal(user) {
        const dropdown = document.getElementById('sellerMenuDropdown');
        if (dropdown) {
            dropdown.classList.remove('show');
        }
        
        let modal = document.getElementById('notificationModal');
        if (!modal) {
            const template = document.getElementById('notificationSettingsModalTemplate');
            if (template) {
                const clone = template.content.cloneNode(true);
                document.body.appendChild(clone);
                modal = document.getElementById('notificationModal');
            }
        }
        
        if (modal) {
            // Load push notification preferences from Node.js backend
            AjaxUtils.get(API_BASE_URL + '/node/push/preferences', {
                credentials: true
            })
            .then(function(response) {
                if (response.data.success && response.data.data) {
                    const prefs = response.data.data;
                    document.getElementById('sellerNotifChat').checked = prefs.chat_enabled === true;
                    document.getElementById('sellerNotifAuction').checked = prefs.auction_enabled === true;
                    document.getElementById('sellerNotifOrder').checked = prefs.order_enabled === true;
                } else {
                    // Default to all enabled if no preferences found
                    document.getElementById('sellerNotifChat').checked = true;
                    document.getElementById('sellerNotifAuction').checked = true;
                    document.getElementById('sellerNotifOrder').checked = true;
                }
            })
            .catch(function() {
                document.getElementById('sellerNotifChat').checked = true;
                document.getElementById('sellerNotifAuction').checked = true;
                document.getElementById('sellerNotifOrder').checked = true;
            });
            
            modal.classList.remove('hidden');
            
            const closeButtons = modal.querySelectorAll('[data-action="close-notification-modal"]');
            closeButtons.forEach(function(btn) {
                btn.addEventListener('click', closeSellerNotificationModal);
            });
            
            const saveBtn = modal.querySelector('[data-action="save-seller-notifications"]');
            if (saveBtn) {
                saveBtn.addEventListener('click', saveSellerNotifications);
            }
        }
    }

    function closeSellerNotificationModal() {
        const modal = document.getElementById('notificationModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    function saveSellerNotifications() {
        const formData = {
            notif_chat: document.getElementById('sellerNotifChat').checked,
            notif_auction: document.getElementById('sellerNotifAuction').checked,
            notif_order: document.getElementById('sellerNotifOrder').checked
        };

        const saveBtn = document.getElementById('saveSellerNotificationBtn');
        const btnText = saveBtn.querySelector('.btn-text');
        const btnLoading = saveBtn.querySelector('.btn-loading');

        saveBtn.disabled = true;
        btnText.classList.add('hidden');
        btnLoading.classList.remove('hidden');

        // Save to Node.js backend
        AjaxUtils.put(API_BASE_URL + '/node/push/preferences', {
            chat_enabled: formData.notif_chat,
            auction_enabled: formData.notif_auction,
            order_enabled: formData.notif_order
        }, {
            credentials: true
        })
            .then(function(response) {
                if (response.data.success) {
                    showTopupToast('Pengaturan notifikasi berhasil disimpan', 'success');
                    closeSellerNotificationModal();
                } else {
                    showTopupToast(response.data.message || 'Gagal menyimpan pengaturan notifikasi', 'error');
                }
            })
            .catch(function(error) {
                showTopupToast('Gagal menyimpan pengaturan notifikasi', 'error');
            })
            .finally(function() {
                saveBtn.disabled = false;
                btnText.classList.remove('hidden');
                btnLoading.classList.add('hidden');
            });
    }

    // Toggle user menu
    function toggleUserMenu() {
        const dropdown = document.getElementById('userMenuDropdown');
        if (dropdown) {
            dropdown.classList.toggle('show');
        }
    }

    document.addEventListener('click', function(event) {
        const buyerUserMenu = document.querySelector('.buyer-mobile-bottom-nav') ? null : document.querySelector('.user-menu');
        const sellerUserMenu = document.querySelector('.seller-nav .user-menu');
        const buyerDropdown = document.getElementById('userMenuDropdown');
        const sellerDropdown = document.getElementById('sellerMenuDropdown');
        
        if (buyerDropdown && buyerUserMenu && !buyerUserMenu.contains(event.target)) {
            buyerDropdown.classList.remove('show');
        }
        
        if (sellerDropdown && sellerUserMenu && !sellerUserMenu.contains(event.target)) {
            sellerDropdown.classList.remove('show');
        }
    });

    // Logout function
    function logout() {
        AjaxUtils.post(API_BASE_URL + '/auth/logout', null, {
            credentials: true
        })
        .then(function() {
            window.location.href = '/login';
        })
        .catch(function() {
            window.location.href = '/login';
        });
    }

    // Initialize navbar
    function initNavbar() {
        checkAuth().then(function(user) {
            const navbarContainer = document.getElementById('navbarContainer');
            if (document.body) {
                document.body.classList.remove('with-mobile-nav');
            }
            if (!navbarContainer) return;

            // Clear existing content
            navbarContainer.innerHTML = '';

            if (user) {
                if (user.role === 'BUYER') {
                    Promise.all([getCartCount(), getFeatureFlags()]).then(function(results) {
                        const count = results[0];
                        const featureFlags = results[1];
                        const navbar = renderBuyerNavbar(user, count, featureFlags);
                        if (navbar) {
                            navbarContainer.appendChild(navbar);
                        }
                        setupBuyerMobileLayout(count);
                        enforcePageAccess(featureFlags);
                        // Initialize push notifications for logged-in users
                        initPushNotifications();
                    });
                } else if (user.role === 'SELLER') {
                    getFeatureFlags().then(function(featureFlags) {
                        const navbar = renderSellerNavbar(user, featureFlags);
                        if (navbar) {
                            navbarContainer.appendChild(navbar);
                        }
                        enforcePageAccess(featureFlags);
                        // Initialize push notifications for logged-in users
                        initPushNotifications();
                    });
                }
            } else {
                const navbar = renderGuestNavbar();
                if (navbar) {
                    navbarContainer.appendChild(navbar);
                }
            }
        }).catch(function() {
            const navbarContainer = document.getElementById('navbarContainer');
            if (document.body) {
                document.body.classList.remove('with-mobile-nav');
            }
            if (!navbarContainer) return;
            navbarContainer.innerHTML = renderGuestNavbar();
        });
    }

    window.addEventListener('popstate', setActiveBuyerMobileNav);

    // Initialize push notifications
    function initPushNotifications() {
        console.log('[Push] Starting push notification initialization');
        console.log('[Push] Browser support - serviceWorker:', 'serviceWorker' in navigator, 'PushManager:', 'PushManager' in window, 'Notification:', 'Notification' in window);
        console.log('[Push] Current permission:', Notification.permission);

        // Check if browser supports push notifications
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            console.log('[Push] Push notifications not supported');
            return;
        }

        // Check if notifications are already granted
        if (Notification.permission === 'granted') {
            console.log('[Push] Push notification permission already granted');
            registerServiceWorkerAndSubscribe();
        } else if (Notification.permission !== 'denied') {
            console.log('[Push] Requesting push notification permission');
            // Request permission
            Notification.requestPermission().then(function(permission) {
                console.log('[Push] Permission request result:', permission);
                if (permission === 'granted') {
                    registerServiceWorkerAndSubscribe();
                    console.log('[Push] Push notification permission granted');
                } else {
                    console.log('[Push] Push notification permission denied');
                }
            }).catch(function(error) {
                console.error('[Push] Error requesting permission:', error);
            });
        } else {
            console.log('[Push] Push notification permission previously denied');
        }
    }

    // Utility function to compare Uint8Arrays
    function arraysEqual(a, b) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) return false;
        }
        return true;
    }

    // Register service worker and subscribe to push notifications
    function registerServiceWorkerAndSubscribe() {
        navigator.serviceWorker.register('/sw.js')
            .then(function(registration) {
                console.log('[Push] Service worker registered:', registration);

                // Wait for service worker to be ready
                return navigator.serviceWorker.ready.then(function() {
                    console.log('[Push] Service worker ready');

                    // Get VAPID key first
                    return getVapidPublicKey().then(function(vapidKey) {
                        const applicationServerKey = urlBase64ToUint8Array(vapidKey);
                        console.log('[Push] Converted VAPID key to Uint8Array:', {
                            length: applicationServerKey.length,
                            type: applicationServerKey.constructor.name,
                            first10: Array.from(applicationServerKey).slice(0, 10).join(',')
                        });

                        // Check for existing subscription
                        return registration.pushManager.getSubscription().then(function(existingSubscription) {
                            if (existingSubscription) {
                                console.log('[Push] Found existing subscription:', {
                                    endpoint: existingSubscription.endpoint,
                                    hasApplicationServerKey: !!existingSubscription.options.applicationServerKey,
                                    applicationServerKeyLength: existingSubscription.options.applicationServerKey ? existingSubscription.options.applicationServerKey.length : 0
                                });
                                // Check if the existing subscription has the same key
                                let existingKey = existingSubscription.options.applicationServerKey;
                                if (existingKey instanceof ArrayBuffer) {
                                    existingKey = new Uint8Array(existingKey);
                                }
                                if (!existingKey || existingKey.length === 0) {
                                    console.log('[Push] Existing subscription has invalid applicationServerKey, unsubscribing');
                                    return existingSubscription.unsubscribe().then(function() {
                                        return registration.pushManager.subscribe({
                                            userVisibleOnly: true,
                                            applicationServerKey: applicationServerKey
                                        });
                                    });
                                }
                                const newKey = applicationServerKey;
                                console.log('[Push] Comparing keys - existing length:', existingKey.length, 'new length:', newKey.length);
                                console.log('[Push] Existing key first 10 bytes:', Array.from(existingKey).slice(0, 10).join(','));
                                console.log('[Push] New key first 10 bytes:', Array.from(newKey).slice(0, 10).join(','));
                                if (!arraysEqual(existingKey, newKey)) {
                                    console.log('[Push] Keys are different, unsubscribing existing subscription');
                                    console.log('[Push] Existing key bytes:', Array.from(existingSubscription.options.applicationServerKey || []).join(','));
                                    console.log('[Push] New key bytes:', Array.from(applicationServerKey).join(','));
                                    return existingSubscription.unsubscribe().then(function() {
                                        // Now subscribe with new key
                                        return registration.pushManager.subscribe({
                                            userVisibleOnly: true,
                                            applicationServerKey: applicationServerKey
                                        });
                                    });
                                } else {
                                    console.log('[Push] Existing subscription has matching key, reusing it');
                                    return existingSubscription;
                                }
                            } else {
                                // No existing subscription, create new one
                                return registration.pushManager.subscribe({
                                    userVisibleOnly: true,
                                    applicationServerKey: applicationServerKey
                                });
                            }
                        });
                    });
                });
            })
            .then(function(subscription) {
                console.log('[Push] Push subscription successful:', subscription);
                console.log('[Push] New subscription key details:', {
                    hasKey: !!subscription.options.applicationServerKey,
                    keyLength: subscription.options.applicationServerKey ? subscription.options.applicationServerKey.length : 'undefined',
                    keyType: subscription.options.applicationServerKey ? subscription.options.applicationServerKey.constructor.name : 'undefined'
                });

                // Send subscription to server
                return sendSubscriptionToServer(subscription);
            })
            .catch(function(error) {
                console.error('[Push] Error during push setup:', error);
            });
    }

    // Get VAPID public key from server
    function getVapidPublicKey() {
        return new Promise(function(resolve, reject) {
            const nodeBackendUrl = API_BASE_URL + '/node';
            
            AjaxUtils.get(nodeBackendUrl + '/push/vapid-public-key', {
                credentials: true
            })
            .then(function(response) {
                if (response.data.success && response.data.data && response.data.data.publicKey) {
                    console.log('[Push] Fetched VAPID key:', response.data.data.publicKey.substring(0, 20) + '...');
                    resolve(response.data.data.publicKey);
                } else {
                    reject(new Error('Invalid VAPID key response'));
                }
            })
            .catch(function(error) {
                console.error('[Push] Error fetching VAPID key:', error);
                reject(error);
            });
        });
    }

    // Send subscription to server
    function sendSubscriptionToServer(subscription) {
        const nodeBackendUrl = API_BASE_URL + '/node';

        return AjaxUtils.post(nodeBackendUrl + '/push/subscribe', {
            subscription: subscription
        }, {
            credentials: true
        })
        .then(function(response) {
            if (response.data.success) {
                console.log('[Push] Subscription sent to server successfully');
            } else {
                console.error('[Push] Failed to send subscription to server:', response.data.message);
            }
        })
        .catch(function(error) {
            console.error('[Push] Error sending subscription to server:', error);
        });
    }

    // Utility function to convert VAPID key
    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/-/g, '+')
            .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    // Export functions to window
    window.navbar = {
        init: initNavbar,
        updateCartBadge: updateCartBadge,
        showTopupModal: showTopupModal,
        closeTopupModal: closeTopupModal,
        handleTopup: handleTopup,
        handleQuickAmount: handleQuickAmount,
        toggleUserMenu: toggleUserMenu,
        logout: logout
    };

    // Wait for templates to be loaded before initializing
    var templatesLoaded = false;
    var domReady = document.readyState !== 'loading';
    
    function tryInitialize() {
        if (templatesLoaded && domReady) {
            initNavbar();
            // Setup quick amounts event listener
            document.addEventListener('click', function(e) {
                if (e.target.classList.contains('quick-amount-btn')) {
                    handleQuickAmount(e);
                }
            });
        }
    }
    
    window.addEventListener('navbarTemplatesLoaded', function() {
        templatesLoaded = true;
        tryInitialize();
    });
    
    if (!domReady) {
        document.addEventListener('DOMContentLoaded', function() {
            domReady = true;
            tryInitialize();
        });
    } else {
        tryInitialize();
    }
})();
