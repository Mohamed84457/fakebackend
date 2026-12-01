import express from "express";
import { getPublicReportData ,putPublicReportsTest} from "../controllers/publicReports.js";
// controllers

const publicRoutesRouter=express.Router();


publicRoutesRouter.get("/publicReport",getPublicReportData)
publicRoutesRouter.post("/publicReport",putPublicReportsTest)



export default publicRoutesRouter