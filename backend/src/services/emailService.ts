import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

export const sendEmail = async (to: string, code: string): Promise<boolean> => {
  try {
    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.FROM_EMAIL || 'info@midyevim.com';

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #0ea5e9; margin: 0;">Midyevim</h1>
        </div>
        <p style="font-size: 16px; color: #333;">Merhaba,</p>
        <p style="font-size: 16px; color: #333;">Midyevim hesabınıza giriş yapmak için doğrulama kodunuz aşağıdadır:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #0ea5e9; padding: 15px 30px; background-color: #f0f9ff; border-radius: 8px;">
            ${code}
          </span>
        </div>
        <p style="font-size: 14px; color: #666; text-align: center;">Bu kod <strong>5 dakika</strong> geçerlidir.</p>
        <p style="font-size: 12px; color: #999; text-align: center; margin-top: 40px;">
          Eğer bu işlemi siz yapmadıysanız, lütfen bu e-postayı dikkate almayın.
        </p>
      </div>
    `;

    if (resendApiKey) {
      // If RESEND API key is provided, use Resend SMTP
      const transporter = nodemailer.createTransport({
        host: 'smtp.resend.com',
        port: 465,
        secure: true,
        auth: {
          user: 'resend',
          pass: resendApiKey
        }
      });

      await transporter.sendMail({
        from: `Midyevim <${fromEmail}>`,
        to,
        subject: 'Midyevim Giriş Doğrulama Kodu',
        html: htmlContent
      });
      logger.info(`Email sent to ${to}`);
      return true;
    } else {
      // Mock mode
      logger.info(`[MOCK EMAIL] To: ${to} | Code: ${code}`);
      return true;
    }
  } catch (error) {
    logger.error('Email sending failed:', error);
    return false;
  }
};
