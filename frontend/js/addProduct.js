document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('addProductForm');
  const msg = document.getElementById('message');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries()); 
    try {
      const response = await fetch(`${API_BASE_URL}/api/products/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data),
        credentials: 'include' 
      });

      const result = await response.json();
      if (response.ok) {
        msg.textContent = 'Produk berhasil ditambahkan!';
        msg.style.color = 'green';
        form.reset();
      } else {
        msg.textContent = result.message || 'Gagal menambahkan produk.';
        msg.style.color = 'red';
      }
    } catch (err) {
      console.error(err);
      msg.textContent = 'Terjadi kesalahan koneksi.';
      msg.style.color = 'red';
    }
  });
});