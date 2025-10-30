<?php

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

// Start output buffering to capture any unwanted output
ob_start();

session_start();

require_once __DIR__ . '/bootstrap.php';

$config = Config::getInstance();
$frontendUrl = $config->get('frontend_url');

// Clean output buffer before sending headers
ob_clean();

header('Content-Type: application/json');
header("Access-Control-Allow-Origin: $frontendUrl");
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    $router = new Router();
    require_once __DIR__ . '/routes/api.php';

    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $method = $_SERVER['REQUEST_METHOD'];

    $router->dispatch($uri, $method);
} catch (Exception $e) {
    Response::json([
        'success' => false,
        'message' => 'Internal server error',
        'error' => $e->getMessage(),
        'trace' => $e->getTraceAsString()
    ], 500);
}
?>