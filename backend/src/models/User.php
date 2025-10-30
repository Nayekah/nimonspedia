<?php
class User {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function findByEmail($email) {
        $normalizedEmail = strtolower(trim($email));
        $stmt = $this->db->prepare("SELECT * FROM users WHERE LOWER(TRIM(email)) = ?");
        $stmt->execute([$normalizedEmail]);
        return $stmt->fetch();
    }

    public function findById($id) {
        $stmt = $this->db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$id]);
        return $stmt->fetch();
    }

    public function findStoreByName($name) {
        $stmt = $this->db->prepare("SELECT * FROM stores WHERE store_name = ?");
        $stmt->execute([$name]);
        return $stmt->fetch();
    }

    public function create($data) {
        $email = strtolower(trim($data['email']));

        try {
            $stmt = $this->db->prepare("
                INSERT INTO users (email, password, role, name, address)
                VALUES (?, ?, ?, ?, ?)
                RETURNING user_id
            ");

            $stmt->execute([
                $email,
                $data['password'],
                $data['role'],
                $data['name'],
                $data['address']
            ]);

            $result = $stmt->fetch();
            return $result['user_id'];
        } catch (PDOException $e) {
            // Check if it's a unique constraint violation
            if (strpos($e->getMessage(), 'unique') !== false || strpos($e->getMessage(), 'duplicate') !== false) {
                throw new Exception("Email already exists");
            }
            throw $e;
        }
    }

    public function createStore($data) {
        try {
            $stmt = $this->db->prepare("
                INSERT INTO stores (user_id, store_name, store_description, store_logo_path)
                VALUES (?, ?, ?, ?)
            ");

            $result = $stmt->execute([
                $data['user_id'],
                $data['store_name'],
                $data['store_description'],
                $data['store_logo_path']
            ]);

            if (!$result) {
                $errorInfo = $stmt->errorInfo();
                throw new Exception("Failed to create store: " . $errorInfo[2]);
            }

            return $result;
        } catch (PDOException $e) {
            error_log("createStore error: " . $e->getMessage());
            throw new Exception("Failed to create store: " . $e->getMessage());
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
        $sql = "UPDATE users SET " . implode(', ', $fields) . ", updated_at = CURRENT_TIMESTAMP WHERE user_id = ?";
        
        $stmt = $this->db->prepare($sql);
        return $stmt->execute($values);
    }

    public function updateProfile($userId, $data) {
        $stmt = $this->db->prepare("
            UPDATE users
            SET name = :name, address = :address, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = :userId
        ");
        
        return $stmt->execute([
            'name' => $data['name'],
            'address' => $data['address'],
            'userId' => $userId
        ]);
    }

    public function updatePassword($userId, $oldPassword, $newPassword) {
        $user = $this->findById($userId);

        if (!$user) {
            throw new Exception('User tidak ditemukan');
        }

        if (!password_verify($oldPassword, $user['password'])) {
            throw new Exception('Password lama tidak sesuai');
        }

        $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);

        $stmt = $this->db->prepare("
            UPDATE users
            SET password = :password, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = :userId
        ");

        return $stmt->execute([
            'password' => $hashedPassword,
            'userId' => $userId
        ]);
    }

    public function topUpBalance($userId, $amount) {
        if ($amount <= 0) {
            throw new Exception('Jumlah top-up harus lebih dari 0');
        }

        $stmt = $this->db->prepare("
            UPDATE users
            SET balance = balance + :amount, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = :userId AND role = 'BUYER'
        ");

        $result = $stmt->execute([
            'amount' => $amount,
            'userId' => $userId
        ]);

        if ($result) {
            $user = $this->findById($userId);
            return $user['balance'];
        }

        return false;
    }
}
?>
