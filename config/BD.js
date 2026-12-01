import mongoose from "mongoose";

const connectDB = (req, res, next) => {
  mongoose
    .connect(process.env.DATABASE_URL)
    .then(() => {
      console.log("connect db successfully");
     
    })
    .catch((err) => {
      console.log("failed to connect to db");
    });
};

export default connectDB;
