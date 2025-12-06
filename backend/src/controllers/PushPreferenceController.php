<?php
class PushPreferenceController extends Controller {
    private $pushPreferenceModel;

    public function __construct() {
        $this->pushPreferenceModel = new PushPreference();
    }

   
    public function show() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $userId = $_SESSION['user_id'];
            $preferences = $this->pushPreferenceModel->getOrCreate($userId);

            Response::success('Push preferences retrieved', ['preferences' => $preferences]);
        } catch (Exception $e) {
            error_log("Get push preferences error: " . $e->getMessage());
            Response::error('Failed to retrieve push preferences: ' . $e->getMessage(), 500);
        }
    }

   
    public function update() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $userId = $_SESSION['user_id'];
            $data = json_decode(file_get_contents('php://input'), true);

            if (!isset($data['chat_enabled']) && !isset($data['auction_enabled']) && !isset($data['order_enabled'])) {
                Response::error('At least one preference field is required', 422);
                return;
            }

        
            $current = $this->pushPreferenceModel->getOrCreate($userId);

            $updateData = [
                'chat_enabled' => $data['chat_enabled'] ?? $current['chat_enabled'],
                'auction_enabled' => $data['auction_enabled'] ?? $current['auction_enabled'],
                'order_enabled' => $data['order_enabled'] ?? $current['order_enabled']
            ];

            $result = $this->pushPreferenceModel->upsert($userId, $updateData);

            if ($result) {
                $preferences = $this->pushPreferenceModel->findByUserId($userId);
                Response::success('Push preferences updated successfully', ['preferences' => $preferences]);
            } else {
                Response::error('Failed to update push preferences', 500);
            }
        } catch (Exception $e) {
            error_log("Update push preferences error: " . $e->getMessage());
            Response::error('Failed to update push preferences: ' . $e->getMessage(), 500);
        }
    }
}
?>
