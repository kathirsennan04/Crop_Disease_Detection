const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
const Diagnosis = require("../models/Diagnosis");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

/**
 * Validate image buffer magic bytes (file signature) for JPEG, PNG, and WebP
 */
function validateImageMagicBytes(filePath) {
    try {
        const buffer = Buffer.alloc(16);
        const fd = fs.openSync(filePath, "r");
        const bytesRead = fs.readSync(fd, buffer, 0, 16, 0);
        fs.closeSync(fd);

        if (bytesRead < 12) {
            return { isValid: false, reason: "File too small or corrupted" };
        }

        // JPEG signature: FF D8 FF
        if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
            return { isValid: true, detectedType: "image/jpeg" };
        }

        // PNG signature: 89 50 4E 47 0D 0A 1A 0A
        if (
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4E &&
            buffer[3] === 0x47 &&
            buffer[4] === 0x0D &&
            buffer[5] === 0x0A &&
            buffer[6] === 0x1A &&
            buffer[7] === 0x0A
        ) {
            return { isValid: true, detectedType: "image/png" };
        }

        // WebP signature: RIFF (bytes 0-3) and WEBP (bytes 8-11)
        const isRiff = buffer.toString("ascii", 0, 4) === "RIFF";
        const isWebp = buffer.toString("ascii", 8, 12) === "WEBP";
        if (isRiff && isWebp) {
            return { isValid: true, detectedType: "image/webp" };
        }

        return { isValid: false, reason: "File content does not match JPEG, PNG, or WebP binary signatures" };
    } catch (err) {
        return { isValid: false, reason: err.message };
    }
}

/**
 * Calls Python FastAPI inference service via HTTP
 */
async function callPythonInferenceService(absoluteImagePath) {
    try {
        const response = await fetch(`${AI_SERVICE_URL}/predict`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ imagePath: absoluteImagePath }),
        });

        const data = await response.json();
        return {
            status: response.status,
            ok: response.ok,
            data,
        };
    } catch (err) {
        return {
            status: 503,
            ok: false,
            error: "ai_service_unavailable",
            message: `Could not connect to Python AI inference service at ${AI_SERVICE_URL}. Please start the Python service using: python -m uvicorn api:app --port 8000`,
            details: err.message,
        };
    }
}

/**
 * @desc    Upload plant leaf image, execute real AI inference, and save to MongoDB
 * @route   POST /api/diagnoses/analyze
 * @access  Public
 */
const analyzeDiagnosis = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No image file provided. Please attach an image file using multipart/form-data with field name 'image'.",
            });
        }

        // Validate actual file content (binary magic bytes check)
        const contentValidation = validateImageMagicBytes(req.file.path);
        if (!contentValidation.isValid) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (unlinkErr) {}

            return res.status(400).json({
                success: false,
                message: `Invalid file content: ${contentValidation.reason}. Only genuine JPEG, PNG, and WebP images are allowed.`,
            });
        }

        const relativeImagePath = `uploads/${req.file.filename}`;
        const absoluteImagePath = path.resolve(req.file.path);

        // Call the Python AI inference service
        const aiResponse = await callPythonInferenceService(absoluteImagePath);

        if (!aiResponse.ok) {
            const aiData = aiResponse.data || {};
            const errorCode = aiData.detail ? aiData.detail.error_code : aiResponse.error;
            const errorMsg = aiData.detail ? aiData.detail.message : aiResponse.message;

            return res.status(aiResponse.status || 500).json({
                success: false,
                error: errorCode || "ai_inference_failed",
                message: errorMsg || "AI disease inference failed.",
                uploadedImage: {
                    filename: req.file.filename,
                    imagePath: relativeImagePath,
                    imageUrl: `/uploads/${req.file.filename}`,
                },
            });
        }

        const aiResult = aiResponse.data;

        // Save real prediction to MongoDB
        const newDiagnosis = new Diagnosis({
            cropName: aiResult.cropName,
            imagePath: relativeImagePath,
            predictedDisease: aiResult.predictedDisease,
            confidence: aiResult.confidence,
            isUncertain: aiResult.isUncertain !== undefined ? aiResult.isUncertain : (aiResult.confidence < 60),
            severity: aiResult.severity || "unknown",
            treatmentRecommendation: aiResult.treatmentRecommendation || "Unavailable (Consult local agricultural extension officer)",
            source: "ai_model",
            isTestRecord: false,
            notes: `Automated AI classification (${aiResult.rawClass || ""})`,
        });

        const savedDiagnosis = await newDiagnosis.save();

        return res.status(201).json({
            success: true,
            message: "Plant leaf analyzed by AI model and diagnosis saved successfully",
            data: savedDiagnosis,
        });
    } catch (error) {
        console.error("Error during diagnosis analysis workflow:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error during diagnosis analysis",
            error: error.message,
        });
    }
};

