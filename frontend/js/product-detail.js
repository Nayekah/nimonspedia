// product-detail.js
(function () {
  'use strict';

  const elements = {
    // Product elements
    mainImage: document.getElementById('mainImage'),
    productName: document.getElementById('productName'),
    productPrice: document.getElementById('productPrice'),
    stockStatus: document.getElementById('stockStatus'),
    productCategories: document.getElementById('productCategories'),
    productDescription: document.getElementById('productDescription'),
    breadcrumbProduct: document.getElementById('breadcrumbProduct'),
    
    // Store elements
    storeName: document.getElementById('storeName'),
    storeDescription: document.getElementById('storeDescription'),
    storeLink: document.getElementById('storeLink'),
    
    // Cart elements
    quantity: document.getElementById('quantity'),
    decreaseQty: document.getElementById('decreaseQty'),
    increaseQty: document.getElementById('increaseQty'),
    maxStock: document.getElementById('maxStock'),
    addToCartBtn: document.getElementById('addToCartBtn'),
    addToCartSection: document.getElementById('addToCartSection'),
    guestMessage: document.getElementById('guestMessage'),
    
    // Auth elements
    authSection: document.getElementById('authSection'),
    cartCount: document.getElementById('cartCount'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentProduct = null;
  let isGuest = true;
  let currentUser = null;

    function getProductId() {
    const params = new URLSearchParams(window.location.search);
    return parseInt(params.get("id"));
    }


  // Format price
  const formatPrice = (v) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(v);

  // Show toast notification
  function showToast(message, type = 'success') {
    elements.toastMessage.textContent = message;
    
    // Update toast style based on type
    const toastContent = elements.toast.querySelector('.toast-content');
    toastContent.style.background = type === 'success' ? 'var(--success-color)' : 'var(--error-color)';
    
    elements.toast.classList.remove('hidden');
    
    setTimeout(() => {
      elements.toast.classList.add('hidden');
    }, 3000);
  }

  // Update quantity controls
  function updateQuantityControls(maxStock) {
    const currentQty = parseInt(elements.quantity.value) || 1;
    const max = Math.max(1, maxStock);
    
    elements.quantity.max = max;
    elements.maxStock.textContent = max;
    
    elements.decreaseQty.disabled = currentQty <= 1;
    elements.increaseQty.disabled = currentQty >= max;
    
    elements.addToCartBtn.disabled = maxStock === 0 || currentQty < 1 || currentQty > max;
  }

  // Load product data
  function loadProduct() {
    const productId = getProductId();
    if (!productId) {
      showToast('Produk tidak ditemukan', 'error');
      return;
    }

    // Show loading state
    elements.productName.textContent = 'Memuat...';
    elements.productPrice.textContent = '-';
    elements.stockStatus.textContent = 'Memuat stok...';
    elements.productCategories.textContent = '-';
    elements.storeName.textContent = 'Memuat...';
    elements.storeDescription.textContent = '-';

    const url = `${API_BASE_URL}/products/${productId}`;
    
    AjaxUtils.get(url, { timeout: 15000 })
      .then(response => {
        const product = response.data?.data || response.data;
        if (!product) {
          throw new Error('Produk tidak ditemukan');
        }
        
        currentProduct = product;
        renderProduct(product);
      })
      .catch(error => {
        console.error('Error loading product:', error);
        showToast('Gagal memuat detail produk', 'error');
        
        // Show error state
        elements.productName.textContent = 'Produk Tidak Ditemukan';
        elements.productPrice.textContent = '-';
        elements.stockStatus.textContent = 'Error';
        elements.productDescription.innerHTML = '<p>Terjadi kesalahan saat memuat detail produk.</p>';
      });
  }

  // Render product data
  function renderProduct(product) {
    // Update product info
    elements.productName.textContent = product.name || product.product_name;
    elements.productPrice.textContent = formatPrice(product.price);
    elements.breadcrumbProduct.textContent = product.name || product.product_name;
    
    // Update stock status
    const stock = product.stock || 0;
    let stockText = '';
    let stockClass = '';
    
    if (stock === 0) {
      stockText = 'Stok Habis';
      stockClass = 'out-of-stock';
    } else if (stock <= 5) {
      stockText = `Stok Terbatas (${stock} tersedia)`;
      stockClass = 'low-stock';
    } else {
      stockText = `Tersedia (${stock} stok)`;
      stockClass = 'in-stock';
    }
    
    elements.stockStatus.textContent = stockText;
    elements.stockStatus.className = `stock-status ${stockClass}`;
    
    // Update categories
    const categories = product.categories || product.category || 'Tidak ada kategori';
    elements.productCategories.textContent = categories;
    
    // Update description (with XSS prevention)
    if (product.description) {
      // Basic HTML sanitization - in production use a proper sanitizer library
      const cleanDescription = product.description
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/on\w+="[^"]*"/g, '')
        .replace(/on\w+='[^']*'/g, '')
        .replace(/javascript:/gi, '');
      
      elements.productDescription.innerHTML = cleanDescription;
    } else {
      elements.productDescription.innerHTML = '<p>Tidak ada deskripsi produk.</p>';
    }
    
    // Update image
    if (product.image || product.main_image_path) {
      elements.mainImage.src = product.image || product.main_image_path;
      elements.mainImage.alt = product.name || product.product_name;
    }
    
    // Update store info
    if (product.store) {
      elements.storeName.textContent = product.store.name || product.store.store_name;
      elements.storeDescription.textContent = product.store.description || 'Tidak ada deskripsi toko.';
      elements.storeLink.href = `/store-detail?id=${product.store.id || product.store.store_id}`;
    }
    
    // Update cart section based on auth status
    if (!isGuest) {
      elements.addToCartSection.classList.remove('hidden');
      elements.guestMessage.classList.add('hidden');
      updateQuantityControls(stock);
    } else {
      elements.addToCartSection.classList.add('hidden');
      elements.guestMessage.classList.remove('hidden');
    }
  }

  // Add to cart functionality
  async function addToCart() {
    if (!currentProduct || !currentUser) return;
    
    const quantity = parseInt(elements.quantity.value) || 1;
    const productId = currentProduct.id || currentProduct.product_id;
    
    if (quantity < 1) {
      showToast('Jumlah produk tidak valid', 'error');
      return;
    }
    
    // Show loading state
    const btnText = elements.addToCartBtn.querySelector('.btn-text');
    const btnLoading = elements.addToCartBtn.querySelector('.btn-loading');
    
    btnText.classList.add('hidden');
    btnLoading.classList.remove('hidden');
    elements.addToCartBtn.disabled = true;
    
    const cartData = {
      product_id: productId,
      quantity: quantity
    };
    
    try {
      const response = await AjaxUtils.post(`${API_BASE_URL}/cart`, cartData, {
        credentials: true
      });
      
      if (response.data && response.data.success) {
        // Update cart count by fetching current count
        const countResponse = await AjaxUtils.get(`${API_BASE_URL}/cart/count`, {
          credentials: true
        });
        
        if (countResponse.data && countResponse.data.success) {
          updateCartCount(countResponse.data.data.count);
        }
        
        showToast(`Berhasil menambahkan ${quantity} produk ke keranjang`);
        
        // Reset quantity to 1 after successful add
        elements.quantity.value = 1;
        updateQuantityControls(currentProduct.stock);
      } else {
        showToast(response.data?.message || 'Gagal menambahkan produk ke keranjang', 'error');
      }
      
    } catch (error) {
      console.error('Error adding to cart:', error);
      showToast('Gagal menambahkan produk ke keranjang', 'error');
    } finally {
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      updateQuantityControls(currentProduct.stock);
    }
  }

  // Update cart count
  function updateCartCount(count) {
    elements.cartCount.textContent = count;
  }

  // Load cart count from API
  async function loadCartCount() {
    if (!currentUser) {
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
      // If error (like 401), just set to 0
      updateCartCount(0);
    }
  }

  // Initialize
  function init() {
    const productId = getProductId();
    if (!productId) {
      showToast('URL produk tidak valid', 'error');
      return;
    }

    // Check auth status
    checkAuth().then(user => {
      currentUser = user;
      isGuest = !user;
      
      if (user) {
        // Update auth section for logged in user
        elements.authSection.innerHTML = `
          <span class="user-greeting">Halo, ${user.name || user.username}</span>
          <button id="logoutBtn" class="btn-secondary">Logout</button>
        `;
        
        document.getElementById('logoutBtn').addEventListener('click', () => {
          // Implement logout logic
          window.location.href = '/logout';
        });
        
        // Load initial cart count
        loadCartCount();
      }
      
      // Load product data
      loadProduct();
    });

    // Event listeners for quantity controls
    elements.decreaseQty.addEventListener('click', () => {
      const current = parseInt(elements.quantity.value) || 1;
      if (current > 1) {
        elements.quantity.value = current - 1;
        updateQuantityControls(currentProduct?.stock || 0);
      }
    });

    elements.increaseQty.addEventListener('click', () => {
      const current = parseInt(elements.quantity.value) || 1;
      const max = currentProduct?.stock || 0;
      if (current < max) {
        elements.quantity.value = current + 1;
        updateQuantityControls(max);
      }
    });

    elements.quantity.addEventListener('input', () => {
      updateQuantityControls(currentProduct?.stock || 0);
    });

    elements.quantity.addEventListener('change', () => {
      let value = parseInt(elements.quantity.value) || 1;
      const max = currentProduct?.stock || 0;
      
      if (value < 1) value = 1;
      if (value > max) value = max;
      
      elements.quantity.value = value;
      updateQuantityControls(max);
    });

    elements.addToCartBtn.addEventListener('click', addToCart);
  }

  // Start the application
  document.addEventListener('DOMContentLoaded', init);
})();