<?php
class Order {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function countByStoreAndStatuses($storeId, $statuses) {
        if (empty($statuses)) {
            return 0;
        }
        $placeholders = implode(',', array_fill(0, count($statuses), '?'));
        $params = array_merge([$storeId], $statuses);
        $stmt = $this->db->prepare("SELECT COUNT(*) AS total FROM orders WHERE store_id = ? AND status IN ($placeholders)");
        $stmt->execute($params);
        $row = $stmt->fetch();
        return (int)$row['total'];
    }

    public function sumCompletedRevenue($storeId) {
        $stmt = $this->db->prepare("SELECT COALESCE(SUM(total_price), 0) AS total FROM orders WHERE store_id = ? AND status = 'received'");
        $stmt->execute([$storeId]);
        $row = $stmt->fetch();
        return (int)$row['total'];
    }

    public function getOrdersByStore($storeId, $filters) {
        $status = $filters['status'] ?? 'all';
        $search = $filters['search'] ?? '';
        $page = max(1, (int)($filters['page'] ?? 1));
        $perPage = max(1, min(50, (int)($filters['per_page'] ?? 10)));
        $offset = ($page - 1) * $perPage;
        $conditions = ["o.store_id = :storeId"];
        $params = ['storeId' => $storeId];

        if ($status !== 'all') {
            $conditions[] = "o.status = :status";
            $params['status'] = $status;
        }

        if ($search !== '') {
            if (is_numeric($search)) {
                $conditions[] = "o.order_id = :searchOrderId";
                $params['searchOrderId'] = (int)$search;
            } else {
                $conditions[] = "LOWER(u.name) LIKE :searchName";
                $params['searchName'] = '%' . strtolower($search) . '%';
            }
        }

        $whereClause = implode(' AND ', $conditions);
        // Hitung total
        $countSql = "SELECT COUNT(o.order_id) AS total 
                     FROM orders o
                     JOIN users u ON o.buyer_id = u.user_id
                     WHERE $whereClause";
        $stmt = $this->db->prepare($countSql);
        $this->bindParams($stmt, $params);
        $stmt->execute();
        $total = (int)$stmt->fetch()['total'];

        $sql = "
            SELECT 
                o.order_id, o.created_at, o.total_price, o.status,
                u.name AS buyer_name,
                (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_count
            FROM orders o
            JOIN users u ON o.buyer_id = u.user_id
            WHERE $whereClause
            ORDER BY o.created_at DESC
            LIMIT :limit OFFSET :offset
        ";
        
        $stmt = $this->db->prepare($sql);
        $this->bindParams($stmt, $params);
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $orders = $stmt->fetchAll();

        return [
            'orders' => $orders,
            'pagination' => [
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'pages' => $perPage > 0 ? (int)ceil($total / $perPage) : 0
            ]
        ];
    }

    public function getOrderDetails($storeId, $orderId) {
        $sqlOrder = "
            SELECT o.*, u.name AS buyer_name, u.email AS buyer_email
            FROM orders o
            JOIN users u ON o.buyer_id = u.user_id
            WHERE o.store_id = ? AND o.order_id = ?
        ";
        $stmtOrder = $this->db->prepare($sqlOrder);
        $stmtOrder->execute([$storeId, $orderId]);
        $order = $stmtOrder->fetch();

        if (!$order) {
            return null;
        }
        $sqlItems = "
            SELECT oi.*, p.product_name, p.main_image_path
            FROM order_items oi
            JOIN products p ON oi.product_id = p.product_id
            WHERE oi.order_id = ?
        ";
        $stmtItems = $this->db->prepare($sqlItems);
        $stmtItems->execute([$orderId]);
        $order['items'] = $stmtItems->fetchAll();
        return $order;
    }

    public function findOrderForUpdate($storeId, $orderId) {
        $stmt = $this->db->prepare("
            SELECT * FROM orders 
            WHERE store_id = ? AND order_id = ?
        ");
        $stmt->execute([$storeId, $orderId]);
        return $stmt->fetch();
    }

    public function updateOrderStatus($orderId, $newStatus, $deliveryTime = null) {
        if ($newStatus === 'approved') {
            $sql = "UPDATE orders SET status = 'approved', confirmed_at = CURRENT_TIMESTAMP WHERE order_id = ?";
            $stmt = $this->db->prepare($sql);
            return $stmt->execute([$orderId]);
        }
        if ($newStatus === 'on_delivery' && $deliveryTime) {
            $sql = "UPDATE orders SET status = 'on_delivery', delivery_time = ? WHERE order_id = ?";
            $stmt = $this->db->prepare($sql);
            return $stmt->execute([$deliveryTime, $orderId]);
        }
        return false;
    }

    public function rejectOrder($orderId, $buyerId, $totalPrice, $reason) {
        $productModel = new Product(); 
        try {
            $this->db->beginTransaction();
            $sqlOrder = "UPDATE orders SET status = 'rejected', confirmed_at = CURRENT_TIMESTAMP, reject_reason = ? WHERE order_id = ?";
            $stmtOrder = $this->db->prepare($sqlOrder);
            $stmtOrder->execute([$reason, $orderId]);

            // Mengembalikan stok
            $sqlItems = "SELECT product_id, quantity FROM order_items WHERE order_id = ?";
            $stmtItems = $this->db->prepare($sqlItems);
            $stmtItems->execute([$orderId]);
            $items = $stmtItems->fetchAll();
            foreach ($items as $item) {
                $productModel->returnStock($item['product_id'], $item['quantity']);
            }

            // Mengembalikan uang ke buyer
            $sqlUser = "UPDATE users SET balance = balance + ? WHERE user_id = ?";
            $stmtUser = $this->db->prepare($sqlUser);
            $stmtUser->execute([$totalPrice, $buyerId]);
            $this->db->commit();
            return true;
        } catch (Exception $e) {
            $this->db->rollBack();
            error_log("Gagal me-reject order: " . $e->getMessage()); // Catat error
            return false;
        }
    }

    private function bindParams($stmt, $params) {
        foreach ($params as $key => $value) {
            $type = PDO::PARAM_STR;
            if (is_int($value)) {
                $type = PDO::PARAM_INT;
            }
            $stmt->bindValue(':' . $key, $value, $type);
        }
    }
}
?>
