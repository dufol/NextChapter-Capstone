require('dotenv').config();

const cors = require('cors');
const express = require('express');
const path = require('path');

const app = express();
const frontendDirectory = path.resolve(__dirname, '..');
const allowedOrigins = (process.env.CORS_ORIGIN || '')
	.split(',')
	.map((origin) => origin.trim())
	.filter(Boolean);

app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : false }));
app.use(express.json());

app.get('/api/health', (req, res) => {
	res.json({ status: 'healthy', application: 'NextChapter' });
});

app.get(['/', '/index.html'], (req, res) => {
	res.sendFile(path.join(frontendDirectory, 'index.html'));
});

app.get('/style.css', (req, res) => {
	res.sendFile(path.join(frontendDirectory, 'style.css'));
});

app.get('/script.js', (req, res) => {
	res.sendFile(path.join(frontendDirectory, 'script.js'));
});

app.get('/auth.js', (req, res) => {
	res.sendFile(path.join(frontendDirectory, 'auth.js'));
});

app.get('/firebase-config.js', (req, res) => {
	res.sendFile(path.join(frontendDirectory, 'firebase-config.js'));
});

const port = process.env.PORT || 8080;

app.listen(port, () => {
	console.log(`NextChapter server listening on port ${port}`);
});
