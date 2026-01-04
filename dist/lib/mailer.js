"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendVerificationEmail = sendVerificationEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
async function sendVerificationEmail(to, otp) {
    try {
        const transport = nodemailer_1.default.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.SMTP_EMAIL,
                pass: process.env.SMTP_APP_PASSWORD
            },
            connectionTimeout: 10000, // 10s timeout
        });
        await transport.sendMail({
            from: process.env.SMTP_EMAIL,
            to,
            subject: 'Your Login Verification Code',
            text: `Your verification code is: ${otp}\n\nThis code expires in 10 minutes.`
        });
        return true;
    }
    catch (error) {
        console.error('Email sending failed:', error);
        return false;
    }
}
//# sourceMappingURL=mailer.js.map