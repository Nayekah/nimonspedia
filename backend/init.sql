CREATE TYPE user_role AS ENUM ('BUYER', 'SELLER');
CREATE TYPE order_status AS ENUM ('waiting_approval', 'approved', 'rejected', 'on_delivery', 'received');

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    name VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    balance INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);

CREATE TABLE stores (
    store_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    store_name VARCHAR(100) UNIQUE NOT NULL,
    store_description TEXT,
    store_logo_path VARCHAR(255),
    balance INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_stores_user_id ON stores(user_id);

CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    store_id INTEGER NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    product_name VARCHAR(255) NOT NULL,
    description TEXT,
    price INTEGER NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    main_image_path VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP DEFAULT NULL
);

CREATE INDEX idx_products_store_id ON products(store_id);

CREATE TABLE cart_items (
    cart_item_id SERIAL PRIMARY KEY,
    buyer_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_cart_buyer_id ON cart_items(buyer_id);
CREATE INDEX idx_cart_product_id ON cart_items(product_id);
CREATE UNIQUE INDEX idx_cart_buyer_product ON cart_items(buyer_id, product_id);

CREATE TABLE categories (
    category_id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE category_items (
    category_id INTEGER NOT NULL REFERENCES categories(category_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    PRIMARY KEY (category_id, product_id)
);

CREATE TABLE orders (
    order_id SERIAL PRIMARY KEY,
    buyer_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    total_price INTEGER NOT NULL CHECK (total_price >= 0),
    shipping_address TEXT NOT NULL,
    status order_status DEFAULT 'waiting_approval',
    reject_reason TEXT,
    confirmed_at TIMESTAMP DEFAULT NULL,
    delivery_time TIMESTAMP DEFAULT NULL,
    received_at TIMESTAMP DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_orders_buyer_id ON orders(buyer_id);
CREATE INDEX idx_orders_store_id ON orders(store_id);

CREATE TABLE order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price_at_order INTEGER NOT NULL CHECK (price_at_order >= 0),
    subtotal INTEGER GENERATED ALWAYS AS (quantity * price_at_order) STORED
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);

INSERT INTO users (email, password, role, name, address, balance)
VALUES
('seller@example.com', 'password123', 'SELLER', 'Test Seller', '123 Test Street', 1000),
('buyer@example.com', 'password123', 'BUYER', 'Test Buyer', '456 Buyer Avenue', 5000);

INSERT INTO stores (user_id, store_name, store_description, store_logo_path, balance)
VALUES
(1, 'Subaru Store', 'A store selling Subaru cars', '/public/images/subaru.jpg', 500);


INSERT INTO products (store_id, product_name, description, price, stock, main_image_path)
VALUES
(1, 'Subaru Forester', 'Reliable SUV for family trips', 30000, 10, '/public/images/subaru.jpg'),
(1, 'Subaru Impreza', 'Compact sedan with sporty handling', 25000, 15, '/public/images/subaru.jpg'),
(1, 'Subaru Outback', 'Versatile wagon for adventures', 35000, 8, '/public/images/subaru.jpg');

-- Seed kategori
INSERT INTO categories (name) VALUES
('Elektronik'),
('Fashion'),
('Rumah Tangga'),
('Mainan');
