(function() {
    'use strict';

    const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');
    const state = {
        store: null,
        quillEditor: null
    };

    const elements = {};

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        cacheElements();
        initQuillEditor();
        bindEvents();
        initializeUser();
    }

    function initQuillEditor() {
        if (typeof Quill !== 'undefined') {
            const editorElement = document.getElementById('storeDescriptionEditor');
            if (editorElement) {
                state.quillEditor = new Quill(editorElement, {
                    theme: 'snow',
                    modules: {
                        toolbar: [
                            ['bold', 'italic', 'underline'],
                            [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                            ['link'],
                            ['clean']
                        ]
                    },
                    placeholder: 'Masukkan deskripsi toko...'
                });
            }
        }
    }

    function cacheElements() {
        elements.loading = document.getElementById('dashboardLoading');
        elements.content = document.getElementById('dashboardContent');
        elements.logout = document.getElementById('logoutButton');
        elements.navBalance = document.getElementById('storeBalance');
        elements.storeName = document.getElementById('storeName');
        elements.storeDescription = document.getElementById('storeDescription');
        elements.storeBalanceCard = document.getElementById('storeBalanceCard');
        elements.storeSince = document.getElementById('storeSince');
        elements.storeLogoImage = document.getElementById('storeLogoImage');
        elements.storeLogoInitial = document.getElementById('storeLogoInitial');
        elements.toggleEdit = document.getElementById('toggleEditStore');
        elements.storeForm = document.getElementById('storeEditForm');
        elements.storeAlert = document.getElementById('storeAlert');
        elements.storeNameInput = document.getElementById('storeNameInput');
        elements.storeDescriptionInput = document.getElementById('storeDescriptionInput');
        elements.storeLogoInput = document.getElementById('storeLogoInput');
        elements.storeLogoPreview = document.getElementById('storeLogoPreview');
        elements.cancelEdit = document.getElementById('cancelEditStore');
        elements.saveStore = document.getElementById('saveStoreButton');
        elements.statTotalProducts = document.getElementById('statTotalProducts');
        elements.statPendingOrders = document.getElementById('statPendingOrders');
        elements.statLowStock = document.getElementById('statLowStock');
        elements.statRevenue = document.getElementById('statRevenue');
        elements.lowStockList = document.getElementById('lowStockList');
        elements.manageProducts = document.getElementById('manageProductsButton');
        elements.viewOrders = document.getElementById('viewOrdersButton');
        elements.addProduct = document.getElementById('addProductButton');
    }

    function bindEvents() {
        if (elements.logout) {
            elements.logout.addEventListener('click', function() {
                logout();
            });
        }

        if (elements.toggleEdit) {
            elements.toggleEdit.addEventListener('click', function() {
                toggleEditMode(true);
            });
        }

        if (elements.cancelEdit) {
            elements.cancelEdit.addEventListener('click', function() {
                resetForm();
                toggleEditMode(false);
            });
        }

        if (elements.storeLogoInput) {
            elements.storeLogoInput.addEventListener('change', handleLogoPreview);
        }

        if (elements.storeForm) {
            elements.storeForm.addEventListener('submit', submitStoreForm);
        }

        if (elements.manageProducts) {
            elements.manageProducts.addEventListener('click', function() {
                window.location.href = '/seller-products';
            });
        }

        if (elements.viewOrders) {
            elements.viewOrders.addEventListener('click', function() {
                window.location.href = '/seller-orders';
            });
        }

        if (elements.addProduct) {
            elements.addProduct.addEventListener('click', function() {
                window.location.href = '/seller-add-product';
            });
        }
    }

    function initializeUser() {
        setLoading(true);
        checkAuth().then(function(user) {
            if (!user) {
                window.location.href = '/login';
                return;
            }
            if (user.role !== 'SELLER') {
                window.location.href = '/';
                return;
            }
            fetchDashboard();
        }).catch(function() {
            window.location.href = '/login';
        });
    }

    function fetchDashboard() {
        setLoading(true);
        AjaxUtils.get(API_BASE_URL + '/seller/dashboard', {
            credentials: true
        }).then(function(response) {
            if (response.data && response.data.success) {
                state.store = response.data.data.store;
                renderDashboard(response.data.data);
                toggleEditMode(false);
                setLoading(false);
            } else {
                showError('Gagal memuat dashboard');
                setLoading(false);
            }
        }).catch(function(error) {
            showError(getErrorMessage(error));
            setLoading(false);
        });
    }

    function renderDashboard(data) {
        if (!data || !state.store) {
            return;
        }

        if (elements.storeName) {
            elements.storeName.textContent = state.store.store_name;
        }

        if (elements.storeDescription) {
            elements.storeDescription.innerHTML = state.store.store_description || '<span style="color:#9a9a9a">Belum ada deskripsi toko</span>';
        }

        if (elements.navBalance) {
            elements.navBalance.textContent = 'Balance: ' + formatCurrency(state.store.balance || 0);
        }

        if (elements.storeBalanceCard) {
            elements.storeBalanceCard.textContent = 'Saldo Toko: ' + formatCurrency(state.store.balance || 0);
        }

        if (elements.storeSince) {
            elements.storeSince.textContent = 'Bergabung: ' + formatDate(state.store.created_at);
        }

        if (state.store.store_logo_path) {
            elements.storeLogoImage.src = backendBaseUrl + state.store.store_logo_path;
            elements.storeLogoImage.classList.remove('seller-hidden');
            elements.storeLogoInitial.classList.add('seller-hidden');
        } else {
            elements.storeLogoImage.classList.add('seller-hidden');
            elements.storeLogoInitial.classList.remove('seller-hidden');
            elements.storeLogoInitial.textContent = (state.store.store_name || 'NT')[0].toUpperCase();
        }

        if (elements.statTotalProducts) {
            elements.statTotalProducts.textContent = data.stats.total_products;
        }

        if (elements.statPendingOrders) {
            elements.statPendingOrders.textContent = data.stats.pending_orders;
        }

        if (elements.statLowStock) {
            elements.statLowStock.textContent = data.stats.low_stock_products;
        }

        if (elements.statRevenue) {
            elements.statRevenue.textContent = formatCurrency(data.stats.total_revenue || 0);
        }

        renderLowStock(data.low_stock_list || []);
        resetForm();
    }

    function renderLowStock(items) {
        if (!elements.lowStockList) {
            return;
        }

        elements.lowStockList.innerHTML = '';

        if (!items.length) {
            const emptyDiv = document.createElement('div');
            emptyDiv.className = 'empty-low-stock';
            emptyDiv.textContent = 'Semua stok berada di level aman';
            elements.lowStockList.appendChild(emptyDiv);
            return;
        }

        items.forEach(function(item) {
            const row = document.createElement('div');
            row.className = 'low-stock-item';

            const name = document.createElement('span');
            name.className = 'low-stock-name';
            name.textContent = item.product_name;

            const value = document.createElement('span');
            value.className = 'low-stock-value';
            value.textContent = item.stock + ' unit';

            row.appendChild(name);
            row.appendChild(value);
            elements.lowStockList.appendChild(row);
        });
    }

    function toggleEditMode(active) {
        if (!elements.storeForm) {
            return;
        }

        if (active) {
            elements.storeForm.classList.remove('seller-hidden');
            if (elements.toggleEdit) {
                elements.toggleEdit.classList.add('seller-hidden');
            }
        } else {
            elements.storeForm.classList.add('seller-hidden');
            if (elements.toggleEdit) {
                elements.toggleEdit.classList.remove('seller-hidden');
            }
            clearAlert();
        }
    }

    function resetForm() {
        if (!state.store) {
            return;
        }

        if (elements.storeNameInput) {
            elements.storeNameInput.value = state.store.store_name || '';
        }

        if (state.quillEditor) {
            const htmlContent = state.store.store_description || '';
            state.quillEditor.root.innerHTML = htmlContent;
        }

        if (elements.storeLogoPreview) {
            if (state.store.store_logo_path) {
                elements.storeLogoPreview.src = backendBaseUrl + state.store.store_logo_path;
            } else {
                elements.storeLogoPreview.src = '';
            }
        }

        if (elements.storeLogoInput) {
            elements.storeLogoInput.value = '';
        }
    }

    function handleLogoPreview(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) {
            if (elements.storeLogoPreview && state.store && state.store.store_logo_path) {
                elements.storeLogoPreview.src = backendBaseUrl + state.store.store_logo_path;
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            if (elements.storeLogoPreview) {
                elements.storeLogoPreview.src = e.target.result;
            }
        };
        reader.readAsDataURL(file);
    }

    function submitStoreForm(event) {
        event.preventDefault();
        if (!elements.storeForm) {
            return;
        }

        if (state.quillEditor && elements.storeDescriptionInput) {
            const htmlContent = state.quillEditor.root.innerHTML;
            elements.storeDescriptionInput.value = htmlContent;
        }

        setButtonLoading(true);

        const formData = new FormData(elements.storeForm);

        AjaxUtils.post(API_BASE_URL + '/seller/store', formData, {
            credentials: true
        }).then(function(response) {
            if (response.data && response.data.success) {
                state.store = response.data.data.store;
                renderDashboard({
                    stats: {
                        total_products: elements.statTotalProducts ? parseInt(elements.statTotalProducts.textContent, 10) || 0 : 0,
                        pending_orders: elements.statPendingOrders ? parseInt(elements.statPendingOrders.textContent, 10) || 0 : 0,
                        low_stock_products: elements.statLowStock ? parseInt(elements.statLowStock.textContent, 10) || 0 : 0,
                        total_revenue: state.store ? state.store.total_revenue : 0
                    },
                    low_stock_list: []
                });
                toggleEditMode(false);
                showSuccess('Profil toko berhasil diperbarui');
            } else {
                showError('Gagal menyimpan perubahan');
            }
            setButtonLoading(false);
            fetchDashboard();
        }).catch(function(error) {
            console.error('Store update error:', error);
            showError(getErrorMessage(error));
            setButtonLoading(false);
        });
    }

    function setLoading(isLoading) {
        if (elements.loading) {
            elements.loading.classList.toggle('seller-hidden', !isLoading);
        }
        if (elements.content) {
            elements.content.classList.toggle('seller-hidden', isLoading);
        }
    }

    function setButtonLoading(isLoading) {
        if (!elements.saveStore) {
            return;
        }
        if (isLoading) {
            elements.saveStore.disabled = true;
            elements.saveStore.dataset.original = elements.saveStore.textContent;
            elements.saveStore.textContent = 'Menyimpan...';
        } else {
            elements.saveStore.disabled = false;
            if (elements.saveStore.dataset.original) {
                elements.saveStore.textContent = elements.saveStore.dataset.original;
            }
        }
    }

    function showSuccess(message) {
        showAlert(message, true);
    }

    function showError(message) {
        showAlert(message, false);
    }

    function showAlert(message, isSuccess) {
        if (!elements.storeAlert) {
            return;
        }
        elements.storeAlert.textContent = message;
        elements.storeAlert.classList.remove('seller-hidden');
        elements.storeAlert.classList.toggle('seller-alert-success', isSuccess);
        elements.storeAlert.classList.toggle('seller-alert-error', !isSuccess);
    }

    function clearAlert() {
        if (!elements.storeAlert) {
            return;
        }
        elements.storeAlert.classList.add('seller-hidden');
        elements.storeAlert.textContent = '';
        elements.storeAlert.classList.remove('seller-alert-success', 'seller-alert-error');
    }

    function getErrorMessage(error) {
        if (!error) {
            return 'Terjadi kesalahan tak terduga';
        }
        if (typeof error === 'string') {
            return error;
        }
        if (error.data && error.data.data && error.data.data.errors) {
            const errors = error.data.data.errors;
            const firstKey = Object.keys(errors)[0];
            if (firstKey && errors[firstKey]) {
                return errors[firstKey];
            }
        }
        if (error.data && error.data.message) {
            return error.data.message;
        }
        if (error.message) {
            return error.message;
        }
        return 'Terjadi kesalahan tak terduga';
    }

    function formatCurrency(value) {
        try {
            return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value || 0);
        } catch (e) {
            return 'Rp' + (value || 0);
        }
    }

    function formatDate(value) {
        if (!value) {
            return '-';
        }
        try {
            const date = new Date(value);
            return date.toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            });
        } catch (e) {
            return value;
        }
    }
})();
