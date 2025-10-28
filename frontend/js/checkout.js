// checkout.js
(function () {
  'use strict';

  const elements = {
    // States
    loadingState: document.getElementById('loadingState'),
    errorState: document.getElementById('errorState'),
    errorMessage: document.getElementById('errorMessage'),
    checkoutContent: document.getElementById('checkoutContent'),
    
    // Address
    addressDisplay: document.getElementById('addressDisplay'),
    addressEdit: document.getElementById('addressEdit'),
    editAddressBtn: document.getElementById('editAddressBtn'),
    cancelAddressBtn: document.getElementById('cancelAddressBtn'),
    saveAddressBtn: document.getElementById('saveAddressBtn'),
    recipientName: document.getElementById('recipientName'),
    shippingAddress: document.getElementById('shippingAddress'),
    editName: document.getElementById('editName'),
    editAddress: document.getElementById('editAddress'),
    
    // Order items
    orderItems: document.getElementById('orderItems'),
    
    // Balance
    currentBalance: document.getElementById('currentBalance'),
    totalAmount: document.getElementById('totalAmount'),
    remainingBalance: document.getElementById('remainingBalance'),
    balanceWarning: document.getElementById('balanceWarning'),
    topupBtn: document.getElementById('topupBtn'),
    
    // Summary
    summaryItemCount: document.getElementById('summaryItemCount'),
    summaryStoreCount: document.getElementById('summaryStoreCount'),
    summaryGrandTotal: document.getElementById('summaryGrandTotal'),
    checkoutBtn: document.getElementById('checkoutBtn'),
    
    // Modals
    topupModal: document.getElementById('topupModal'),
    closeTopupModal: document.getElementById('closeTopupModal'),
    cancelTopup: document.getElementById('cancelTopup'),
    confirmTopup: document.getElementById('confirmTopup'),
    topupAmount: document.getElementById('topupAmount'),
    
    confirmModal: document.getElementById('confirmModal'),
    closeConfirmModal: document.getElementById('closeConfirmModal'),
    cancelConfirm: document.getElementById('cancelConfirm'),
    confirmCheckout: document.getElementById('confirmCheckout'),
    confirmItemCount: document.getElementById('confirmItemCount'),
    confirmStoreCount: document.getElementById('confirmStoreCount'),
    confirmTotal: document.getElementById('confirmTotal'),
    
    // Auth
    authSection: document.getElementById('authSection'),
    cartCount: document.getElementById('cartCount'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentUser = null;
  let cartData = null;
  let shippingInfo = {
    name: '',
    address: ''
  };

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
    elements.errorState.classList.add('hidden');
    elements.checkoutContent.classList.add('hidden');
  }

  // Show error state
  function showErrorState(message) {
    elements.errorMessage.textContent = message;
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.remove('hidden');
    elements.checkoutContent.classList.add('hidden');
  }

  // Show checkout content
  function showCheckoutContent() {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.checkoutContent.classList.remove('hidden');
  }

  // Load cart data
  async function loadCartData() {
    try {
      const response = await AjaxUtils.get(`${API_BASE_URL}/cart`, {
        credentials: true
      });

      if (response.data && response.data.success) {
        cartData = response.data.data;
        
        // Check if cart is empty
        if (!cartData.stores || cartData.stores.length === 0) {
          showErrorState('Keranjang belanja Anda kosong');
          return false;
        }
        
        return true;
      } else {
        showErrorState('Gagal memuat data keranjang');
        return false;
      }
    } catch (error) {
      console.error('Error loading cart:', error);
      showErrorState('Gagal memuat data keranjang');
      return false;
    }
  }

  // Update shipping address display
  function updateAddressDisplay() {
    elements.recipientName.textContent = shippingInfo.name;
    elements.shippingAddress.textContent = shippingInfo.address;
  }

  // Render order items
  function renderOrderItems() {
    const storesHTML = cartData.stores.map(store => {
      const itemsHTML = store.items.map(item => `
        <div class="order-item">
          <div class="item-image">
            <img src="${item.main_image_path || '/public/images/placeholder.jpg'}" 
                 alt="${item.product_name}"
                 onerror="this.src='/public/images/placeholder.jpg'">
          </div>
          <div class="item-details">
            <h4 class="item-name">${item.product_name}</h4>
            <p class="item-price">${formatPrice(item.price)}</p>
            <p class="item-quantity">Jumlah: ${item.quantity}</p>
          </div>
          <div class="item-subtotal">
            ${formatPrice(item.subtotal)}
          </div>
        </div>
      `).join('');

      return `
        <div class="store-group">
          <div class="store-header">
            <h3>${store.store_name}</h3>
            <p class="store-total">Subtotal: ${formatPrice(store.store_total)}</p>
          </div>
          ${itemsHTML}
        </div>
      `;
    }).join('');

    elements.orderItems.innerHTML = storesHTML;
  }

  // Update summary
  function updateSummary() {
    const summary = cartData.summary;
    elements.summaryItemCount.textContent = summary.total_items;
    elements.summaryStoreCount.textContent = summary.store_count;
    elements.summaryGrandTotal.textContent = formatPrice(summary.grand_total);
    elements.totalAmount.textContent = formatPrice(summary.grand_total);
  }

  // Update balance info
  function updateBalanceInfo() {
    const currentBal = currentUser.balance || 0;
    const total = cartData.summary.grand_total;
    const remaining = currentBal - total;

    elements.currentBalance.textContent = formatPrice(currentBal);
    elements.remainingBalance.textContent = formatPrice(remaining);

    // Show warning if insufficient balance
    if (remaining < 0) {
      elements.balanceWarning.classList.remove('hidden');
      elements.checkoutBtn.disabled = true;
      elements.remainingBalance.style.color = 'var(--color-error)';
    } else {
      elements.balanceWarning.classList.add('hidden');
      elements.checkoutBtn.disabled = false;
      elements.remainingBalance.style.color = 'var(--color-primary)';
    }
  }

  // Handle edit address
  function handleEditAddress() {
    elements.addressDisplay.classList.add('hidden');
    elements.addressEdit.classList.remove('hidden');
    elements.editAddressBtn.classList.add('hidden');
    
    elements.editName.value = shippingInfo.name;
    elements.editAddress.value = shippingInfo.address;
  }

  // Handle cancel address edit
  function handleCancelAddressEdit() {
    elements.addressDisplay.classList.remove('hidden');
    elements.addressEdit.classList.add('hidden');
    elements.editAddressBtn.classList.remove('hidden');
  }

  // Handle save address
  function handleSaveAddress() {
    const name = elements.editName.value.trim();
    const address = elements.editAddress.value.trim();

    if (!name || !address) {
      showToast('Nama dan alamat harus diisi', 'error');
      return;
    }

    shippingInfo.name = name;
    shippingInfo.address = address;
    
    updateAddressDisplay();
    handleCancelAddressEdit();
    showToast('Alamat pengiriman berhasil diperbarui');
  }

  // Open top-up modal
  function openTopupModal() {
    elements.topupModal.classList.remove('hidden');
    elements.topupAmount.value = '';
    elements.topupAmount.focus();
  }

  // Close top-up modal
  function closeTopupModal() {
    elements.topupModal.classList.add('hidden');
  }

  // Handle quick amount click
  function handleQuickAmount(e) {
    if (e.target.classList.contains('quick-amount-btn')) {
      const amount = e.target.dataset.amount;
      elements.topupAmount.value = amount;
    }
  }

  // Handle top-up
  async function handleTopup() {
    const amount = parseInt(elements.topupAmount.value);

    if (!amount || amount < 10000) {
      showToast('Jumlah top-up minimal Rp 10.000', 'error');
      return;
    }

    try {
      // Show loading
      const btnText = elements.confirmTopup.querySelector('.btn-text');
      const btnLoading = elements.confirmTopup.querySelector('.btn-loading');
      btnText.classList.add('hidden');
      btnLoading.classList.remove('hidden');
      elements.confirmTopup.disabled = true;

      const response = await AjaxUtils.post(`${API_BASE_URL}/user/topup`, {
        amount: amount
      }, {
        credentials: true
      });

      if (response.data && response.data.success) {
        // Update user balance
        currentUser.balance = response.data.data.new_balance;
        updateBalanceInfo();
        closeTopupModal();
        showToast(`Berhasil top-up ${formatPrice(amount)}`);
      } else {
        showToast(response.data?.message || 'Gagal melakukan top-up', 'error');
      }
    } catch (error) {
      console.error('Error top-up:', error);
      showToast('Gagal melakukan top-up', 'error');
    } finally {
      // Reset button
      const btnText = elements.confirmTopup.querySelector('.btn-text');
      const btnLoading = elements.confirmTopup.querySelector('.btn-loading');
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      elements.confirmTopup.disabled = false;
    }
  }

  // Open confirmation modal
  function openConfirmModal() {
    elements.confirmItemCount.textContent = cartData.summary.total_items;
    elements.confirmStoreCount.textContent = cartData.summary.store_count;
    elements.confirmTotal.textContent = formatPrice(cartData.summary.grand_total);
    elements.confirmModal.classList.remove('hidden');
  }

  // Close confirmation modal
  function closeConfirmModal() {
    elements.confirmModal.classList.add('hidden');
  }

  // Process checkout
  async function processCheckout() {
    try {
      // Show loading
      const btnText = elements.confirmCheckout.querySelector('.btn-text');
      const btnLoading = elements.confirmCheckout.querySelector('.btn-loading');
      btnText.classList.add('hidden');
      btnLoading.classList.remove('hidden');
      elements.confirmCheckout.disabled = true;

      const response = await AjaxUtils.post(`${API_BASE_URL}/checkout`, {
        shipping_name: shippingInfo.name,
        shipping_address: shippingInfo.address
      }, {
        credentials: true
      });

      if (response.data && response.data.success) {
        // Show success message
        showToast('Checkout berhasil! Mengarahkan ke halaman riwayat pesanan...');
        
        // Redirect after 2 seconds
        setTimeout(() => {
          window.location.href = '/order-history.html?checkout=success';
        }, 2000);
      } else {
        showToast(response.data?.message || 'Checkout gagal', 'error');
        closeConfirmModal();
        
        // Reload data if stock/product issues
        if (response.data?.message?.includes('stok') || response.data?.message?.includes('dihapus')) {
          setTimeout(() => {
            window.location.reload();
          }, 2000);
        }
      }
    } catch (error) {
      console.error('Error checkout:', error);
      showToast(error.message || 'Checkout gagal', 'error');
      closeConfirmModal();
    } finally {
      // Reset button
      const btnText = elements.confirmCheckout.querySelector('.btn-text');
      const btnLoading = elements.confirmCheckout.querySelector('.btn-loading');
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      elements.confirmCheckout.disabled = false;
    }
  }

  // Setup event listeners
  function setupEventListeners() {
    // Address
    elements.editAddressBtn.addEventListener('click', handleEditAddress);
    elements.cancelAddressBtn.addEventListener('click', handleCancelAddressEdit);
    elements.saveAddressBtn.addEventListener('click', handleSaveAddress);

    // Top-up
    elements.topupBtn.addEventListener('click', openTopupModal);
    elements.closeTopupModal.addEventListener('click', closeTopupModal);
    elements.cancelTopup.addEventListener('click', closeTopupModal);
    elements.confirmTopup.addEventListener('click', handleTopup);
    
    // Quick amounts
    document.querySelector('.quick-amounts').addEventListener('click', handleQuickAmount);

    // Checkout
    elements.checkoutBtn.addEventListener('click', openConfirmModal);
    elements.closeConfirmModal.addEventListener('click', closeConfirmModal);
    elements.cancelConfirm.addEventListener('click', closeConfirmModal);
    elements.confirmCheckout.addEventListener('click', processCheckout);

    // Close modals on backdrop click
    elements.topupModal.addEventListener('click', (e) => {
      if (e.target === elements.topupModal || e.target.classList.contains('modal-backdrop')) {
        closeTopupModal();
      }
    });

    elements.confirmModal.addEventListener('click', (e) => {
      if (e.target === elements.confirmModal || e.target.classList.contains('modal-backdrop')) {
        closeConfirmModal();
      }
    });

    // ESC key to close modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!elements.topupModal.classList.contains('hidden')) {
          closeTopupModal();
        }
        if (!elements.confirmModal.classList.contains('hidden')) {
          closeConfirmModal();
        }
      }
    });
  }

  // Initialize checkout page
  async function init() {
    showLoadingState();

    try {
      // Check authentication
      currentUser = await checkAuth();
      
      if (!currentUser) {
        window.location.href = '/login.html';
        return;
      }

      // Update auth section
      elements.authSection.innerHTML = `
        <a href="/order-history.html" class="btn-text" style="margin-right: 1rem;">Pesanan Saya</a>
        <span>Halo, ${currentUser.name}</span>
        <button onclick="logout()" class="btn-secondary">Logout</button>
      `;

      // Initialize shipping info from user profile
      shippingInfo.name = currentUser.name;
      shippingInfo.address = currentUser.address;
      updateAddressDisplay();

      // Load cart data
      const success = await loadCartData();
      if (!success) {
        return;
      }

      // Render UI
      renderOrderItems();
      updateSummary();
      updateBalanceInfo();
      showCheckoutContent();

      // Setup event listeners
      setupEventListeners();

    } catch (error) {
      console.error('Error initializing checkout:', error);
      showErrorState('Terjadi kesalahan saat memuat halaman');
    }
  }

  // Start the application
  init();

})();
