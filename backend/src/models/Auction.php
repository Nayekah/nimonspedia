<?php
class Auction {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function findById($id) {
        $stmt = $this->db->prepare("
            SELECT a.*, p.product_name, p.main_image_path, s.store_name, s.store_id
            FROM auctions a
            JOIN products p ON a.product_id = p.product_id
            JOIN stores s ON p.store_id = s.store_id
            WHERE a.auction_id = ?
        ");
        $stmt->execute([$id]);
        return $stmt->fetch();
    }

    public function findAll($filters = []) {
        $where = ["a.status != 'cancelled'"];
        $params = [];

        if (isset($filters['status'])) {
            $where[] = "a.status = ?";
            $params[] = $filters['status'];
        }

        if (isset($filters['store_id'])) {
            $where[] = "s.store_id = ?";
            $params[] = $filters['store_id'];
        }

        $whereClause = implode(' AND ', $where);

        $stmt = $this->db->prepare("
            SELECT a.*, p.product_name, p.main_image_path, s.store_name, s.store_id,
                   (SELECT COUNT(*) FROM auction_bids WHERE auction_id = a.auction_id) as bid_count
            FROM auctions a
            JOIN products p ON a.product_id = p.product_id
            JOIN stores s ON p.store_id = s.store_id
            WHERE $whereClause
            ORDER BY a.created_at DESC
        ");
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function create($data) {
        try {
            $stmt = $this->db->prepare("
                INSERT INTO auctions (
                    product_id, starting_price, current_price, min_increment, 
                    quantity, start_time, end_time, status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING auction_id
            ");

            $stmt->execute([
                $data['product_id'],
                $data['starting_price'],
                $data['starting_price'], 
                $data['min_increment'],
                $data['quantity'],
                $data['start_time'],
                $data['end_time'] ?? null,
                $data['status'] ?? 'scheduled'
            ]);

            $result = $stmt->fetch();
            return $result['auction_id'];
        } catch (PDOException $e) {
            error_log("Auction create error: " . $e->getMessage());
            throw new Exception("Failed to create auction: " . $e->getMessage());
        }
    }

    public function update($id, $data) {
        $fields = [];
        $values = [];
        
        foreach ($data as $key => $value) {
            $fields[] = "$key = ?";
            $values[] = $value;
        }
        
        $values[] = $id;
        $sql = "UPDATE auctions SET " . implode(', ', $fields) . " WHERE auction_id = ?";
        
        $stmt = $this->db->prepare($sql);
        return $stmt->execute($values);
    }

    public function delete($id) {
        $stmt = $this->db->prepare("UPDATE auctions SET status = 'cancelled' WHERE auction_id = ?");
        return $stmt->execute([$id]);
    }

    public function getBidHistory($auctionId) {
        $stmt = $this->db->prepare("
            SELECT ab.*, u.name as bidder_name
            FROM auction_bids ab
            JOIN users u ON ab.bidder_id = u.user_id
            WHERE ab.auction_id = ?
            ORDER BY ab.bid_time DESC
        ");
        $stmt->execute([$auctionId]);
        return $stmt->fetchAll();
    }

    public function placeBid($auctionId, $bidderId, $bidAmount) {
        try {
            $this->db->beginTransaction();

            // Get current auction
            $auction = $this->findById($auctionId);
            if (!$auction) {
                throw new Exception("Auction not found");
            }

            // Validate bid amount
            if ($bidAmount < $auction['current_price'] + $auction['min_increment']) {
                throw new Exception("Bid amount must be at least " . ($auction['current_price'] + $auction['min_increment']));
            }

            // Insert bid
            $stmt = $this->db->prepare("
                INSERT INTO auction_bids (auction_id, bidder_id, bid_amount)
                VALUES (?, ?, ?)
            ");
            $stmt->execute([$auctionId, $bidderId, $bidAmount]);

            // Update current price
            $this->update($auctionId, ['current_price' => $bidAmount]);

            $this->db->commit();
            return true;
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }
}
?>
