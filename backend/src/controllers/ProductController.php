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
                'store_id' => isset($_GET['store_id']) ? (int)$_GET['store_id'] : null,
                'page' => isset($_GET['page']) ? max(1, (int)$_GET['page']) : 1,
                'per_page' => isset($_GET['per_page']) ? max(1, (int)$_GET['per_page']) : 12,
                'store_id' => $_GET['store_id'] ?? null
            ];

            // Use the Product model to get products
            $productModel = new Product();
            $result = $productModel->getProducts($filters);

            // Transform the response to match frontend expectations
            $transformedItems = array_map(function($item) {
                return [
                    'product_id' => $item['id'],
                    'name' => $item['name'],
                    'description' => $item['description'],
                    'price' => $item['price'],
                    'stock' => $item['stock'],
                    'image_path' => $item['image'],
                    'store' => $item['store'],
                    'category' => $item['category']
                ];
            }, $result['items']);

            // Return JSON response with 'products' key instead of 'items'
            $transformedResult = [
                'products' => $transformedItems,
                'total' => $result['total'],
                'page' => $result['page'],
                'per_page' => $result['per_page']
            ];

            Response::success('Products fetched successfully', ['products' => $result['items'], 'total' => $result['total'], 'page' => $transformedResult['page']]);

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
}
