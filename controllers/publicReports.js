import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "crypto";
// models
import userModel from "../models/userModel.js";
// utils
import { sendEmail } from "../utils/mail.js";
import PublicReportModel from "../models/publicReportsModel.js";

// register
const register = async (req, res) => {
  try {
    // const { name, email, password, phone, gender } = req.body ?? {};
    const name = req.body?.name;
    const email = req.body?.email;
    const password = req.body?.password;
    const phone = req.body?.phone;
    const gender = req.body?.gender;

    if (!name || !password || !email || !phone || !gender) {
      return res.status(400).json({
        success: false,
        message: "all fields required {name , email ,password,phone,gender }",
      });
    }

    // check if user exist
    const existUser = await userModel.findOne({ email, isEmailVerified: true });
    if (existUser) {
      return res.status(409).json({
        success: false,
        message: "email has been used",
      });
    }

    const verifyToken = crypto.randomUUID();
    const hashedVerifyToken = crypto
      .createHash("sha256")
      .update(verifyToken)
      .digest("hex");
    const expireVerifyToken = Date.now() + 15 * 60 * 1000;

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await userModel.create({
      name,
      email,
      password: hashedPassword,
      gender,
      phone,
      verifyToken: hashedVerifyToken,
      expireVerifyToken,
    });

    const url = `${process.env.CLIENT_URL}/verify-email/${verifyToken}`;
    await sendEmail({
      to: email,
      subject: "Your Course Account - Verify Your Email Address",
      text: `Dear ${name}, please verify your email: ${url}`,

      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #eee; border-radius: 8px;">
          <h2 style="color: #2d3748;">Verify Your Email</h2>
          <p>Dear <strong>${name}</strong>,</p>
          <p>Thank you for registering with <strong>Course Management</strong>. Please confirm your email address to activate your account.</p>
          <p style="margin: 24px 0;">
            <a href="${url}" 
               style="background-color: #4f46e5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Verify Email Address
            </a>
          </p>
          <p>If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #4f46e5;">${url}</p>
          <hr style="margin: 24px 0; border: none; border-top: 1px solid #eee;" />
          <p style="font-size: 12px; color: #888;">If you didn't create this account, you can safely ignore this email.</p>
        </div>
      `,
    }).catch((emailErr) => {
      console.error("Failed to send verification email:", emailErr);
      // optionally: queue a retry, mark user.emailSendFailed = true, etc.
      return res.status(400).json({
        success: false,
        message: "failed to send email ",
      });
    });

    const userObj = user;
    res.status(201).json({
      success: true,
      message: "registration  successfully",
      user: userObj,
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json({
      success: false,
      message: "internal server error",
      err,
    });
  }
};

// verify email
const verifyEmail = async (req, res) => {
  try {
    const { verifytoken } = req.params ?? "";

    const hashedVerifyToken = crypto
      .createHash("sha256")
      .update(verifytoken)
      .digest("hex");

    const user = await userModel.findOne({
      verifyToken: hashedVerifyToken,
      expireVerifyToken: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "invalid or expired token ",
      });
    }

    user.isEmailVerified = true;

    user.verifyToken = undefined;
    user.expireVerifyToken = undefined;

    const payload = { id: user._id, role: user.role };

    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.EXPIRE_TOKEN,
    });
    const refreshToken = jwt.sign(payload, process.env.REFRESH_TOKEN_SECRET, {
      expiresIn: process.env.EXPIRE_REFRESH,
    });
    user.accessToken = accessToken;
    user.refreshToken = refreshToken;
    await user.save();

    const isProduction =
      process.env.NODE_ENV === "production" || process.env.ENV === "production";

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "strict",
      maxAge: 15 * 60 * 1000,
    });
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "strict",
      maxAge: 14 * 24 * 60 * 60 * 1000,
    });

    const userObj = user;
    return res.status(200).json({
      success: true,
      message: "email verified successfully",
      user: userObj,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: "internal server error",
    });
  }
};

// login
const login = async (req, res) => {
  const email = req.body?.email;
  const password = req.body?.password;
  if (!email) {
    return res.status(400).json({
      success: false,
      message: "email required",
    });
  }
  if (!password) {
    return res.status(400).json({
      success: false,
      message: "password required",
    });
  }
  const user = await userModel.findOne({
    email,
    isactive: true,
  });
  if (!user) {
    return res.status(400).json({
      success: false,
      message: "email or password wrong",
    });
  }

  const verifyPassword = await bcrypt.compare(password, user.password);
  if (!verifyPassword) {
    return res.status(400).json({
      success: false,
      message: "email or password wrong",
    });
  }
};

// forget password
const forgetPassword = async (req, res) => {
  try {
    const { email } = req.body ?? {}; //?? very important
    // due to if user not send

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "email is required",
      });
    }

    const user = await userModel.findOne({
      email,
      isactive: true,
      isEmailVerified: true,
    });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: "if user is registerd then link is sent to your email",
      });
    }

    const resetToken = crypto.randomUUID();
    const hashedResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    const expireResetToken = Date.now() + 15 * 60 * 1000;

    user.resetToken = hashedResetToken;
    user.expireResetToken = expireResetToken;
    await user.save();

    const url = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
    await sendEmail({
      to: email,
      subject: "Reset Your Password",
      text: `Dear ${user.name}, please reset your password: ${url}`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #2d3748;">Reset Your Password</h2>
        <p>Dear <strong>${user.name}</strong>,</p>
        <p>We received a request to reset the password for your Course Management account. Please click the link below to reset your password:</p>
        <p style="margin: 24px 0;">
          <a href="${url}" 
             style="background-color: #4f46e5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #4f46e5;">${url}</p>
        <p>This link will expire in 15 minutes.</p>
        <hr style="margin: 24px 0; border: none; border-top: 1px solid #eee;" />
        <p style="font-size: 12px; color: #888;">If you didn't request a password reset, you can safely ignore this email.</p>
      </div>
    `,
    });

    return res.status(200).json({
      success: true,
      message: "reset password link sent to your email",
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json({
      success: false,
      message: "internal server error",
    });
  }
};

// reset password
const resetPassword = async (req, res) => {
  try {
    const { newPassword, resetToken } = req.body ?? {};

    if (!newPassword || !resetToken) {
      return res.status(400).json({
        success: false,
        message: "newPassword and resetToken are required",
      });
    }

    const hashedResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    const user = await userModel.findOne({
      resetToken: hashedResetToken,
      expireResetToken: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "invalid or expired token",
      });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    user.password = hashedPassword;
    user.resetToken = undefined;
    user.expireResetToken = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: "password updated success",
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json({
      success: false,
      message: "internal server error ",
    });
  }
};

// refresh token
const refreshToken = async (req, res) => {
  try {
    let refreshToken;
    if (req.body.refreshToken) {
      refreshToken = req.body.refreshToken;
    } else if (req.cookies?.refreshToken) {
      refreshToken = req.cookies.refreshToken;
    }
    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: "refresh token required",
      });
    }
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch (err) {
      // clear the bad cookie so the client doesn't keep resending it
      res.clearCookie("refreshToken");
      res.clearCookie("accessToken");

      if (err.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "refresh token expired, please login again",
        });
      }
      // covers JsonWebTokenError (malformed, bad signature, etc.)
      return res.status(403).json({
        success: false,
        message: "invalid refresh token",
      });
    }

    const user = await userModel.findOne({ _id: decoded.id });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "invalid or expired refresh token",
      });
    }

    const newAccessToken = jwt.sign(
      { id: decoded.id },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.EXPIRE_TOKEN,
      },
    );

    user.accessToken = newAccessToken;
    await user.save();

    const isProduction =
      process.env.NODE_ENV === "production" || process.env.ENV === "production";

    res.cookie("accessToken", newAccessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "strict",
      maxAge: 15 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      message: "generate new access token ",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: "internal server error",
    });
  }
};

