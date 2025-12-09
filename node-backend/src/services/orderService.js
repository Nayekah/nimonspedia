// Order Service
// Menangani pembuatan order, termasuk order otomatis dari auction yang berakhir

const { getConnection } = require('../database/connection');

// Buat order otomatis dari auction yang berakhir
// Order dibuat dengan status 'approved' karena pembayaran dianggap terpenuhi
// Alur singkat:
// 1) Ambil data produk dan stok
// 2) Verifikasi stok dan alamat buyer
// 3) Hitung total harga
// 4) Insert order + order_items, kurangi stok, kredit ke seller
// @param {Object} client - Database client (sudah dalam transaction)
// @param {Object} auction - Data auction
// @param {number} winnerId - ID user pemenang
// @returns {Object} { success: boolean, order_id?: number, error?: string }
const createOrderFromAuction = async (client, auction, winnerId) => {
  try {
    // 1. Get product data
    const productResult = await client.query(
      'SELECT product_id, product_name, price, stock, store_id FROM products WHERE product_id = $1',
      [auction.product_id]
    );

    if (productResult.rows.length === 0) {
      throw new Error('Product not found');
    }

    const product = productResult.rows[0];

    // 2. Verify stock availability
    if (product.stock < auction.quantity) {
      throw new Error(`Insufficient stock. Available: ${product.stock}, Required: ${auction.quantity}`);
    }

    // 3. Get buyer shipping address
    const buyerResult = await client.query(
      'SELECT name, address FROM users WHERE user_id = $1',
      [winnerId]
    );

    if (buyerResult.rows.length === 0) {
      throw new Error('Buyer not found');
    }

    const buyer = buyerResult.rows[0];
    const shippingAddress = buyer.address;

    // 4. Calculate total price
    // Final price = current_price (winning bid) * quantity
    const pricePerItem = auction.current_price;
    const totalPrice = pricePerItem * auction.quantity;

    // 5. Insert order dengan status 'approved'
    const orderInsertResult = await client.query(`
      INSERT INTO orders (
        buyer_id, 
        store_id, 
        total_price, 
        shipping_address, 
        status,
        confirmed_at
      ) VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING order_id, created_at
    `, [winnerId, product.store_id, totalPrice, shippingAddress, 'approved']);

    const { order_id, created_at } = orderInsertResult.rows[0];

    // 6. Insert order_items
    const subtotal = pricePerItem * auction.quantity;
    await client.query(`
      INSERT INTO order_items (
        order_id,
        product_id,
        quantity,
        price_at_order,
        subtotal
      ) VALUES ($1, $2, $3, $4, $5)
    `, [order_id, product.product_id, auction.quantity, pricePerItem, subtotal]);

    // 7. Update product stock (deduct quantity)
    await client.query(
      'UPDATE products SET stock = stock - $1 WHERE product_id = $2',
      [auction.quantity, product.product_id]
    );

    // 8. Credit balance ke seller store
    await client.query(
      'UPDATE stores SET balance = balance + $1 WHERE store_id = $2',
      [totalPrice, product.store_id]
    );

    console.log(`[OrderService] Order ${order_id} created from auction ${auction.auction_id}`);
    console.log(`[OrderService]   - Buyer: User ${winnerId}`);
    console.log(`[OrderService]   - Product: ${product.product_name} x${auction.quantity}`);
    console.log(`[OrderService]   - Total: Rp ${totalPrice.toLocaleString('id-ID')}`);
    console.log(`[OrderService]   - Status: approved`);

    // TODO: Integrasi push notification
    // - Notifikasi ke pemenang: "Kamu memenangkan lelang, order #... telah dibuat"
    // - Notifikasi ke seller: "Lelang berakhir, order #... telah dibuat"

    return {
      success: true,
      order_id,
      total_price: totalPrice,
      created_at
    };

  } catch (error) {
    console.error('[OrderService] Error creating order from auction:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Mengirim notifikasi terkait order (placeholder)
// Integrasi aktual dengan layanan push/email disarankan pada implementasi berikutnya
const sendOrderNotification = async (orderId, buyerId, storeId) => {
  try {
    // TODO: implementasikan integrasi notifikasi
    console.log(`[OrderService] Notifications sent for order ${orderId}`);
    console.log(`[OrderService]   - Buyer: ${buyerId}`);
    console.log(`[OrderService]   - Seller Store: ${storeId}`);
  } catch (error) {
    console.error('[OrderService] Error sending notifications:', error);
  }
};

// Ambil order berdasarkan ID
// @param {number} orderId
// @returns {Object|null}
const getOrderById = async (orderId) => {
  try {
    const db = await getConnection();
    const result = await db.query(`
      SELECT 
        o.*,
        u.name as buyer_name,
        s.store_name
      FROM orders o
      INNER JOIN users u ON o.buyer_id = u.user_id
      INNER JOIN stores s ON o.store_id = s.store_id
      WHERE o.order_id = $1
    `, [orderId]);

    return result.rows[0] || null;
  } catch (error) {
    console.error('[OrderService] Error getting order:', error);
    return null;
  }
};

module.exports = {
  createOrderFromAuction,
  sendOrderNotification,
  getOrderById
};
