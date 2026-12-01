import mongoose from "mongoose";

const publicReportSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
     
    },

    // Report information
    reportType: {
      type: String,
    },

    description: {
      type: String,
    },

    // Location information
    city: {
      type: String,
    },

    district: {
      type: String,
    },

    latitude: {
      type: Number,
    },

    longitude: {
      type: Number,
    },

    // Report classification
    severity: {
      type: String,
    },

    status: {
      type: String,
    },

    Resolved_At: {
      type: String,
    },

    AI_Confidence: {
      type: String,
    },

    // Reporter information
    Votes: {
      type: String,
    },

    Reporter_ID: {
      type: String,
    },
  },
  {
    timestamps: true,
  },
);

// Generate report ID automatically
publicReportSchema.pre("save", async function () {
  if (!this.reportId) {
    this.reportId = `WR-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }
});

const publicReportModel = mongoose.model("PublicReport", publicReportSchema);

export default publicReportModel;
