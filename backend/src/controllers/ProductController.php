<?php
class ProductController {
    public function index() {
        try {
            // Collect filters from GET request
            $filters = [
                'q' => $_GET['q'] ?? '',
                'category' => $_GET['category'] ?? '',
                'price_min' => isset($_GET['price_min']) ? (int)$_GET['price_min'] : null,
                'price_max' => isset($_GET['price_max']) ? (int)$_GET['price_max'] : null,
                'page' => isset($_GET['page']) ? max(1, (int)$_GET['page']) : 1,
                'per_page' => isset($_GET['per_page']) ? max(1, (int)$_GET['per_page']) : 12
            ];

            // Use the Product model to get products
            $productModel = new Product();
            $result = $productModel->getProducts($filters);

            // Return JSON response
            Response::json(['data' => $result]);

        } catch (PDOException $e) {
            error_log('Database error: ' . $e->getMessage());
            Response::error('Database error: ' . $e->getMessage(), 500);
        } catch (Exception $e) {
            error_log('Server error: ' . $e->getMessage());
            Response::error('Server error: ' . $e->getMessage(), 500);
        }
    }

    public function categories() {
        try {
            $categoryModel = new Category();
            $categories = $categoryModel->getAll();
            
            $data = array_map(function ($category) {
                return [
                    'category_id' => (int)$category['category_id'],
                    'name' => InputSanitizer::sanitizeText($category['name'])
                ];
            }, $categories);

            Response::json(['data' => ['categories' => $data]]);

        } catch (PDOException $e) {
            error_log('Database error: ' . $e->getMessage());
            Response::error('Database error: ' . $e->getMessage(), 500);
        } catch (Exception $e) {
            error_log('Server error: ' . $e->getMessage());
            Response::error('Server error: ' . $e->getMessage(), 500);
        }
    }

    public function show($productId) {
        try {
            $productModel = new Product();
            $product = $productModel->getProductById($productId);

            if (!$product) {
                Response::error('Product not found', 404);
            }

            Response::json(['data' => $product]);

        } catch (PDOException $e) {
            error_log('Database error: ' . $e->getMessage());
            Response::error('Database error: ' . $e->getMessage(), 500);
        } catch (Exception $e) {
            error_log('Server error: ' . $e->getMessage());
            Response::error('Server error: ' . $e->getMessage(), 500);
        }
    }

    public function addProduct() {
        try {
            $productName = $_POST['product_name'] ?? '';
            $price = $_POST['price'] ?? '';
            $storeId = $_POST['store_id'] ?? '';
            $description = $_POST['description'] ?? '';
            $stock = $_POST['stock'] ?? '';
            $mainImagePath = $_POST['main_image_path'] ?? null;
            if (empty($productName) || empty($price) || empty($storeId)) {
                Response::error('Tidak mencantumkan fields: Nama Produk, Harga, atau ID Store', 400);
            }
            $productModel = new Product();
            $newProduct = $productModel->insertProduct([
                'product_name' => $productName,
                'price' => $price,
                'store_id' => $storeId,
                'description' => $description,
                'stock' => $stock,
                'main_image_path' => $mainImagePath
            ]);
            Response::json([
                'success' => true,
                'message' => 'Produk berhasil ditambahkan',
                'data' => $newProduct
            ], 201);
        } catch (PDOException $e) {
            error_log('Database error: ' . $e->getMessage());
            Response::error('Database error: ' . $e->getMessage(), 500);
        } catch (Exception $e) {
            error_log('Server error: ' . $e->getMessage());
            Response::error('Server error: ' . $e->getMessage(), 500);
        }
    }
}
