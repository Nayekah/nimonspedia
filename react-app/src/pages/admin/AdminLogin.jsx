import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const AdminLogin = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: '' });

  // Check if already logged in
  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      // Verify token
      axios.get('/api/node/admin/verify', {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(() => {
        navigate('/admin');
      })
      .catch(() => {
        localStorage.removeItem('adminToken');
      });
    }
  }, [navigate]);

  const showToast = (message, type = 'error') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: '' });
    }, 5000);
  };

  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const isValidPassword = (password) => {
    const minLength = password.length >= 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);

    return minLength && hasUpperCase && hasLowerCase && hasNumber && hasSymbol;
  };

  const validateField = (name, value) => {
    let error = '';

    if (name === 'email') {
      if (value === '') {
        error = 'Email wajib diisi';
      } else if (value.length > 255) {
        error = 'Email terlalu panjang (maksimal 255 karakter)';
      } else if (!isValidEmail(value)) {
        error = 'Format email tidak valid';
      }
    }

    if (name === 'password') {
      if (value === '') {
        error = 'Password wajib diisi';
      } else if (value.length > 255) {
        error = 'Password terlalu panjang (maksimal 255 karakter)';
      } else if (!isValidPassword(value)) {
        error = 'Password harus minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol';
      }
    }

    return error;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Clear error on change
    if (errors[name]) {
      const error = validateField(name, value);
      setErrors(prev => ({ ...prev, [name]: error }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    const error = validateField(name, value);
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate all fields
    const newErrors = {};
    newErrors.email = validateField('email', formData.email);
    newErrors.password = validateField('password', formData.password);

    setErrors(newErrors);

    if (newErrors.email || newErrors.password) {
      showToast('Periksa kembali data yang Anda masukkan', 'error');
      return;
    }

    setIsLoading(true);

    try {
      const response = await axios.post('/api/node/admin/login', {
        email: formData.email,
        password: formData.password
      });

      if (response.data.success && response.data.data.token) {
        // Store JWT in localStorage
        localStorage.setItem('adminToken', response.data.data.token);

        showToast('Login berhasil! Mengalihkan...', 'success');

        setTimeout(() => {
          navigate('/admin');
        }, 1000);
      } else {
        showToast('Login gagal. Silakan coba lagi.', 'error');
        setIsLoading(false);
      }
    } catch (error) {
      console.error('Login error:', error);

      let errorMessage = 'Terjadi kesalahan saat login. Silakan coba lagi.';

      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.status === 401) {
        errorMessage = 'Email atau password yang Anda masukkan salah.';
      } else if (error.response?.status === 403) {
        errorMessage = 'Akun Anda bukan Admin.';
      }

      showToast(errorMessage, 'error');
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Illustration Side */}
          <aside className="hidden md:flex md:w-1/2 bg-gradient-to-br from-green-500 to-green-700 p-12 items-center justify-center">
            <div className="text-center text-white">
              <h2 className="text-3xl font-bold mb-4">Admin Dashboard</h2>
              <p className="text-lg">Kelola pengguna dan fitur Nimonspedia</p>
            </div>
          </aside>

          {/* Form Side */}
          <section className="w-full md:w-1/2 p-8 md:p-12">
            <div className="max-w-md mx-auto">
              {/* Header */}
              <header className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Login</h1>
                <p className="text-gray-600">Masuk ke Admin Dashboard Nimonspedia</p>
              </header>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Email Field */}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="Contoh: admin@nimonspedia.com"
                    autoComplete="email"
                    maxLength="255"
                    required
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                      errors.email
                        ? 'border-red-500 focus:ring-red-500'
                        : formData.email && !errors.email
                        ? 'border-green-500 focus:ring-green-500'
                        : 'border-gray-300 focus:ring-green-500'
                    }`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email}</p>
                  )}
                </div>

                {/* Password Field */}
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                    Kata Sandi <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      placeholder="Minimal 8 karakter"
                      autoComplete="current-password"
                      maxLength="255"
                      required
                      className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors pr-12 ${
                        errors.password
                          ? 'border-red-500 focus:ring-red-500'
                          : formData.password && !errors.password
                          ? 'border-green-500 focus:ring-green-500'
                          : 'border-gray-300 focus:ring-green-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                      tabIndex="-1"
                    >
                      {showPassword ? (
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 4c5 0 8.27 3.11 9 6-0.18 0.71-0.55 1.58-1.09 2.5l-1.42-1.42C16.82 10.42 17 9.75 17 10c-0.73 2.89-4 6-9 6-1.35 0-2.62-0.26-3.77-0.72l-1.48-1.48C3.5 12.62 4 11.35 4 10c0.73-2.89 4-6 9-6m0 10c0.37 0 0.72-0.07 1.05-0.18l-1.42-1.42c-0.88 0.22-1.77-0.22-2.12-1.05l-1.42-1.42C5.93 9.28 6 9.63 6 10c0 2.21 1.79 4 4 4M2 1.27l2.28 2.28C3.08 4.42 2.12 5.64 1 10c0.73 2.89 4 6 9 6 1.55 0 3.03-0.3 4.38-0.84l0.42 0.42L17.73 19 19 17.73 3.27 2 2 1.27z"/>
                        </svg>
                      ) : (
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 4C5 4 1.73 7.11 1 10c.73 2.89 4 6 9 6s8.27-3.11 9-6c-.73-2.89-4-6-9-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
                        </svg>
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-sm text-red-600">{errors.password}</p>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full py-3 px-4 rounded-lg font-medium text-white transition-colors ${
                    isLoading
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-green-600 hover:bg-green-700'
                  }`}
                >
                  {isLoading ? 'Memproses...' : 'Masuk'}
                </button>
              </form>

              {/* Footer */}
              <footer className="mt-8 text-center text-sm text-gray-600">
                <p>Hanya untuk Admin Nimonspedia</p>
              </footer>
            </div>
          </section>
        </div>
      </div>

      {/* Toast Notification */}
      {toast.show && (
        <div className="fixed top-4 right-4 z-50 animate-fade-in">
          <div className={`px-6 py-4 rounded-lg shadow-lg ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          } text-white max-w-md`}>
            {toast.message}
          </div>
        </div>
      )}
    </main>
  );
};

export default AdminLogin;
