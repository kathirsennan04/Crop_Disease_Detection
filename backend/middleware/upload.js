const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Ensure uploads directory exists
const UPLOAD_DIR = path.join(__dirname, "../uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Allowed image MIME types and file extensions
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

// Safe disk storage with cryptographically random unique filenames
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const safeExt = ALLOWED_EXTENSIONS.includes(ext) ? ext : ".jpg";
        const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
        const uniqueFilename = `leaf-${uniqueSuffix}${safeExt}`;
        cb(null, uniqueFilename);
    },
});

// File filter based on MIME type and file extension
const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isMimeValid = ALLOWED_MIME_TYPES.includes(file.mimetype.toLowerCase());
    const isExtValid = ALLOWED_EXTENSIONS.includes(ext);

    if (isMimeValid && isExtValid) {
        return cb(null, true);
    }

    const error = new Error("Unsupported file format. Only JPEG, PNG, and WebP images are allowed.");
    error.code = "INVALID_FILE_TYPE";
    return cb(error, false);
};

// Multer instance with 5 MB limit
const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB maximum
        files: 1,
    },
    fileFilter,
});

// Wrapper middleware for clean JSON error handling
const handleUpload = (req, res, next) => {
    const uploadSingle = upload.single("image");

    uploadSingle(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === "LIMIT_FILE_SIZE") {
                    return res.status(400).json({
                        success: false,
                        message: "File size exceeds 5 MB limit. Please upload an image smaller than 5 MB.",
                    });
                }
                if (err.code === "LIMIT_UNEXPECTED_FILE") {
                    return res.status(400).json({
                        success: false,
                        message: "Unexpected field name. The image file must be uploaded under the field name 'image'.",
                    });
                }
                return res.status(400).json({
                    success: false,
                    message: `Upload error: ${err.message}`,
                });
            }

            if (err.code === "INVALID_FILE_TYPE" || (err.message && err.message.includes("Unsupported file format"))) {
                return res.status(400).json({
                    success: false,
                    message: err.message,
                });
            }

            return res.status(400).json({
                success: false,
                message: err.message || "File upload failed.",
            });
        }

        next();
    });
};

module.exports = {
    handleUpload,
    UPLOAD_DIR,
};
