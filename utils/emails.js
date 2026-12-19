const { BrevoClient } = require('@getbrevo/brevo');

const client = new BrevoClient({
    apiKey: process.env.BREVO_API_KEY
});

const sendEmail = async (content) => {
    try {
        const response = await client.transactionalEmails.sendTransacEmail({
            sender: {
                name: "cfast",
                email: process.env.BREVO_EMAIL || "wisdomoriaku33@gmail.com" // <-- Replace with your verified Brevo email
            },
            to: [{
                name: content.name,
                email: content.email
            }],
            subject: content.subject,
            htmlContent: content.htmlContent
        });

        console.log('Email sent successfully.....:', response.messageId);
    } catch (error) {
        console.log('Error sending email:', error.message);
    }
};

module.exports = sendEmail;
