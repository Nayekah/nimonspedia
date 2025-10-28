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
        const cartBadge = document.getElementById('cartBadge');
        if (cartBadge) {
            cartBadge.textContent = count;
            if (count > 0) {
                cartBadge.style.display = 'flex';
            } else {
                cartBadge.style.display = 'none';
            }
        }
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
        toast.className = `toast-notification ${type}`;
        toast.style.cssText = `
            position: fixed;
            top: 2rem;
            right: 2rem;
            background: ${type === 'error' ? '#EF4444' : '#03AC0E'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
            z-index: 2000;
            animation: slideInFromTop 0.3s ease;
        `;
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(function() {
            toast.style.animation = 'slideOutToTop 0.3s ease';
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
                                <span id="cartBadge" class="cart-badge" style="display: ${cartCount > 0 ? 'flex' : 'none'}">${cartCount}</span>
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

    // Render Seller Navbar
    function renderSellerNavbar(user) {
        return `
            <header class="site-header seller-nav">
                <div class="container">
                    <div class="header-content">
                        <div class="brand-logo">
                            <a href="/" aria-label="Nimonspedia Dashboard">
                                <h1>Nimonspedia</h1>
                            </a>
                        </div>
                        
                        <nav class="nav-menu">
                            <a href="/" class="nav-link">Dashboard</a>
                            <a href="/products" class="nav-link">Produk</a>
                            <a href="/orders" class="nav-link">Orders</a>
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
            if (!navbarContainer) return;

            if (user) {
                if (user.role === 'BUYER') {
                    getCartCount().then(function(count) {
                        navbarContainer.innerHTML = renderBuyerNavbar(user, count);
                    });
                } else if (user.role === 'SELLER') {
                    navbarContainer.innerHTML = renderSellerNavbar(user);
                }
            } else {
                navbarContainer.innerHTML = renderGuestNavbar();
            }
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
