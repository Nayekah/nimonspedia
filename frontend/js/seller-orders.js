(function() {
    'use strict';
    
    const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');
    const elements = {};
    const state = {
        currentStatus: 'all',
        searchTerm: '',
        currentPage: 1,
        perPage: 10,
        totalPages: 1,
        isLoading: false,
        activeModal: null,
        activeOrderId: null,
        toastTimer: null
    };

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        cacheElements();
        bindEvents();
        initializeUser();
    }

    function cacheElements() {
        elements.logoutButton = document.getElementById('logoutButton');
        elements.navBalance = document.getElementById('storeBalance');
        elements.statusTabs = document.getElementById('statusTabs');
        elements.searchInput = document.getElementById('searchInput');
        elements.loading = document.getElementById('orderLoading');
        elements.content = document.getElementById('orderContent');
        elements.tableBody = document.getElementById('orderTableBody');
        elements.emptyState = document.getElementById('orderEmptyState');
        elements.pagination = document.getElementById('orderPagination');
        elements.alert = document.getElementById('orderAlert');
        elements.toast = document.getElementById('toastNotification');
        elements.toastMessage = document.getElementById('toastMessage');

        // Modals
        elements.modalBackdrop = document.getElementById('modalBackdrop');
        elements.modals = {
            detail: document.getElementById('detailModal'),
            approve: document.getElementById('approveModal'),
            reject: document.getElementById('rejectModal'),
            ship: document.getElementById('shipModal')
        };
        elements.rejectReasonInput = document.getElementById('rejectReason');
        elements.deliveryTimeInput = document.getElementById('deliveryTime');
        elements.confirmApproveButton = document.getElementById('confirmApproveButton');
        elements.confirmRejectButton = document.getElementById('confirmRejectButton');
        elements.confirmShipButton = document.getElementById('confirmShipButton');
    }

    function bindEvents() {
        elements.logoutButton.addEventListener('click', () => logout());
        
        // Filter Tab
        elements.statusTabs.addEventListener('click', e => {
            if (e.target.classList.contains('order-tab-btn')) {
                const status = e.target.dataset.status;
                if (status !== state.currentStatus) {
                    elements.statusTabs.querySelector('.active').classList.remove('active');
                    e.target.classList.add('active');
                    state.currentStatus = status;
                    state.currentPage = 1;
                    fetchOrders();
                }
            }
        });

        // Search
        elements.searchInput.addEventListener('input', debounce(e => {
            state.searchTerm = e.target.value;
            state.currentPage = 1;
            fetchOrders();
        }, 500));
        
        // Klik di dalam tabel (delegasi event)
        elements.tableBody.addEventListener('click', handleTableClick);
        
        // Modal close buttons
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', e => {
                const modalId = e.target.dataset.modalId;
                if (modalId) {
                    closeModal(elements.modals[modalId.replace('Modal', '')]);
                }
            });
        });

        // Close modal when clicking backdrop (outside modal)
        elements.modalBackdrop.addEventListener('click', e => {
            if (e.target === elements.modalBackdrop) {
                closeModal(state.activeModal);
            }
        });

        elements.confirmApproveButton.addEventListener('click', handleConfirmApprove);
        elements.confirmRejectButton.addEventListener('click', handleConfirmReject);
        elements.confirmShipButton.addEventListener('click', handleConfirmShip);
    }

    function initializeUser() {
        setLoading(true);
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
            fetchOrders();
        }).catch(() => {
            window.location.href = '/login';
        });
    }

    function fetchStoreBalance() {
        AjaxUtils.get(API_BASE_URL + '/seller/dashboard', { credentials: true })
            .then(res => {
                if(res.data.success) {
                    elements.navBalance.textContent = 'Balance: ' + formatCurrency(res.data.data.store.balance || 0);
                }
            }).catch(console.error);
    }

    function fetchOrders() {
        setLoading(true);
        clearAlert();

        const params = new URLSearchParams();
        params.append('status', state.currentStatus);
        params.append('page', state.currentPage);
        params.append('per_page', state.perPage);
        if (state.searchTerm) {
            params.append('search', state.searchTerm);
        }

        AjaxUtils.get(API_BASE_URL + '/seller/orders?' + params.toString(), { credentials: true })
            .then(res => {
                if (res.data.success) {
                    state.totalPages = res.data.data.pagination.pages;
                    renderOrders(res.data.data.orders);
                    renderPagination(res.data.data.pagination);
                } else {
                    showAlert(res.data.message || 'Gagal memuat pesanan', 'error');
                }
            })
            .catch(err => showAlert(getErrorMessage(err), 'error'))
            .finally(() => setLoading(false));
    }

    function renderOrders(orders) {
        elements.tableBody.innerHTML = '';
        if (orders.length === 0) {
            elements.emptyState.classList.remove('seller-hidden');
            return;
        }
        elements.emptyState.classList.add('seller-hidden');
        
        const statusMap = {
            waiting_approval: { text: 'Menunggu', class: 'status-waiting' },
            approved: { text: 'Disetujui', class: 'status-approved' },
            rejected: { text: 'Ditolak', class: 'status-rejected' },
            on_delivery: { text: 'Dikirim', class: 'status-delivery' },
            received: { text: 'Diterima', class: 'status-received' }
        };

        orders.forEach(order => {
            const row = document.createElement('tr');
            const status = statusMap[order.status] || { text: order.status, class: '' };
            
            let actions = `<button class="order-action-btn order-action-detail" data-action="detail" data-id="${order.order_id}">Detail</button>`;
            
            if (order.status === 'waiting_approval') {
                actions += `
                    <button class="order-action-btn order-action-approve" data-action="approve" data-id="${order.order_id}">Approve</button>
                    <button class="order-action-btn order-action-reject" data-action="reject" data-id="${order.order_id}">Reject</button>
                `;
            }
            if (order.status === 'approved') {
                actions += `
                    <button class="order-action-btn order-action-ship" data-action="ship" data-id="${order.order_id}">Kirim</button>
                `;
            }
            
            row.innerHTML = `
                <td>#${order.order_id}</td>
                <td>${new Date(order.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric'})}</td>
                <td>${order.buyer_name || 'N/A'}</td>
                <td>${formatCurrency(order.total_price)}</td>
                <td><span class="seller-badge ${status.class}">${status.text}</span></td>
                <td><div class="order-actions">${actions}</div></td>
            `;
            elements.tableBody.appendChild(row);
        });
    }
    
    function renderPagination(pagination) {
        elements.pagination.innerHTML = '';
        if (pagination.pages <= 1) return;

        // Tombol "Sebelumnya"
        const prevBtn = document.createElement('button');
        prevBtn.className = 'page-btn';
        prevBtn.textContent = '‹';
        prevBtn.disabled = pagination.page === 1;
        prevBtn.addEventListener('click', () => {
            state.currentPage--;
            fetchOrders();
        });
        elements.pagination.appendChild(prevBtn);

        // Teks halaman
        const pageInfo = document.createElement('span');
        pageInfo.textContent = `Halaman ${pagination.page} dari ${pagination.pages}`;
        pageInfo.className = 'page-info';
        elements.pagination.appendChild(pageInfo);

        // Tombol "Berikutnya"
        const nextBtn = document.createElement('button');
        nextBtn.className = 'page-btn';
        nextBtn.textContent = '›';
        nextBtn.disabled = pagination.page >= pagination.pages;
        nextBtn.addEventListener('click', () => {
            state.currentPage++;
            fetchOrders();
        });
        elements.pagination.appendChild(nextBtn);
    }
    
    function handleTableClick(e) {
        const target = e.target;
        if (!target.classList.contains('order-action-btn')) return;

        const action = target.dataset.action;
        const id = target.dataset.id;
        state.activeOrderId = id;

        if (action === 'approve') {
            document.getElementById('approveModalTitle').textContent = `Setujui Pesanan #${id}`;
            openModal(elements.modals.approve);
        } else if (action === 'reject') {
            document.getElementById('rejectModalTitle').textContent = `Tolak Pesanan #${id}`;
            elements.rejectReasonInput.value = '';
            clearFieldError('rejectReason');
            openModal(elements.modals.reject);
        } else if (action === 'ship') {
            document.getElementById('shipModalTitle').textContent = `Atur Pengiriman #${id}`;
            elements.deliveryTimeInput.value = '';
            clearFieldError('deliveryTime');
            openModal(elements.modals.ship);
        } else if (action === 'detail') {
            fetchOrderDetail(id);
        }
    }

    function handleConfirmApprove() {
        if (!state.activeOrderId) {
            showAlert('Order tidak ditemukan. Silakan pilih ulang.', 'error');
            return;
        }
        console.log('Approving order:', state.activeOrderId);
        callApi(
            API_BASE_URL + `/seller/orders/${state.activeOrderId}/approve`,
            'POST',
            {},
            'Pesanan berhasil disetujui',
            elements.modals.approve
        ).catch(err => {
            console.error('Approve error:', err);
            handleApiError(err);
        });
    }
    
    function handleConfirmReject() {
        const reason = elements.rejectReasonInput.value.trim();
        if (!reason) {
            showFieldError('rejectReason', 'Alasan tidak boleh kosong.');
            return;
        }
        clearFieldError('rejectReason');
        if (!state.activeOrderId) {
            showAlert('Order tidak ditemukan. Silakan pilih ulang.', 'error');
            return;
        }
        console.log('Rejecting order:', state.activeOrderId, 'Reason:', reason);
        callApi(
            API_BASE_URL + `/seller/orders/${state.activeOrderId}/reject`,
            'POST',
            { reason: reason },
            'Pesanan berhasil ditolak',
            elements.modals.reject
        ).catch(err => {
            console.error('Reject error:', err);
            if (err && err.status === 422) {
                const message = err.data?.message || 'Alasan penolakan wajib diisi.';
                showFieldError('rejectReason', message);
                showAlert(message, 'error');
                return;
            }
            handleApiError(err);
        });
    }
    
    function handleConfirmShip() {
        const time = elements.deliveryTimeInput.value;
        if (!time) {
            showFieldError('deliveryTime', 'Waktu tidak boleh kosong.');
            return;
        }
        clearFieldError('deliveryTime');
        if (!state.activeOrderId) {
            showAlert('Order tidak ditemukan. Silakan pilih ulang.', 'error');
            return;
        }
        callApi(
            API_BASE_URL + `/seller/orders/${state.activeOrderId}/ship`, 
            'POST', 
            { delivery_time: time }, 
            'Pesanan diatur untuk dikirim',
            elements.modals.ship
        ).catch(err => {
            if (err && err.status === 422) {
                const message = err.data?.message || 'Waktu pengiriman tidak valid.';
                showFieldError('deliveryTime', message);
                showAlert(message, 'error');
                return;
            }
            handleApiError(err);
        });
    }
    
    function fetchOrderDetail(orderId) {
        AjaxUtils.get(API_BASE_URL + `/seller/orders/${orderId}`, { credentials: true })
            .then(res => {
                if (res.data.success) {
                    renderOrderDetail(res.data.data);
                    openModal(elements.modals.detail);
                } else {
                    showAlert(res.data.message, 'error');
                }
            })
            .catch(err => showAlert(getErrorMessage(err), 'error'));
    }
    
    function renderOrderDetail(order) {
        document.getElementById('detailModalTitle').textContent = `Detail Order #${order.order_id}`;
        const body = document.getElementById('detailModalBody');
        
        let itemsHtml = order.items.map(item => `
            <div class="order-item-detail">
                <img src="${item.main_image_path ? backendBaseUrl + item.main_image_path : '/public/images/placeholder.png'}" alt="${item.product_name}">
                <div>
                    <strong>${item.product_name}</strong>
                    <p>${item.quantity} x ${formatCurrency(item.price_at_order)} = ${formatCurrency(item.subtotal)}</p>
                </div>
            </div>
        `).join('');

        body.innerHTML = `
            <p><strong>Pembeli:</strong> ${order.buyer_name} (${order.buyer_email})</p>
            <p><strong>Alamat Kirim:</strong><br>${order.shipping_address.replace(/\n/g, '<br>')}</p>
            <p><strong>Total Pesanan:</strong> ${formatCurrency(order.total_price)}</p>
            <p><strong>Status:</strong> ${order.status}</p>
            ${order.status === 'rejected' ? `<p><strong>Alasan Ditolak:</strong> ${order.reject_reason}</p>` : ''}
            ${order.status === 'on_delivery' ? `<p><strong>Estimasi Tiba:</strong> ${new Date(order.delivery_time).toLocaleString('id-ID')}</p>` : ''}
            <hr>
            <strong>Item:</strong>
            ${itemsHtml}
        `;
    }

    // --- Helper Generik ---

    function callApi(url, method, data, successMsg, modalToClose = null) {
        return AjaxUtils.request({ url, method, data, credentials: true })
            .then(res => {
                if (res.data && res.data.success) {
                    showToast(successMsg, 'success');
                    if (modalToClose) closeModal(modalToClose);
                    fetchOrders(); // Refresh list
                    return res.data;
                }
                // If response is successful but data.success is false
                const error = {
                    data: res.data || { message: 'Permintaan gagal diproses.' },
                    status: res.status,
                    statusText: res.statusText
                };
                return Promise.reject(error);
            })
            .catch(err => {
                // Handle error - re-throw to be caught by specific handlers
                return Promise.reject(err);
            });
    }

    function handleApiError(err) {
        if (err && err.data && err.data.message) {
            showAlert(err.data.message, 'error');
        } else {
            showAlert(getErrorMessage(err), 'error');
        }
    }
    
    function openModal(modal) {
        elements.modalBackdrop.classList.remove('seller-hidden');
        modal.classList.remove('seller-hidden');
        state.activeModal = modal;
    }
    
    function closeModal(modal) {
        if (!modal) modal = state.activeModal;
        if (modal) {
            modal.classList.add('seller-hidden');
        }
        elements.modalBackdrop.classList.add('seller-hidden');
        state.activeModal = null;
        state.activeOrderId = null;
    }

    function setLoading(isLoading) {
        state.isLoading = isLoading;
        elements.loading.classList.toggle('seller-hidden', !isLoading);
        elements.content.classList.toggle('seller-hidden', isLoading);
    }
    
    function showAlert(message, type = 'error') {
        elements.alert.textContent = message;
        elements.alert.className = `seller-alert ${type === 'success' ? 'seller-alert-success' : 'seller-alert-error'}`;
        elements.alert.classList.remove('seller-hidden');
    }

    function clearAlert() {
        elements.alert.classList.add('seller-hidden');
    }

    function showToast(message, type = 'success') {
        if (state.toastTimer) {
            clearTimeout(state.toastTimer);
            state.toastTimer = null;
        }

        const toastType = type === 'error' ? 'error' : 'success';
        elements.toastMessage.textContent = message;
        elements.toast.className = `toast ${toastType}`;

        // Restart animation by forcing reflow
        void elements.toast.offsetHeight;

        state.toastTimer = setTimeout(() => {
            elements.toast.classList.add('hidden');
            state.toastTimer = null;
        }, 3500);
    }
    
    function showFieldError(field, message) {
        document.getElementById(`error_${field}`).textContent = message;
    }
    function clearFieldError(field) {
        document.getElementById(`error_${field}`).textContent = '';
    }

    function getErrorMessage(error) {
        if (error.data && error.data.message) return error.data.message;
        if (error.message) return error.message;
        return 'Terjadi kesalahan jaringan.';
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value || 0);
    }
    
    function debounce(fn, delay) {
        let timeout;
        return function() {
            const args = arguments;
            clearTimeout(timeout);
            timeout = setTimeout(() => fn.apply(null, args), delay);
        };
    }
})();
