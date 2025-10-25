<?php
class AuthController extends Controller {
    private $userModel;

    public function __construct() {
        $this->userModel = new User();
    }

    public function login() {
        $data = json_decode(file_get_contents('php://input'), true);
        
        $errors = Validator::validate($data, [
            'email' => ['required', 'email'],
            'password' => ['required']
        ]);

        if (!empty($errors)) {
            Response::error('Validation failed', 422, ['errors' => $errors]);
            return;
        }

        $user = $this->userModel->findByEmail($data['email']);

        if (!$user || !password_verify($data['password'], $user['password'])) {
            Response::error('Invalid credentials', 401);
            return;
        }

        $_SESSION['user_id'] = $user['user_id'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['name'] = InputSanitizer::sanitizeText($user['name']);
        $_SESSION['email'] = InputSanitizer::sanitizeEmail($user['email']);

        Response::success('Login successful', [
            'user' => [
                'user_id' => $user['user_id'],
                'name' => $user['name'],
                'email' => $user['email'],
                'role' => $user['role']
            ]
        ]);
    }

    public function register() {
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        
        if (strpos($contentType, 'multipart/form-data') !== false) {
            $data = $_POST;
            $file = $_FILES['store_logo'] ?? null;
        } else {
            $data = json_decode(file_get_contents('php://input'), true);
            $file = null;
        }

        $rules = [
            'email' => ['required', 'email'],
            'password' => ['required', 'password'],
            'confirm_password' => ['required', 'same:password'],
            'name' => ['required'],
            'address' => ['required'],
            'role' => ['required', 'in:BUYER,SELLER']
        ];

        if ($data['role'] === 'SELLER') {
            $rules['store_name'] = ['required', 'max:100'];
            $rules['store_description'] = ['required'];
        }

        $errors = Validator::validate($data, $rules);

        if (!empty($errors)) {
            Response::error('Validation failed', 422, ['errors' => $errors]);
            return;
        }

        if ($this->userModel->findByEmail($data['email'])) {
            Response::error('Email already exists', 422);
            return;
        }

        if ($data['role'] === 'SELLER') {
            if ($this->userModel->findStoreByName($data['store_name'])) {
                Response::error('Store name already exists', 422);
                return;
            }
        }

        $logoPath = null;
        if ($data['role'] === 'SELLER' && $file && $file['error'] === UPLOAD_ERR_OK) {
            $validation = Validator::validateFile($file, ['image'], 2097152);
            if (!$validation['valid']) {
                Response::error('Invalid file', 422, ['errors' => ['store_logo' => $validation['message']]]);
                return;
            }
            
            $logoPath = $this->uploadFile($file, 'stores');
            if (!$logoPath) {
                Response::error('Failed to upload file', 500);
                return;
            }
        }

        try {
            $userId = $this->userModel->create([
                'email' => InputSanitizer::sanitizeEmail($data['email']),
                'password' => password_hash($data['password'], PASSWORD_BCRYPT),
                'role' => $data['role'],
                'name' => InputSanitizer::sanitizeText($data['name']),
                'address' => InputSanitizer::sanitizeText($data['address'])
            ]);

            if ($data['role'] === 'SELLER') {
                $sanitizedDescription = HTMLSanitizer::sanitize($data['store_description']);

                $this->userModel->createStore([
                    'user_id' => $userId,
                    'store_name' => InputSanitizer::sanitizeText($data['store_name']),
                    'store_description' => $sanitizedDescription,
                    'store_logo_path' => $logoPath
                ]);
            }

            $_SESSION['user_id'] = $userId;
            $_SESSION['role'] = $data['role'];
            $_SESSION['name'] = InputSanitizer::sanitizeText($data['name']);
            $_SESSION['email'] = InputSanitizer::sanitizeEmail($data['email']);

            Response::success('Registration successful', [
                'user' => [
                    'user_id' => $userId,
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'role' => $data['role']
                ]
            ]);
        } catch (Exception $e) {
            if ($logoPath && file_exists(__DIR__ . '/../../' . $logoPath)) {
                unlink(__DIR__ . '/../../' . $logoPath);
            }
            Response::error('Registration failed: ' . $e->getMessage(), 500);
        }
    }

    public function logout() {
        session_destroy();
        Response::success('Logout successful');
    }

    private function uploadFile($file, $folder) {
        $config = Config::getInstance();
        $uploadPath = $config->get('upload_path') . $folder . '/';
        
        if (!file_exists($uploadPath)) {
            mkdir($uploadPath, 0755, true);
        }

        $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = uniqid() . '_' . time() . '.' . $extension;
        $destination = $uploadPath . $filename;

        if (move_uploaded_file($file['tmp_name'], $destination)) {
            return '/uploads/' . $folder . '/' . $filename;
        }

        return null;
    }
}
?>