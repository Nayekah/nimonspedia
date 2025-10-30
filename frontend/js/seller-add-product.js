(function() {
    'use strict';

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
        elements.imageUploadBox.addEventListener('click', () => elements.imageInput.click());
    }

    function initializeUser() {
        checkAuth().then(user => {
            if (!user || user.role !== 'SELLER') {
                window.location.href = '/login';
            } else {
                fetchStoreBalance();
            }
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
        
        // Validasi Nama
        if (!elements.inputs.product_name.value.trim()) {
            showFieldError('product_name', 'Nama produk wajib diisi.');
            isValid = false;
        }

        // Validasi Kategori
        if (!elements.inputs.category_id.value) {
            showFieldError('category_id', 'Kategori wajib dipilih.');
            isValid = false;
        }

        // Validasi Harga
        if (!elements.inputs.price.value) {
            showFieldError('price', 'Harga wajib diisi.');
            isValid = false;
        } else if (parseInt(elements.inputs.price.value) < 1000) {
            showFieldError('price', 'Harga minimal Rp 1.000.');
            isValid = false;
        }

        // Validasi Stok
        if (elements.inputs.stock.value === '') { // Cek string kosong
            showFieldError('stock', 'Stok wajib diisi.');
            isValid = false;
        } else if (parseInt(elements.inputs.stock.value) < 0) {
            showFieldError('stock', 'Stok minimal 0.');
            isValid = false;
        }

        // Validasi Foto
        if (!elements.inputs.product_image.files[0]) {
            showFieldError('product_image', 'Foto produk wajib diisi.');
            isValid = false;
        }

        // Validasi Deskripsi
        const descLength = quill.getText().trim().length;
        if (descLength === 0) {
            showFieldError('description', 'Deskripsi wajib diisi.');
            isValid = false;
        } else if (descLength > 1000) {
            showFieldError('description', 'Deskripsi tidak boleh lebih dari 1000 karakter.');
            isValid = false;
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