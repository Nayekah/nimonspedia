<?php
class UserController extends Controller {
    private $userModel;

    public function __construct() {
        $this->userModel = new User();
    }

    public function me() {
        if (!isset($_SESSION['user_id'])) {
            Response::error('Unauthorized', 401);
            return;
        }

        $user = $this->userModel->findById($_SESSION['user_id']);
        
        if (!$user) {
            Response::error('User not found', 404);
            return;
        }

        unset($user['password']);
        Response::success('User data', ['user' => $user]);
    }
    
    /**
     * Top-up user balance
     */
    public function topup() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::json([
                    'success' => false,
                    'message' => 'Unauthorized'
                ], 401);
                return;
            }
            
            $userId = $_SESSION['user_id'];
            $data = json_decode(file_get_contents('php://input'), true);
            
            // Validate input
            if (!isset($data['amount']) || !is_numeric($data['amount'])) {
                Response::json([
                    'success' => false,
                    'message' => 'Jumlah top-up tidak valid'
                ], 422);
                return;
            }
            
            $amount = (int)$data['amount'];
            
            if ($amount < 10000) {
                Response::json([
                    'success' => false,
                    'message' => 'Jumlah top-up minimal Rp 10.000'
                ], 422);
                return;
            }
            
            if ($amount > 10000000) {
                Response::json([
                    'success' => false,
                    'message' => 'Jumlah top-up maksimal Rp 10.000.000'
                ], 422);
                return;
            }
            
            $db = Database::getConnection();
            
            // Update balance
            $stmt = $db->prepare("
                UPDATE users 
                SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP 
                WHERE user_id = ?
                RETURNING balance
            ");
            
            $stmt->execute([$amount, $userId]);
            $result = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$result) {
                Response::json([
                    'success' => false,
                    'message' => 'Gagal melakukan top-up'
                ], 500);
                return;
            }
            
            Response::json([
                'success' => true,
                'message' => 'Top-up berhasil',
                'data' => [
                    'amount' => $amount,
                    'new_balance' => $result['balance']
                ]
            ]);
            
        } catch (Exception $e) {
            Response::json([
                'success' => false,
                'message' => 'Gagal melakukan top-up'
            ], 500);
        }
    }
}
?>