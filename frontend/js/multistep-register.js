// Modern Multistep Registration with Real-time Validation
let currentStep = 1;
let totalSteps = 3;
let quillEditor = null;
let selectedRole = 'BUYER';

const formData = {
    email: '',
    name: '',
    address: '',
    role: 'BUYER',
    password: '',
    confirm_password: '',
    store_name: '',
    store_description: '',
    store_logo: null
};

const validationState = {
    email: false,
    name: false,
    address: false,
    password: false,
    confirm_password: false,
    store_name: false,
    store_description: false
};

const stepConfig = {
    1: {
        title: 'Daftar Sekarang',
        subtitle: 'Masukkan email untuk memulai',
        indicator: 'Langkah 1 dari 3',
        fields: ['email']
    },
    2: {
        title: 'Informasi Pribadi',
        subtitle: 'Lengkapi data diri Anda',
        indicator: 'Langkah 2 dari 3',
        fields: ['name', 'address']
    },
    3: {
        title: 'Keamanan Akun',
        subtitle: 'Buat kata sandi yang kuat',
        indicator: 'Langkah 3 dari 3',
        fields: ['password', 'confirm_password']
    },
    4: {
        title: 'Informasi Toko',
        subtitle: 'Ceritakan tentang toko Anda',
        indicator: 'Langkah 4 dari 4',
        fields: ['store_name', 'store_description']
    }
};

document.addEventListener('DOMContentLoaded', function() {
    initMultistepRegister();
});

function initMultistepRegister() {
    console.log('Initializing modern multistep registration...');
    setupEmailValidation();
    setupNameValidation();
    setupAddressValidation();
    setupRoleSelection();
    setupPasswordValidation();
    setupConfirmPasswordValidation();
    setupStoreValidation();
    setupQuillEditor();
    setupFileUpload();
    setupPasswordToggle();
    setupNavigationButtons();
    setupFormSubmit();
    updateButtonState();
    console.log('Registration initialized');
}

function setupEmailValidation() {
    const emailInput = document.getElementById('email');
    const errorDiv = document.getElementById('email-error');
    const successDiv = document.getElementById('email-success');

    if (!emailInput) return;

    let validationTimeout;

    emailInput.addEventListener('input', function() {
        clearTimeout(validationTimeout);
        const email = this.value.trim();

        if (email === '') {
            hideFieldValidation(emailInput, errorDiv, successDiv);
            validationState.email = false;
            updateButtonState();
            return;
        }

        validationTimeout = setTimeout(() => {
            validateEmail(email, emailInput, errorDiv, successDiv);
        }, 500);
    });

    emailInput.addEventListener('blur', function() {
        const email = this.value.trim();
        if (email !== '') {
            validateEmail(email, emailInput, errorDiv, successDiv);
        }
    });
}

function validateEmail(email, input, errorDiv, successDiv) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
        showFieldError(input, errorDiv, successDiv, 'Format email tidak valid');
        validationState.email = false;
    } else {
        showFieldSuccess(input, errorDiv, successDiv, 'Email valid');
        validationState.email = true;
        formData.email = email;
    }
    updateButtonState();
}

function setupNameValidation() {
    const nameInput = document.getElementById('name');
    const errorDiv = document.getElementById('name-error');
    const successDiv = document.getElementById('name-success');

    if (!nameInput) return;

    nameInput.addEventListener('input', function() {
        const name = this.value.trim();

        if (name === '') {
            hideFieldValidation(nameInput, errorDiv, successDiv);
            validationState.name = false;
            updateButtonState();
            return;
        }

        if (name.length < 3) {
            showFieldError(nameInput, errorDiv, successDiv, 'Nama minimal 3 karakter');
            validationState.name = false;
        } else {
            showFieldSuccess(nameInput, errorDiv, successDiv, '');
            validationState.name = true;
            formData.name = name;
        }
        updateButtonState();
    });
}

function setupAddressValidation() {
    const addressInput = document.getElementById('address');
    const errorDiv = document.getElementById('address-error');
    const successDiv = document.getElementById('address-success');

    if (!addressInput) return;

    addressInput.addEventListener('input', function() {
        const address = this.value.trim();

        if (address === '') {
            hideFieldValidation(addressInput, errorDiv, successDiv);
            validationState.address = false;
            updateButtonState();
            return;
        }

        if (address.length < 10) {
            showFieldError(addressInput, errorDiv, successDiv, 'Alamat minimal 10 karakter');
            validationState.address = false;
        } else {
            showFieldSuccess(addressInput, errorDiv, successDiv, '');
            validationState.address = true;
            formData.address = address;
        }
        updateButtonState();
    });
}

