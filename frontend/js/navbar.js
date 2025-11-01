// navbar.js - Universal navigation bar system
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
        return `
            <header class="site-header">
                <div class="container">
                    <div class="header-content">
                        <div class="brand-logo">
                            <a href="/products" aria-label="Nimonspedia Home">
                                <h1>Nimonspedia</h1>
                            </a>
                        </div>
                        
                        <div class="header-actions">
                            <a href="/login" class="btn-secondary">Login</a>
                            <a href="/register" class="btn-primary">Daftar</a>
                        </div>
                    </div>
                </div>
            </header>
        `;
    }

    // Render Buyer Navbar
    function renderBuyerNavbar(user, cartCount) {
        const path = window.location.pathname || '';
        const isProducts = path === '/' || path.startsWith('/products');
        const isCart = path.startsWith('/cart');
        const isOrders = path.startsWith('/order');
        const isProfile = path.startsWith('/profile');
        const cartBadgeClass = cartCount > 0 ? 'show' : '';
        const cartBadgeText = cartCount > 99 ? '99+' : String(cartCount);
        const productsAria = isProducts ? 'aria-current="page"' : '';
        const cartAria = isCart ? 'aria-current="page"' : '';
        const ordersAria = isOrders ? 'aria-current="page"' : '';
        const profileAria = isProfile ? 'aria-current="page"' : '';

        return `
            <header class="site-header">
                <div class="container">
                    <div class="header-content">
                        <div class="brand-logo">
                            <a href="/products" aria-label="Nimonspedia Home">
                                <h1>Nimonspedia</h1>
                            </a>
                        </div>
                        
                        <div class="header-actions">
                            <a href="/cart" class="cart-link" aria-label="Keranjang Belanja">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                    <path d="M3 3H5L5.4 5M7 13H17L21 5H5.4M7 13L5.4 5M7 13L4.7 15.3C4.3 15.7 4.6 16.4 5.2 16.4H17M17 13V16.4M9 19C9 19.6 8.6 20 8 20C7.4 20 7 19.6 7 19C7 18.4 7.4 18 8 18C8.6 18 9 18.4 9 19ZM17 19C17 19.6 16.6 20 16 20C15.4 20 15 19.6 15 19C15 18.4 15.4 18 16 18C16.6 18 17 18.4 17 19Z" stroke="currentColor" stroke-width="2"/>
                                </svg>
                                <span id="cartBadge" class="cart-badge ${cartBadgeClass}">${cartBadgeText}</span>
                            </a>
                            
                            <div class="balance-display" onclick="window.navbar.showTopupModal()">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.39-2.1 1.39-1.6 0-2.23-.72-2.32-1.64H8.04c.1 1.7 1.36 2.66 2.86 2.97V19h2.34v-1.67c1.52-.29 2.72-1.16 2.73-2.77-.01-2.2-1.9-2.96-3.66-3.42z" fill="currentColor"/>
                                </svg>
                                <span id="userBalance">${formatCurrency(user.balance || 0)}</span>
                            </div>
                            
                            <div class="user-menu">
                                <button class="user-menu-btn" onclick="window.navbar.toggleUserMenu()">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="currentColor"/>
                                    </svg>
                                    <span>${user.name}</span>
                                    <svg class="dropdown-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
                                        <path d="M7 10l5 5 5-5z" fill="currentColor"/>
                                    </svg>
                                </button>
                                <div class="user-menu-dropdown" id="userMenuDropdown">
                                    <a href="/profile">Profil Saya</a>
                                    <a href="/order-history">Riwayat Pesanan</a>
                                    <button onclick="window.navbar.logout()">Logout</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <nav class="buyer-mobile-bottom-nav" aria-label="Navigasi utama mobile">
                <div class="buyer-mobile-nav-items">
                    <a href="/products" class="buyer-mobile-nav-item ${isProducts ? 'active' : ''}" ${productsAria}>
                        <svg class="buyer-mobile-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M9 22V12h6v10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <span class="buyer-mobile-nav-label">Beranda</span>
                    </a>
                    <a href="/cart" class="buyer-mobile-nav-item ${isCart ? 'active' : ''}" ${cartAria}>
                        <span class="buyer-mobile-icon-wrapper">
                            <svg class="buyer-mobile-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
                                <path d="M3 3H5L5.4 5M7 13H17L21 5H5.4M7 13L5.4 5M7 13L4.7 15.3C4.3 15.7 4.6 16.4 5.2 16.4H17M17 13V16.4M9 19C9 19.6 8.6 20 8 20C7.4 20 7 19.6 7 19C7 18.4 7.4 18 8 18C8.6 18 9 18.4 9 19ZM17 19C17 19.6 16.6 20 16 20C15.4 20 15 19.6 15 19C15 18.4 15.4 18 16 18C16.6 18 17 18.4 17 19Z" stroke="currentColor" stroke-width="2"/>
                            </svg>
                            <span id="cartBadgeMobile" class="buyer-mobile-badge ${cartBadgeClass}">${cartBadgeText}</span>
                        </span>
                        <span class="buyer-mobile-nav-label">Keranjang</span>
                    </a>
                    <button type="button" class="buyer-mobile-fab" onclick="window.navbar.showTopupModal()" aria-label="Top-up saldo">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <a href="/order-history" class="buyer-mobile-nav-item ${isOrders ? 'active' : ''}" ${ordersAria}>
                        <svg class="buyer-mobile-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M9 11l3 3L22 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <span class="buyer-mobile-nav-label">Pesanan</span>
                    </a>
                    <a href="/profile" class="buyer-mobile-nav-item ${isProfile ? 'active' : ''}" ${profileAria}>
                        <svg class="buyer-mobile-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M4 20v-1a7 7 0 017-7h2a7 7 0 017 7v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <span class="buyer-mobile-nav-label">Akun</span>
                    </a>
                </div>
            </nav>
            
            <!-- Top-up Modal -->
            <div id="topupModal" class="modal hidden">
                <div class="modal-backdrop"></div>
                <div class="modal-content">
                    <div class="modal-header">
                        <h2>Top-up Saldo</h2>
                        <button class="modal-close" onclick="window.navbar.closeTopupModal()">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="topupAmount">Jumlah Top-up</label>
                            <input type="number" id="topupAmount" class="form-input" placeholder="Minimal Rp 10.000" min="10000" max="10000000" step="10000">
                        </div>
                        <div class="quick-amounts">
                            <button class="quick-amount-btn" data-amount="50000">Rp 50.000</button>
                            <button class="quick-amount-btn" data-amount="100000">Rp 100.000</button>
                            <button class="quick-amount-btn" data-amount="200000">Rp 200.000</button>
                            <button class="quick-amount-btn" data-amount="500000">Rp 500.000</button>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-secondary" onclick="window.navbar.closeTopupModal()">Batal</button>
                        <button id="topupSubmitBtn" class="btn-primary" onclick="window.navbar.handleTopup()">
                            <span class="btn-text">Top-up</span>
                            <span class="btn-loading hidden">
                                <div class="loading-spinner"></div>
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    function setupBuyerMobileLayout(cartCount) {
        if (document.body) {
            document.body.classList.add('with-mobile-nav');
        }
        updateCartBadge(cartCount);
    }

    // Render Seller Navbar
    function renderSellerNavbar(user) {
        return `
            <header class="site-header seller-nav">
                <div class="container">
                    <div class="header-content">
                        <div class="brand-logo">
                            <a href="/seller-dashboard" aria-label="Nimonspedia Dashboard">
                                <h1>Nimonspedia</h1>
                            </a>
                        </div>

                        <nav class="nav-menu">
                            <a href="/seller-dashboard" class="nav-link">Dashboard</a>
                            <a href="/seller-products" class="nav-link">Produk</a>
                            <a href="/seller-orders" class="nav-link">Orders</a>
                        </nav>
                        
                        <div class="header-actions">
                            <div class="balance-display readonly">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.39-2.1 1.39-1.6 0-2.23-.72-2.32-1.64H8.04c.1 1.7 1.36 2.66 2.86 2.97V19h2.34v-1.67c1.52-.29 2.72-1.16 2.73-2.77-.01-2.2-1.9-2.96-3.66-3.42z" fill="currentColor"/>
                                </svg>
                                <span>${formatCurrency(user.balance || 0)}</span>
                            </div>
                            
                            <button class="btn-logout" onclick="window.navbar.logout()">Logout</button>
                        </div>
                    </div>
                </div>
            </header>
        `;
    }

    // Toggle user menu
    function toggleUserMenu() {
        const dropdown = document.getElementById('userMenuDropdown');
        if (dropdown) {
            dropdown.classList.toggle('show');
        }
    }

    // Close user menu when clicking outside
    document.addEventListener('click', function(event) {
        const userMenu = document.querySelector('.user-menu');
        const dropdown = document.getElementById('userMenuDropdown');
        
        if (dropdown && userMenu && !userMenu.contains(event.target)) {
            dropdown.classList.remove('show');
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

            if (user) {
                if (user.role === 'BUYER') {
                    getCartCount().then(function(count) {
                        navbarContainer.innerHTML = renderBuyerNavbar(user, count);
                        setupBuyerMobileLayout(count);
                    });
                } else if (user.role === 'SELLER') {
                    navbarContainer.innerHTML = renderSellerNavbar(user);
                }
            } else {
                navbarContainer.innerHTML = renderGuestNavbar();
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

    // Auto-initialize if DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            initNavbar();
            // Setup quick amounts event listener
            document.addEventListener('click', function(e) {
                if (e.target.classList.contains('quick-amount-btn')) {
                    handleQuickAmount(e);
                }
            });
        });
    } else {
        initNavbar();
        // Setup quick amounts event listener
        document.addEventListener('click', function(e) {
            if (e.target.classList.contains('quick-amount-btn')) {
                handleQuickAmount(e);
            }
        });
    }
})();
