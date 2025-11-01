let appToastTimer = null;

function ensureAppToastStyles() {
    if (document.getElementById('app-toast-style')) {
        return;
    }

    const style = document.createElement('style');
    style.id = 'app-toast-style';
    style.textContent = `
.app-toast {
    position: fixed;
    top: 24px;
    right: 24px;
    min-width: 240px;
    padding: 12px 18px;
    border-radius: 12px;
    background-color: #111827;
    color: #ffffff;
    font-size: 0.95rem;
    font-weight: 600;
    box-shadow: 0 18px 36px rgba(15, 23, 42, 0.2);
    display: flex;
    align-items: center;
    gap: 12px;
    z-index: 10000;
    opacity: 0;
    transform: translateY(-12px);
    pointer-events: none;
    transition: opacity 0.3s ease, transform 0.3s ease;
}

.app-toast--visible {
    opacity: 1;
    transform: translateY(0);
    pointer-events: auto;
}

.app-toast--success {
    background-color: #16a34a;
}

.app-toast--error {
    background-color: #dc2626;
}

.app-toast__message {
    flex: 1;
}
    `.trim();

    if (document.head) {
        document.head.appendChild(style);
    } else {
        document.addEventListener('DOMContentLoaded', function appendToastStyle() {
            document.removeEventListener('DOMContentLoaded', appendToastStyle);
            if (document.head) {
                document.head.appendChild(style);
            }
        });
    }
}

function ensureAppToastElements() {
    ensureAppToastStyles();

    let container = document.getElementById('app-toast');
    let messageEl = null;

    if (!container) {
        container = document.createElement('div');
        container.id = 'app-toast';
        container.className = 'app-toast';
        container.setAttribute('role', 'alert');

        messageEl = document.createElement('span');
        messageEl.className = 'app-toast__message';
        container.appendChild(messageEl);

        document.body.appendChild(container);
    } else {
        messageEl = container.querySelector('.app-toast__message');
        if (!messageEl) {
            messageEl = document.createElement('span');
            messageEl.className = 'app-toast__message';
            container.textContent = '';
            container.appendChild(messageEl);
        }
    }

    return { container, messageEl };
}

function showAppToast(message, type = 'error') {
    const { container, messageEl } = ensureAppToastElements();
    container.classList.remove('app-toast--error', 'app-toast--success');
    container.classList.add(type === 'success' ? 'app-toast--success' : 'app-toast--error');
    messageEl.textContent = message;

    container.classList.add('app-toast--visible');

    if (appToastTimer) {
        clearTimeout(appToastTimer);
    }
    appToastTimer = setTimeout(() => {
        container.classList.remove('app-toast--visible');
        appToastTimer = null;
    }, 3500);
}

function hideAppToast() {
    const container = document.getElementById('app-toast');
    if (!container) {
        return;
    }

    container.classList.remove('app-toast--visible');
    if (appToastTimer) {
        clearTimeout(appToastTimer);
        appToastTimer = null;
    }
}

if (typeof window !== 'undefined') {
    window.AppToast = window.AppToast || {};
    window.AppToast.show = showAppToast;
    window.AppToast.hide = hideAppToast;
}

function showError(message) {
    const errorDiv = document.getElementById('error-message');
    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }
    showAppToast(message, 'error');
}

function hideError() {
    const errorDiv = document.getElementById('error-message');
    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }
    hideAppToast();
}

function showLoginFieldError(input, errorDiv, successDiv, message) {
    if (input) {
        input.classList.remove('success');
        input.classList.add('error');
    }

    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
    }

    if (successDiv) {
        successDiv.textContent = '';
        successDiv.classList.remove('show');
    }
}

function showLoginFieldSuccess(input, errorDiv, successDiv, message) {
    if (input) {
        input.classList.remove('error');
        input.classList.add('success');
    }

    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }

    if (successDiv) {
        if (message) {
            successDiv.textContent = message;
            successDiv.classList.add('show');
        } else {
            successDiv.textContent = '';
            successDiv.classList.remove('show');
        }
    }
}

