const nodemailer = require('nodemailer');
require('dotenv').config();

const sender = process.env.GMAIL_SENDER;
const password = process.env.GMAIL_APP_PASSWORD;
const recipient = process.env.EMAIL_RECIPIENT;

let transporter = null;
if (sender && password) {
    transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: sender,
            pass: password
        }
    });
    console.log(`[SMTP] Transporter email inizializzato per mittente: ${sender}`);
} else {
    console.warn("⚠️ Credenziali Gmail SMTP (GMAIL_SENDER, GMAIL_APP_PASSWORD) mancanti in .env. Email disabilitate.");
}

async function sendSummaryEmail({ subject, htmlContent }) {
    if (!transporter) {
        console.warn("⚠️ Notifiche Email disabilitate (transporter non inizializzato).");
        return { success: false, error: "Email configuration missing on server." };
    }
    if (!recipient) {
        console.warn("⚠️ Destinatario email (EMAIL_RECIPIENT) non configurato.");
        return { success: false, error: "Recipient email configuration missing on server." };
    }
    
    try {
        await transporter.sendMail({
            from: `"OdusIA Investment Agent" <${sender}>`,
            to: recipient,
            subject: subject || `Riepilogo Portafoglio OdusIA - ${new Date().toLocaleDateString('it-IT')}`,
            html: htmlContent
        });
        console.log(`✅ Riepilogo Email inviato a ${recipient}`);
        return { success: true };
    } catch (err) {
        console.error("❌ Errore invio Email:", err.message);
        throw err;
    }
}

module.exports = { sendSummaryEmail };
