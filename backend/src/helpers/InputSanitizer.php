<?php

class InputSanitizer {

    public static function sanitizeText($text) {
        if (empty($text)) {
            return '';
        }
        return htmlspecialchars(trim($text), ENT_QUOTES, 'UTF-8');
    }

    public static function sanitizeArray($data, $fields) {
        $sanitized = [];
        foreach ($fields as $field) {
            if (isset($data[$field])) {
                $sanitized[$field] = self::sanitizeText($data[$field]);
            }
        }
        return $sanitized;
    }

    public static function sanitizeEmail($email) {
        $email = filter_var($email, FILTER_SANITIZE_EMAIL);
        return self::sanitizeText($email);
    }
}
?>