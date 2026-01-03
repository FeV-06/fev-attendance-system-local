import nodemailer from 'nodemailer';

export async function sendVerificationEmail(to: string, otp: string): Promise<boolean> {
    try {
        const transport = nodemailer.createTransport({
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
    } catch (error) {
        console.error('Email sending failed:', error);
        return false;
    }
}
