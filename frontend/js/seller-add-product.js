(function() {
    'use strict';

    const MAX_NAME_LENGTH = 200;
    const MAX_DESCRIPTION_LENGTH = 1000;
    const MAX_INT_VALUE = 2147483647;
    const numberFormatter = typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function'
        ? new Intl.NumberFormat('id-ID')
        : null;
    const MAX_INT_DISPLAY = numberFormatter ? numberFormatter.format(MAX_INT_VALUE) : MAX_INT_VALUE.toString();

    let quill;
    const elements = {};
    const state = {
        isLoading: false
    };

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        cacheElements();
        initQuill();
        bindEvents();
        initializeUser();
        loadCategories();
    }

    function cacheElements() {
        elements.form = document.getElementById('addProductForm');
        elements.saveButton = document.getElementById('saveButton');
        elements.cancelButton = document.getElementById('cancelButton');
        elements.logoutButton = document.getElementById('logoutButton');
        elements.navBalance = document.getElementById('storeBalance');
        elements.categorySelect = document.getElementById('category_id');
        elements.imageInput = document.getElementById('product_image');
        elements.imagePreview = document.getElementById('imagePreview');
        elements.imagePreviewContainer = document.getElementById('imagePreviewContainer');
        elements.imageUploadBox = document.getElementById('imageUploadBox');
        elements.changeImageButton = document.getElementById('changeImageButton');
        elements.descriptionHiddenInput = document.getElementById('description');
        elements.formAlert = document.getElementById('formAlert');
        elements.toast = document.getElementById('toastNotification');
        
        // Input fields
        elements.inputs = {
            product_name: document.getElementById('product_name'),
            category_id: document.getElementById('category_id'),
            price: document.getElementById('price'),
            stock: document.getElementById('stock'),
            product_image: document.getElementById('product_image'),
            description: document.getElementById('descriptionEditor')
        };
    }

    function initQuill() {
        if (typeof Quill !== 'undefined') {
            quill = new Quill('#descriptionEditor', {
                theme: 'snow',
                modules: {
                    toolbar: [
                        ['bold', 'italic', 'underline'],
                        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                        ['link'],
                        ['clean']
                    ]
                },
                placeholder: 'Masukkan deskripsi lengkap produk...'
            });
        }
    }

    function bindEvents() {
        elements.form.addEventListener('submit', handleSubmit);
        elements.logoutButton.addEventListener('click', () => logout());
        elements.cancelButton.addEventListener('click', () => window.location.href = '/seller-products');
        
        elements.imageInput.addEventListener('change', handleImagePreview);
        elements.changeImageButton.addEventListener('click', () => elements.imageInput.click());
        elements.imageUploadBox.addEventListener('click', (e) => {
            if (e.target !== elements.imageInput) {
                elements.imageInput.click();
            }
        });
    }

    function initializeUser() {
        checkAuth().then(user => {
            if (!user) {
                window.location.href = '/login';
                return;
            }
            if (user.role !== 'SELLER') {
                // Redirect buyers to products page
                window.location.href = '/products';
                return;
            }
            fetchStoreBalance();
        }).catch(() => {
            window.location.href = '/login';
        });
    }

    function fetchStoreBalance() {
        AjaxUtils.get(API_BASE_URL + '/seller/dashboard', { credentials: true })
            .then(response => {
                if (response.data.success) {
                    const balance = response.data.data.store.balance || 0;
                    elements.navBalance.textContent = 'Balance: ' + formatCurrency(balance);
                }
            })
            .catch(console.error);
    }

    function loadCategories() {
        AjaxUtils.get(API_BASE_URL + '/seller/categories', { credentials: true })
            .then(response => {
                if (response.data.success) {
                    const categories = response.data.data.categories;
                    elements.categorySelect.innerHTML = '<option value="">Pilih Kategori</option>';
                    categories.forEach(cat => {
                        const option = document.createElement('option');
                        option.value = cat.category_id;
                        option.textContent = cat.name;
                        elements.categorySelect.appendChild(option);
                    });
                }
            })
            .catch(error => {
                elements.categorySelect.innerHTML = '<option value="">Gagal memuat kategori</option>';
                showFormAlert(getErrorMessage(error), 'error');
            });
    }

    function handleImagePreview(event) {
        const file = event.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) { // > 2MB
                showFieldError('product_image', 'Ukuran file tidak boleh lebih dari 2MB.');
                event.target.value = ''; // Reset input
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (e) => {
                elements.imagePreview.src = e.target.result;
                elements.imagePreviewContainer.classList.remove('seller-hidden');
                elements.imageUploadBox.classList.add('seller-hidden');
                clearFieldError('product_image');
            };
            reader.readAsDataURL(file);
        }
    }

    function validateForm() {
        clearAllErrors();
        let isValid = true;
        const nameValue = elements.inputs.product_name.value.trim();
        const priceRaw = elements.inputs.price.value.trim();
        const stockRaw = elements.inputs.stock.value.trim();
        let sanitizedPriceValue = null;
        let sanitizedStockValue = null;
        
        // Validasi Nama
        if (!nameValue) {
            showFieldError('product_name', 'Nama produk wajib diisi.');
            isValid = false;
        } else if (nameValue.length > MAX_NAME_LENGTH) {
            showFieldError('product_name', 'Nama produk tidak boleh lebih dari ' + MAX_NAME_LENGTH + ' karakter.');
            isValid = false;
        }

        // Validasi Kategori
        if (!elements.inputs.category_id.value) {
            showFieldError('category_id', 'Kategori wajib dipilih.');
            isValid = false;
        }

        // Validasi Harga
        if (priceRaw === '') {
            showFieldError('price', 'Harga wajib diisi.');
            isValid = false;
        } else if (!/^\d+$/.test(priceRaw)) {
            showFieldError('price', 'Harga harus berupa angka bulat.');
            isValid = false;
        } else {
            const priceValue = parseInt(priceRaw, 10);
            if (priceValue < 1000) {
                showFieldError('price', 'Harga minimal Rp 1.000.');
                isValid = false;
            } else if (priceValue > MAX_INT_VALUE) {
                showFieldError('price', 'Harga maksimal ' + MAX_INT_DISPLAY + '.');
                isValid = false;
            } else {
                sanitizedPriceValue = priceValue.toString();
            }
        }

        // Validasi Stok
        if (stockRaw === '') {
            showFieldError('stock', 'Stok wajib diisi.');
            isValid = false;
        } else if (!/^\d+$/.test(stockRaw)) {
            showFieldError('stock', 'Stok harus berupa angka bulat.');
            isValid = false;
        } else {
            const stockValue = parseInt(stockRaw, 10);
            if (stockValue < 0) {
                showFieldError('stock', 'Stok minimal 0.');
                isValid = false;
            } else if (stockValue > MAX_INT_VALUE) {
                showFieldError('stock', 'Stok maksimal ' + MAX_INT_DISPLAY + '.');
                isValid = false;
            } else {
                sanitizedStockValue = stockValue.toString();
            }
        }

        // Validasi Foto
        if (!elements.inputs.product_image.files[0]) {
            showFieldError('product_image', 'Foto produk wajib diisi.');
            isValid = false;
        }

        // Validasi Deskripsi
        const descriptionText = quill.getText().trim();
        const descLength = descriptionText.length;
        if (descLength === 0) {
            showFieldError('description', 'Deskripsi wajib diisi.');
            isValid = false;
        } else if (descLength > MAX_DESCRIPTION_LENGTH) {
            showFieldError('description', 'Deskripsi tidak boleh lebih dari ' + MAX_DESCRIPTION_LENGTH + ' karakter.');
            isValid = false;
        }

        if (isValid) {
            elements.inputs.product_name.value = nameValue;
            if (sanitizedPriceValue !== null) {
                elements.inputs.price.value = sanitizedPriceValue;
            }
            if (sanitizedStockValue !== null) {
                elements.inputs.stock.value = sanitizedStockValue;
            }
        }

        return isValid;
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (state.isLoading || !validateForm()) {
            return;
        }

        setLoading(true);
        elements.descriptionHiddenInput.value = quill.root.innerHTML;
        const formData = new FormData(elements.form);
        AjaxUtils.post(API_BASE_URL + '/seller/products', formData, { credentials: true })
            .then(response => {
                if (response.data.success) {
                    showToast('Produk berhasil ditambahkan!', 'success');
                    setTimeout(() => {
                        window.location.href = '/seller-products';
                    }, 1500);
                } else {
                    showFormAlert(response.data.message || 'Terjadi kesalahan', 'error');
                    setLoading(false);
                }
            })
            .catch(error => {
                const message = getErrorMessage(error);
                showFormAlert(message, 'error');
                // Tampilkan error validasi per field dari server
                if (error.data && error.data.data && error.data.data.errors) {
                    handleServerErrors(error.data.data.errors);
                }
                setLoading(false);
            });
    }

    function setLoading(isLoading) {
        state.isLoading = isLoading;
        elements.saveButton.disabled = isLoading;
        elements.cancelButton.disabled = isLoading;
        elements.saveButton.querySelector('.btn-text').classList.toggle('seller-hidden', isLoading);
        elements.saveButton.querySelector('.btn-loading').classList.toggle('seller-hidden', !isLoading);
    }

    function showFieldError(field, message) {
        const errorEl = document.getElementById(`error_${field}`);
        if (errorEl) {
            errorEl.textContent = message;
        }
    }

    function clearFieldError(field) {
        const errorEl = document.getElementById(`error_${field}`);
        if (errorEl) {
            errorEl.textContent = '';
        }
    }

    function clearAllErrors() {
        document.querySelectorAll('.form-error-msg').forEach(el => el.textContent = '');
        elements.formAlert.classList.add('seller-hidden');
    }

    function handleServerErrors(errors) {
        for (const key in errors) {
            showFieldError(key, errors[key]);
        }
    }

    function showFormAlert(message, type = 'error') {
        elements.formAlert.textContent = message;
        elements.formAlert.className = `seller-alert ${type === 'success' ? 'seller-alert-success' : 'seller-alert-error'}`;
        elements.formAlert.classList.remove('seller-hidden');
        window.scrollTo(0, 0);
    }

    function showToast(message, type = 'success') {
        elements.toast.textContent = message;
        elements.toast.className = `toast ${type}`; // 'success' or 'error'
        elements.toast.classList.remove('seller-hidden');
        
        setTimeout(() => {
            elements.toast.classList.add('seller-hidden');
        }, 3000);
    }

    function getErrorMessage(error) {
        if (!error) return 'Terjadi kesalahan tak terduga';
        if (typeof error === 'string') return error;
        if (error.data && error.data.message) return error.data.message;
        if (error.message) return error.message;
        return 'Terjadi kesalahan koneksi.';
    }

    function formatCurrency(value) {
        try {
            return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value || 0);
        } catch (e) {
            return 'Rp' + (value || 0);
        }
    }
})();
