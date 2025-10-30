<?php
$router->post('/api/auth/login', [AuthController::class, 'login'], [GuestMiddleware::class]);
$router->post('/api/auth/register', [AuthController::class, 'register'], [GuestMiddleware::class]);
$router->get('/api/auth/check-email', [AuthController::class, 'checkEmail']);
$router->post('/api/auth/logout', [AuthController::class, 'logout'], [AuthMiddleware::class]);
$router->get('/api/user/me', [UserController::class, 'me'], [AuthMiddleware::class]);
$router->get('/api/seller/dashboard', [SellerDashboardController::class, 'show'], [AuthMiddleware::class, SellerMiddleware::class]);
$router->put('/api/seller/store', [SellerDashboardController::class, 'update'], [AuthMiddleware::class, SellerMiddleware::class]);
$router->post('/api/seller/store', [SellerDashboardController::class, 'update'], [AuthMiddleware::class, SellerMiddleware::class]);
$router->get('/api/seller/products', [SellerProductController::class, 'index'], [AuthMiddleware::class, SellerMiddleware::class]);
$router->get('/api/seller/categories', [SellerProductController::class, 'categories'], [AuthMiddleware::class, SellerMiddleware::class]);
$router->delete('/api/seller/products/{productId}', [SellerProductController::class, 'delete'], [AuthMiddleware::class, SellerMiddleware::class]);
?>
