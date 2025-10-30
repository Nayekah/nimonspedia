<?php

class StoreController extends Controller {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function show($storeId) {
        try {
            if (!is_numeric($storeId)) {
                Response::error('ID toko tidak valid', 400);
                return;
            }

            $storeId = intval($storeId);

            $stmt = $this->db->prepare("
                SELECT 
                    store_id,
                    store_name,
                    store_description,
                    store_logo_path,
                    created_at
                FROM stores 
                WHERE store_id = ?
            ");
            $stmt->execute([$storeId]);
            $store = $stmt->fetch();

            if (!$store) {
                Response::error('Toko tidak ditemukan', 404);
                return;
            }

            Response::json([
                'success' => true,
                'data' => [
                    'store' => $store
                ]
            ]);
        } catch (Exception $e) {
            error_log('StoreController::show error: ' . $e->getMessage());
            Response::error('Gagal memuat detail toko', 500);
        }
    }
}