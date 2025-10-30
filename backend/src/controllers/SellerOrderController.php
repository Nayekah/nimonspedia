<?php
class SellerOrderController extends Controller {
    private $storeModel;
    private $orderModel;

    public function __construct() {
        $this->storeModel = new SellerStore();
        $this->orderModel = new Order();
    }

    private function resolveStore() {
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            Response::error('Unauthorized', 401);
            return null;
        }
        $store = $this->storeModel->findByUserId($userId);
        if (!$store) {
            Response::error('Store tidak ditemukan', 404);
            return null;
        }
        return $store;
    }

    public function index() {
        $store = $this->resolveStore();
        if (!$store) return;
        $filters = [
            'status' => $_GET['status'] ?? 'all',
            'search' => $_GET['search'] ?? '',
            'page' => $_GET['page'] ?? 1,
            'per_page' => $_GET['per_page'] ?? 10
        ];
        $result = $this->orderModel->getOrdersByStore($store['store_id'], $filters);
        Response::success('Orders diambil', $result);
    }

    public function show($orderId) {
        $store = $this->resolveStore();
        if (!$store) return;
        $order = $this->orderModel->getOrderDetails($store['store_id'], (int)$orderId);
        if (!$order) {
            Response::error('Order tidak ditemukan', 404);
            return;
        }
        $order['buyer_name'] = InputSanitizer::sanitizeText($order['buyer_name']);
        foreach ($order['items'] as &$item) {
            $item['product_name'] = InputSanitizer::sanitizeText($item['product_name']);
        }
        Response::success('Order details diambil', $order);
    }

    public function approve($orderId) {
        $store = $this->resolveStore();
        if (!$store) return;
        $order = $this->orderModel->findOrderForUpdate($store['store_id'], (int)$orderId);
        if (!$order) {
            Response::error('Order tidak ditemukan', 404);
            return;
        }
        if ($order['status'] !== 'waiting_approval') {
            Response::error('Order tidak bisa di-approved', 409);
            return;
        }
        if ($this->orderModel->updateOrderStatus((int)$orderId, 'approved')) {
            Response::success('Order approved');
        } else {
            Response::error('Gagal approve order', 500);
        }
    }

    /**
     * (POST) Menolak order.
     */
    public function reject($orderId) {
        $store = $this->resolveStore();
        if (!$store) return;
        $data = json_decode(file_get_contents('php://input'), true);
        $reason = $data['reason'] ?? '';
        if (empty($reason)) {
            Response::error('Alasan penolakan wajib diisi', 422);
            return;
        }
        $order = $this->orderModel->findOrderForUpdate($store['store_id'], (int)$orderId);
        if (!$order) {
            Response::error('Order tidak ditemukan', 404);
            return;
        }
        if ($order['status'] !== 'waiting_approval') {
            Response::error('Order tidak bisa di-rejected', 409);
            return;
        }
        $success = $this->orderModel->rejectOrder(
            (int)$orderId, 
            $order['buyer_id'], 
            $order['total_price'], 
            InputSanitizer::sanitizeText($reason)
        );
        if ($success) {
            Response::success('Order rejected');
        } else {
            Response::error('Gagal reject order', 500);
        }
    }

    public function ship($orderId) {
        $store = $this->resolveStore();
        if (!$store) return;
        $data = json_decode(file_get_contents('php://input'), true);
        $deliveryTime = $data['delivery_time'] ?? ''; // Harusnya format YYYY-MM-DD HH:MM:SS
        if (empty($deliveryTime) || !strtotime($deliveryTime)) {
            Response::error('Waktu pengiriman tidak valid', 422);
            return;
        }
        $order = $this->orderModel->findOrderForUpdate($store['store_id'], (int)$orderId);
        if (!$order) {
            Response::error('Order tidak ditemukan', 404);
            return;
        }
        if ($order['status'] !== 'approved') {
            Response::error('Order tidak dalam status approved', 409);
            return;
        }
        if ($this->orderModel->updateOrderStatus((int)$orderId, 'on_delivery', $deliveryTime)) {
            Response::success('Status order update ke on_delivery');
        } else {
            Response::error('Gagal melakukan ship order', 500);
        }
    }
}
?>