function clearLoginFieldFeedback(input, errorDiv, successDiv) {
    if (input) {
        input.classList.remove('error', 'success');
        input.setCustomValidity('');
    }

    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }

    if (successDiv) {
        successDiv.textContent = '';
        successDiv.classList.remove('show');
    }
}

function resolveApiErrorMessage(error, fallback) {
    if (!error) {
        return fallback;
    }
    if (error.data && error.data.message) {
        return error.data.message;
    }
    if (error.message) {
        return error.message;
    }
    return fallback;
}

function setLoading(button, isLoading, customText = null) {
    if (isLoading) {
        button.disabled = true;
        const span = button.querySelector('span');
        if (span) {
            button.dataset.originalText = span.textContent;
            span.textContent = customText || 'Memproses...';
        } else {
            button.dataset.originalText = button.textContent;
            button.textContent = customText || 'Memproses...';
        }
        button.classList.add('loading');
    } else {
        button.disabled = false;
        const span = button.querySelector('span');
        if (span) {
            span.textContent = button.dataset.originalText;
        } else {
            button.textContent = button.dataset.originalText;
        }
        button.classList.remove('loading');
    }
}

function setupPasswordToggle() {
    if (document.querySelector('.multistep-register-container')) {
        return;
    }

    const toggleButtons = document.querySelectorAll('.toggle-password');
    toggleButtons.forEach(button => {
        button.addEventListener('click', function() {
            const wrapper = this.closest('.password-wrapper');
            const input = wrapper.querySelector('input');

            if (input.type === 'password') {
                input.type = 'text';
                this.textContent = 'Hide';
            } else {
                input.type = 'password';
                this.textContent = 'Show';
            }
        });
    });
}

function handleLogin() {
    const form = document.getElementById('loginForm');
    const submitBtn = document.getElementById('submitBtn');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const emailErrorDiv = document.getElementById('email-error');
    const emailSuccessDiv = document.getElementById('email-success');
    const passwordErrorDiv = document.getElementById('password-error');
    const passwordSuccessDiv = document.getElementById('password-success');

    setupLoginPasswordToggle();
    setupLoginValidation(emailInput, passwordInput, submitBtn);

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        hideError();

        // Validate before submit
        const emailResult = emailInput ? validateLoginEmail(emailInput) : { valid: true };
        const passwordResult = passwordInput ? validateLoginPassword(passwordInput) : { valid: true };

        if (emailInput) {
            if (emailResult.valid) {
                showLoginFieldSuccess(emailInput, emailErrorDiv, emailSuccessDiv, emailResult.successMessage || '');
            } else {
                const message = emailResult.message || 'Mohon masukkan email yang valid.';
                showLoginFieldError(emailInput, emailErrorDiv, emailSuccessDiv, message);
            }
        }

        if (passwordInput) {
            if (passwordResult.valid) {
                showLoginFieldSuccess(passwordInput, passwordErrorDiv, passwordSuccessDiv, passwordResult.successMessage || '');
            } else {
                const message = passwordResult.message || 'Mohon masukkan password yang valid.';
                showLoginFieldError(passwordInput, passwordErrorDiv, passwordSuccessDiv, message);
            }
        }

        if (!emailResult.valid || !passwordResult.valid) {
            const message = !emailResult.valid
                ? (emailResult.message || 'Mohon masukkan email yang valid.')
                : (passwordResult.message || 'Mohon masukkan password yang valid.');
            showError(message);
            return;
        }

        const formData = {
            email: emailInput.value.trim().toLowerCase(),
            password: passwordInput.value
        };

        setLoading(submitBtn, true, 'Sedang masuk...');

        AjaxUtils.post(API_BASE_URL + '/auth/login', formData, {
            credentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(function(response) {
            const result = response.data;

            if (result.success) {
                setLoading(submitBtn, true, 'Berhasil! Mengalihkan...');
                const userRole = result.data.user.role;

                // Small delay to show success message
                setTimeout(function() {
                    if (userRole === 'SELLER') {
                        window.location.href = '/seller-dashboard';
                    } else {
                        window.location.href = '/products';
                    }
                }, 500);
            } else {
                showError(result.message || 'Login gagal. Periksa email dan kata sandi Anda.');
                setLoading(submitBtn, false);
            }
        })
        .catch(function(error) {
            if (error.data && error.data.message) {
                showError(error.data.message);
            } else {
                showError('Terjadi kesalahan jaringan. Periksa koneksi Anda.');
            }
            setLoading(submitBtn, false);
        });
    });
}

