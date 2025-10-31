function showError(message) {
    const errorDiv = document.getElementById('error-message');
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
    }
}

function hideError() {
    const errorDiv = document.getElementById('error-message');
    if (errorDiv) {
        errorDiv.classList.remove('show');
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

function setLoading(button, isLoading) {
    if (isLoading) {
        button.disabled = true;
        button.dataset.originalText = button.textContent;
        button.textContent = 'Loading...';
    } else {
        button.disabled = false;
        button.textContent = button.dataset.originalText;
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

    setupLoginPasswordToggle();

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        hideError();

        const formData = {
            email: document.getElementById('email').value,
            password: document.getElementById('password').value
        };

        setLoading(submitBtn, true);

        AjaxUtils.post(API_BASE_URL + '/auth/login', formData, {
            credentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(function(response) {
            const result = response.data;

            if (result.success) {
                const userRole = result.data.user.role;
                if (userRole === 'SELLER') {
                    window.location.href = '/seller-dashboard';
                } else {
                    window.location.href = '/products';
                }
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
