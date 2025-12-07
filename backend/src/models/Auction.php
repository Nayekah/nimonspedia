<?php

class Auction {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function create($productId, $startingPrice, $minIncrement, $quantity, $startTime) {
        try {
            $sql = "INSERT INTO auctions 
                    (product_id, starting_price, current_price, min_increment, quantity, start_time, status) 
                    VALUES (:product_id, :starting_price, :current_price, :min_increment, :quantity, :start_time, :status)
                    RETURNING auction_id";
            
            $stmt = $this->db->prepare($sql);
            $success = $stmt->execute([
                ':product_id' => $productId,
                ':starting_price' => $startingPrice,
                ':current_price' => $startingPrice,
                ':min_increment' => $minIncrement,
                ':quantity' => $quantity,
                ':start_time' => $startTime,
                ':status' => 'scheduled'
            ]);

            if ($success) {
                $result = $stmt->fetch(PDO::FETCH_ASSOC);
                return $result ? $result['auction_id'] : false;
            }
            
            return false;

        } catch (PDOException $e) {
            error_log('Error creating auction: ' . $e->getMessage());
            error_log('PDO Error Info: ' . print_r($stmt->errorInfo(), true));
            return false;
        }
    }

    public function findByProductId($productId) {
        try {
            $sql = "SELECT * FROM auctions 
                    WHERE product_id = :product_id 
                    AND status IN ('scheduled', 'active')
                    ORDER BY created_at DESC 
                    LIMIT 1";
            
            $stmt = $this->db->prepare($sql);
            $stmt->execute([':product_id' => $productId]);
            
            return $stmt->fetch(PDO::FETCH_ASSOC);

        } catch (PDOException $e) {
            error_log('Error finding auction: ' . $e->getMessage());
            return null;
        }
    }

    public function findById($auctionId) {
        try {
            $sql = "SELECT * FROM auctions WHERE auction_id = :auction_id";
            
            $stmt = $this->db->prepare($sql);
            $stmt->execute([':auction_id' => $auctionId]);
            
            return $stmt->fetch(PDO::FETCH_ASSOC);

        } catch (PDOException $e) {
            error_log('Error finding auction by ID: ' . $e->getMessage());
            return null;
        }
    }

    public function updateStatus($auctionId, $status) {
        try {
            $sql = "UPDATE auctions SET status = :status WHERE auction_id = :auction_id";
            
            $stmt = $this->db->prepare($sql);
            return $stmt->execute([
                ':status' => $status,
                ':auction_id' => $auctionId
            ]);

        } catch (PDOException $e) {
            error_log('Error updating auction status: ' . $e->getMessage());
            return false;
        }
    }
}
