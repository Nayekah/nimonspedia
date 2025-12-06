
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';


export const apiGet = async (endpoint, params = {}) => {
  const queryString = new URLSearchParams(params).toString();
  const url = `${API_URL}${endpoint}${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP Error ${response.status}`);
  }

  return response.json();
};


export const apiPost = async (endpoint, data = {}) => {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP Error ${response.status}`);
  }

  return response.json();
};

export const apiPut = async (endpoint, data = {}) => {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP Error ${response.status}`);
  }

  return response.json();
};


export const apiDelete = async (endpoint) => {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP Error ${response.status}`);
  }

  return response.json();
};


export const formatPrice = (price) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price);
};

export const formatDate = (date) => {
  return new Intl.DateTimeFormat('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
};


export const getPushPreferences = async () => {
  return apiGet('/api/push-preferences');
};

export const updatePushPreferences = async (preferences) => {
  return apiPut('/api/push-preferences', preferences);
};

// Auctions API
export const getAuctions = async (filters = {}) => {
  return apiGet('/api/auctions', filters);
};

export const getAuction = async (id) => {
  return apiGet(`/api/auctions/${id}`);
};

export const getSellerAuctions = async () => {
  return apiGet('/api/seller/auctions');
};

export const createAuction = async (data) => {
  return apiPost('/api/seller/auctions', data);
};

export const updateAuction = async (id, data) => {
  return apiPut(`/api/seller/auctions/${id}`, data);
};

export const deleteAuction = async (id) => {
  return apiDelete(`/api/seller/auctions/${id}`);
};