function setupLoginPasswordToggle() {
    const toggleButton = document.querySelector('.toggle-password');
    if (!toggleButton) return;

    toggleButton.addEventListener('click', function(e) {
        e.preventDefault();
        const wrapper = this.closest('.password-input-wrapper');
        const input = wrapper.querySelector('input');
        const eyeOpen = this.querySelector('.eye-open');
        const eyeClosed = this.querySelector('.eye-closed');

        if (input.type === 'password') {
            input.type = 'text';
            if (eyeOpen) eyeOpen.classList.add('hidden');
            if (eyeClosed) eyeClosed.classList.remove('hidden');
        } else {
            input.type = 'password';
            if (eyeOpen) eyeOpen.classList.remove('hidden');
            if (eyeClosed) eyeClosed.classList.add('hidden');
        }
    });
}

function setupRegisterEmailValidation(form) {
    const emailInput = document.getElementById('email');
    if (!form || !emailInput) {
        return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let debounceTimer = null;
    let lastRequestedEmail = '';

    function setEmailValidity(message, report = false) {
        emailInput.setCustomValidity(message || '');
        if (message && report) {
            emailInput.reportValidity();
        }
    }

    function checkEmailAvailability(email) {
        AjaxUtils.get(API_BASE_URL + '/auth/check-email?email=' + encodeURIComponent(email), {
            credentials: true
        })
        .then(function(response) {
            if (emailInput.value.trim() !== email) {
                return;
            }

            if (response.data && response.data.success && response.data.data && response.data.data.available) {
                setEmailValidity('', false);
            } else {
                setEmailValidity('Email sudah terdaftar. Gunakan email lain.', true);
            }
        })
        .catch(function(error) {
            if (emailInput.value.trim() !== email) {
                return;
            }
            const message = resolveApiErrorMessage(error, 'Tidak dapat memeriksa email saat ini.');
            setEmailValidity(message, true);
        });
    }

    emailInput.addEventListener('input', function() {
        const email = emailInput.value.trim();
        clearTimeout(debounceTimer);
        setEmailValidity('', false);

        if (!emailRegex.test(email)) {
            lastRequestedEmail = '';
            return;
        }

        debounceTimer = setTimeout(function() {
            lastRequestedEmail = email;
            checkEmailAvailability(email);
        }, 400);
    });

    emailInput.addEventListener('blur', function() {
        const email = emailInput.value.trim();
        if (emailRegex.test(email) && email !== lastRequestedEmail) {
            lastRequestedEmail = email;
            checkEmailAvailability(email);
        } else if (emailInput.validationMessage) {
            emailInput.reportValidity();
        }
    });

    form.addEventListener('submit', function(e) {
        if (emailInput.validationMessage) {
            emailInput.reportValidity();
            e.preventDefault();
        }
    });
}

function handleRegister() {
    const form = document.getElementById('registerForm');

    if (document.querySelector('.multistep-register-container')) {
        console.log('Multistep form detected - skipping handleRegister initialization');
        return;
    }

    const submitBtn = document.getElementById('submitBtn');
    const roleInputs = document.querySelectorAll('input[name="role"]');
    const sellerFields = document.getElementById('sellerFields');

    setupPasswordToggle();
    setupRegisterEmailValidation(form);

    roleInputs.forEach(function(input) {
        input.addEventListener('change', function() {
            if (this.value === 'SELLER') {
                if (sellerFields) {
                    sellerFields.classList.remove('hidden');
                }
                const storeNameField = document.getElementById('store_name');
                const storeDescField = document.getElementById('store_description');
                if (storeNameField) storeNameField.required = true;
                if (storeDescField) storeDescField.required = true;
            } else {
                if (sellerFields) {
                    sellerFields.classList.add('hidden');
                }
                const storeNameField = document.getElementById('store_name');
                const storeDescField = document.getElementById('store_description');
                if (storeNameField) storeNameField.required = false;
                if (storeDescField) storeDescField.required = false;
            }
        });
    });

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        hideError();

        const role = document.querySelector('input[name="role"]:checked').value;
        const formData = new FormData();

        formData.append('role', role);
        formData.append('name', document.getElementById('name').value);
        formData.append('email', document.getElementById('email').value);
        formData.append('password', document.getElementById('password').value);
        formData.append('confirm_password', document.getElementById('confirm_password').value);
        formData.append('address', document.getElementById('address').value);

        if (role === 'SELLER') {
            formData.append('store_name', document.getElementById('store_name').value);
            formData.append('store_description', document.getElementById('store_description').value);

            const logoFile = document.getElementById('store_logo').files[0];
            if (logoFile) {
                formData.append('store_logo', logoFile);
            }
        }

        setLoading(submitBtn, true);

        AjaxUtils.post(API_BASE_URL + '/auth/register', formData, {
            credentials: true
        })
        .then(function(response) {
            const result = response.data;

            if (result.success) {
                const role = result.data.user.role;
                const destination = role === 'SELLER' ? '/seller-dashboard' : '/products';
                window.location.href = destination;
            } else {
                let errorMessage = result.message || 'Registration failed';
                if (result.data && result.data.errors) {
                    const firstError = Object.values(result.data.errors)[0];
                    if (firstError) {
                        errorMessage = firstError;
                    }
                }

                showError(errorMessage);

                if (errorMessage && errorMessage.toLowerCase().includes('email')) {
                    const emailInput = document.getElementById('email');
                    if (emailInput) {
                        emailInput.setCustomValidity('Email sudah terdaftar. Gunakan email lain.');
                        emailInput.reportValidity();
                    }
                }
                setLoading(submitBtn, false);
            }
        })
        .catch(function(error) {
            const message = resolveApiErrorMessage(error, 'Terjadi kesalahan jaringan. Periksa koneksi Anda.');
            showError(message);

            if (message && message.toLowerCase().includes('email')) {
                const emailInput = document.getElementById('email');
                if (emailInput) {
                    emailInput.setCustomValidity('Email sudah terdaftar. Gunakan email lain.');
                    emailInput.reportValidity();
                }
            }
            setLoading(submitBtn, false);
        });
    });
}

