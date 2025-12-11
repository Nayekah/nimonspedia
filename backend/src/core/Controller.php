<?php
class Controller {
    protected function json($data, $statusCode = 200) {
        Response::json($data, $statusCode);
    }

    protected function sendOrderNotification($userId, $orderId, $status) {
        // Send push notification via Node.js backend
        // Use container name for internal communication
        $nodeBackendUrl = 'http://nginx/api/node/push/send-order';
        
        $data = json_encode([
            'userId' => $userId,
            'orderId' => $orderId,
            'status' => $status
        ]);
        
        $ch = curl_init($nodeBackendUrl);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $data);
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
        
        // Include session cookie for authentication
        $sessionCookieName = getenv('SESSION_COOKIE_NAME') ?: 'NIMONSPEDIA_SESSION';
        if (isset($_COOKIE[$sessionCookieName])) {
            curl_setopt($ch, CURLOPT_COOKIE, $sessionCookieName . '=' . $_COOKIE[$sessionCookieName]);
        }
        
        curl_setopt($ch, CURLOPT_TIMEOUT, 2); // 2 second timeout
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        
        $result = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        
        if ($result === false || $httpCode !== 200) {
            error_log("Failed to send order notification to user $userId for order $orderId status $status (HTTP $httpCode)");
        } else {
            error_log("Order notification sent to user $userId for order $orderId status $status");
        }
    }
}
?>