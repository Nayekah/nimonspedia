<?php
class AuctionController extends Controller {
    private $auctionModel;
    private $productModel;
    private $storeModel;

    public function __construct() {
        $this->auctionModel = new Auction();
        $this->productModel = new Product();
        $this->storeModel = new Store();
    }

    public function index() {
        try {
            $filters = [];

            // Filter by status
            if (isset($_GET['status'])) {
                $filters['status'] = $_GET['status'];
            }

            // Filter by store
            if (isset($_GET['store_id'])) {
                $filters['store_id'] = $_GET['store_id'];
            }

            $auctions = $this->auctionModel->findAll($filters);
            Response::success('Auctions retrieved successfully', ['auctions' => $auctions]);
        } catch (Exception $e) {
            error_log("Get auctions error: " . $e->getMessage());
            Response::error('Failed to retrieve auctions: ' . $e->getMessage(), 500);
        }
    }


    public function show($id) {
        try {
            $auction = $this->auctionModel->findById($id);

            if (!$auction) {
                Response::error('Auction not found', 404);
                return;
            }

            // Get bid history
            $bids = $this->auctionModel->getBidHistory($id);
            $auction['bids'] = $bids;

            Response::success('Auction retrieved successfully', ['auction' => $auction]);
        } catch (Exception $e) {
            error_log("Get auction error: " . $e->getMessage());
            Response::error('Failed to retrieve auction: ' . $e->getMessage(), 500);
        }
    }

    public function create() {
        try {
            if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'SELLER') {
                Response::error('Unauthorized', 401);
                return;
            }

            $data = json_decode(file_get_contents('php://input'), true);

            $required = ['product_id', 'starting_price', 'min_increment', 'quantity', 'start_time'];
            foreach ($required as $field) {
                if (!isset($data[$field])) {
                    Response::error("Field '$field' is required", 422);
                    return;
                }
            }

            $product = $this->productModel->findById($data['product_id']);
            if (!$product) {
                Response::error('Product not found', 404);
                return;
            }

            $store = $this->storeModel->findByUserId($_SESSION['user_id']);
            if (!$store || $store['store_id'] != $product['store_id']) {
                Response::error('You can only create auctions for your own products', 403);
                return;
            }

            if ($data['starting_price'] < 0 || $data['min_increment'] <= 0 || $data['quantity'] <= 0) {
                Response::error('Invalid price, increment, or quantity values', 422);
                return;
            }

            $startTime = strtotime($data['start_time']);
            if ($startTime === false) {
                Response::error('Invalid start time format', 422);
                return;
            }

            if (isset($data['end_time'])) {
                $endTime = strtotime($data['end_time']);
                if ($endTime === false || $endTime <= $startTime) {
                    Response::error('End time must be after start time', 422);
                    return;
                }
            }

            $now = time();
            if ($startTime <= $now) {
                $data['status'] = 'active';
            } else {
                $data['status'] = 'scheduled';
            }

            $auctionId = $this->auctionModel->create($data);

            $auction = $this->auctionModel->findById($auctionId);
            
            // Notify Node.js WebSocket server about new auction
            $this->notifyNodeJs('auction-created', ['auction' => $auction]);
            
            Response::success('Auction created successfully', ['auction' => $auction], 201);
        } catch (Exception $e) {
            error_log("Create auction error: " . $e->getMessage());
            Response::error('Failed to create auction: ' . $e->getMessage(), 500);
        }
    }


    public function update($id) {
        try {
            if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'SELLER') {
                Response::error('Unauthorized', 401);
                return;
            }

            $auction = $this->auctionModel->findById($id);
            if (!$auction) {
                Response::error('Auction not found', 404);
                return;
            }


            $store = $this->storeModel->findByUserId($_SESSION['user_id']);
            if (!$store || $store['store_id'] != $auction['store_id']) {
                Response::error('You can only update your own auctions', 403);
                return;
            }

            if ($auction['status'] === 'active' || $auction['status'] === 'ended') {
                Response::error('Cannot update active or ended auctions', 422);
                return;
            }

            $data = json_decode(file_get_contents('php://input'), true);

            // Only allow certain fields to be updated
            $allowedFields = ['starting_price', 'min_increment', 'quantity', 'start_time', 'end_time'];
            $updateData = [];
            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateData[$field] = $data[$field];
                }
            }

            if (empty($updateData)) {
                Response::error('No valid fields to update', 422);
                return;
            }

            if (isset($updateData['starting_price'])) {
                $updateData['current_price'] = $updateData['starting_price'];
            }

            $result = $this->auctionModel->update($id, $updateData);

            if ($result) {
                $auction = $this->auctionModel->findById($id);
                Response::success('Auction updated successfully', ['auction' => $auction]);
            } else {
                Response::error('Failed to update auction', 500);
            }
        } catch (Exception $e) {
            error_log("Update auction error: " . $e->getMessage());
            Response::error('Failed to update auction: ' . $e->getMessage(), 500);
        }
    }

    public function delete($id) {
        try {
            if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'SELLER') {
                Response::error('Unauthorized', 401);
                return;
            }

            $auction = $this->auctionModel->findById($id);
            if (!$auction) {
                Response::error('Auction not found', 404);
                return;
            }

            $store = $this->storeModel->findByUserId($_SESSION['user_id']);
            if (!$store || $store['store_id'] != $auction['store_id']) {
                Response::error('You can only cancel your own auctions', 403);
                return;
            }

            if ($auction['status'] === 'ended') {
                Response::error('Cannot cancel ended auctions', 422);
                return;
            }

            $result = $this->auctionModel->delete($id);

            if ($result) {
                Response::success('Auction cancelled successfully');
            } else {
                Response::error('Failed to cancel auction', 500);
            }
        } catch (Exception $e) {
            error_log("Delete auction error: " . $e->getMessage());
            Response::error('Failed to cancel auction: ' . $e->getMessage(), 500);
        }
    }

    public function sellerAuctions() {
        try {
            if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'SELLER') {
                Response::error('Unauthorized', 401);
                return;
            }

            $store = $this->storeModel->findByUserId($_SESSION['user_id']);
            if (!$store) {
                Response::error('Store not found', 404);
                return;
            }

            $filters = ['store_id' => $store['store_id']];
            $auctions = $this->auctionModel->findAll($filters);

            Response::success('Seller auctions retrieved successfully', ['auctions' => $auctions]);
        } catch (Exception $e) {
            error_log("Get seller auctions error: " . $e->getMessage());
            Response::error('Failed to retrieve seller auctions: ' . $e->getMessage(), 500);
        }
    }

    /**
     * Notify Node.js WebSocket server (need to be adjusted based on Node.js setup)
     */
    private function notifyNodeJs($event, $data) {
        try {
            $nodeJsUrl = $_ENV['NODE_WS_URL'] ?? 'http://localhost:3001';
            
            $ch = curl_init($nodeJsUrl . '/api/internal/notify');
            curl_setopt($ch, CURLOPT_POST, 1);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
                'event' => $event,
                'data' => $data
            ]));
            curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 2); // Don't wait too long
            
            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            
            if ($httpCode !== 200) {
                error_log("Failed to notify Node.js: HTTP $httpCode");
            }
            
            curl_close($ch);
        } catch (Exception $e) {
            // Don't fail the main operation if notification fails
            error_log("Node.js notification error: " . $e->getMessage());
        }
    }
}
?>
