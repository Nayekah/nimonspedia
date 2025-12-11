<?php
class UploadController extends Controller {
    public function handleChatImageUpload() {
        try {
            if (!isset($_SESSION['user_id'])) {
                Response::error('Unauthorized', 401);
                return;
            }
            $file = $_FILES['image'] ?? null; 
            if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
                Response::error('File image tidak ditemukan atau gagal diupload.', 422);
                return;
            }
            if (!ImageProcessor::isValidImage($file)) {
                Response::error('File yang diupload bukan image yang valid (JPG, PNG, GIF, WEBP).', 422);
                return;
            }
            $config = Config::getInstance();
            $baseDir = $config->get('upload_path') ?? dirname(__DIR__, 2) . '/public/uploads/';
            $folder = 'chat'; // Folder khusus untuk chat
            $uploadPath = $baseDir . $folder . '/';
            if (!file_exists($uploadPath)) {
                if (!mkdir($uploadPath, 0755, true)) {
                    throw new Exception('Gagal membuat direktori upload: Cek izin folder.');
                }
            }
            $uniqueFilename = ImageProcessor::generateUniqueFilename($file['name'], 'chat');
            $tempDestination = $uploadPath . 'temp_' . $uniqueFilename;
            $finalDestination = $uploadPath . $uniqueFilename;
            // Pindahkan file ke temporary location
            if (!move_uploaded_file($file['tmp_name'], $tempDestination)) {
                throw new Exception('Gagal memindahkan file yang diupload ke temp.');
            }
            $processed = ImageProcessor::resizeAndCompress(
                $tempDestination,
                $finalDestination,
                800,
                800,
                80 // Kualitas kompresi
            );
            if (file_exists($tempDestination)) {
                @unlink($tempDestination);
            }
            if (!$processed) {
                throw new Exception('Gagal memproses image. Pastikan ekstensi file didukung.');
            }
            $imagePath = '/uploads/' . $folder . '/' . $uniqueFilename; 
            Response::success('Image uploaded successfully', ['path' => $imagePath]);
        } catch (Exception $e) {
            error_log("Chat Image Upload Error: " . $e->getMessage());
            Response::error($e->getMessage(), 500);
        }
    }
}