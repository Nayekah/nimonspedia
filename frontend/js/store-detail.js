// store-detail.js
(function () {
  'use strict';

  const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');

  const elements = {
    // Store elements
    storeLogo: document.getElementById('storeLogo'),
    storeName: document.getElementById('storeName'),
    storeDescription: document.getElementById('storeDescription'),
    productCount: document.getElementById('productCount'),
    storeCreated: document.getElementById('storeCreated'),
    breadcrumbStore: document.getElementById('breadcrumbStore'),
    
    // Search & Filter elements
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    priceMin: document.getElementById('priceMin'),
    priceMax: document.getElementById('priceMax'),
    applyFilters: document.getElementById('applyFilters'),
    resetFilters: document.getElementById('resetFilters'),
    itemsPerPage: document.getElementById('itemsPerPage'),
    
    // Products elements
    productsContainer: document.getElementById('productsContainer'),
    productsCount: document.getElementById('productsCount'),
    pagination: document.getElementById('pagination'),
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    emptyMessage: document.getElementById('emptyMessage'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentStore = null;
  let currentProducts = null;
  let currentPage = 1;
  let totalPages = 1;
  let itemsPerPage = 12;
  let isGuest = true;
  let currentUser = null;

  // Get store ID from URL
  function getStoreId() {
    const params = new URLSearchParams(window.location.search);
    return parseInt(params.get("id"));
  }

  // Format price
  const formatPrice = (v) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(v);

  // Format date
  function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'long' };
    return date.toLocaleDateString('id-ID', options);
  }

  // Show toast notification
  function showToast(message, type = 'success') {
    elements.toastMessage.textContent = message;
    
    const toastContent = elements.toast.querySelector('.toast-content');
    if (type === 'error') {
      toastContent.style.background = '#e74c3c'; // Red for errors
    } else {
      toastContent.style.background = '#03AC0E'; 
    }
    
    elements.toast.classList.remove('hidden');
    
    setTimeout(() => {
      elements.toast.classList.add('hidden');
    }, 3000);
  }

  // Show/hide loading state
  function setLoadingState(isLoading) {
    if (isLoading) {
      elements.loadingState.classList.remove('hidden');
      elements.emptyState.classList.add('hidden');
      elements.productsContainer.innerHTML = '';
      elements.pagination.innerHTML = '';
    } else {
      elements.loadingState.classList.add('hidden');
    }
  }

  // Load store data
  function loadStore() {
    const storeId = getStoreId();
    if (!storeId) {
      showToast('Toko tidak ditemukan', 'error');
      setTimeout(() => window.location.href = '/products', 2000);
      return;
    }

    const url = `${API_BASE_URL}/stores/${storeId}`;

    AjaxUtils.get(url, { credentials: true })
      .then(response => {
        if (response.data && response.data.data) {
          currentStore = response.data.data;
          renderStoreInfo();
          loadProducts();
        } else {
          throw new Error('Toko tidak ditemukan');
        }
      })
      .catch(err => {
        console.error('Error loading store:', err);
        showToast('Gagal memuat data toko', 'error');
        setTimeout(() => window.location.href = '/products', 2000);
      });
  }

  // Render store info
  function renderStoreInfo() {
    if (!currentStore) return;

    elements.storeName.textContent = currentStore.store_name;
    
    // Handle store description with Quill formatting support
    if (currentStore.store_description) {
      // Basic HTML sanitization
      const cleanDescription = currentStore.store_description
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/on\w+="[^"]*"/g, '')
        .replace(/on\w+='[^']*'/g, '')
        .replace(/javascript:/gi, '');
      
      // Wrap in ql-editor class to apply Quill styles
      elements.storeDescription.innerHTML = `<div class="ql-editor">${cleanDescription}</div>`;
    } else {
      elements.storeDescription.innerHTML = '<div class="ql-editor"><p>Tidak ada deskripsi</p></div>';
    }
    
    elements.breadcrumbStore.textContent = currentStore.store_name;
    
    if (currentStore.store_logo_path) {
      elements.storeLogo.src = backendBaseUrl + currentStore.store_logo_path;
      elements.storeLogo.alt = `Logo ${currentStore.store_name}`;
    } else {
      elements.storeLogo.src = '/public/images/default-store.png';
      elements.storeLogo.alt = 'Logo toko default';
    }

    if (currentStore.created_at) {
      elements.storeCreated.textContent = `Bergabung ${formatDate(currentStore.created_at)}`;
    }

    document.title = `${currentStore.store_name} - Nimonspedia`;
  }

  // Load products from store
  function loadProducts(page = 1) {
    const storeId = getStoreId();
    if (!storeId) return;

    setLoadingState(true);
    currentPage = page;

    const filters = {
      q: elements.searchInput.value.trim(),
      category: elements.categoryFilter.value,
      price_min: elements.priceMin.value,
      price_max: elements.priceMax.value,
      page: page,
      per_page: itemsPerPage
    };

    const queryParams = new URLSearchParams();
    Object.keys(filters).forEach(key => {
      if (filters[key]) {
        queryParams.append(key, filters[key]);
      }
    });

    const url = `${API_BASE_URL}/stores/${storeId}/products?${queryParams.toString()}`;

    AjaxUtils.get(url, { credentials: true })
      .then(response => {
        if (response.data && response.data.data) {
          currentProducts = response.data.data;
          renderProducts();
          renderPagination();
          updateProductCount();
        } else {
          throw new Error('Gagal memuat produk');
        }
      })
      .catch(err => {
        console.error('Error loading products:', err);
        showToast('Gagal memuat produk', 'error');
        elements.emptyState.classList.remove('hidden');
        elements.emptyMessage.textContent = 'Gagal memuat produk. Silakan coba lagi.';
      })
      .finally(() => {
        setLoadingState(false);
      });
  }

  // Update product count display
  function updateProductCount() {
    if (!currentProducts) return;

    const count = currentProducts.total || 0;
    elements.productCount.textContent = `${count} produk`;
    elements.productsCount.textContent = `${count} produk`;
  }

  // Render products grid
  function renderProducts() {

    elements.loadingState.classList.add('hidden');

    if (!currentProducts || !currentProducts.items || currentProducts.items.length === 0) {
      elements.emptyState.classList.remove('hidden');
      elements.emptyMessage.textContent = 'Tidak ada produk yang sesuai dengan filter Anda';
      elements.productsContainer.innerHTML = '';
      elements.pagination.innerHTML = '';
      return;
    }

    elements.emptyState.classList.add('hidden');

    const html = currentProducts.items.map(product => {
      const imageSrc = product.main_image_path ? backendBaseUrl + product.main_image_path : '/public/images/default-product.png';
      return `
      <div class="product-card">
        <a href="/product-detail?id=${product.product_id}" class="product-link">
          <div class="product-image">
            <img src="${imageSrc}" 
                 alt="${product.product_name}"
                 loading="lazy">
            ${product.stock === 0 ? '<div class="out-of-stock-badge">Habis</div>' : ''}
          </div>
          <div class="product-body">
            <h3 class="product-title">${product.product_name}</h3>
            <div class="product-price">${formatPrice(product.price)}</div>
            ${product.categories ? `<div class="product-categories">${product.categories}</div>` : ''}
            <div class="product-stock ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}">
              ${product.stock > 0 ? `Stok: ${product.stock}` : 'Habis'}
            </div>
          </div>
        </a>
      </div>
    `;
    }).join('');

    elements.productsContainer.innerHTML = html;
  }

  // Render pagination
  function renderPagination() {
    if (!currentProducts) return;

    totalPages = currentProducts.total_pages || 1;
    
    if (totalPages <= 1) {
      elements.pagination.innerHTML = '';
      return;
    }

    let html = '';

    // Previous button
    if (currentPage > 1) {
      html += `<button class="page-btn" data-page="${currentPage - 1}">« Sebelumnya</button>`;
    }

    // Page numbers
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
      html += `<button class="page-btn" data-page="1">1</button>`;
      if (startPage > 2) {
        html += `<span class="page-ellipsis">...</span>`;
      }
    }

    for (let i = startPage; i <= endPage; i++) {
      html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        html += `<span class="page-ellipsis">...</span>`;
      }
      html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
    }

    // Next button
    if (currentPage < totalPages) {
      html += `<button class="page-btn" data-page="${currentPage + 1}">Berikutnya »</button>`;
    }

    elements.pagination.innerHTML = html;

    // Add event listeners
    elements.pagination.querySelectorAll('.page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const page = parseInt(btn.dataset.page);
        loadProducts(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // Apply filters
  function applyFilters() {
    loadProducts(1);
  }

  // Reset filters
  function resetFilters() {
    elements.searchInput.value = '';
    elements.categoryFilter.value = '';
    elements.priceMin.value = '';
    elements.priceMax.value = '';
    loadProducts(1);
  }

  // Load categories for filter
  function loadCategories() {
    const url = `${API_BASE_URL}/products/categories`;
    
    AjaxUtils.get(url, { credentials: true })
      .then(response => {
        if (response.data && response.data.data && response.data.data.categories) {
          const categories = response.data.data.categories;
          
          // Clear existing options except the first one (Semua Kategori)
          elements.categoryFilter.innerHTML = '<option value="">Semua Kategori</option>';
          
          categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.name;
            option.textContent = cat.name;
            elements.categoryFilter.appendChild(option);
          });
        }
      })
      .catch(err => {
        console.error('Error loading categories:', err);
      });
  }

  // Check authentication status
  function checkAuth() {
    const url = `${API_BASE_URL}/user/me`;

    AjaxUtils.get(url, { credentials: true })
      .then(response => {
        if (response.data && response.data.data) {
          isGuest = false;
          currentUser = response.data.data;
          loadCartCount();
        } else {
          isGuest = true;
          updateCartCount(0);
        }
      })
      .catch(() => {
        isGuest = true;
        updateCartCount(0);
      });
  }

  // Update cart count
  function updateCartCount(count) {
    if (elements.cartCount) {
      elements.cartCount.textContent = count || 0;
    }
    
    // Update navbar badge if available
    if (window.navbar && window.navbar.updateCartBadge) {
      window.navbar.updateCartBadge(count || 0);
    }
  }

  // Load cart count from API
  async function loadCartCount() {
    if (!currentUser) {
      updateCartCount(0);
      return;
    }
    
    try {
      const url = `${API_BASE_URL}/cart/count`;
      const response = await AjaxUtils.get(url, { credentials: true });
      
      if (response.data && response.data.data) {
        updateCartCount(response.data.data.count);
      } else {
        updateCartCount(0);
      }
    } catch (error) {
      // If error (like 401), just set to 0
      updateCartCount(0);
    }
  }

  // Handle logout
  function handleLogout() {
    const url = `${API_BASE_URL}/auth/logout`;

    AjaxUtils.post(url, null, { credentials: true })
      .then(response => {
        if (response.data) {
          showToast('Berhasil logout', 'success');
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        }
      })
      .catch(err => {
        console.error('Logout error:', err);
        showToast('Gagal logout', 'error');
      });
  }

  // Initialize search with debounce
  let searchTimeout;
  elements.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      loadProducts(1);
    }, 500);
  });

  // Event listeners
  elements.applyFilters.addEventListener('click', applyFilters);
  elements.resetFilters.addEventListener('click', resetFilters);

  // Items per page selector
  elements.itemsPerPage.addEventListener('change', (e) => {
    itemsPerPage = parseInt(e.target.value);
    loadProducts(1); // Reset to page 1 when changing items per page
  });

  // Enter key on filters
  [elements.priceMin, elements.priceMax].forEach(input => {
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        applyFilters();
      }
    });
  });

  elements.categoryFilter.addEventListener('change', () => {
    loadProducts(1);
  });

  // Initialize
  checkAuth();
  loadStore();
  loadCategories();
})();
