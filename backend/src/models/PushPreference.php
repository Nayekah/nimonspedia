<?php
class PushPreference {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function findByUserId($userId) {
        $stmt = $this->db->prepare("SELECT * FROM push_preferences WHERE user_id = ?");
        $stmt->execute([$userId]);
        return $stmt->fetch();
    }

    public function upsert($userId, $data) {
        try {
            $stmt = $this->db->prepare("
                INSERT INTO push_preferences (user_id, chat_enabled, auction_enabled, order_enabled)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (user_id) 
                DO UPDATE SET 
                    chat_enabled = EXCLUDED.chat_enabled,
                    auction_enabled = EXCLUDED.auction_enabled,
                    order_enabled = EXCLUDED.order_enabled,
                    updated_at = CURRENT_TIMESTAMP
            ");

            return $stmt->execute([
                $userId,
                $data['chat_enabled'] ?? true,
                $data['auction_enabled'] ?? true,
                $data['order_enabled'] ?? true
            ]);
        } catch (PDOException $e) {
            error_log("PushPreference upsert error: " . $e->getMessage());
            throw new Exception("Failed to update push preferences: " . $e->getMessage());
        }
    }

    public function getOrCreate($userId) {
        $preferences = $this->findByUserId($userId);
        
        if (!$preferences) {
            // Create default preferences
            $this->upsert($userId, [
                'chat_enabled' => true,
                'auction_enabled' => true,
                'order_enabled' => true
            ]);
            $preferences = $this->findByUserId($userId);
        }
        
        return $preferences;
    }
}
?>
