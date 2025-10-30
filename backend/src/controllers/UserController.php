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

    public function updateProfile() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $user = $this->userModel->findById($_SESSION['user_id']);

            if (!$user || $user['role'] !== 'BUYER') {
                Response::error('Akses ditolak', 403);
                return;
            }

            $input = json_decode(file_get_contents('php://input'), true);

            if (!isset($input['name']) || trim($input['name']) === '') {
                Response::error('Nama harus diisi', 400);
                return;
            }

            if (!isset($input['address']) || trim($input['address']) === '') {
                Response::error('Alamat harus diisi', 400);
                return;
            }

            $name = trim($input['name']);
            $address = trim($input['address']);

            if (strlen($name) > 255) {
                Response::error('Nama terlalu panjang (maksimal 255 karakter)', 400);
                return;
            }

            $data = [
                'name' => $name,
                'address' => $address
            ];

            $result = $this->userModel->updateProfile($_SESSION['user_id'], $data);

            if ($result) {
                $updatedUser = $this->userModel->findById($_SESSION['user_id']);
                unset($updatedUser['password']);

                Response::json([
                    'success' => true,
                    'message' => 'Profil berhasil diperbarui',
                    'data' => [
                        'user' => $updatedUser
                    ]
                ]);
            } else {
                Response::error('Gagal memperbarui profil', 500);
            }
        } catch (Exception $e) {
            error_log('UserController::updateProfile error: ' . $e->getMessage());
            Response::error('Gagal memperbarui profil', 500);
        }
    }

    public function updatePassword() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $input = json_decode(file_get_contents('php://input'), true);

            if (!isset($input['old_password']) || !isset($input['new_password']) || !isset($input['confirm_password'])) {
                Response::error('Semua field password harus diisi', 400);
                return;
            }

            $oldPassword = $input['old_password'];
            $newPassword = $input['new_password'];
            $confirmPassword = $input['confirm_password'];

            if ($newPassword !== $confirmPassword) {
                Response::error('Konfirmasi password tidak cocok', 400);
                return;
            }

            if (strlen($newPassword) < 8) {
                Response::error('Password minimal 8 karakter', 400);
                return;
            }

            if (!preg_match('/[A-Z]/', $newPassword)) {
                Response::error('Password harus mengandung huruf besar', 400);
                return;
            }

            if (!preg_match('/[a-z]/', $newPassword)) {
                Response::error('Password harus mengandung huruf kecil', 400);
                return;
            }

            if (!preg_match('/[0-9]/', $newPassword)) {
                Response::error('Password harus mengandung angka', 400);
                return;
            }

            if (!preg_match('/[!@#$%^&*(),.?":{}|<>]/', $newPassword)) {
                Response::error('Password harus mengandung simbol', 400);
                return;
            }

            $result = $this->userModel->updatePassword($_SESSION['user_id'], $oldPassword, $newPassword);

            if ($result) {
                Response::json([
                    'success' => true,
                    'message' => 'Password berhasil diubah'
                ]);
            } else {
                Response::error('Password lama tidak sesuai', 400);
            }
        } catch (Exception $e) {
            error_log('UserController::updatePassword error: ' . $e->getMessage());
            
            if (strpos($e->getMessage(), 'tidak sesuai') !== false || strpos($e->getMessage(), 'incorrect') !== false) {
                Response::error('Password lama tidak sesuai', 400);
            } else {
                Response::error('Gagal mengubah password', 500);
            }
        }
    }

    public function topUp() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }

            $user = $this->userModel->findById($_SESSION['user_id']);

            if (!$user || $user['role'] !== 'BUYER') {
                Response::error('Akses ditolak', 403);
                return;
            }

            $input = json_decode(file_get_contents('php://input'), true);

            if (!isset($input['amount']) || !is_numeric($input['amount'])) {
                Response::error('Jumlah top-up tidak valid', 400);
                return;
            }

            $amount = intval($input['amount']);

            if ($amount < 10000) {
                Response::error('Jumlah top-up minimal Rp 10.000', 400);
                return;
            }

            if ($amount > 100000000) {
                Response::error('Jumlah top-up maksimal Rp 100.000.000', 400);
                return;
            }

            $newBalance = $this->userModel->topUpBalance($_SESSION['user_id'], $amount);

            if ($newBalance !== false) {
                Response::json([
                    'success' => true,
                    'message' => 'Top-up berhasil',
                    'data' => [
                        'balance' => $newBalance
                    ]
                ]);
            } else {
                Response::error('Gagal melakukan top-up', 500);
            }
        } catch (Exception $e) {
            error_log('UserController::topUp error: ' . $e->getMessage());
            Response::error('Gagal melakukan top-up', 500);
        }
    }
}
}
?>