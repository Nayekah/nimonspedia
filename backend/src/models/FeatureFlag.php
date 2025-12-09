<?php

class FeatureFlag {
    public static function isEnabled($userId, $featureName) {
        try {
            $db = Database::getConnection();
            
            $stmt = $db->prepare("
                SELECT is_enabled 
                FROM user_feature_access 
                WHERE user_id = ? AND feature_name = ?
                LIMIT 1
            ");
            $stmt->execute([$userId, $featureName]);
            $userFlag = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($userFlag !== false) {
                return (bool) $userFlag['is_enabled'];
            }
            
            $stmt = $db->prepare("
                SELECT is_enabled 
                FROM user_feature_access 
                WHERE user_id IS NULL AND feature_name = ?
                LIMIT 1
            ");
            $stmt->execute([$featureName]);
            $globalFlag = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($globalFlag !== false) {
                return (bool) $globalFlag['is_enabled'];
            }
            
            return true;
            
        } catch (Exception $e) {
            error_log("FeatureFlag::isEnabled error: " . $e->getMessage());
            return true;
        }
    }
    
    public static function getDisabledReason($userId, $featureName) {
        try {
            $db = Database::getConnection();
            
            $stmt = $db->prepare("
                SELECT is_enabled, reason 
                FROM user_feature_access 
                WHERE user_id = ? AND feature_name = ?
                LIMIT 1
            ");
            $stmt->execute([$userId, $featureName]);
            $userFlag = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($userFlag !== false && !$userFlag['is_enabled']) {
                return $userFlag['reason'];
            }
            
            $stmt = $db->prepare("
                SELECT is_enabled, reason 
                FROM user_feature_access 
                WHERE user_id IS NULL AND feature_name = ?
                LIMIT 1
            ");
            $stmt->execute([$featureName]);
            $globalFlag = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($globalFlag !== false && !$globalFlag['is_enabled']) {
                return $globalFlag['reason'];
            }
            
            return null;
            
        } catch (Exception $e) {
            error_log("FeatureFlag::getDisabledReason error: " . $e->getMessage());
            return null;
        }
    }
    
    public static function getUserFlags($userId) {
        try {
            $db = Database::getConnection();
            
            $flags = [
                'checkout_enabled' => ['enabled' => true, 'reason' => null],
                'chat_enabled' => ['enabled' => true, 'reason' => null],
                'auction_enabled' => ['enabled' => true, 'reason' => null]
            ];
            
            $stmt = $db->prepare("
                SELECT feature_name, is_enabled, reason 
                FROM user_feature_access 
                WHERE user_id IS NULL
            ");
            $stmt->execute();
            $globalFlags = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            foreach ($globalFlags as $flag) {
                $flags[$flag['feature_name']] = [
                    'enabled' => (bool) $flag['is_enabled'],
                    'reason' => $flag['reason']
                ];
            }
            
            $stmt = $db->prepare("
                SELECT feature_name, is_enabled, reason 
                FROM user_feature_access 
                WHERE user_id = ?
            ");
            $stmt->execute([$userId]);
            $userFlags = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            foreach ($userFlags as $flag) {
                $flags[$flag['feature_name']] = [
                    'enabled' => (bool) $flag['is_enabled'],
                    'reason' => $flag['reason']
                ];
            }
            
            return $flags;
            
        } catch (Exception $e) {
            error_log("FeatureFlag::getUserFlags error: " . $e->getMessage());
            return [
                'checkout_enabled' => ['enabled' => true, 'reason' => null],
                'chat_enabled' => ['enabled' => true, 'reason' => null],
                'auction_enabled' => ['enabled' => true, 'reason' => null]
            ];
        }
    }
}
?>
