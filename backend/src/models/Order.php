<?php
class Order {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function getOrdersByBuyer($buyerId, $statusFilter = null) {
        $params = ['buyerId' => $buyerId];
        $whereClause = "o.buyer_id = :buyerId";

        if ($statusFilter !== null && $statusFilter !== 'all') {
            $whereClause .= " AND o.status = :status";
            $params['status'] = $statusFilter;
        }

        $sql = "
            SELECT
                o.order_id,
                o.buyer_id,
                o.store_id,
                o.total_price,
                o.shipping_address,
                o.status,
                o.reject_reason,
                o.confirmed_at,
                o.delivery_time,
                o.received_at,
                o.created_at,
                s.store_name,
                s.store_logo_path,
                json_agg(
                    json_build_object(
                        'order_item_id', oi.order_item_id,
                        'product_id', oi.product_id,
                        'product_name', p.product_name,
                        'main_image_path', p.main_image_path,
                        'quantity', oi.quantity,
                        'price_at_order', oi.price_at_order,
                        'subtotal', oi.subtotal
                    )
                ) AS items
            FROM orders o
            JOIN stores s ON o.store_id = s.store_id
            JOIN order_items oi ON o.order_id = oi.order_id
            JOIN products p ON oi.product_id = p.product_id
            WHERE $whereClause
            GROUP BY o.order_id, s.store_id
            ORDER BY o.created_at DESC
        ";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        $orders = $stmt->fetchAll();

        foreach ($orders as &$order) {
            $order['items'] = json_decode($order['items'], true);
        }

        return $orders;
    }

    public function getOrderDetail($orderId, $buyerId) {
        $sql = "
            SELECT
                o.order_id,
                o.buyer_id,
                o.store_id,
                o.total_price,
                o.shipping_address,
                o.status,
                o.reject_reason,
                o.confirmed_at,
                o.delivery_time,
                o.received_at,
                o.created_at,
                s.store_name,
                s.store_description,
                s.store_logo_path,
                json_agg(
                    json_build_object(
                        'order_item_id', oi.order_item_id,
                        'product_id', oi.product_id,
                        'product_name', p.product_name,
                        'main_image_path', p.main_image_path,
                        'quantity', oi.quantity,
                        'price_at_order', oi.price_at_order,
                        'subtotal', oi.subtotal
                    )
                ) AS items
            FROM orders o
            JOIN stores s ON o.store_id = s.store_id
            JOIN order_items oi ON o.order_id = oi.order_id
            JOIN products p ON oi.product_id = p.product_id
            WHERE o.order_id = :orderId AND o.buyer_id = :buyerId
            GROUP BY o.order_id, s.store_id
        ";

        $stmt = $this->db->prepare($sql);
        $stmt->execute(['orderId' => $orderId, 'buyerId' => $buyerId]);
        $order = $stmt->fetch();

        if ($order) {
            $order['items'] = json_decode($order['items'], true);
        }

        return $order;
    }

    public function confirmReceived($orderId, $buyerId) {
        try {
            $this->db->beginTransaction();

            $checkSql = "
                SELECT o.order_id, o.status, o.delivery_time, o.store_id, o.total_price
                FROM orders o
                WHERE o.order_id = :orderId AND o.buyer_id = :buyerId
            ";
            $stmt = $this->db->prepare($checkSql);
            $stmt->execute(['orderId' => $orderId, 'buyerId' => $buyerId]);
            $order = $stmt->fetch();

            if (!$order) {
                $this->db->rollBack();
                throw new Exception('Pesanan tidak ditemukan');
            }

            if ($order['status'] !== 'on_delivery') {
                $this->db->rollBack();
                throw new Exception('Status pesanan tidak valid');
            }

            $currentDate = new DateTime();
            $deliveryTime = new DateTime($order['delivery_time']);

            if ($currentDate < $deliveryTime) {
                $this->db->rollBack();
                throw new Exception('Barang belum sampai pada waktu pengiriman');
            }

            $updateOrderSql = "
                UPDATE orders
                SET status = 'received', received_at = CURRENT_TIMESTAMP
                WHERE order_id = :orderId
            ";
            $stmt = $this->db->prepare($updateOrderSql);
            $stmt->execute(['orderId' => $orderId]);

            $updateBalanceSql = "
                UPDATE stores
                SET balance = balance + :totalPrice, updated_at = CURRENT_TIMESTAMP
                WHERE store_id = :storeId
            ";
            $stmt = $this->db->prepare($updateBalanceSql);
            $stmt->execute([
                'totalPrice' => $order['total_price'],
                'storeId' => $order['store_id']
            ]);

            $this->db->commit();
            return true;
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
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
}
?>
