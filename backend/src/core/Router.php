<?php
class Router {
    private $routes = [];

    public function get($path, $callback, $middleware = []) {
        $this->routes['GET'][$path] = ['callback' => $callback, 'middleware' => $middleware];
    }

    public function post($path, $callback, $middleware = []) {
        $this->routes['POST'][$path] = ['callback' => $callback, 'middleware' => $middleware];
    }

    public function put($path, $callback, $middleware = []) {
        $this->routes['PUT'][$path] = ['callback' => $callback, 'middleware' => $middleware];
    }

    public function delete($path, $callback, $middleware = []) {
        $this->routes['DELETE'][$path] = ['callback' => $callback, 'middleware' => $middleware];
    }

    public function dispatch($uri, $method) {
        if (!isset($this->routes[$method])) {
            Response::error('Method not allowed', 405);
            return;
        }

        foreach ($this->routes[$method] as $route => $handler) {
            $pattern = preg_replace('/\{[a-zA-Z0-9_]+\}/', '([a-zA-Z0-9_]+)', $route);
            $pattern = '#^' . $pattern . '$#';

            if (preg_match($pattern, $uri, $matches)) {
                array_shift($matches);

                foreach ($handler['middleware'] as $middleware) {
                    $middlewareObj = new $middleware();
                    if (!$middlewareObj->handle()) {
                        return;
                    }
                }

                $callback = $handler['callback'];
                if (is_array($callback)) {
                    $controller = new $callback[0]();
                    $method = $callback[1];
                    call_user_func_array([$controller, $method], $matches);
                } else {
                    call_user_func_array($callback, $matches);
                }
                return;
            }
        }

        Response::error('Not found', 404);
    }
}
?>