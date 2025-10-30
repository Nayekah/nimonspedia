// products.js
(function () {
  'use strict';

  // ────────────────────────────────────────────────────────────────
  //  Constants & Elements
  // ────────────────────────────────────────────────────────────────
  const PER_PAGE = 12;

  const elements = {
    container: document.getElementById('productsContainer'),
    pagination: document.getElementById('pagination'),
    search: document.getElementById('searchInput'),
    category: document.getElementById('categoryFilter'),
    priceMin: document.getElementById('priceMin'),
    priceMax: document.getElementById('priceMax'),
    applyBtn: document.getElementById('applyFilters'),
    emptyState: document.getElementById('emptyState'),
    itemsPerPage: document.getElementById('itemsPerPage'),
    productsCount: document.getElementById('productsCount')
  };

  let isFetching = false;
  let isGuest = true;
  let itemsPerPage = 12;

  // ────────────────────────────────────────────────────────────────
  //  Sample Fallback Data
  // ────────────────────────────────────────────────────────────────
  const sampleProducts = (() => {
    const categories = ['Elektronik', 'Fashion', 'Rumah Tangga', 'Mainan'];
    return Array.from({ length: 36 }, (_, i) => ({
      id: i + 1,
      name: `Produk Contoh ${i + 1}`,
      price: Math.floor(10000 + Math.random() * 990000),
      store: { id: (i % 5) + 1, name: `Toko ${(i % 5) + 1}` },
      image: '/public/images/subaru.jpg',
      category: categories[i % categories.length],
      stock: i % 7 === 0 ? 0 : Math.floor(1 + Math.random() * 20),
    }));
  })();

  // ────────────────────────────────────────────────────────────────
  // Utility Functions
  // ────────────────────────────────────────────────────────────────
  const parseParams = () => {
    const params = new URLSearchParams(window.location.search);
    return {
      q: params.get('q') || '',
      category: params.get('category') || '',
      price_min: params.get('price_min') || '',
      price_max: params.get('price_max') || '',
      page: parseInt(params.get('page') || '1', 10),
    };
  };

  const updateUrl = (params) => {
    const url = new URL(window.location.href);
    Object.entries(params).forEach(([key, value]) => {
      if (!value) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    });
    history.replaceState({}, '', url.toString());
  };

  const debounce = (fn, delay) => {
    let timeout;
    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => fn(...args), delay);
    };
  };

  const escapeHtml = (s) =>
    s
      ? String(s).replace(/[&<>"']/g, (c) => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c])
      : '';

  const formatPrice = (v) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(v);

  // ────────────────────────────────────────────────────────────────
  //  Rendering Helpers
  // ────────────────────────────────────────────────────────────────
  function renderSkeletons(count) {
    elements.container.innerHTML = '';
    for (let i = 0; i < count; i++) {
      elements.container.insertAdjacentHTML(
        'beforeend',
        `
        <div class="product-card">
          <div class="skeleton img"></div>
          <div class="meta">
            <div class="skeleton text"></div>
            <div class="skeleton small"></div>
          </div>
          <div class="actions">
            <div class="skeleton small" style="flex:1"></div>
          </div>
        </div>
      `
      );
    }
  }

  function renderPagination(current, total) {
    elements.pagination.innerHTML = '';

    const createButton = (label, page, active = false, disabled = false) => {
      const btn = document.createElement('button');
      btn.textContent = label;
      if (active) btn.classList.add('active');
      if (disabled) btn.disabled = true;
      btn.addEventListener('click', () => loadProducts({ page }));
      return btn;
    };

    elements.pagination.appendChild(
      createButton('Prev', Math.max(1, current - 1), false, current === 1)
    );

    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);

    for (let p = start; p <= end; p++) {
      elements.pagination.appendChild(createButton(String(p), p, p === current));
    }

    elements.pagination.appendChild(
      createButton('Next', Math.min(total, current + 1), false, current === total)
    );
  }

  function renderProducts(items, page, perPage, total) {
    const container = elements.container;
    container.innerHTML = '';
    elements.emptyState.classList.add('hidden');

    if (!items?.length) {
      elements.emptyState.classList.remove('hidden');
      elements.pagination.innerHTML = '';
      return;
    }

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = `product-card ${item.stock === 0 ? 'out-of-stock' : ''}`;
      card.innerHTML = `
        <a href="/product-detail.html?id=${item.id}" class="product-link" aria-label="Lihat ${escapeHtml(item.name)}">
          <img data-src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy">
        </a>
        <div class="meta">
          <div class="title">${escapeHtml(item.name)}</div>
          <div class="price">${formatPrice(item.price)}</div>
          <a href="/store-detail?id=${item.store?.id || ''}" class="store" data-store-id="${item.store?.id || ''}" onclick="event.stopPropagation()">
            ${escapeHtml(item.store?.name || 'Toko')}
          </a>
        </div>
        <div class="actions">
          <button class="btn-primary btn-add" data-id="${item.id}" ${
        item.stock === 0 ? 'disabled' : ''
      }>Tambah ke Keranjang</button>
        </div>
      `;

      const addBtn = card.querySelector('.btn-add');
      if (addBtn) {
        if (isGuest) {
          addBtn.disabled = true;
          addBtn.title = 'Silakan login untuk menambahkan ke keranjang';
        } else {
          addBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            handleAddToCart(item.id, item.name, addBtn);
          });
        }
      }

      container.appendChild(card);
    });

    // Lazy load images
    const imgs = container.querySelectorAll('img[data-src]');
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const img = entry.target;
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
            obs.unobserve(img);
          }
        });
      },
      { rootMargin: '200px' }
    );
    imgs.forEach((img) => observer.observe(img));

    const totalPages = Math.max(1, Math.ceil(total / perPage));
    renderPagination(page, totalPages);
  }

  function loadCategories() {
    AjaxUtils.get(`${API_BASE_URL}/products/categories`, { timeout: 10000 })
      .then((response) => {
        const res = response.data;
        if (res?.data?.categories && Array.isArray(res.data.categories)) {
          const categories = res.data.categories;
          elements.category.innerHTML =
            '<option value="">Semua Kategori</option>' +
            categories.map((cat) => `<option value="${escapeHtml(cat.name)}">${escapeHtml(cat.name)}</option>`).join('');
          
          // Restore selected category from URL params
          const params = parseParams();
          if (params.category) {
            elements.category.value = params.category;
          }
        }
      })
      .catch(() => {
        // Keep default "Semua Kategori" on error
        console.warn('Failed to load categories');
      });
  }

  function applyFilterOptionsFromData(items) {
    // This function is no longer used for categories but kept for compatibility
  }

  // ────────────────────────────────────────────────────────────────
  // Product Loading Logic
  // ────────────────────────────────────────────────────────────────
  function loadProducts(overrideParams = {}) {
    if (isFetching) return;
    isFetching = true;
    renderSkeletons(8);

    const params = { ...parseParams(), ...overrideParams };
    updateUrl(params);
    
    const url = new URL(`${API_BASE_URL}/products`);
    Object.entries({
      q: params.q,
      category: params.category,
      price_min: params.price_min,
      price_max: params.price_max,
      page: params.page || 1,
      per_page: itemsPerPage,
    }).forEach(([k, v]) => v && url.searchParams.set(k, v));

    AjaxUtils.get(url.toString(), { timeout: 20000 })
      .then((response) => {
        const res = response.data;
        let items = [];
        let total = 0;
        let page = params.page || 1;

        if (Array.isArray(res?.data?.items)) {
          items = res.data.items;
          total = res.data.total || items.length;
          page = res.data.page || page;
          
          // Update product count display
          if (elements.productsCount) {
            elements.productsCount.textContent = `${total} produk`;
          }
        } else if (Array.isArray(res)) {
          items = res;
          total = items.length;
        } else if (Array.isArray(res?.items)) {
          items = res.items;
          total = res.total || items.length;
        }

        applyFilterOptionsFromData(items.length ? items : sampleProducts);
        renderProducts(items, page, itemsPerPage, total);
      })
      .catch(() => {
        const all = sampleProducts;
        applyFilterOptionsFromData(all);

        const params = parseParams();
        const filtered = all.filter((i) => {
          const q = params.q?.toLowerCase();
          if (q && !i.name.toLowerCase().includes(q)) return false;
          if (params.category && i.category !== params.category) return false;
          if (params.price_min && i.price < Number(params.price_min)) return false;
          if (params.price_max && i.price > Number(params.price_max)) return false;
          return true;
        });

        const start = (params.page - 1) * itemsPerPage;
        const pageItems = filtered.slice(start, start + itemsPerPage);
        renderProducts(pageItems, params.page, itemsPerPage, filtered.length);
        
        // Update product count display
        if (elements.productsCount) {
          elements.productsCount.textContent = `${filtered.length} produk`;
        }
      })
      .finally(() => {
        isFetching = false;
      });
  }

  // ────────────────────────────────────────────────────────────────
  // Auth & Cart Functions
  // ────────────────────────────────────────────────────────────────

  function updateCartCount(count) {
    
    // Update navbar badge if available
    if (window.navbar && window.navbar.updateCartBadge) {
      window.navbar.updateCartBadge(count || 0);
    }
  }

  async function loadCartCount(user) {
    if (!user || !elements.cartCount) {
      updateCartCount(0);
      return;
    }
    
    try {
      const response = await AjaxUtils.get(`${API_BASE_URL}/cart/count`, {
        credentials: true
      });
      
      if (response.data && response.data.success) {
        updateCartCount(response.data.data.count);
      } else {
        updateCartCount(0);
      }
    } catch (error) {
      console.error('Error loading cart count:', error);
      updateCartCount(0);
    }
  }

  // ────────────────────────────────────────────────────────────────
  // Add to Cart Handler
  // ────────────────────────────────────────────────────────────────
  async function handleAddToCart(productId, productName, button) {
    if (!productId || isGuest) return;
    
    // Store original button state
    const originalText = button.textContent;
    
    try {
      // Show loading state
      button.disabled = true;
      button.textContent = 'Menambahkan...';
      
      const response = await AjaxUtils.post(`${API_BASE_URL}/cart`, {
        product_id: productId,
        quantity: 1
      }, {
        credentials: true
      });
      
      if (response.data && response.data.success) {
        // Update button temporarily
        button.textContent = '✓ Ditambahkan';
        button.style.background = 'var(--success-color, #10B981)';
        
        // Update cart count
        await loadCartCount({ id: true }); // Pass truthy value to indicate user is logged in
        
        // Show toast notification
        showToast(`${productName} berhasil ditambahkan ke keranjang`);
        
        // Reset button after 2 seconds
        setTimeout(() => {
          button.textContent = originalText;
          button.style.background = '';
          button.disabled = false;
        }, 2000);
      } else {
        throw new Error(response.data?.message || 'Gagal menambahkan ke keranjang');
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      showToast(error.message || 'Gagal menambahkan ke keranjang', 'error');
      
      // Reset button
      button.textContent = originalText;
      button.disabled = false;
    }
  }
  
  // Show toast notification
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast-notification ${type}`;
    toast.style.cssText = `
      position: fixed;
      top: 2rem;
      right: 2rem;
      background: ${type === 'success' ? '#03AC0E' : '#e74c3c'};
      color: white;
      padding: 1rem 1.5rem;
      border-radius: 8px;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
      z-index: 2000;
      animation: slideInFromTop 0.3s ease;
    `;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  // Add CSS animations
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateY(100px);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }
    @keyframes slideOut {
      from {
        transform: translateY(0);
        opacity: 1;
      }
      to {
        transform: translateY(100px);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);

  // ────────────────────────────────────────────────────────────────
  // Initialization
  // ────────────────────────────────────────────────────────────────
  checkAuth().then((user) => {
    // Check if user is a buyer or guest
    if (user && user.role !== 'BUYER') {
      // Redirect sellers to home page
      window.location.href = '/';
      return;
    }
    
    isGuest = !user;
    
    // Load cart count
    loadCartCount(user);
    
    // Load categories
    loadCategories();
    
    const params = parseParams();

    // Prefill controls
    elements.search.value = params.q || '';
    elements.priceMin.value = params.price_min || '';
    elements.priceMax.value = params.price_max || '';

    // Event handlers
    const debouncedSearch = debounce(() => {
      loadProducts({ page: 1, q: elements.search.value.trim() });
    }, 500);

    elements.search.addEventListener('input', debouncedSearch);
    elements.search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadProducts({ page: 1, q: elements.search.value.trim() });
      }
    });

    elements.applyBtn.addEventListener('click', () => {
      loadProducts({
        page: 1,
        category: elements.category.value,
        price_min: elements.priceMin.value,
        price_max: elements.priceMax.value,
      });
    });

    // Items per page selector
    elements.itemsPerPage.addEventListener('change', (e) => {
      itemsPerPage = parseInt(e.target.value);
      loadProducts({ page: 1 }); // Reset to page 1 when changing items per page
    });

    // Initial load
    loadProducts({ page: params.page || 1 });
  });
})();