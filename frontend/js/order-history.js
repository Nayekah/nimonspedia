// order-history.js
(function () {
  'use strict';

  const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');

  const elements = {
    // States
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    ordersContent: document.getElementById('ordersContent'),
    ordersList: document.getElementById('ordersList'),
    
    // Filters
    filterControls: document.getElementById('filterControls'),
    statusFilter: document.getElementById('statusFilter'),
    sortOrder: document.getElementById('sortOrder'),
    
    // Modal
    orderModal: document.getElementById('orderModal'),
    orderDetails: document.getElementById('orderDetails'),
    
    // Confirmation Modal
    confirmModal: document.getElementById('confirmModal'),
    confirmOk: document.getElementById('confirmOk'),
    confirmCancel: document.getElementById('confirmCancel'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
  };

  let currentUser = null;
  let allOrders = [];
  let currentFilters = {
    status: 'all',
    sort: 'newest'
  };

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

  // Get status label and class
  const getStatusInfo = (status) => {
    const statusMap = {
      'waiting_approval': { label: 'Menunggu Konfirmasi', class: 'waiting_approval' },
      'approved': { label: 'Disetujui', class: 'approved' },
      'rejected': { label: 'Ditolak', class: 'rejected' },
      'on_delivery': { label: 'Dalam Pengiriman', class: 'on_delivery' },
      'received': { label: 'Diterima', class: 'received' }
    };
    return statusMap[status] || { label: status, class: status };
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
    elements.filterControls.classList.add('hidden');
  }

  // Show empty state
  function showEmptyState(hasOrders = false) {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    elements.ordersContent.classList.add('hidden');
    // Always show filter controls so user can reset filter
    elements.filterControls.classList.remove('hidden');
  }

  // Show orders content
  function showOrdersContent() {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.ordersContent.classList.remove('hidden');
    elements.filterControls.classList.remove('hidden');
  }

  // Create product thumbnail HTML
  function createProductThumbnails(products) {
    if (!products || products.length === 0) return '';

    return `
      <div class="order-products">
        ${products.map(product => {
          const imageUrl = product.main_image_path ? backendBaseUrl + product.main_image_path : '/public/images/placeholder.jpg';
          return `
          <div class="product-thumbnail">
            <img src="${imageUrl}" alt="${product.product_name}">
            <div class="product-info">
              <span class="product-name">${product.product_name}</span>
              <span class="product-qty">x${product.quantity}</span>
            </div>
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  // Create order card HTML
  function createOrderCard(order) {
    const statusInfo = getStatusInfo(order.status);
    
    const rejectInfo = order.status === 'rejected' && order.reject_reason ? `
      <div class="order-reject-info">
        <div class="refund-badge">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 8V12M12 16H12.01M21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12Z" stroke="currentColor" stroke-width="2"/>
          </svg>
          <span>Dana dikembalikan: ${formatPrice(order.total_price)}</span>
        </div>
        <div class="reject-reason">
          <strong>Alasan Penolakan:</strong> ${order.reject_reason}
        </div>
      </div>
    ` : '';

    const confirmButton = order.needs_confirmation ? `
      <button class="btn-confirm" onclick="confirmOrderReceipt(${order.order_id})">
        Konfirmasi Penerimaan
      </button>
    ` : '';

    const deliveryInfo = order.status === 'on_delivery' && order.delivery_time ? `
      <div class="delivery-info">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M12 8V12L15 15M21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12Z" stroke="currentColor" stroke-width="2"/>
        </svg>
        <span>Estimasi tiba: ${formatDate(order.delivery_time)}</span>
      </div>
    ` : '';

    return `
      <div class="order-card">
        <div class="order-header">
          <div class="order-info">
            <span class="order-id">Order #${order.order_id}</span>
            <span class="order-date">${formatDate(order.created_at)}</span>
          </div>
          <div class="order-status-badge ${statusInfo.class}">${statusInfo.label}</div>
        </div>
        <div class="order-body">
          <div class="order-store-name">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M3 9L12 2L21 9V20C21 20.6 20.6 21 20 21H4C3.4 21 3 20.6 3 20V9Z" stroke="currentColor" stroke-width="2"/>
            </svg>
            <a href="/store-detail.html?id=${order.store_id}" class="store-name-link">${order.store_name}</a>
          </div>
          
          ${createProductThumbnails(order.products)}
          
          <div class="order-summary">
            <div class="summary-left">
              <span class="item-count">${order.item_count} item</span>
            </div>
            <div class="order-total">Total: ${formatPrice(order.total_price)}</div>
          </div>
          
          ${deliveryInfo}
          ${rejectInfo}
          
          <div class="order-actions">
            <button class="btn-detail" onclick="showOrderDetail(${order.order_id})">
              Lihat Detail
            </button>
            ${confirmButton}
          </div>
        </div>
      </div>
    `;
  }

  // Render orders
  function renderOrders(orders) {
    if (!orders || orders.length === 0) {
      // Check if we have any orders at all (before filtering)
      const hasOrdersInGeneral = allOrders && allOrders.length > 0;
      
      // Update empty state message based on context
      if (hasOrdersInGeneral) {
        // Filtered but no results
        elements.emptyState.querySelector('h2').textContent = 'Tidak Ada Pesanan';
        elements.emptyState.querySelector('p').textContent = 'Tidak ada pesanan yang sesuai dengan filter yang dipilih';
        // Hide the "Mulai Belanja" button when filtering
        const shopButton = elements.emptyState.querySelector('.btn-primary');
        if (shopButton) {
          shopButton.classList.add('display-none');
          shopButton.classList.remove('display-inline-block');
        }
      } else {
        // No orders at all
        elements.emptyState.querySelector('h2').textContent = 'Belum Ada Pesanan';
        elements.emptyState.querySelector('p').textContent = 'Anda belum melakukan pemesanan apapun';
        // Show the "Mulai Belanja" button when no orders at all
        const shopButton = elements.emptyState.querySelector('.btn-primary');
        if (shopButton) {
          shopButton.classList.add('display-inline-block');
          shopButton.classList.remove('display-none');
        }
      }
      
      showEmptyState(hasOrdersInGeneral);
      return;
    }

    const ordersHTML = orders.map(order => createOrderCard(order)).join('');
    elements.ordersList.innerHTML = ordersHTML;
    showOrdersContent();
  }

  // Load orders with filters
  async function loadOrders() {
    try {
      showLoadingState();

      const params = new URLSearchParams();
      if (currentFilters.status !== 'all') {
        params.append('status', currentFilters.status);
      }
      params.append('sort', currentFilters.sort);

      const response = await AjaxUtils.get(`${API_BASE_URL}/orders?${params.toString()}`, {
        credentials: true
      });

      if (response.data && response.data.success) {
        allOrders = response.data.data.orders;
        renderOrders(allOrders);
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

  // Show order detail in modal
  window.showOrderDetail = async function(orderId) {
    try {
      const response = await AjaxUtils.get(`${API_BASE_URL}/orders/${orderId}`, {
        credentials: true
      });

      if (response.data && response.data.success) {
        const order = response.data.data.order;
        renderOrderDetail(order);
        elements.orderModal.classList.remove('hidden');
      } else {
        showToast('Gagal memuat detail pesanan', 'error');
      }
    } catch (error) {
      console.error('Error loading order detail:', error);
      showToast('Gagal memuat detail pesanan', 'error');
    }
  };

  // Render order detail in modal
  function renderOrderDetail(order) {
    const statusInfo = getStatusInfo(order.status);
    
    const rejectInfo = order.status === 'rejected' && order.reject_reason ? `
      <div class="detail-section reject-section">
        <h3>Informasi Penolakan</h3>
        <div class="refund-info">
          <div class="refund-amount">
            <strong>Dana Dikembalikan:</strong>
            <span>${formatPrice(order.total_price)}</span>
          </div>
          <div class="reject-reason">
            <strong>Alasan Penolakan:</strong>
            <p>${order.reject_reason}</p>
          </div>
        </div>
      </div>
    ` : '';

    const deliveryInfo = order.status === 'on_delivery' && order.delivery_time ? `
      <div class="detail-section">
        <h3>Estimasi Pengiriman</h3>
        <p class="delivery-time">${formatDate(order.delivery_time)}</p>
        ${order.needs_confirmation ? '<p class="confirmation-note">Waktu pengiriman telah terlewati. Mohon konfirmasi penerimaan barang.</p>' : ''}
      </div>
    ` : '';

    const confirmButton = order.needs_confirmation ? `
      <button class="btn-confirm-modal" onclick="confirmOrderReceipt(${order.order_id})">
        Konfirmasi Penerimaan Barang
      </button>
    ` : '';

    const detailHTML = `
      <div class="order-detail-content">
        <div class="detail-header">
          <div>
            <h3>Order #${order.order_id}</h3>
            <p class="order-date">${formatDate(order.created_at)}</p>
          </div>
          <div class="order-status-badge ${statusInfo.class}">${statusInfo.label}</div>
        </div>
        
        <div class="detail-section">
          <h3>Informasi Toko</h3>
          <div class="store-info">
            <strong><a href="/store-detail.html?id=${order.store_id}" class="store-name-link">${order.store_name}</a></strong>
            ${order.store_description ? `<p>${order.store_description}</p>` : ''}
          </div>
        </div>
        
        <div class="detail-section">
          <h3>Produk yang Dibeli</h3>
          <div class="order-items">
            ${order.items.map(item => {
              const imageUrl = item.main_image_path ? backendBaseUrl + item.main_image_path : '/public/images/placeholder.jpg';
              return `
              <div class="order-item">
                <img src="${imageUrl}" alt="${item.product_name}">
                <div class="item-info">
                  <h4>${item.product_name}</h4>
                  <p>${item.description || ''}</p>
                  <div class="item-price">
                    <span class="qty">${item.quantity} x ${formatPrice(item.price_at_order)}</span>
                    <span class="subtotal">${formatPrice(item.subtotal)}</span>
                  </div>
                </div>
              </div>
            `;
            }).join('')}
          </div>
          <div class="order-total-detail">
            <strong>Total Pembayaran:</strong>
            <span>${formatPrice(order.total_price)}</span>
          </div>
        </div>
        
        <div class="detail-section">
          <h3>Alamat Pengiriman</h3>
          <p class="shipping-address">${order.shipping_address.replace(/\n/g, '<br>')}</p>
        </div>
        
        ${deliveryInfo}
        ${rejectInfo}
        
        ${confirmButton}
      </div>
    `;
    
    elements.orderDetails.innerHTML = detailHTML;
  }

  // Show confirmation modal
  function showConfirmModal(orderId) {
    return new Promise((resolve) => {
      // Show modal
      elements.confirmModal.classList.remove('hidden');

      // Setup handlers
      const handleConfirm = () => {
        cleanup();
        resolve(true);
      };

      const handleCancel = () => {
        cleanup();
        resolve(false);
      };

      const cleanup = () => {
        elements.confirmOk.removeEventListener('click', handleConfirm);
        elements.confirmCancel.removeEventListener('click', handleCancel);
        elements.confirmModal.classList.add('hidden');
      };

      // Add event listeners
      elements.confirmOk.addEventListener('click', handleConfirm);
      elements.confirmCancel.addEventListener('click', handleCancel);
      
      // Close on overlay click
      const overlay = elements.confirmModal.querySelector('.modal-overlay');
      const closeBtn = elements.confirmModal.querySelector('.modal-close');
      
      const handleOverlayClick = () => {
        cleanup();
        resolve(false);
      };
      
      overlay.addEventListener('click', handleOverlayClick, { once: true });
      closeBtn.addEventListener('click', handleOverlayClick, { once: true });
    });
  }

  // Confirm order receipt
  window.confirmOrderReceipt = async function(orderId) {
    const confirmed = await showConfirmModal(orderId);
    
    if (!confirmed) {
      return;
    }

    try {
      const response = await AjaxUtils.post(
        `${API_BASE_URL}/orders/${orderId}/confirm-receipt`,
        {},
        { credentials: true }
      );

      if (response.data && response.data.success) {
        showToast('Pesanan berhasil dikonfirmasi');
        elements.orderModal.classList.add('hidden');
        await loadOrders();
      } else {
        showToast(response.data?.message || 'Gagal mengkonfirmasi pesanan', 'error');
      }
    } catch (error) {
      console.error('Error confirming order:', error);
      showToast('Gagal mengkonfirmasi pesanan', 'error');
    }
  };

  // Close modal
  function setupModalHandlers() {
    const modalClose = document.querySelector('.modal-close');
    const modalOverlay = document.querySelector('.modal-overlay');
    
    if (modalClose) {
      modalClose.addEventListener('click', () => {
        elements.orderModal.classList.add('hidden');
      });
    }
    
    if (modalOverlay) {
      modalOverlay.addEventListener('click', () => {
        elements.orderModal.classList.add('hidden');
      });
    }
  }

  // Setup filter handlers
  function setupFilterHandlers() {
    elements.statusFilter.addEventListener('change', (e) => {
      currentFilters.status = e.target.value;
      loadOrders();
    });
    
    elements.sortOrder.addEventListener('change', (e) => {
      currentFilters.sort = e.target.value;
      loadOrders();
    });
  }

  // Initialize page
  async function init() {
    showLoadingState();

    try {
      // Check authentication
      currentUser = await checkAuth();

      if (!currentUser) {
        window.location.href = '/login';
        return;
      }

      // Check if user is a buyer
      if (currentUser.role !== 'BUYER') {
        // Redirect sellers to their dashboard
        window.location.href = '/seller-dashboard';
        return;
      }

      // Setup handlers
      setupModalHandlers();
      setupFilterHandlers();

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
