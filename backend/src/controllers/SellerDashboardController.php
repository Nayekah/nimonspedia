<?php
class SellerDashboardController extends Controller {
    private $storeModel;
    private $productModel;
    private $orderModel;

    public function __construct() {
        $this->storeModel = new SellerStore();
        $this->productModel = new Product();
        $this->orderModel = new Order();
    }

    public function show() {
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            Response::error('Unauthorized', 401);
            return;
        }

        $store = $this->storeModel->findByUserId($userId);
        if (!$store) {
            Response::error('Store not found', 404);
            return;
        }

        $totalProducts = $this->productModel->countByStore($store['store_id']);
        $lowStockProducts = $this->productModel->countLowStockByStore($store['store_id']);
        $pendingOrders = $this->orderModel->countByStoreAndStatuses($store['store_id'], ['waiting_approval']);
        $totalRevenue = $this->orderModel->sumCompletedRevenue($store['store_id']);
        $lowStockList = $this->productModel->getLowStockProducts($store['store_id']);

        Response::success('Dashboard data', [
            'store' => [
                'store_id' => (int)$store['store_id'],
                'store_name' => InputSanitizer::sanitizeText($store['store_name']),
                'store_description' => $store['store_description'],
                'store_description_plain' => HTMLSanitizer::toPlainText($store['store_description']),
                'store_logo_path' => $store['store_logo_path'],
                'balance' => isset($store['balance']) ? (int)$store['balance'] : 0,
                'created_at' => $store['created_at']
            ],
            'stats' => [
                'total_products' => $totalProducts,
                'pending_orders' => $pendingOrders,
                'low_stock_products' => $lowStockProducts,
                'total_revenue' => $totalRevenue
            ],
            'low_stock_list' => array_map(function ($item) {
                return [
                    'product_id' => (int)$item['product_id'],
                    'product_name' => InputSanitizer::sanitizeText($item['product_name']),
                    'stock' => (int)$item['stock']
                ];
            }, $lowStockList)
        ]);
    }

    public function update() {
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            Response::error('Unauthorized', 401);
            return;
        }

        $store = $this->storeModel->findByUserId($userId);
        if (!$store) {
            Response::error('Store not found', 404);
            return;
        }

        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (strpos($contentType, 'multipart/form-data') !== false) {
            $data = $_POST;
            $file = $_FILES['store_logo'] ?? null;
        } else {
            $data = json_decode(file_get_contents('php://input'), true) ?? [];
            $file = null;
        }

        $rules = [
            'store_name' => ['required', 'max:100'],
            'store_description' => ['required', 'max:1000']
        ];

        $errors = Validator::validate($data, $rules);
        if (!empty($errors)) {
            Response::error('Validation failed', 422, ['errors' => $errors]);
            return;
        }

        $logoPath = $store['store_logo_path'];
        if ($file && $file['error'] === UPLOAD_ERR_OK) {
            $validation = Validator::validateFile(
                $file,
                ['image'],
                Config::getInstance()->get('max_upload_size'),
                ['jpg', 'jpeg', 'png', 'webp']
            );
            if (!$validation['valid']) {
                Response::error('Invalid file', 422, ['errors' => ['store_logo' => $validation['message']]]);
                return;
            }
            $uploaded = $this->uploadFile($file, 'stores');
            if (!$uploaded) {
                Response::error('Failed to upload file', 500);
                return;
            }
            if ($logoPath) {
                $storedPath = dirname(__DIR__) . $logoPath;
                if (file_exists($storedPath)) {
                    unlink($storedPath);
                }
            }
            $logoPath = $uploaded;
        }

        $updated = $this->storeModel->updateStore($store['store_id'], [
            'store_name' => InputSanitizer::sanitizeText($data['store_name']),
            'store_description' => HTMLSanitizer::sanitize($data['store_description']),
            'store_logo_path' => $logoPath
        ]);

        if (!$updated) {
            Response::error('Failed to update store', 500);
            return;
        }

        $freshStore = $this->storeModel->findById($store['store_id']);

        Response::success('Store updated', [
            'store' => [
                'store_id' => (int)$freshStore['store_id'],
                'store_name' => InputSanitizer::sanitizeText($freshStore['store_name']),
                'store_description' => $freshStore['store_description'],
                'store_description_plain' => HTMLSanitizer::toPlainText($freshStore['store_description']),
                'store_logo_path' => $freshStore['store_logo_path'],
                'balance' => isset($freshStore['balance']) ? (int)$freshStore['balance'] : 0,
                'created_at' => $freshStore['created_at']
            ]
        ]);
    }

    private function uploadFile($file, $folder) {
        $config = Config::getInstance();
        $uploadPath = $config->get('upload_path') . $folder . '/';

        if (!file_exists($uploadPath)) {
            mkdir($uploadPath, 0755, true);
        }

        $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $filename = uniqid() . '_' . time() . '.' . $extension;
        $destination = $uploadPath . $filename;

        if (move_uploaded_file($file['tmp_name'], $destination)) {
            return '/uploads/' . $folder . '/' . $filename;
        }

        return null;
    }
}
?>
