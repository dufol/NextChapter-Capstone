require('dotenv').config({ quiet: true });

const cors = require('cors');
const express = require('express');
const path = require('path');

const app = express();
const frontendDirectory = path.resolve(__dirname, '..');

function parseAllowedOrigins(value = '') {
	return value
		.split(',')
		.map((origin) => origin.trim())
		.filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN || '');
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

app.use((error, req, res, next) => {
	if (error instanceof SyntaxError && 'body' in error) {
		return res.status(400).json({ error: 'Invalid JSON payload' });
	}

	return next(error);
});

// AI-assisted testing change: importing the app stays side-effect-free; direct startup still honors Cloud Run's PORT.
if (require.main === module) {
	const port = process.env.PORT || 8080;

	app.listen(port, () => {
		console.log(`NextChapter server listening on port ${port}`);
	});
}

module.exports = { app, parseAllowedOrigins };