/**
 * @desc    Run AI prediction on an already uploaded image path
 * @route   POST /api/diagnoses/predict
 * @access  Public
 */
const predictFromImagePath = async (req, res) => {
    try {
        const { imagePath } = req.body;
        if (!imagePath || typeof imagePath !== "string") {
            return res.status(400).json({
                success: false,
                message: "imagePath is required in JSON body (e.g. 'uploads/leaf-123.jpg').",
            });
        }

        const absolutePath = path.isAbsolute(imagePath)
            ? imagePath
            : path.resolve(__dirname, "..", imagePath);

        if (!fs.existsSync(absolutePath)) {
            return res.status(404).json({
                success: false,
                message: `Image file not found on server at: ${imagePath}`,
            });
        }

        const aiResponse = await callPythonInferenceService(absolutePath);

        if (!aiResponse.ok) {
            const aiData = aiResponse.data || {};
            const errorCode = aiData.detail ? aiData.detail.error_code : aiResponse.error;
            const errorMsg = aiData.detail ? aiData.detail.message : aiResponse.message;

            return res.status(aiResponse.status || 500).json({
                success: false,
                error: errorCode || "ai_inference_failed",
                message: errorMsg || "AI disease inference failed.",
            });
        }

        return res.status(200).json(aiResponse.data);
    } catch (error) {
        console.error("Error predicting from image path:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error executing AI prediction",
            error: error.message,
        });
    }
};

/**
 * @desc    Upload plant leaf image for diagnosis
 * @route   POST /api/diagnoses/upload
 * @access  Public
 */
const uploadDiagnosisImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No image file provided. Please attach an image file using multipart/form-data with field name 'image'.",
            });
        }

        // Validate actual file content (binary magic bytes check)
        const contentValidation = validateImageMagicBytes(req.file.path);
        if (!contentValidation.isValid) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (unlinkErr) {}

            return res.status(400).json({
                success: false,
                message: `Invalid file content: ${contentValidation.reason}. Only genuine JPEG, PNG, and WebP images are allowed.`,
            });
        }

        const relativePath = `uploads/${req.file.filename}`;
        const accessUrl = `/uploads/${req.file.filename}`;

        return res.status(200).json({
            success: true,
            message: "Plant leaf image uploaded successfully",
            data: {
                filename: req.file.filename,
                imagePath: relativePath,
                imageUrl: accessUrl,
                originalName: req.file.originalname,
                mimetype: contentValidation.detectedType || req.file.mimetype,
                sizeBytes: req.file.size,
                uploadedAt: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error("Error during image upload:", error.message);
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (e) {}
        }
        return res.status(500).json({
            success: false,
            message: "Server error processing image upload",
            error: error.message,
        });
    }
};

/**
 * @desc    Create and save a new crop diagnosis record
 * @route   POST /api/diagnoses
 * @access  Public
 */
const createDiagnosis = async (req, res) => {
    try {
        const {
            cropName,
            imagePath,
            imageReference,
            predictedDisease,
            confidence,
            confidenceScore,
            severity,
            treatmentRecommendation,
            source,
            isTestRecord,
            notes,
        } = req.body;

        const validationErrors = [];
        if (!cropName || typeof cropName !== "string" || !cropName.trim()) {
            validationErrors.push("cropName is required and must be a non-empty string.");
        }
        if (!predictedDisease || typeof predictedDisease !== "string" || !predictedDisease.trim()) {
            validationErrors.push("predictedDisease is required and must be a non-empty string.");
        }

        const rawConfidence = confidence !== undefined ? confidence : confidenceScore;
        if (rawConfidence === undefined || rawConfidence === null || isNaN(Number(rawConfidence))) {
            validationErrors.push("confidence is required and must be a valid number between 0 and 100.");
        } else {
            const numScore = Number(rawConfidence);
            if (numScore < 0 || numScore > 100) {
                validationErrors.push("confidence must be between 0 and 100.");
            }
        }

        if (validationErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Input validation failed",
                errors: validationErrors,
            });
        }

        const recordSource = source && ["ai_model", "manual_entry", "test_record"].includes(source.toLowerCase())
            ? source.toLowerCase()
            : "test_record";

        const testRecordFlag = isTestRecord !== undefined
            ? Boolean(isTestRecord)
            : recordSource !== "ai_model";

        const resolvedImagePath = imagePath !== undefined ? imagePath : (imageReference || "");

        const newDiagnosis = new Diagnosis({
            cropName: cropName.trim(),
            imagePath: resolvedImagePath ? String(resolvedImagePath).trim() : "",
            predictedDisease: predictedDisease.trim(),
            confidence: Number(rawConfidence),
            severity: severity ? String(severity).toLowerCase().trim() : "medium",
            treatmentRecommendation: treatmentRecommendation ? String(treatmentRecommendation).trim() : "",
            source: recordSource,
            isTestRecord: testRecordFlag,
            notes: notes ? String(notes).trim() : "",
        });

        const savedDiagnosis = await newDiagnosis.save();

        return res.status(201).json({
            success: true,
            message: "Diagnosis record saved successfully",
            data: savedDiagnosis,
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            const messages = Object.values(error.errors).map((err) => err.message);
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: messages,
            });
        }

        console.error("Error creating diagnosis:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error saving diagnosis record",
            error: error.message,
        });
    }
};

