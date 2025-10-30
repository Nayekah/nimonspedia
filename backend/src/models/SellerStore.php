<?php
class SellerStore {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function findByUserId($userId) {
        $stmt = $this->db->prepare("SELECT * FROM stores WHERE user_id = ?");
        $stmt->execute([$userId]);
        return $stmt->fetch();
    }

    public function findById($storeId) {
        $stmt = $this->db->prepare("SELECT * FROM stores WHERE store_id = ?");
        $stmt->execute([$storeId]);
        return $stmt->fetch();
    }

    public function updateStore($storeId, $data) {
        $fields = [];
        $values = [];

        foreach ($data as $key => $value) {
            $fields[] = "$key = ?";
            $values[] = $value;
        }

        if (empty($fields)) {
            return false;
        }

        $values[] = $storeId;
        $sql = "UPDATE stores SET " . implode(', ', $fields) . ", updated_at = CURRENT_TIMESTAMP WHERE store_id = ?";
        $stmt = $this->db->prepare($sql);
        return $stmt->execute($values);
    }
}
?>
