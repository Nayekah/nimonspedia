<?php
class Product {
    private $db;


    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function getAllProducts($filters) {
        $search = $filters['search'] ?? '';
        $categoryId = $filters['category_id'] ?? null;
        $minPrice = $filters['min_price'] ?? null;
        $maxPrice = $filters['max_price'] ?? null;
        $page = max(1, (int)($filters['page'] ?? 1));
        $perPage = max(1, min(50, (int)($filters['per_page'] ?? 12)));
        $offset = ($page - 1) * $perPage;

        $conditions = ["p.deleted_at IS NULL"];
        $params = [];

        if ($search !== '') {
            $conditions[] = "LOWER(p.product_name) LIKE :search";
            $params['search'] = '%' . strtolower($search) . '%';
        }

        if ($categoryId) {
            $conditions[] = "EXISTS (SELECT 1 FROM category_items ci WHERE ci.product_id = p.product_id AND ci.category_id = :categoryId)";
            $params['categoryId'] = $categoryId;
        }

        if ($minPrice !== null && $minPrice !== '') {
            $conditions[] = "p.price >= :minPrice";
            $params['minPrice'] = (int)$minPrice;
        }

        if ($maxPrice !== null && $maxPrice !== '') {
            $conditions[] = "p.price <= :maxPrice";
            $params['maxPrice'] = (int)$maxPrice;
        }

        $whereClause = implode(' AND ', $conditions);

        $countSql = "SELECT COUNT(DISTINCT p.product_id) AS total FROM products p WHERE $whereClause";
        $stmt = $this->db->prepare($countSql);
        $stmt->execute($params);
        $total = (int)$stmt->fetch()['total'];

        $sql = "
            SELECT
                p.product_id,
                p.product_name,
                p.price,
                p.stock,
                p.main_image_path,
                s.store_id,
                s.store_name,
                STRING_AGG(DISTINCT c.name, ', ') AS categories
            FROM products p
            JOIN stores s ON p.store_id = s.store_id
            LEFT JOIN category_items ci ON p.product_id = ci.product_id
            LEFT JOIN categories c ON ci.category_id = c.category_id
            WHERE $whereClause
            GROUP BY p.product_id, s.store_id, s.store_name
            ORDER BY p.product_name ASC
            LIMIT :limit OFFSET :offset
        ";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            if (in_array($key, ['categoryId', 'minPrice', 'maxPrice'])) {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
            } else {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
            }
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $products = $stmt->fetchAll();

