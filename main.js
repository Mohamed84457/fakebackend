import "dotenv/config"; // must be the first import, no exceptions
import express from "express";
import {connectDB} from "./config/BD.js";
// routes
// import authRouter from "./routes/authRoutes.js";
import publicRoutesRouter from "./routes/publicReportsRoutes.js";

const App=express();



App.use(express.json()); // to able to use body in request
App.use(express.static("public")); // to serve static files like images


// Ensure Database Connection Middleware for Serverless & Local
// Ensure Database Connection Middleware for Serverless & Local
App.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error);
    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});


// routes
// App.use("/api/auth",authRouter)
App.use("/api",publicRoutesRouter)





const PORT = process.env.PORT || 3000;

App.listen(PORT, () => {
    console.log(`server run in port ${PORT}`);
});