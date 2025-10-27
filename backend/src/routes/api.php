<?php
$router->post('/api/auth/login', [AuthController::class, 'login'], [GuestMiddleware::class]);
$router->post('/api/auth/register', [AuthController::class, 'register'], [GuestMiddleware::class]);
$router->post('/api/auth/logout', [AuthController::class, 'logout'], [AuthMiddleware::class]);
$router->get('/api/user/me', [UserController::class, 'me'], [AuthMiddleware::class]);
$router->get('/api/products', [ProductController::class, 'index']);
$router->get('/api/products/{id}', [ProductController::class, 'show']);
$router->get('/api/stores', [StoreController::class, 'index']);
$router->get('/api/stores/{id}', [StoreController::class, 'show']);
$router->get('/api/stores/{id}/products', [StoreController::class, 'products']);
?>