function logout() {
    AjaxUtils.post(API_BASE_URL + '/auth/logout', null, {
        credentials: true
    })
    .then(function(response) {
        const result = response.data;

        if (result.success) {
            window.location.href = '/login';
        }
    })
    .catch(function(error) {
        console.error('Logout error:', error);
        window.location.href = '/login';
    });
}

function checkAuth() {
    return AjaxUtils.get(API_BASE_URL + '/user/me', {
        credentials: true
    })
    .then(function(response) {
        const result = response.data;
        return result.success ? result.data.user : null;
    })
    .catch(function(error) {
        return null;
    });
}

function setupLoginValidation(emailInput, passwordInput, submitBtn) {
    const emailErrorDiv = document.getElementById('email-error');
    const emailSuccessDiv = document.getElementById('email-success');
    const passwordErrorDiv = document.getElementById('password-error');
    const passwordSuccessDiv = document.getElementById('password-success');

    let emailValid = false;
    let passwordValid = false;

    function updateSubmitButton() {
        if (submitBtn) {
            submitBtn.disabled = !(emailValid && passwordValid);
        }
    }

    function validateEmailField(options = {}) {
        if (!emailInput) return;

        const force = options.force === true;
        const value = emailInput.value.trim();

        if (!force && value === '') {
            clearLoginFieldFeedback(emailInput, emailErrorDiv, emailSuccessDiv);
            emailValid = false;
            updateSubmitButton();
            return;
        }

        const result = validateLoginEmail(emailInput);
        emailValid = result.valid;

        if (result.valid) {
            showLoginFieldSuccess(emailInput, emailErrorDiv, emailSuccessDiv, result.successMessage || '');
        } else if (result.message) {
            showLoginFieldError(emailInput, emailErrorDiv, emailSuccessDiv, result.message);
        } else {
            clearLoginFieldFeedback(emailInput, emailErrorDiv, emailSuccessDiv);
        }

        updateSubmitButton();
    }

    function validatePasswordField(options = {}) {
        if (!passwordInput) return;

        const force = options.force === true;
        const value = passwordInput.value;

        if (!force && value === '') {
            clearLoginFieldFeedback(passwordInput, passwordErrorDiv, passwordSuccessDiv);
            passwordValid = false;
            updateSubmitButton();
            return;
        }

        const result = validateLoginPassword(passwordInput);
        passwordValid = result.valid;

        if (result.valid) {
            showLoginFieldSuccess(passwordInput, passwordErrorDiv, passwordSuccessDiv, result.successMessage || '');
        } else if (result.message) {
            showLoginFieldError(passwordInput, passwordErrorDiv, passwordSuccessDiv, result.message);
        } else {
            clearLoginFieldFeedback(passwordInput, passwordErrorDiv, passwordSuccessDiv);
        }

        updateSubmitButton();
    }

    if (emailInput) {
        emailInput.addEventListener('input', function() {
            validateEmailField();
            hideError();
        });

        emailInput.addEventListener('blur', function() {
            validateEmailField({ force: true });
        });
    }

    if (passwordInput) {
        passwordInput.addEventListener('input', function() {
            validatePasswordField();
            hideError();
        });

        passwordInput.addEventListener('blur', function() {
            validatePasswordField({ force: true });
        });
    }

    updateSubmitButton();
}

