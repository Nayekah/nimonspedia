// profile.js - Profile management functionality
(function() {
    'use strict';

    const backendBaseUrl = API_BASE_URL.replace(/\/api$/, '');

    let currentUser = null;
    let pendingAction = null;

    // Password validation regex
    const passwordRegex = {
        length: /.{8,}/,
        uppercase: /[A-Z]/,
        lowercase: /[a-z]/,
        number: /[0-9]/,
        symbol: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/
    };

    // Initialize profile page
    function init() {
        // Check authentication
        checkAuth().then(function(user) {
            if (!user) {
                window.location.href = '/login';
                return;
            }

            // Check if buyer
            if (user.role !== 'BUYER') {
                // Redirect sellers to their dashboard
                window.location.href = '/seller-dashboard';
                return;
            }

            currentUser = user;
            // Ensure form posts to backend origin
            const profileForm = document.getElementById('profileForm');
            if (profileForm) {
                profileForm.action = backendBaseUrl + '/profile/update';
            }
            loadUserProfile();
            setupEventListeners();
        }).catch(function() {
            window.location.href = '/login';
        });
    }

    // Load user profile data
    function loadUserProfile() {
        document.getElementById('name').value = currentUser.name || '';
        document.getElementById('email').value = currentUser.email || '';
        document.getElementById('address').value = currentUser.address || '';
        
        // Load push notification preferences from Node.js backend
        const nodeBackendUrl = (API_BASE_URL.replace(/\/api$/, '') || 'http://localhost:3000') + ':3111';
        AjaxUtils.get(nodeBackendUrl + '/api/node/push/preferences', {
            credentials: true
        })
        .then(function(response) {
            if (response.data.success && response.data.data) {
                const prefs = response.data.data;
                document.getElementById('notifChat').checked = prefs.chat_enabled === true;
                document.getElementById('notifAuction').checked = prefs.auction_enabled === true;
                document.getElementById('notifOrder').checked = prefs.order_enabled === true;
            } else {
                // Default to all enabled if no preferences found
                document.getElementById('notifChat').checked = true;
                document.getElementById('notifAuction').checked = true;
                document.getElementById('notifOrder').checked = true;
            }
        })
        .catch(function(error) {
            console.error('Error loading push preferences:', error);
            // Default to all enabled on error
            document.getElementById('notifChat').checked = true;
            document.getElementById('notifAuction').checked = true;
            document.getElementById('notifOrder').checked = true;
        });
    }

    // Setup event listeners
    function setupEventListeners() {
        // Profile form submit
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', handleProfileSubmit);
        }

        // Password form submit
        const passwordForm = document.getElementById('passwordForm');
        if (passwordForm) {
            passwordForm.addEventListener('submit', handlePasswordSubmit);
        }
        
        // Notification form submit
        const notificationForm = document.getElementById('notificationForm');
        if (notificationForm) {
            notificationForm.addEventListener('submit', handleNotificationSubmit);
        }

        // Password visibility toggles
        const passwordToggles = document.querySelectorAll('.password-toggle');
        passwordToggles.forEach(function(toggle) {
            toggle.addEventListener('click', function() {
                togglePasswordVisibility(this);
            });
        });

        // Password validation on input
        const newPasswordInput = document.getElementById('newPassword');
        if (newPasswordInput) {
            newPasswordInput.addEventListener('input', function() {
                validatePasswordRequirements(this.value);
            });
        }

        // Confirm password validation
        const confirmPasswordInput = document.getElementById('confirmPassword');
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('input', function() {
                validatePasswordMatch();
            });
        }
    }

    // Toggle password visibility
    function togglePasswordVisibility(button) {
        const targetId = button.dataset.target;
        const input = document.getElementById(targetId);
        const eyeIcon = button.querySelector('.eye-icon');
        const eyeOffIcon = button.querySelector('.eye-off-icon');

        if (input.type === 'password') {
            input.type = 'text';
            eyeIcon.classList.add('hidden');
            eyeOffIcon.classList.remove('hidden');
        } else {
            input.type = 'password';
            eyeIcon.classList.remove('hidden');
            eyeOffIcon.classList.add('hidden');
        }
    }

    // Validate password requirements
    function validatePasswordRequirements(password) {
        const requirements = {
            length: passwordRegex.length.test(password),
            uppercase: passwordRegex.uppercase.test(password),
            lowercase: passwordRegex.lowercase.test(password),
            number: passwordRegex.number.test(password),
            symbol: passwordRegex.symbol.test(password)
        };

        // Update UI for each requirement
        Object.keys(requirements).forEach(function(key) {
            const element = document.getElementById('req-' + key);
            if (element) {
                if (requirements[key]) {
                    element.classList.add('valid');
                } else {
                    element.classList.remove('valid');
                }
            }
        });

        return Object.values(requirements).every(function(val) { return val; });
    }

    // Validate password match
    function validatePasswordMatch() {
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const confirmPasswordError = document.getElementById('confirmPasswordError');
        const confirmPasswordInput = document.getElementById('confirmPassword');

        if (confirmPassword && newPassword !== confirmPassword) {
            confirmPasswordError.textContent = 'Password tidak cocok';
            confirmPasswordError.classList.add('show');
            confirmPasswordInput.classList.add('error');
            return false;
        } else {
            confirmPasswordError.classList.remove('show');
            confirmPasswordInput.classList.remove('error');
            return true;
        }
    }

    // Handle profile form submit
    function handleProfileSubmit(e) {
        e.preventDefault();

        // Clear previous errors
        clearErrors();

        const formData = {
            name: document.getElementById('name').value.trim(),
            address: document.getElementById('address').value.trim()
        };

        // Validate
        let hasError = false;

        if (!formData.name) {
            showFieldError('name', 'Nama harus diisi');
            hasError = true;
        }

        if (!formData.address) {
            showFieldError('address', 'Alamat harus diisi');
            hasError = true;
        }

        if (hasError) return;

        // Show confirmation modal
        showConfirmModal(
            'Konfirmasi Perubahan',
            'Apakah Anda yakin ingin menyimpan perubahan profil?',
            function() {
                saveProfile(formData);
            }
        );
    }

    // Save profile
    function saveProfile(formData) {
        const submitBtn = document.getElementById('saveProfileBtn');
        const btnText = submitBtn.querySelector('.btn-text');
        const btnLoading = submitBtn.querySelector('.btn-loading');
        const confirmBtn = document.getElementById('confirmModalBtn');
        const confirmBtnText = confirmBtn.querySelector('.btn-text');
        const confirmBtnLoading = confirmBtn.querySelector('.btn-loading');

        // Loading states
        submitBtn.disabled = true;
        confirmBtn.disabled = true;
        btnText.classList.add('hidden');
        btnLoading.classList.remove('hidden');
        confirmBtnText.classList.add('hidden');
        confirmBtnLoading.classList.remove('hidden');

        // Submit the form normally
        const form = document.getElementById('profileForm');
        // Ensure values are set
        form.querySelector('#name').value = formData.name;
        form.querySelector('#address').value = formData.address;

        form.submit();
    }

    // Handle password form submit
    function handlePasswordSubmit(e) {
        e.preventDefault();

        // Clear previous errors
        clearErrors();

        const formData = {
            oldPassword: document.getElementById('oldPassword').value,
            newPassword: document.getElementById('newPassword').value,
            confirmPassword: document.getElementById('confirmPassword').value
        };

        // Validate
        let hasError = false;

        if (!formData.oldPassword) {
            showFieldError('oldPassword', 'Password lama harus diisi');
            hasError = true;
        }

        if (!formData.newPassword) {
            showFieldError('newPassword', 'Password baru harus diisi');
            hasError = true;
        } else if (!validatePasswordRequirements(formData.newPassword)) {
            showFieldError('newPassword', 'Password tidak memenuhi persyaratan');
            hasError = true;
        }

        if (!formData.confirmPassword) {
            showFieldError('confirmPassword', 'Konfirmasi password harus diisi');
            hasError = true;
        } else if (!validatePasswordMatch()) {
            hasError = true;
        }

        if (hasError) return;

        // Show confirmation modal
        showConfirmModal(
            'Konfirmasi Ubah Password',
            'Apakah Anda yakin ingin mengubah password? Anda akan diminta login ulang setelah perubahan berhasil.',
            function() {
                changePassword(formData);
            }
        );
    }
    
    function handleNotificationSubmit(e) {
        e.preventDefault();

        const formData = {
            notif_chat: document.getElementById('notifChat').checked,
            notif_auction: document.getElementById('notifAuction').checked,
            notif_order: document.getElementById('notifOrder').checked
        };

        const saveBtn = document.getElementById('saveNotificationBtn');
        const btnText = saveBtn.querySelector('.btn-text');
        const btnLoading = saveBtn.querySelector('.btn-loading');

        saveBtn.disabled = true;
        btnText.classList.add('hidden');
        btnLoading.classList.remove('hidden');

        // Save to Node.js backend
        const nodeBackendUrl = (API_BASE_URL.replace(/\/api$/, '') || 'http://localhost:3000') + ':3111';
        AjaxUtils.put(nodeBackendUrl + '/api/node/push/preferences', {
            chat_enabled: formData.notif_chat,
            auction_enabled: formData.notif_auction,
            order_enabled: formData.notif_order
        }, {
            credentials: true
        })
            .then(function(response) {
                if (response.data.success) {
                    currentUser.notif_chat = formData.notif_chat;
                    currentUser.notif_auction = formData.notif_auction;
                    currentUser.notif_order = formData.notif_order;

                    showToast('Pengaturan notifikasi berhasil disimpan', 'success');
                } else {
                    showToast(response.data.message || 'Gagal menyimpan pengaturan notifikasi', 'error');
                }
            })
            .catch(function(error) {
                console.error('Error saving notification settings:', error);
                showToast('Gagal menyimpan pengaturan notifikasi', 'error');
            })
            .finally(function() {
                saveBtn.disabled = false;
                btnText.classList.remove('hidden');
                btnLoading.classList.add('hidden');
            });
    }

    // Change password
    function changePassword(formData) {
        const submitBtn = document.getElementById('savePasswordBtn');
        const btnText = submitBtn.querySelector('.btn-text');
        const btnLoading = submitBtn.querySelector('.btn-loading');
        const confirmBtn = document.getElementById('confirmModalBtn');
        const confirmBtnText = confirmBtn.querySelector('.btn-text');
        const confirmBtnLoading = confirmBtn.querySelector('.btn-loading');

        submitBtn.disabled = true;
        confirmBtn.disabled = true;
        btnText.classList.add('hidden');
        btnLoading.classList.remove('hidden');
        confirmBtnText.classList.add('hidden');
        confirmBtnLoading.classList.remove('hidden');

        AjaxUtils.post(API_BASE_URL + '/user/change-password', {
            old_password: formData.oldPassword,
            new_password: formData.newPassword,
            confirm_password: formData.confirmPassword
        }, {
            credentials: true
        })
        .then(function(response) {
            if (response.data.success) {
                closeConfirmModal();
                showToast('Password berhasil diubah. Silakan login kembali.', 'success');
                
                // Redirect to login after 2 seconds
                setTimeout(function() {
                    window.location.href = '/login';
                }, 2000);
            } else {
                closeConfirmModal();
                showToast(response.data.message || 'Gagal mengubah password', 'error');
            }
        })
        .catch(function(error) {
            closeConfirmModal();
            if (error.status === 401) {
                showFieldError('oldPassword', 'Password lama tidak sesuai');
            } else {
                showToast(error.data?.message || 'Terjadi kesalahan', 'error');
            }
        })
        .finally(function() {
            submitBtn.disabled = false;
            confirmBtn.disabled = false;
            btnText.classList.remove('hidden');
            btnLoading.classList.add('hidden');
            confirmBtnText.classList.remove('hidden');
            confirmBtnLoading.classList.add('hidden');
        });
    }

    // Show confirmation modal
    function showConfirmModal(title, message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        const modalTitle = document.getElementById('confirmModalTitle');
        const modalMessage = document.getElementById('confirmModalMessage');
        const confirmBtn = document.getElementById('confirmModalBtn');

        modalTitle.textContent = title;
        modalMessage.textContent = message;
        
        // Store the callback
        pendingAction = onConfirm;

        // Setup confirm button click
        confirmBtn.onclick = function() {
            if (pendingAction) {
                pendingAction();
            }
        };

        modal.classList.remove('hidden');
    }

    // Close confirmation modal
    window.closeConfirmModal = function() {
        const modal = document.getElementById('confirmModal');
        modal.classList.add('hidden');
        pendingAction = null;
    };

    // Show field error
    function showFieldError(fieldName, message) {
        const errorElement = document.getElementById(fieldName + 'Error');
        const inputElement = document.getElementById(fieldName);
        
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.classList.add('show');
        }
        
        if (inputElement) {
            inputElement.classList.add('error');
        }
    }

    // Clear all errors
    function clearErrors() {
        const errorMessages = document.querySelectorAll('.error-message');
        errorMessages.forEach(function(error) {
            error.classList.remove('show');
        });

        const errorInputs = document.querySelectorAll('.form-input.error, .form-textarea.error');
        errorInputs.forEach(function(input) {
            input.classList.remove('error');
        });
    }

    // Show toast notification
    function showToast(message, type) {
        const toast = document.createElement('div');
        toast.className = 'toast-profile ' + (type || 'success');
        toast.textContent = message;

        document.body.appendChild(toast);

        setTimeout(function() {
            toast.classList.add('slide-out-to-top');
            setTimeout(function() {
                if (document.body.contains(toast)) {
                    document.body.removeChild(toast);
                }
            }, 300);
        }, 4000);
    }

    // Handle toast from server redirects via query params
    function handleServerFeedback() {
        const params = new URLSearchParams(window.location.search);
        const status = params.get('profile');
        const message = params.get('message');
        if (status === 'success') {
            showToast('Profil berhasil diperbarui', 'success');
            // Clean URL
            history.replaceState({}, document.title, window.location.pathname);
        } else if (status === 'error') {
            showToast(decodeURIComponent(message || 'Gagal memperbarui profil'), 'error');
            history.replaceState({}, document.title, window.location.pathname);
        }
    }

    // Auto-initialize
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { init(); handleServerFeedback(); });
    } else {
        init();
        handleServerFeedback();
    }
})();