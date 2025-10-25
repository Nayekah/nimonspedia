<?php

class HTMLSanitizer {

    private static $purifier = null;

    private static function getPurifier() {
        if (self::$purifier === null) {
            $config = HTMLPurifier_Config::createDefault();

            $cachePath = __DIR__ . '/../../cache/htmlpurifier';
            if (!file_exists($cachePath)) {
                mkdir($cachePath, 0755, true);
            }
            $config->set('Cache.SerializerPath', $cachePath);

            $config->set('HTML.Allowed', 'p,br,strong,em,u,s,blockquote,pre,code,ol,ul,li,h1,h2,h3,a[href|title],span[class]');

            $config->set('URI.AllowedSchemes', [
                'http' => true,
                'https' => true,
                'mailto' => true,
                'tel' => true
            ]);

            $config->set('URI.DisableExternalResources', false);
            $config->set('URI.DisableResources', true);

            $config->set('Core.Encoding', 'UTF-8');

            $config->set('AutoFormat.AutoParagraph', false);

            $config->set('AutoFormat.RemoveEmpty', true);

            self::$purifier = new HTMLPurifier($config);
        }

        return self::$purifier;
    }

    public static function sanitize($html) {
        if (empty($html)) {
            return '';
        }

        $purifier = self::getPurifier();
        $cleanHtml = $purifier->purify($html);

        return trim($cleanHtml);
    }

    public static function sanitizeForDisplay($html) {
        return self::sanitize($html);
    }

    public static function toPlainText($html) {
        $clean = self::sanitize($html);
        return strip_tags($clean);
    }

    public static function getExcerpt($html, $length = 200) {
        $text = self::toPlainText($html);

        if (mb_strlen($text) <= $length) {
            return $text;
        }

        return mb_substr($text, 0, $length) . '...';
    }
}
?>