function setupRoleSelection() {
    const roleOptions = document.querySelectorAll('.role-option');
    const roleInputs = document.querySelectorAll('input[name="role"]');

    roleOptions.forEach(option => {
        option.addEventListener('click', function() {
            const radio = this.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                selectedRole = radio.value;
                formData.role = selectedRole;
                updateTotalSteps();
            }
        });
    });

    roleInputs.forEach(input => {
        input.addEventListener('change', function() {
            selectedRole = this.value;
            formData.role = selectedRole;
            updateTotalSteps();
        });
    });
}

function updateTotalSteps() {
    if (selectedRole === 'SELLER') {
        totalSteps = 4;
        stepConfig[3].indicator = 'Langkah 3 dari 4';
    } else {
        totalSteps = 3;
        stepConfig[3].indicator = 'Langkah 3 dari 3';
    }
}

function setupPasswordValidation() {
    const passwordInput = document.getElementById('password');
    const errorDiv = document.getElementById('password-error');

    if (!passwordInput) return;

    passwordInput.addEventListener('input', function() {
        const password = this.value;
        validatePasswordRequirements(password);

        const confirmInput = document.getElementById('confirm_password');
        if (confirmInput && confirmInput.value) {
            validateConfirmPassword();
        }
    });
}

function validatePasswordRequirements(password) {
    const requirements = {
        length: password.length >= 8,
        upper: /[A-Z]/.test(password),
        lower: /[a-z]/.test(password),
        number: /\d/.test(password),
        special: /[@$!%*?&#]/.test(password)
    };

    updateRequirement('req-length', requirements.length);
    updateRequirement('req-upper', requirements.upper);
    updateRequirement('req-lower', requirements.lower);
    updateRequirement('req-number', requirements.number);
    updateRequirement('req-special', requirements.special);

    const allValid = Object.values(requirements).every(val => val === true);
    validationState.password = allValid;

    if (allValid) {
        formData.password = password;
    }

    updateButtonState();
    return allValid;
}

function updateRequirement(id, isValid) {
    const element = document.getElementById(id);
    if (!element) return;

    if (isValid) {
        element.classList.add('valid');
    } else {
        element.classList.remove('valid');
    }
}

function setupConfirmPasswordValidation() {
    const confirmInput = document.getElementById('confirm_password');
    const errorDiv = document.getElementById('confirm-password-error');
    const successDiv = document.getElementById('confirm-password-success');

    if (!confirmInput) return;

    confirmInput.addEventListener('input', function() {
        validateConfirmPassword();
    });
}

function validateConfirmPassword() {
    const password = document.getElementById('password').value;
    const confirmInput = document.getElementById('confirm_password');
    const confirm = confirmInput.value;
    const errorDiv = document.getElementById('confirm-password-error');
    const successDiv = document.getElementById('confirm-password-success');

    if (confirm === '') {
        hideFieldValidation(confirmInput, errorDiv, successDiv);
        validationState.confirm_password = false;
        updateButtonState();
        return;
    }

    if (confirm !== password) {
        showFieldError(confirmInput, errorDiv, successDiv, 'Kata sandi tidak cocok');
        validationState.confirm_password = false;
    } else {
        showFieldSuccess(confirmInput, errorDiv, successDiv, 'Kata sandi cocok');
        validationState.confirm_password = true;
        formData.confirm_password = confirm;
    }
    updateButtonState();
}

function setupStoreValidation() {
    const storeNameInput = document.getElementById('store_name');
    const errorDiv = document.getElementById('store-name-error');
    const successDiv = document.getElementById('store-name-success');

    if (!storeNameInput) return;

    storeNameInput.addEventListener('input', function() {
        const storeName = this.value.trim();

        if (storeName === '') {
            hideFieldValidation(storeNameInput, errorDiv, successDiv);
            validationState.store_name = false;
            updateButtonState();
            return;
        }

        if (storeName.length < 3) {
            showFieldError(storeNameInput, errorDiv, successDiv, 'Nama toko minimal 3 karakter');
            validationState.store_name = false;
        } else {
            showFieldSuccess(storeNameInput, errorDiv, successDiv, '');
            validationState.store_name = true;
            formData.store_name = storeName;
        }
        updateButtonState();
    });
}

function setupQuillEditor() {
    const editorElement = document.getElementById('quill-editor');
    if (!editorElement) return;

    quillEditor = new Quill('#quill-editor', {
        theme: 'snow',
        modules: {
            toolbar: [
                ['bold', 'italic', 'underline'],
                [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                ['link'],
                ['clean']
            ]
        },
        placeholder: 'Ceritakan tentang toko Anda...'
    });

    quillEditor.on('text-change', function() {
        const text = quillEditor.getText().trim();
        const html = quillEditor.root.innerHTML;
        const errorDiv = document.getElementById('store-description-error');

        if (text.length === 0) {
            validationState.store_description = false;
            if (errorDiv) {
                errorDiv.textContent = '';
                errorDiv.classList.remove('show');
            }
        } else if (text.length < 20) {
            validationState.store_description = false;
            if (errorDiv) {
                errorDiv.textContent = 'Deskripsi minimal 20 karakter';
                errorDiv.classList.add('show');
            }
        } else {
            validationState.store_description = true;
            formData.store_description = html;
            if (errorDiv) {
                errorDiv.textContent = '';
                errorDiv.classList.remove('show');
            }
        }
        updateButtonState();
    });
}

function setupFileUpload() {
    const fileInput = document.getElementById('store_logo');
    const fileNameDisplay = document.getElementById('fileName');
    const errorDiv = document.getElementById('store-logo-error');
    const uploadArea = document.getElementById('fileUploadArea');

    if (!fileInput) return;

    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        this.classList.add('drag-over');
    });

    uploadArea.addEventListener('dragleave', function() {
        this.classList.remove('drag-over');
    });

    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        this.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            fileInput.files = files;
            handleFileSelect(files[0]);
        }
    });

    fileInput.addEventListener('change', function() {
        if (this.files && this.files[0]) {
            handleFileSelect(this.files[0]);
        }
    });

    function handleFileSelect(file) {
        const maxSize = 2 * 1024 * 1024; // 2MB
        const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

        if (file.size > maxSize) {
            showFileError('Ukuran file maksimal 2MB');
            fileInput.value = '';
            fileNameDisplay.textContent = '';
            formData.store_logo = null;
            return;
        }

        if (!allowedTypes.includes(file.type)) {
            showFileError('Format file harus JPG, PNG, atau WEBP');
            fileInput.value = '';
            fileNameDisplay.textContent = '';
            formData.store_logo = null;
            return;
        }

        fileNameDisplay.textContent = file.name;
        formData.store_logo = file;
        if (errorDiv) {
            errorDiv.textContent = '';
            errorDiv.classList.remove('show');
        }
    }

    function showFileError(message) {
        if (errorDiv) {
            errorDiv.textContent = message;
            errorDiv.classList.add('show');
        }
    }
}