function validateLoginEmail(emailInput) {
    const email = emailInput.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Remove existing validation classes
    emailInput.classList.remove('error', 'success');

    if (email === '') {
        const message = 'Email tidak boleh kosong';
        emailInput.classList.add('error');
        emailInput.setCustomValidity(message);
        return {
            valid: false,
            message: message
        };
    }

    if (!emailRegex.test(email)) {
        const message = 'Format email tidak valid';
        emailInput.classList.add('error');
        emailInput.setCustomValidity(message);
        return {
            valid: false,
            message: message
        };
    }

    emailInput.classList.add('success');
    emailInput.setCustomValidity('');
    return {
        valid: true,
        message: '',
        successMessage: 'Email valid'
    };
}

function validateLoginPassword(passwordInput) {
    const password = passwordInput.value;

    // Remove existing validation classes
    passwordInput.classList.remove('error', 'success');

    if (password === '') {
        const message = 'Password tidak boleh kosong';
        passwordInput.classList.add('error');
        passwordInput.setCustomValidity(message);
        return {
            valid: false,
            message: message
        };
    }

    // Password requirements: min 8 chars, uppercase, lowercase, number, symbol
    const hasMinLength = password.length >= 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecial = /[@$!%*?&#]/.test(password);

    const isValid = hasMinLength && hasUpperCase && hasLowerCase && hasNumber && hasSpecial;

    if (!isValid) {
        const message = 'Password harus minimal 8 karakter, mengandung huruf besar, huruf kecil, angka, dan simbol';
        passwordInput.classList.add('error');
        passwordInput.setCustomValidity(message);
        return {
            valid: false,
            message: message
        };
    }

    passwordInput.classList.add('success');
    passwordInput.setCustomValidity('');
    return {
        valid: true,
        message: '',
        successMessage: 'Password memenuhi persyaratan'
    };
}