        return [
            'products' => $products,
            'pagination' => [
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'pages' => $perPage > 0 ? (int)ceil($total / $perPage) : 0
            ]
        ];
    }

    public function getProductById($productId) {
        $stmt = $this->db->prepare("
            SELECT
                p.product_id,
                p.product_name,
                p.description,
                p.price,
                p.stock,
                p.main_image_path,
                p.created_at,
                s.store_id,
                s.store_name,
                s.store_description,
                s.store_logo_path,
                STRING_AGG(DISTINCT c.name, ', ') AS categories
            FROM products p
            JOIN stores s ON p.store_id = s.store_id
            LEFT JOIN category_items ci ON p.product_id = ci.product_id
            LEFT JOIN categories c ON ci.category_id = c.category_id
            WHERE p.product_id = :productId AND p.deleted_at IS NULL
            GROUP BY p.product_id, s.store_id
        ");
        $stmt->execute(['productId' => $productId]);
        return $stmt->fetch();
    }

    public function getProductsByStoreId($storeId, $filters) {
        $search = $filters['search'] ?? '';
        $page = max(1, (int)($filters['page'] ?? 1));
        $perPage = max(1, min(50, (int)($filters['per_page'] ?? 12)));
        $offset = ($page - 1) * $perPage;

        $conditions = ["p.store_id = :storeId", "p.deleted_at IS NULL"];
        $params = ['storeId' => $storeId];

        if ($search !== '') {
            $conditions[] = "LOWER(p.product_name) LIKE :search";
            $params['search'] = '%' . strtolower($search) . '%';
        }

        $whereClause = implode(' AND ', $conditions);

        $countSql = "SELECT COUNT(*) AS total FROM products p WHERE $whereClause";
        $stmt = $this->db->prepare($countSql);
        $stmt->execute($params);
        $total = (int)$stmt->fetch()['total'];

        $sql = "
            SELECT
                p.product_id,
                p.product_name,
                p.price,
                p.stock,
                p.main_image_path,
                STRING_AGG(DISTINCT c.name, ', ') AS categories
            FROM products p
            LEFT JOIN category_items ci ON p.product_id = ci.product_id
            LEFT JOIN categories c ON ci.category_id = c.category_id
            WHERE $whereClause
            GROUP BY p.product_id
            ORDER BY p.product_name ASC
            LIMIT :limit OFFSET :offset
        ";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            if ($key === 'storeId') {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
            } else {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
            }
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $products = $stmt->fetchAll();

        return [
            'products' => $products,
            'pagination' => [
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'pages' => $perPage > 0 ? (int)ceil($total / $perPage) : 0
            ]
        ];
    }

    public function countByStore($storeId) {
        $stmt = $this->db->prepare("SELECT COUNT(*) AS total FROM products WHERE store_id = ? AND deleted_at IS NULL");
        $stmt->execute([$storeId]);
        $row = $stmt->fetch();
        return (int)$row['total'];
    }

    public function countLowStockByStore($storeId, $threshold = 10) {
        $stmt = $this->db->prepare("SELECT COUNT(*) AS total FROM products WHERE store_id = ? AND deleted_at IS NULL AND stock < ?");
        $stmt->execute([$storeId, $threshold]);
        $row = $stmt->fetch();
        return (int)$row['total'];
    }

    public function findByIdAndStore($storeId, $productId) {
        $stmt = $this->db->prepare("SELECT * FROM products WHERE store_id = ? AND product_id = ? AND deleted_at IS NULL");
        $stmt->execute([$storeId, $productId]);
        return $stmt->fetch();
    }

    public function hasActiveOrderDependency($productId) {
        $stmt = $this->db->prepare("
            SELECT COUNT(*) AS total
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.order_id
            WHERE oi.product_id = ? AND o.status IN ('waiting_approval', 'approved', 'on_delivery')
        ");
        $stmt->execute([$productId]);
        $row = $stmt->fetch();
        return (int)$row['total'] > 0;
    }

    public function softDelete($productId) {
        $stmt = $this->db->prepare("
            UPDATE products
            SET status = 'INACTIVE', deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
            WHERE product_id = ? AND deleted_at IS NULL
        ");
        return $stmt->execute([$productId]);
    }

    public function getProductsByStore($storeId, $filters) {
        $search = $filters['search'] ?? '';
        $categoryId = $filters['category_id'] ?? null;
        $sortBy = $filters['sort_by'] ?? 'product_name';
        $sortOrder = strtoupper($filters['sort_order'] ?? 'ASC');
        $page = max(1, (int)($filters['page'] ?? 1));
        $perPage = max(1, min(50, (int)($filters['per_page'] ?? 10)));
        $offset = ($page - 1) * $perPage;

        $allowedSort = ['product_name', 'price', 'stock'];
        if (!in_array($sortBy, $allowedSort)) {
            $sortBy = 'product_name';
        }

        if (!in_array($sortOrder, ['ASC', 'DESC'])) {
            $sortOrder = 'ASC';
        }

        $conditions = ["p.store_id = :storeId", "p.deleted_at IS NULL"];
        $params = ['storeId' => $storeId];

        if ($search !== '') {
            $conditions[] = "LOWER(p.product_name) LIKE :search";
            $params['search'] = '%' . strtolower($search) . '%';
        }

        if ($categoryId) {
            $conditions[] = "EXISTS (SELECT 1 FROM category_items ci WHERE ci.product_id = p.product_id AND ci.category_id = :categoryId)";
            $params['categoryId'] = $categoryId;
        }

        $whereClause = implode(' AND ', $conditions);

        $countSql = "SELECT COUNT(DISTINCT p.product_id) AS total FROM products p WHERE $whereClause";
        $stmt = $this->db->prepare($countSql);
        $stmt->execute($params);
        $total = (int)$stmt->fetch()['total'];

        $sql = "
            SELECT
                p.product_id,
                p.product_name,
                p.price,
                p.stock,
                p.status,
                p.main_image_path,
                STRING_AGG(DISTINCT c.name, ', ') AS categories
            FROM products p
            LEFT JOIN category_items ci ON p.product_id = ci.product_id
            LEFT JOIN categories c ON ci.category_id = c.category_id
            WHERE $whereClause
            GROUP BY p.product_id
            ORDER BY $sortBy $sortOrder, p.product_id ASC
            LIMIT :limit OFFSET :offset
        ";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            if ($key === 'storeId' || $key === 'categoryId') {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
            } else {
                $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
            }
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $products = $stmt->fetchAll();

        return [
            'products' => $products,
            'pagination' => [
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'pages' => $perPage > 0 ? (int)ceil($total / $perPage) : 0
            ]
        ];
    }

    public function getLowStockProducts($storeId, $threshold = 10, $limit = 5) {
        $stmt = $this->db->prepare("
            SELECT product_id, product_name, stock
            FROM products
            WHERE store_id = ? AND deleted_at IS NULL AND stock < ?
            ORDER BY stock ASC, product_name ASC
            LIMIT ?
        ");
        $stmt->bindValue(1, $storeId, PDO::PARAM_INT);
        $stmt->bindValue(2, $threshold, PDO::PARAM_INT);
        $stmt->bindValue(3, $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
?>
