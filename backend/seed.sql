CREATE TYPE user_role AS ENUM ('BUYER', 'SELLER');

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    name VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    balance INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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

CREATE UNIQUE INDEX idx_users_email_unique ON users(LOWER(email));
CREATE INDEX idx_stores_user_id ON stores(user_id);

CREATE TYPE product_status AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE categories (
    category_id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    store_id INTEGER NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    product_name VARCHAR(200) NOT NULL,
    description TEXT,
    price INTEGER NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    status product_status NOT NULL DEFAULT 'ACTIVE',
    main_image_path VARCHAR(255),
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE category_items (
    category_id INTEGER NOT NULL REFERENCES categories(category_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    PRIMARY KEY (category_id, product_id)
);

CREATE TYPE order_status AS ENUM ('waiting_approval', 'approved', 'rejected', 'on_delivery', 'received');

CREATE TABLE orders (
    order_id SERIAL PRIMARY KEY,
    buyer_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    total_price INTEGER NOT NULL CHECK (total_price >= 0),
    shipping_address TEXT NOT NULL,
    status order_status NOT NULL DEFAULT 'waiting_approval',
    reject_reason TEXT,
    confirmed_at TIMESTAMP,
    delivery_time TIMESTAMP,
    received_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price_at_order INTEGER NOT NULL CHECK (price_at_order >= 0),
    subtotal INTEGER NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX idx_categories_name ON categories(name);
CREATE INDEX idx_products_store ON products(store_id);
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_deleted_at ON products(deleted_at);
CREATE INDEX idx_orders_store_status ON orders(store_id, status);
CREATE INDEX idx_order_items_order ON order_items(order_id);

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

-- Insert Categories
INSERT INTO categories (name) VALUES
('Elektronik'),
('Fashion Pria'),
('Fashion Wanita'),
('Kesehatan'),
('Kecantikan'),
('Peralatan Rumah Tangga'),
('Hobi dan Koleksi'),
('Olahraga'),
('Bayi dan Anak'),
('Makanan dan Minuman');

-- Insert Buyers (10 buyers)
-- Password is "Password123@" (without quotes)
INSERT INTO users (email, password, role, name, address, balance) VALUES
('buyer1@example.com', '$2y$10$1vcEqXBDixXcBm0MoC9OnuEQ/pW7tpkZyUMrNeEzg4m4fxGfCQsNm', 'BUYER', 'Buyer Satu', 'Jl. Buyer No. 1, Jakarta', 0),
('buyer2@example.com', '$2y$10$MAmWHUEuTcfPufKwkBt7leq40fX8UQkyUlvFiOT6TlZzcGs7xv39u', 'BUYER', 'Buyer Dua', 'Jl. Buyer No. 2, Bandung', 0),
('buyer3@example.com', '$2y$10$Fw5Cygf1e5cgnox.qll0u.YjYuTV9WC6qOkl58l7zb12cH0oksUei', 'BUYER', 'Buyer Tiga', 'Jl. Buyer No. 3, Surabaya', 0),
('buyer4@example.com', '$2y$10$QDTZKhsqTx11BJZ3/YjYx.76ryOFZy2/jLPkD.RQMgMo5FYqheG6e', 'BUYER', 'Buyer Empat', 'Jl. Buyer No. 4, Medan', 0),
('buyer5@example.com', '$2y$10$LNLqKuCo9shXp1yrtPuzFumSfypQZ80t48T0w5.FNmimfNUb2Jd9G', 'BUYER', 'Buyer Lima', 'Jl. Buyer No. 5, Semarang', 0),
('buyer6@example.com', '$2y$10$LlaBsYVcWuw4zCZlBYffm./M1uPtsSkw0HFbmcbX6Zi7KpG.dZo66', 'BUYER', 'Buyer Enam', 'Jl. Buyer No. 6, Makassar', 0),
('buyer7@example.com', '$2y$10$.sLqNdeqcH5VfXtmmZa8.O8wRBy0I.IAz67C3y6pNlIbd2hBf7HXS', 'BUYER', 'Buyer Tujuh', 'Jl. Buyer No. 7, Palembang', 0),
('buyer8@example.com', '$2y$10$lnivsY8xDAD26TgcuOJ4quPWDOpDjXiFMxi7v5QK4tbvovVGemtEC', 'BUYER', 'Buyer Delapan', 'Jl. Buyer No. 8, Denpasar', 0),
('buyer9@example.com', '$2y$10$SyBDhkL845lZdNLR5UuPhu6xmXZ.fw0gF3FGysk3CVjY27JPfK4wu', 'BUYER', 'Buyer Sembilan', 'Jl. Buyer No. 9, Yogyakarta', 0),
('buyer10@example.com', '$2y$10$9Pxb3st0psjPW3r4.bjA5OEgYpjE1fCdKO/MpvD3i4XCr2QGJJHKy', 'BUYER', 'Buyer Sepuluh', 'Jl. Buyer No. 10, Malang', 0);

-- Insert Sellers (10 sellers)
-- Password: (same as buyers)
INSERT INTO users (email, password, role, name, address, balance) VALUES
('seller1@example.com', '$2y$10$9iRnwztJcvClOJ4Pxs2W..aXaEPhxWV2.T1Q5Gapy8I9.Ky5f4CNW', 'SELLER', 'Seller Satu', 'Jl. Toko No. 1, Jakarta', 0),
('seller2@example.com', '$2y$10$qDUWI23.sP/XOYmBSPaoNuRgo4W1sdrwIV731plS017RVO0SvYDXq', 'SELLER', 'Seller Dua', 'Jl. Toko No. 2, Bandung', 0),
('seller3@example.com', '$2y$10$5WUIoMnVLt8UEcdiERViBujxlxV1J/Kkzd.coqr9cstAQiWAbcfHq', 'SELLER', 'Seller Tiga', 'Jl. Toko No. 3, Surabaya', 0),
('seller4@example.com', '$2y$10$KOz5gOba7mQKYwGenv8hbevshJFr5mQro5n5zAdE5ME7ieeFt.Smy', 'SELLER', 'Seller Empat', 'Jl. Toko No. 4, Medan', 0),
('seller5@example.com', '$2y$10$TGrH162oH8nmqPyox8FJRu79G3Zev4AyOD.u/LmgrXsPaHIj7XKM6', 'SELLER', 'Seller Lima', 'Jl. Toko No. 5, Semarang', 0),
('seller6@example.com', '$2y$10$NBexT.MjzBHFkllhoxpewO8APLeyIBDBgBDtNrUdl9OObBSSIZErC', 'SELLER', 'Seller Enam', 'Jl. Toko No. 6, Makassar', 0),
('seller7@example.com', '$2y$10$lpdqCAfA0uubCuOG375mu.e2UPZQTDYZypjjRrbceLDBpXUnYYb/a', 'SELLER', 'Seller Tujuh', 'Jl. Toko No. 7, Palembang', 0),
('seller8@example.com', '$2y$10$qlIDL5nGG7p6rqsPOyfoG.peCM9p3AHgcmvC9Mw75vEFvv6XIonNO', 'SELLER', 'Seller Delapan', 'Jl. Toko No. 8, Denpasar', 0),
('seller9@example.com', '$2y$10$QPkbgzlpKyuB.4XAbGtufuWwitE1eY5Zo83rl5W5fZKMmS4LFrBvW', 'SELLER', 'Seller Sembilan', 'Jl. Toko No. 9, Yogyakarta', 0),
('seller10@example.com', '$2y$10$5aTXzxCQZdnmkdaSrI2X3.5TdgRHt1HdI7B0E9EXeBSAZdKaYZCa.', 'SELLER', 'Seller Sepuluh', 'Jl. Toko No. 10, Malang', 0);

-- Insert Stores
-- Stores start from user_id 11
INSERT INTO stores (user_id, store_name, store_description, store_logo_path, balance) VALUES
(11, 'Toko Elektronik Jaya', '<p>Menjual berbagai produk elektronik berkualitas dengan harga terbaik.</p>', '/uploads/stores/profile.webp', 0),
(12, 'Fashion Store Premium', '<p>Toko fashion terlengkap untuk pria dan wanita.</p>', '/uploads/stores/profile.webp', 0),
(13, 'Gadget Paradise', '<p>Surga gadget dengan produk terbaru dan terpercaya.</p>', '/uploads/stores/profile.webp', 0),
(14, 'Health & Beauty Shop', '<p>Produk kesehatan dan kecantikan pilihan.</p>', '/uploads/stores/profile.webp', 0),
(15, 'Home Living Store', '<p>Peralatan rumah tangga modern dan berkualitas.</p>', '/uploads/stores/profile.webp', 0),
(16, 'Sport Gear Indonesia', '<p>Perlengkapan olahraga untuk atlet dan pecinta fitness.</p>', '/uploads/stores/profile.webp', 0),
(17, 'Baby & Kids Corner', '<p>Segala kebutuhan bayi dan anak-anak terlengkap.</p>', '/uploads/stores/profile.webp', 0),
(18, 'Food & Beverage Hub', '<p>Makanan dan minuman berkualitas untuk keluarga Indonesia.</p>', '/uploads/stores/profile.webp', 0),
(19, 'Hobby Collection Shop', '<p>Koleksi hobi dan mainan untuk semua usia.</p>', '/uploads/stores/profile.webp', 0),
(20, 'Fashion Trends', '<p>Mengikuti tren fashion terkini dengan harga terjangkau.</p>', '/uploads/stores/profile.webp', 0);

-- Generate products
DO $$
DECLARE
    store_counter INT;
    product_counter INT;
    category_id_var INT;
    total_products INT := 10000;
    products_per_store INT;
    product_name_var VARCHAR(200);
    price_var INT;
    stock_var INT;
    desc_var TEXT;
BEGIN
    products_per_store := total_products / 10; -- 1000 products per store

    FOR store_counter IN 1..10 LOOP
        FOR product_counter IN 1..products_per_store LOOP
            category_id_var := (RANDOM() * 9 + 1)::INT;

            product_name_var := CASE category_id_var
                WHEN 1 THEN 'Produk Elektronik ' || store_counter || '-' || product_counter
                WHEN 2 THEN 'Fashion Pria ' || store_counter || '-' || product_counter
                WHEN 3 THEN 'Fashion Wanita ' || store_counter || '-' || product_counter
                WHEN 4 THEN 'Produk Kesehatan ' || store_counter || '-' || product_counter
                WHEN 5 THEN 'Produk Kecantikan ' || store_counter || '-' || product_counter
                WHEN 6 THEN 'Peralatan Rumah ' || store_counter || '-' || product_counter
                WHEN 7 THEN 'Hobi & Koleksi ' || store_counter || '-' || product_counter
                WHEN 8 THEN 'Alat Olahraga ' || store_counter || '-' || product_counter
                WHEN 9 THEN 'Bayi & Anak ' || store_counter || '-' || product_counter
                ELSE 'Makanan & Minuman ' || store_counter || '-' || product_counter
            END;

            price_var := (RANDOM() * 4990000 + 10000)::INT;
            stock_var := (RANDOM() * 995 + 5)::INT;
            desc_var := '<p>Produk berkualitas tinggi untuk memenuhi kebutuhan Anda. Terjamin original dan bergaransi resmi.</p>';

            -- Insert product
            INSERT INTO products (store_id, product_name, description, price, stock, status, main_image_path)
            VALUES (
                store_counter,
                product_name_var,
                desc_var,
                price_var,
                stock_var,
                'ACTIVE',
                '/uploads/products/product.png'
            );

            -- Link to category
            INSERT INTO category_items (category_id, product_id)
            VALUES (category_id_var, (SELECT currval('products_product_id_seq')));
        END LOOP;
    END LOOP;
END $$;
