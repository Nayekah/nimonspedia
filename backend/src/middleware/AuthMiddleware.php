<?php
class AuthMiddleware extends Middleware {
    public function handle() {
        if (!isset($_SESSION['user_id'])) {
            Response::error('Unauthorized', 401);
            return false;
        }
        return true;
    }
}
?>