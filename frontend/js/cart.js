// cart.js
(function () {
  'use strict';

  const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');

  const elements = {
    // States
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    guestState: document.getElementById('guestState'),
    cartContent: document.getElementById('cartContent'),
    
    // Cart content
    cartStores: document.getElementById('cartStores'),
    cartCount: document.getElementById('cartCount'),
    
    // Summary
    summaryItemCount: document.getElementById('summaryItemCount'),
    summaryStoreCount: document.getElementById('summaryStoreCount'),
    summaryGrandTotal: document.getElementById('summaryGrandTotal'),
    checkoutBtn: document.getElementById('checkoutBtn'),
    
    // Modal
    deleteModal: document.getElementById('deleteModal'),
    deleteProductName: document.getElementById('deleteProductName'),
    closeDeleteModal: document.getElementById('closeDeleteModal'),
    cancelDelete: document.getElementById('cancelDelete'),
    confirmDelete: document.getElementById('confirmDelete'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentUser = null;
  let cartData = null;
  let isUpdating = false;
  let pendingDeleteItem = null;

  // Debounce utility
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // Format price
  const formatPrice = (price) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);

  // Show toast notification
  function showToast(message, type = 'success') {
    elements.toastMessage.textContent = message;
    elements.toast.className = `toast ${type}`;
    elements.toast.classList.remove('hidden');

    setTimeout(() => {
      elements.toast.classList.add('hidden');
    }, 4000);
  }

  // Show loading state
  function showLoadingState() {
    elements.loadingState.classList.remove('hidden');
    elements.emptyState.classList.add('hidden');
    elements.guestState.classList.add('hidden');
    elements.cartContent.classList.add('hidden');
  }

  // Show empty state
  function showEmptyState() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    elements.guestState.classList.add('hidden');
    elements.cartContent.classList.add('hidden');
  }

  // Show guest state
  function showGuestState() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.guestState.classList.remove('hidden');
    elements.cartContent.classList.add('hidden');
  }

  // Show cart content
  function showCartContent() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.guestState.classList.add('hidden');
    elements.cartContent.classList.remove('hidden');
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

  // Update cart summary
  function updateCartSummary(summary) {
    elements.summaryItemCount.textContent = summary.total_items || 0;
    elements.summaryStoreCount.textContent = summary.store_count || 0;
    elements.summaryGrandTotal.textContent = formatPrice(summary.grand_total || 0);
    
    // Enable/disable checkout button
    elements.checkoutBtn.disabled = (summary.total_items || 0) === 0;
    
    updateCartCount(summary.total_items);
  }

  // Create cart item HTML
  function createCartItemHTML(item, storeId) {
    const imageUrl = item.main_image_path ? backendBaseUrl + item.main_image_path : '/public/images/placeholder.jpg';
    return `
      <div class="cart-item" data-cart-item-id="${item.cart_item_id}" data-product-id="${item.product_id}">
        <div class="item-image">
          <img src="${imageUrl}"
               alt="${item.product_name}"
               onerror="this.src='/public/images/placeholder.jpg'">
        </div>
        
        <div class="item-details">
          <h4 class="item-name">${item.product_name}</h4>
          <p class="item-price">${formatPrice(item.price)}</p>
          <p class="item-stock">Stok: ${item.stock}</p>
        </div>
        
        <div class="item-controls">
          <div class="quantity-controls">
            <button class="qty-btn decrease-qty" data-cart-item-id="${item.cart_item_id}" ${item.quantity <= 1 ? 'disabled' : ''}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M5 12H19" stroke="currentColor" stroke-width="2"/>
              </svg>
            </button>
            <input type="number" class="qty-input" value="${item.quantity}" 
                   min="1" max="${item.stock}" data-cart-item-id="${item.cart_item_id}">
            <button class="qty-btn increase-qty" data-cart-item-id="${item.cart_item_id}" ${item.quantity >= item.stock ? 'disabled' : ''}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2"/>
              </svg>
            </button>
          </div>
          
          <div class="item-subtotal">
            <p class="subtotal-amount">${formatPrice(item.subtotal)}</p>
          </div>
          
          <button class="remove-btn" data-cart-item-id="${item.cart_item_id}" data-product-name="${item.product_name}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M3 6H5H21M8 6V4C8 3.4 8.4 3 9 3H15C15.6 3 16 3.4 16 4V6M19 6V20C19 20.6 18.6 21 18 21H6C5.4 21 5 20.6 5 20V6H19Z" stroke="currentColor" stroke-width="2"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  // Create store group HTML
  function createStoreGroupHTML(store) {
    const itemsHTML = store.items.map(item => createCartItemHTML(item, store.store_id)).join('');
    
    return `
      <div class="store-group" data-store-id="${store.store_id}">
        <div class="store-header">
          <h3><a href="/store-detail.html?id=${store.store_id}" class="store-name-link">${store.store_name}</a></h3>
          <p class="store-total">Total: ${formatPrice(store.store_total)}</p>
        </div>
        <div class="store-items">
          ${itemsHTML}
        </div>
      </div>
    `;
  }

  // Render cart items
  function renderCartItems(data) {
    if (!data.stores || data.stores.length === 0) {
      showEmptyState();
      return;
    }

    const storesHTML = data.stores.map(store => createStoreGroupHTML(store)).join('');
    elements.cartStores.innerHTML = storesHTML;
    
    updateCartSummary(data.summary);
    showCartContent();
    
    // Attach event listeners
    attachItemEventListeners();
  }

  // Attach event listeners to cart items
  function attachItemEventListeners() {
    // Quantity controls
    document.querySelectorAll('.decrease-qty').forEach(btn => {
      btn.addEventListener('click', handleQuantityDecrease);
    });
    
    document.querySelectorAll('.increase-qty').forEach(btn => {
      btn.addEventListener('click', handleQuantityIncrease);
    });
    
    document.querySelectorAll('.qty-input').forEach(input => {
      input.addEventListener('change', debouncedQuantityChange);
      input.addEventListener('input', validateQuantityInput);
    });
    
    // Remove buttons
    document.querySelectorAll('.remove-btn').forEach(btn => {
      btn.addEventListener('click', handleRemoveClick);
    });
  }

  // Handle quantity decrease
  function handleQuantityDecrease(e) {
    const cartItemId = e.currentTarget.dataset.cartItemId;
    const input = document.querySelector(`.qty-input[data-cart-item-id="${cartItemId}"]`);
    const currentValue = parseInt(input.value);
    
    if (currentValue > 1) {
      input.value = currentValue - 1;
      updateQuantity(cartItemId, currentValue - 1);
    }
  }

  // Handle quantity increase
  function handleQuantityIncrease(e) {
    const cartItemId = e.currentTarget.dataset.cartItemId;
    const input = document.querySelector(`.qty-input[data-cart-item-id="${cartItemId}"]`);
    const currentValue = parseInt(input.value);
    const maxValue = parseInt(input.max);
    
    if (currentValue < maxValue) {
      input.value = currentValue + 1;
      updateQuantity(cartItemId, currentValue + 1);
    }
  }

  // Validate quantity input
  function validateQuantityInput(e) {
    const input = e.target;
    const value = parseInt(input.value);
    const min = parseInt(input.min);
    const max = parseInt(input.max);
    
    if (value < min) {
      input.value = min;
    } else if (value > max) {
      input.value = max;
    }
  }

  // Handle quantity change (debounced)
  const debouncedQuantityChange = debounce((e) => {
    const input = e.target;
    const cartItemId = input.dataset.cartItemId;
    const quantity = parseInt(input.value);
    
    if (quantity >= 1) {
      updateQuantity(cartItemId, quantity);
    }
  }, 500);

  // Update quantity via API
  async function updateQuantity(cartItemId, quantity) {
    if (isUpdating) return;
    
    try {
      isUpdating = true;
      
      // Add updating class to item
      const cartItem = document.querySelector(`[data-cart-item-id="${cartItemId}"]`);
      cartItem.classList.add('updating');
      
      const response = await AjaxUtils.put(`${API_BASE_URL}/cart`, {
        cart_item_id: parseInt(cartItemId),
        quantity: quantity
      }, {
        credentials: true
      });
      
      if (response.data && response.data.success) {
        // Reload cart to get updated data
        await loadCart();
        showToast('Berhasil memperbarui jumlah produk');
      } else {
        showToast(response.data?.message || 'Gagal memperbarui jumlah produk', 'error');
        await loadCart(); // Reload to reset UI
      }
      
    } catch (error) {
      console.error('Error updating quantity:', error);
      showToast('Gagal memperbarui jumlah produk', 'error');
      await loadCart(); // Reload to reset UI
    } finally {
      isUpdating = false;
    }
  }

  // Handle remove click
  function handleRemoveClick(e) {
    const cartItemId = e.currentTarget.dataset.cartItemId;
    const productName = e.currentTarget.dataset.productName;
    
    pendingDeleteItem = cartItemId;
    elements.deleteProductName.textContent = productName;
    elements.deleteModal.classList.remove('hidden');
  }

  // Remove item from cart
  async function removeItem(cartItemId) {
    try {
      // Show loading state on confirm button
      const confirmBtn = elements.confirmDelete;
      const btnText = confirmBtn.querySelector('.btn-text');
      const btnLoading = confirmBtn.querySelector('.btn-loading');
      
      btnText.classList.add('hidden');
      btnLoading.classList.remove('hidden');
      confirmBtn.disabled = true;
      
      const response = await AjaxUtils.ajax({
        url: `${API_BASE_URL}/cart`,
        method: 'DELETE',
        data: {
          cart_item_id: parseInt(cartItemId)
        },
        credentials: true
      });
      
      if (response.data && response.data.success) {
        // Close modal
        elements.deleteModal.classList.add('hidden');
        
        // Reload cart
        await loadCart();
        showToast('Produk berhasil dihapus dari keranjang');
      } else {
        showToast(response.data?.message || 'Gagal menghapus produk', 'error');
      }
      
    } catch (error) {
      console.error('Error removing item:', error);
      showToast('Gagal menghapus produk', 'error');
    } finally {
      // Reset button state
      const confirmBtn = elements.confirmDelete;
      const btnText = confirmBtn.querySelector('.btn-text');
      const btnLoading = confirmBtn.querySelector('.btn-loading');
      
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      confirmBtn.disabled = false;
      pendingDeleteItem = null;
    }
  }

  // Load cart data
  async function loadCart() {
    try {
      showLoadingState();
      
      const response = await AjaxUtils.get(`${API_BASE_URL}/cart`, {
        credentials: true
      });
      
      if (response.data && response.data.success) {
        cartData = response.data.data;
        renderCartItems(cartData);
      } else {
        showToast('Gagal memuat keranjang belanja', 'error');
        showEmptyState();
      }
      
    } catch (error) {
      console.error('Error loading cart:', error);
      if (error.status === 401) {
        showGuestState();
      } else {
        showToast('Gagal memuat keranjang belanja', 'error');
        showEmptyState();
      }
    }
  }

  // Handle checkout
  function handleCheckout() {
    if (!cartData || !cartData.stores || cartData.stores.length === 0) {
      showToast('Keranjang belanja kosong', 'error');
      return;
    }
    
    // Redirect to checkout page
    window.location.href = '/checkout.html';
  }

  // Modal event listeners
  function setupModalListeners() {
    // Close modal handlers
    elements.closeDeleteModal.addEventListener('click', () => {
      elements.deleteModal.classList.add('hidden');
      pendingDeleteItem = null;
    });
    
    elements.cancelDelete.addEventListener('click', () => {
      elements.deleteModal.classList.add('hidden');
      pendingDeleteItem = null;
    });
    
    // Confirm delete
    elements.confirmDelete.addEventListener('click', () => {
      if (pendingDeleteItem) {
        removeItem(pendingDeleteItem);
      }
    });
    
    // Close modal on backdrop click
    elements.deleteModal.addEventListener('click', (e) => {
      if (e.target === elements.deleteModal || e.target.classList.contains('modal-backdrop')) {
        elements.deleteModal.classList.add('hidden');
        pendingDeleteItem = null;
      }
    });
    
    // Close modal on ESC key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !elements.deleteModal.classList.contains('hidden')) {
        elements.deleteModal.classList.add('hidden');
        pendingDeleteItem = null;
      }
    });
  }

  // Initialize cart page
  async function init() {
    showLoadingState();
    
    // Check authentication
    try {
      currentUser = await checkAuth();
      
      // Check if user is a buyer
      if (currentUser && currentUser.role !== 'BUYER') {
        // Redirect sellers to their dashboard
        window.location.href = '/seller-dashboard';
        return;
      }
      
      if (currentUser) {
        // Load cart data
        await loadCart();
      } else {
        showGuestState();
      }
      
    } catch (error) {
      console.error('Auth check failed:', error);
      showGuestState();
    }
    
    // Setup event listeners
    setupModalListeners();
    elements.checkoutBtn.addEventListener('click', handleCheckout);
  }

  // Start the application
  init();

  // Expose functions globally for other scripts
  window.cartManager = {
    loadCart,
    updateCartCount
  };

})();