<?php

class OrderController extends Controller {
    private $orderModel;

    public function __construct() {
        $this->orderModel = new Order();
    }

    public function index() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $userModel = new User();
            $user = $userModel->findById($_SESSION['user_id']);

            if (!$user || $user['role'] !== 'BUYER') {
                Response::error('Akses ditolak', 403);
                return;
            }

            $statusFilter = $_GET['status'] ?? null;

            if ($statusFilter && !in_array($statusFilter, ['waiting_approval', 'approved', 'rejected', 'on_delivery', 'received'])) {
                Response::error('Status tidak valid', 400);
                return;
            }

            $orders = $this->orderModel->getOrdersByBuyer($_SESSION['user_id'], $statusFilter);

            Response::json([
                'success' => true,
                'data' => [
                    'orders' => $orders
                ]
            ]);
        } catch (Exception $e) {
            error_log('OrderController::index error: ' . $e->getMessage());
            Response::error('Gagal memuat pesanan', 500);
        }
    }

    public function show($orderId) {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            if (!is_numeric($orderId)) {
                Response::error('ID pesanan tidak valid', 400);
                return;
            }

            $orderId = intval($orderId);
            $order = $this->orderModel->getOrderDetail($orderId, $_SESSION['user_id']);

            if (!$order) {
                Response::error('Pesanan tidak ditemukan', 404);
                return;
            }

            Response::json([
                'success' => true,
                'data' => [
                    'order' => $order
                ]
            ]);
        } catch (Exception $e) {
            error_log('OrderController::show error: ' . $e->getMessage());
            Response::error('Gagal memuat detail pesanan', 500);
        }
    }

    public function confirm($orderId) {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            if (!is_numeric($orderId)) {
                Response::error('ID pesanan tidak valid', 400);
                return;
            }

            $orderId = intval($orderId);

            $order = $this->orderModel->getOrderDetail($orderId, $_SESSION['user_id']);
            
            if (!$order) {
                Response::error('Pesanan tidak ditemukan', 404);
                return;
            }

            if ($order['status'] !== 'on_delivery') {
                Response::error('Status pesanan tidak valid untuk dikonfirmasi', 400);
                return;
            }

            if (!$order['delivery_time']) {
                Response::error('Waktu pengiriman belum ditentukan', 400);
                return;
            }

            $deliveryDate = new DateTime($order['delivery_time']);
            $currentDate = new DateTime();

            $result = $this->orderModel->confirmReceived($orderId, $_SESSION['user_id']);

            if ($result) {
                Response::json([
                    'success' => true,
                    'message' => 'Pesanan berhasil dikonfirmasi'
                ]);
            } else {
                Response::error('Gagal mengkonfirmasi pesanan', 400);
            }
        } catch (Exception $e) {
            error_log('OrderController::confirm error: ' . $e->getMessage());
            
            $errorMessage = $e->getMessage();
            if (strpos($errorMessage, 'tidak ditemukan') !== false) {
                Response::error('Pesanan tidak ditemukan', 404);
            } elseif (strpos($errorMessage, 'status') !== false) {
                Response::error('Status pesanan tidak valid', 400);
            } elseif (strpos($errorMessage, 'waktu') !== false || strpos($errorMessage, 'pengiriman') !== false) {
                Response::error('Barang belum sampai pada waktu pengiriman', 400);
            } else {
                Response::error('Gagal mengkonfirmasi pesanan', 500);
            }
        }
    }
}