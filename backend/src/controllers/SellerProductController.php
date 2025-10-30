<?php
class SellerProductController extends Controller {
    private $storeModel;
    private $productModel;
    private $categoryModel;

    public function __construct() {
        $this->storeModel = new SellerStore();
        $this->productModel = new Product();
        $this->categoryModel = new Category();
    }

    private function resolveStore() {
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            Response::error('Unauthorized', 401);
            return null;
        }
        $store = $this->storeModel->findByUserId($userId);
        if (!$store) {
            Response::error('Store not found', 404);
            return null;
        }
        return $store;
    }

    public function index() {
        $store = $this->resolveStore();
        if (!$store) {
            return;
        }

        $query = $_GET ?? [];
        $filters = [
            'search' => isset($query['search']) ? trim($query['search']) : '',
            'category_id' => isset($query['category_id']) ? (int)$query['category_id'] : null,
            'sort_by' => isset($query['sort_by']) ? trim($query['sort_by']) : 'product_name',
            'sort_order' => isset($query['sort_order']) ? trim($query['sort_order']) : 'ASC',
            'page' => isset($query['page']) ? (int)$query['page'] : 1,
            'per_page' => isset($query['per_page']) ? (int)$query['per_page'] : 10
        ];

        $result = $this->productModel->getProductsByStore($store['store_id'], $filters);

        $products = array_map(function ($product) {
            $categoryNames = [];
            if ($product['categories']) {
                $categoryNames = array_map(function ($name) {
                    return InputSanitizer::sanitizeText($name);
                }, explode(', ', $product['categories']));
            }
            return [
                'product_id' => (int)$product['product_id'],
                'product_name' => InputSanitizer::sanitizeText($product['product_name']),
                'price' => (int)$product['price'],
                'stock' => (int)$product['stock'],
                'status' => $product['status'],
                'main_image_path' => $product['main_image_path'],
                'categories' => $categoryNames
            ];
        }, $result['products']);

        Response::success('Products fetched', [
            'products' => $products,
            'pagination' => $result['pagination']
        ]);
    }

    public function categories() {
        $store = $this->resolveStore();
        if (!$store) {
            return;
        }

        $categories = $this->categoryModel->getAll();
        $data = array_map(function ($category) {
            return [
                'category_id' => (int)$category['category_id'],
                'name' => InputSanitizer::sanitizeText($category['name'])
            ];
        }, $categories);

        Response::success('Categories fetched', [
            'categories' => $data
        ]);
    }

    public function delete($productId) {
        $store = $this->resolveStore();
        if (!$store) {
            return;
        }

        $productId = (int)$productId;
        if ($productId <= 0) {
            Response::error('Invalid product id', 400);
            return;
        }

        $product = $this->productModel->findByIdAndStore($store['store_id'], $productId);
        if (!$product) {
            Response::error('Product not found', 404);
            return;
        }

        if ($this->productModel->hasActiveOrderDependency($productId)) {
            Response::error('Product is part of active orders', 409);
            return;
        }

        $deleted = $this->productModel->softDelete($productId);
        if (!$deleted) {
            Response::error('Failed to delete product', 500);
            return;
        }

        Response::success('Product deleted');
    }
}
?>
