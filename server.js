const express = require('express');
const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const SITE_DIR = path.join(__dirname, 'veebk');

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(SITE_DIR));

const smtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    smtpConfigured: smtpConfigured(),
    message: smtpConfigured() ? 'SMTP backend ready' : 'SMTP not configured yet'
  });
});

app.post('/api/contact', async (req, res) => {
  try {
    const { fname, lname, email, phone, company, service, message } = req.body || {};

    if (!fname || !lname || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in the required fields before sending.'
      });
    }

    if (!smtpConfigured()) {
      return res.status(500).json({
        success: false,
        message: 'SMTP is not configured. Add your SMTP settings in the .env file.'
      });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const fullName = `${fname} ${lname}`.trim();
    const emailBody = [
      `Name: ${fullName}`,
      `Email: ${email}`,
      `Phone: ${phone || 'Not provided'}`,
      `Company: ${company || 'Not provided'}`,
      `Service Required: ${service || 'Not provided'}`,
      '',
      'Project Details:',
      message,
    ].join('\n');

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: process.env.SMTP_TO || process.env.SMTP_USER,
      replyTo: email,
      subject: `Quote Request - ${fullName}`,
      text: emailBody,
      html: `<p><strong>Name:</strong> ${fullName}<br><strong>Email:</strong> ${email}<br><strong>Phone:</strong> ${phone || 'Not provided'}<br><strong>Company:</strong> ${company || 'Not provided'}<br><strong>Service Required:</strong> ${service || 'Not provided'}</p><p><strong>Project Details:</strong><br>${message.replace(/\n/g, '<br>')}</p>`,
    });

    return res.json({
      success: true,
      message: 'Your quote request has been sent successfully.'
    });
  } catch (error) {
    console.error('SMTP send error:', error);
    return res.status(500).json({
      success: false,
      message: 'Email sending failed. Please verify your SMTP configuration.'
    });
  }
});

app.get('/contact.html', (req, res) => {
  res.sendFile(path.join(SITE_DIR, 'contact.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(SITE_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Vee.BK site running on http://localhost:${PORT}`);
});
