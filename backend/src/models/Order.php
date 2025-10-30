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
}
?>
