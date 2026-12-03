const mongoose = require("mongoose");

const diagnosisSchema = new mongoose.Schema(
    {
        cropName: {
            type: String,
            required: [true, "Crop name is required"],
            trim: true,
            maxlength: [100, "Crop name cannot exceed 100 characters"],
        },
        imagePath: {
            type: String,
            alias: "imageReference",
            trim: true,
            default: "",
            maxlength: [500, "Image path cannot exceed 500 characters"],
        },
        predictedDisease: {
            type: String,
            required: [true, "Predicted disease is required"],
            trim: true,
            maxlength: [150, "Predicted disease cannot exceed 150 characters"],
        },
        confidence: {
            type: Number,
            alias: "confidenceScore",
            required: [true, "Confidence is required"],
            min: [0, "Confidence must be between 0 and 100"],
            max: [100, "Confidence cannot exceed 100"],
        },
        severity: {
            type: String,
            enum: {
                values: ["low", "medium", "high", "critical", "healthy", "unknown"],
                message: "{VALUE} is not a valid severity level (allowed: low, medium, high, critical, healthy, unknown)",
            },
            default: "medium",
            lowercase: true,
            trim: true,
        },
        treatmentRecommendation: {
            type: String,
            trim: true,
            default: "",
            maxlength: [2000, "Treatment recommendation cannot exceed 2000 characters"],
        },
        source: {
            type: String,
            enum: {
                values: ["ai_model", "test_record", "manual_entry"],
                message: "{VALUE} is not a valid source (allowed: ai_model, test_record, manual_entry)",
            },
            default: "test_record",
            lowercase: true,
            trim: true,
        },
        isTestRecord: {
            type: Boolean,
            default: true,
        },
        isUncertain: {
            type: Boolean,
            default: false,
        },
        notes: {
            type: String,
            trim: true,
            default: "",
            maxlength: [1000, "Notes cannot exceed 1000 characters"],
        },
    },
    {
        timestamps: true,
    }
);

// Indexes for fast newest-first sorting and crop queries
diagnosisSchema.index({ createdAt: -1 });
diagnosisSchema.index({ cropName: 1 });

const Diagnosis = mongoose.model("Diagnosis", diagnosisSchema);

module.exports = Diagnosis;