function setupPasswordToggle() {
    const toggleButtons = document.querySelectorAll('.toggle-password');

    toggleButtons.forEach(button => {
        button.addEventListener('click', function(e) {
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
    });
}

// Field Validation UI Helpers
function showFieldError(input, errorDiv, successDiv, message) {
    input.classList.remove('success');
    input.classList.add('error');

    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
    }

    if (successDiv) {
        successDiv.textContent = '';
        successDiv.classList.remove('show');
    }
}

function showFieldSuccess(input, errorDiv, successDiv, message) {
    input.classList.remove('error');
    input.classList.add('success');

    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }

    if (successDiv && message) {
        successDiv.textContent = message;
        successDiv.classList.add('show');
    }
}

function hideFieldValidation(input, errorDiv, successDiv) {
    input.classList.remove('error', 'success');

    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }

    if (successDiv) {
        successDiv.textContent = '';
        successDiv.classList.remove('show');
    }
}

// Navigation
function setupNavigationButtons() {
    const nextBtn = document.getElementById('nextBtn');
    const backBtn = document.getElementById('backBtn');

    if (nextBtn) {
        nextBtn.addEventListener('click', nextStep);
    }

    if (backBtn) {
        backBtn.addEventListener('click', prevStep);
    }
}

function nextStep() {
    if (currentStep < totalSteps && isCurrentStepValid()) {
        currentStep++;
        updateStepDisplay();
        updateButtonState();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function prevStep() {
    if (currentStep > 1) {
        currentStep--;
        updateStepDisplay();
        updateButtonState();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function updateStepDisplay() {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(step => {
        step.classList.remove('active');
    });

    // Show current step
    const currentStepElement = document.getElementById(`step-${currentStep}`);
    if (currentStepElement) {
        currentStepElement.classList.add('active');
    }

    // Update header
    const config = stepConfig[currentStep];
    if (config) {
        const titleElement = document.getElementById('formTitle');
        const subtitleElement = document.getElementById('formSubtitle');
        const indicatorElement = document.getElementById('stepIndicator');

        if (titleElement) titleElement.textContent = config.title;
        if (subtitleElement) subtitleElement.textContent = config.subtitle;
        if (indicatorElement) indicatorElement.textContent = config.indicator;
    }

    // Update progress bar
    const progressFill = document.getElementById('progressFill');
    if (progressFill) {
        const progress = (currentStep / totalSteps) * 100;
        progressFill.style.width = `${progress}%`;
    }

    // Update back button visibility
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        if (currentStep === 1) {
            backBtn.classList.add('hidden');
        } else {
            backBtn.classList.remove('hidden');
        }
    }

    // Update next/submit button
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');

    if (currentStep === totalSteps) {
        if (nextBtn) nextBtn.classList.add('hidden');
        if (submitBtn) submitBtn.classList.remove('hidden');
    } else {
        if (nextBtn) nextBtn.classList.remove('hidden');
        if (submitBtn) submitBtn.classList.add('hidden');
    }
}

function isCurrentStepValid() {
    const config = stepConfig[currentStep];
    if (!config || !config.fields) return true;

    return config.fields.every(field => validationState[field] === true);
}

function updateButtonState() {
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');

    const isValid = isCurrentStepValid();

    if (nextBtn) {
        nextBtn.disabled = !isValid;
    }

    if (submitBtn) {
        submitBtn.disabled = !isValid;
    }
}

// Form Submit
function setupFormSubmit() {
    const form = document.getElementById('registerForm');
    const submitBtn = document.getElementById('submitBtn');

    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();

            if (!isCurrentStepValid()) {
                return;
            }

            setLoading(submitBtn, true);

            const submitData = new FormData();
            submitData.append('email', formData.email);
            submitData.append('name', formData.name);
            submitData.append('address', formData.address);
            submitData.append('role', formData.role);
            submitData.append('password', formData.password);
            submitData.append('confirm_password', formData.confirm_password);

            if (formData.role === 'SELLER') {
                submitData.append('store_name', formData.store_name);
                submitData.append('store_description', formData.store_description);
                if (formData.store_logo) {
                    submitData.append('store_logo', formData.store_logo);
                }
            }

            try {
                const response = await AjaxUtils.post(API_BASE_URL + '/auth/register', submitData, {
                    credentials: true
                });

                if (response.data && response.data.success) {
                    window.location.href = '/';
                } else {
                    const errorMessage = (response.data && response.data.message) || 'Registrasi gagal. Silakan coba lagi.';
                    showGlobalError(errorMessage);
                    setLoading(submitBtn, false);
                }
            } catch (error) {
                console.error('Registration error:', error);
                
                // Check if  parsing error or network error
                if (error.message && error.message.includes('parse')) {
                    showGlobalError('Terjadi kesalahan pada server. Silakan coba lagi atau hubungi administrator.');
                } else if (error.data && error.data.message) {
                    showGlobalError(error.data.message);
                } else {
                    showGlobalError('Terjadi kesalahan jaringan. Periksa koneksi Anda.');
                }
                setLoading(submitBtn, false);
            }
        });
    }
}

function setLoading(button, isLoading) {
    if (!button) return;

    if (isLoading) {
        button.disabled = true;
        button.dataset.originalText = button.querySelector('span').textContent;
        button.querySelector('span').textContent = 'Memproses...';
    } else {
        button.disabled = false;
        button.querySelector('span').textContent = button.dataset.originalText;
    }
}

function showGlobalError(message) {
    // Create a temporary error notification
    const errorNotif = document.createElement('div');
    errorNotif.className = 'error-notification';
    errorNotif.textContent = message;
    document.body.appendChild(errorNotif);

    setTimeout(() => {
        errorNotif.remove();
    }, 5000);
}
