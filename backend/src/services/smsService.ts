import { logger } from '../utils/logger';

// Example for Twilio Programmable SMS.
// If you don't have Twilio credentials, it falls back to console.log (Mock mode).
export const sendSMS = async (to: string, code: string): Promise<boolean> => {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromPhone = process.env.TWILIO_PHONE_NUMBER;

    const message = `Midyevim dogrulama kodunuz: ${code}\nBu kod 5 dakika gecerlidir.`;

    if (accountSid && authToken && fromPhone) {
      const twilio = require('twilio');
      const client = twilio(accountSid, authToken);
      await client.messages.create({
        body: message,
        from: fromPhone,
        to
      });
      logger.info(`SMS sent to ${to}`);
      return true;
    } else {
      logger.info(`[MOCK SMS] To: ${to} | Message: ${message}`);
      return true; // Mock success
    }
  } catch (error) {
    logger.error('SMS sending failed:', error);
    return false;
  }
};
