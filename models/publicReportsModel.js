// models/publicReport.model.js
import mongoose from "mongoose";

const publicReportSchema = new mongoose.Schema(
  {
    _id: String, // ids look like "rep_0037", not ObjectIds

    Report_ID: String, // not unique, the test data has duplicates
    Report_Type: String,
    Description: String,

    City: String,
    District: String,
    Latitude: Number,
    Longitude: Number,

    Severity: String,
    Status: String,

    // Strings, because values like "not-a-date" would fail a Date cast
    Created_At: String,
    Resolved_At: String,

    AI_Confidence: Number,
    Votes: Number,
    Reporter_ID: String,
  },
  {
    versionKey: false, // no __v in the output
    collection: "publicreports",
  },
);

const PublicReportModel = mongoose.model("PublicReport", publicReportSchema);
export default PublicReportModel;
