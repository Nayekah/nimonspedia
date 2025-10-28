// order-history.js
(function () {
  'use strict';

  const elements = {
    // States
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    ordersContent: document.getElementById('ordersContent'),
    ordersList: document.getElementById('ordersList'),
    
    // Auth
    authSection: document.getElementById('authSection'),
    cartCount: document.getElementById('cartCount'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentUser = null;

  // Format price
  const formatPrice = (price) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);

  // Format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  // Get status label
  const getStatusLabel = (status) => {
    const labels = {
      'waiting_approval': 'Menunggu Konfirmasi',
      'approved': 'Disetujui',
      'rejected': 'Ditolak',
      'on_delivery': 'Dalam Pengiriman',
      'received': 'Diterima'
    };
    return labels[status] || status;
  };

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
    elements.ordersContent.classList.add('hidden');
  }

  // Show empty state
  function showEmptyState() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    elements.ordersContent.classList.add('hidden');
  }

  // Show orders content
  function showOrdersContent() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.ordersContent.classList.remove('hidden');
  }

  // Create order card HTML
  function createOrderCard(order) {
    const rejectReasonHTML = order.status === 'rejected' && order.reject_reason ? `
      <div class="order-reject-reason">
        <h4>Alasan Penolakan:</h4>
        <p>${order.reject_reason}</p>
      </div>
    ` : '';

    return `
      <div class="order-card">
        <div class="order-header">
          <div class="order-info">
            <span class="order-id">Order #${order.order_id}</span>
            <span class="order-store">${order.store_name}</span>
          </div>
          <div class="order-status ${order.status}">${getStatusLabel(order.status)}</div>
        </div>
        <div class="order-body">
          <div class="order-summary">
            <div class="summary-left">
              <span class="item-count">${order.item_count} item</span>
              <span class="order-date">${formatDate(order.created_at)}</span>
            </div>
            <div class="order-total">${formatPrice(order.total_price)}</div>
          </div>
          <div class="order-address">
            <h4>Alamat Pengiriman:</h4>
            <p>${order.shipping_address.replace(/\n/g, '<br>')}</p>
          </div>
          ${rejectReasonHTML}
        </div>
      </div>
    `;
  }

  // Render orders
  function renderOrders(orders) {
    if (!orders || orders.length === 0) {
      showEmptyState();
      return;
    }

    const ordersHTML = orders.map(order => createOrderCard(order)).join('');
    elements.ordersList.innerHTML = ordersHTML;
    showOrdersContent();
  }

  // Load orders
  async function loadOrders() {
    try {
      showLoadingState();

      const response = await AjaxUtils.get(`${API_BASE_URL}/orders`, {
        credentials: true
      });

      if (response.data && response.data.success) {
        renderOrders(response.data.data.orders);
      } else {
        showToast('Gagal memuat riwayat pesanan', 'error');
        showEmptyState();
      }
    } catch (error) {
      console.error('Error loading orders:', error);
      showToast('Gagal memuat riwayat pesanan', 'error');
      showEmptyState();
    }
  }

  // Initialize page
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
        <a href="/order-history.html" class="btn-text current" style="margin-right: 1rem;">Pesanan Saya</a>
        <span>Halo, ${currentUser.name}</span>
        <button onclick="logout()" class="btn-secondary">Logout</button>
      `;

      // Load orders
      await loadOrders();

      // Show success message if coming from checkout
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('checkout') === 'success') {
        showToast('Checkout berhasil! Pesanan Anda sedang menunggu konfirmasi dari penjual.');
      }

    } catch (error) {
      console.error('Error initializing order history:', error);
      window.location.href = '/login.html';
    }
  }

  // Start the application
  init();

})();
