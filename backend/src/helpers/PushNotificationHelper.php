<?php


class PushNotificationHelper {
    private static $nodeBackendUrl = 'http://backend-node:3111';

    public static function init() {
    }

    public static function sendOrderNotification($orderId, $status, $buyerId, $sellerId) {
        self::init();

        try {
            
            if ($status === 'received') {
                // Buyer confirmed receipt, notify seller
                $payload = [
                    'userId' => $sellerId,
                    'orderData' => [
                        'orderId' => $orderId,
                        'status' => $status,
                        'userRole' => 'seller'
                    ]
                ];
            } else {
                // Seller changed status (approved/rejected/on_delivery), notify buyer
                $payload = [
                    'userId' => $buyerId,
                    'orderData' => [
                        'orderId' => $orderId,
                        'status' => $status,
                        'userRole' => 'buyer'
                    ]
                ];
            }

            $success = self::sendNotificationRequest($payload);

            if ($success) {
                error_log("Push notification sent successfully for order #{$orderId} status: {$status}");
                return true;
            } else {
                error_log("Push notification failed for order #{$orderId} status: {$status}");
                return false;
            }
        } catch (Exception $e) {
            error_log("Failed to send push notification: " . $e->getMessage());
            return false;
        }
    }

    private static function sendNotificationRequest($payload) {
        $url = self::$nodeBackendUrl . '/api/push/send-order-notification';

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_POST, 1);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'X-Internal-Request: true' // For internal service authentication
        ]);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5); // 5 second timeout
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3); // 3 second connection timeout

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

        if (curl_errno($ch)) {
            error_log("Curl error sending notification: " . curl_error($ch));
            curl_close($ch);
            return false;
        }

        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300) {
            return true;
        } else {
            error_log("Push notification request failed with HTTP code: {$httpCode}");
            return false;
        }
    }

    /**
     * Send chat notification (probably removed and handled in Node.js backend)
    
     */
    public static function sendChatNotification($recipientId, $senderId, $senderName, $message) {
        self::init();

        try {
            $payload = [
                'userId' => $recipientId,
                'chatData' => [
                    'senderId' => $senderId,
                    'senderName' => $senderName,
                    'message' => $message,
                    'timestamp' => date('c')
                ]
            ];

            $url = self::$nodeBackendUrl . '/api/push/send-chat-notification';

            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_POST, 1);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'Content-Type: application/json',
                'X-Internal-Request: true'
            ]);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 5);

            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            return ($httpCode >= 200 && $httpCode < 300);
        } catch (Exception $e) {
            error_log("Failed to send chat notification: " . $e->getMessage());
            return false;
        }
    }
}
