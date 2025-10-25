<?php
class User {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function findByEmail($email) {
        $stmt = $this->db->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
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
        $stmt = $this->db->prepare("
            INSERT INTO users (email, password, role, name, address) 
            VALUES (?, ?, ?, ?, ?) 
            RETURNING user_id
        ");
        
        $stmt->execute([
            $data['email'],
            $data['password'],
            $data['role'],
            $data['name'],
            $data['address']
        ]);
        
        $result = $stmt->fetch();
        return $result['user_id'];
    }

    public function createStore($data) {
        $stmt = $this->db->prepare("
            INSERT INTO stores (user_id, store_name, store_description, store_logo_path) 
            VALUES (?, ?, ?, ?)
        ");
        
        return $stmt->execute([
            $data['user_id'],
            $data['store_name'],
            $data['store_description'],
            $data['store_logo_path']
        ]);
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
}
?>