// get me
const getMe = async (req, res) => {
  const userToken = req.user;

  const user = await userModel.findOne({
    _id: userToken._id,
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "user not found",
    });
  }

  const userObj = sanitizeUser(user);

  return res.status(200).json({
    success: true,
    message: "user found successfully",
    user: userObj,
  });
};

// loout

//

const getPublicReportData = async (req, res) => {
  try {
    const allPublicReports = await PublicReportModel
      .find()
      .select("-Reporter_ID") // remove this line if you want to return it
      .lean();

    return res.status(200).json(allPublicReports);
  } catch (err) {
    console.error("getPublicReportData failed:", err);
    return res.status(500).json({ message: "Failed to fetch reports" });
  }
};


const putPublicReportsTest = async (req, res) => {
  try {
    const { reports } = req.body;
    // Validate input
    if (!Array.isArray(reports) || reports.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a non-empty array of reports.",
      });
    }

    // Insert reports
    const insertedReports = await publicReportModel.insertMany(reports, {
      ordered: false,
    });

    return res.status(201).json({
      success: true,
      message: "Reports added successfully.",
      count: insertedReports.length,
      data: insertedReports,
    });

  } catch (error) {
    console.error("Error inserting public reports:", error);

    // Handle partial insert errors
    if (error.name === "MongoBulkWriteError" ||
        error.name === "BulkWriteError") {
      return res.status(207).json({
        success: false,
        message: "Some reports could not be inserted.",
        insertedCount: error.result?.insertedCount ?? 0,
        errors: error.writeErrors?.map((err) => ({
          index: err.index,
          message: err.errmsg,
        })),
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};


export {
  login,
  register,
  verifyEmail,
  getPublicReportData,
  putPublicReportsTest,
};