/**
 * @desc    Get diagnosis history (newest first, with optional filters & pagination)
 * @route   GET /api/diagnoses
 * @access  Public
 */
const getDiagnoses = async (req, res) => {
    try {
        const { cropName, source, severity, isTestRecord, limit = 50, page = 1 } = req.query;

        const filter = {};

        if (cropName && typeof cropName === "string") {
            filter.cropName = { $regex: new RegExp(cropName.trim(), "i") };
        }

        if (source && typeof source === "string") {
            filter.source = source.toLowerCase().trim();
        }

        if (severity && typeof severity === "string") {
            filter.severity = severity.toLowerCase().trim();
        }

        if (isTestRecord !== undefined) {
            filter.isTestRecord = isTestRecord === "true" || isTestRecord === true;
        }

        const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
        const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
        const skip = (parsedPage - 1) * parsedLimit;

        const [total, diagnoses] = await Promise.all([
            Diagnosis.countDocuments(filter),
            Diagnosis.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(parsedLimit)
                .lean(),
        ]);

        return res.status(200).json({
            success: true,
            count: diagnoses.length,
            total,
            page: parsedPage,
            totalPages: Math.ceil(total / parsedLimit) || 1,
            data: diagnoses,
        });
    } catch (error) {
        console.error("Error fetching diagnoses:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error retrieving diagnosis history",
            error: error.message,
        });
    }
};

/**
 * @desc    Get a single diagnosis by ID
 * @route   GET /api/diagnoses/:id
 * @access  Public
 */
const getDiagnosisById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: `Invalid diagnosis ID format: '${id}'. Must be a 24-character hexadecimal string.`,
            });
        }

        const diagnosis = await Diagnosis.findById(id).lean();

        if (!diagnosis) {
            return res.status(404).json({
                success: false,
                message: `Diagnosis record not found for ID: ${id}`,
            });
        }

        return res.status(200).json({
            success: true,
            data: diagnosis,
        });
    } catch (error) {
        console.error("Error fetching diagnosis by ID:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error retrieving diagnosis record",
            error: error.message,
        });
    }
};

/**
 * @desc    Delete a diagnosis record by ID
 * @route   DELETE /api/diagnoses/:id
 * @access  Public
 */
const deleteDiagnosis = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: `Invalid diagnosis ID format: '${id}'. Must be a 24-character hexadecimal string.`,
            });
        }

        const deletedDiagnosis = await Diagnosis.findByIdAndDelete(id).lean();

        if (!deletedDiagnosis) {
            return res.status(404).json({
                success: false,
                message: `Diagnosis record not found for ID: ${id}`,
            });
        }

        return res.status(200).json({
            success: true,
            message: "Diagnosis record deleted successfully",
            data: {
                id: deletedDiagnosis._id,
                cropName: deletedDiagnosis.cropName,
                predictedDisease: deletedDiagnosis.predictedDisease,
            },
        });
    } catch (error) {
        console.error("Error deleting diagnosis by ID:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server error deleting diagnosis record",
            error: error.message,
        });
    }
};

module.exports = {
    analyzeDiagnosis,
    predictFromImagePath,
    uploadDiagnosisImage,
    createDiagnosis,
    getDiagnoses,
    getDiagnosisById,
    deleteDiagnosis,
};
