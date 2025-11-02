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
        const template = document.getElementById('guestNavbarTemplate');
        if (!template) return;
        return template.content.cloneNode(true);
    }

    // Render Buyer Navbar
    function renderBuyerNavbar(user, cartCount) {
        const template = document.getElementById('buyerNavbarTemplate');
        if (!template) return;
        
        const clone = template.content.cloneNode(true);
        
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
    }

    function setupBuyerMobileLayout(cartCount) {
        if (document.body) {
            document.body.classList.add('with-mobile-nav');
        }
        updateCartBadge(cartCount);
    }

    // Render Seller Navbar
    function renderSellerNavbar(user) {
        const template = document.getElementById('sellerNavbarTemplate');
        if (!template) return;
        
        const clone = template.content.cloneNode(true);
        
        // Set balance
        const balanceDisplay = clone.querySelector('[data-balance]');
        if (balanceDisplay) {
            balanceDisplay.textContent = formatCurrency(user.balance || 0);
        }
        
        setTimeout(function() {
            const logoutBtn = document.querySelector('.btn-logout[data-action="logout"]');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', logout);
            }
        }, 0);
        
        return clone;
    }

    // Toggle user menu
    function toggleUserMenu() {
        const dropdown = document.getElementById('userMenuDropdown');
        if (dropdown) {
            dropdown.classList.toggle('show');
        }
    }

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

            // Clear existing content
            navbarContainer.innerHTML = '';

            if (user) {
                if (user.role === 'BUYER') {
                    getCartCount().then(function(count) {
                        const navbar = renderBuyerNavbar(user, count);
                        if (navbar) {
                            navbarContainer.appendChild(navbar);
                        }
                    });
                } else if (user.role === 'SELLER') {
                    const navbar = renderSellerNavbar(user);
                    if (navbar) {
                        navbarContainer.appendChild(navbar);
                    }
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
