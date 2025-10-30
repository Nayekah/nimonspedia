<?php

class ProductController extends Controller {
    private $productModel;
    private $categoryModel;

    public function __construct() {
        $this->productModel = new Product();
        $this->categoryModel = new Category();
    }

    public function index() {
        try {
            $filters = [
                'search' => $_GET['search'] ?? '',
                'category_id' => $_GET['category_id'] ?? null,
                'min_price' => $_GET['min_price'] ?? null,
                'max_price' => $_GET['max_price'] ?? null,
                'page' => isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1,
                'per_page' => isset($_GET['per_page']) ? max(1, min(50, intval($_GET['per_page']))) : 12
            ];

            if ($filters['min_price'] !== null && $filters['min_price'] !== '') {
                $filters['min_price'] = max(0, intval($filters['min_price']));
            }

            if ($filters['max_price'] !== null && $filters['max_price'] !== '') {
                $filters['max_price'] = max(0, intval($filters['max_price']));
            }

            if ($filters['category_id'] !== null && $filters['category_id'] !== '') {
                $filters['category_id'] = intval($filters['category_id']);
            }

            $result = $this->productModel->getAllProducts($filters);

            Response::json([
                'success' => true,
                'data' => $result
            ]);
        } catch (Exception $e) {
            error_log('ProductController::index error: ' . $e->getMessage());
            Response::error('Gagal memuat produk', 500);
        }
    }

    public function show($productId) {
        try {
            if (!is_numeric($productId)) {
                Response::error('ID produk tidak valid', 400);
                return;
            }

            $productId = intval($productId);
            $product = $this->productModel->getProductById($productId);

            if (!$product) {
                Response::error('Produk tidak ditemukan', 404);
                return;
            }

            Response::json([
                'success' => true,
                'data' => [
                    'product' => $product
                ]
            ]);
        } catch (Exception $e) {
            error_log('ProductController::show error: ' . $e->getMessage());
            Response::error('Gagal memuat detail produk', 500);
        }
    }

    public function categories() {
        try {
            $categories = $this->categoryModel->getAll();

            Response::json([
                'success' => true,
                'data' => [
                    'categories' => $categories
                ]
            ]);
        } catch (Exception $e) {
            error_log('ProductController::categories error: ' . $e->getMessage());
            Response::error('Gagal memuat kategori', 500);
        }
    }

    public function storeProducts($storeId) {
        try {
            if (!is_numeric($storeId)) {
                Response::error('ID toko tidak valid', 400);
                return;
            }

            $storeId = intval($storeId);

            $filters = [
                'search' => $_GET['search'] ?? '',
                'page' => isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1,
                'per_page' => isset($_GET['per_page']) ? max(1, min(50, intval($_GET['per_page']))) : 12
            ];

            $result = $this->productModel->getProductsByStoreId($storeId, $filters);

            Response::json([
                'success' => true,
                'data' => $result
            ]);
        } catch (Exception $e) {
            error_log('ProductController::storeProducts error: ' . $e->getMessage());
            Response::error('Gagal memuat produk toko', 500);
        }
    }
}