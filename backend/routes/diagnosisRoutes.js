const express = require("express");
const router = express.Router();
const { handleUpload } = require("../middleware/upload");
const {
    analyzeDiagnosis,
    predictFromImagePath,
    uploadDiagnosisImage,
    createDiagnosis,
    getDiagnoses,
    getDiagnosisById,
    deleteDiagnosis,
} = require("../controllers/diagnosisController");

// Automated AI Diagnosis Workflow: upload image -> model inference -> save to MongoDB
router.post("/analyze", handleUpload, analyzeDiagnosis);

// Run AI prediction on an existing image path
router.post("/predict", predictFromImagePath);

// Standalone Leaf Image Upload
router.post("/upload", handleUpload, uploadDiagnosisImage);

// Diagnosis Collection routes: POST /api/diagnoses, GET /api/diagnoses
router.route("/")
    .post(createDiagnosis)
    .get(getDiagnoses);

// Individual Diagnosis routes: GET /api/diagnoses/:id, DELETE /api/diagnoses/:id
router.route("/:id")
    .get(getDiagnosisById)
    .delete(deleteDiagnosis);

module.exports = router;
