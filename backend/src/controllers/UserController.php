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
}
?>