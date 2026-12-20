require('dotenv').config({ quiet: true });

const cors = require('cors');
const express = require('express');
const path = require('path');
const { createAuthMiddleware } = require('./auth-middleware');
const { getFirebaseFirestore } = require('./firebase-admin');
const { createCareerGoalRouter } = require('./career-goals');
const { createCommunityRouter } = require('./community-posts');
const { createJobApplicationRouter } = require('./job-applications');
const { createResumeSkillsRouter } = require('./resume-skills');

const frontendDirectory = path.resolve(__dirname, '..');

function parseAllowedOrigins(value = '') {
	return value
		.split(',')
		.map((origin) => origin.trim())
		.filter(Boolean);
}

function createApp({
	verifyIdToken,
	getFirestore = getFirebaseFirestore,
	communityFirestoreApi,
} = {}) {
	const app = express();
	const requireFirebaseUser = createAuthMiddleware(verifyIdToken);
	const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN || '');

	app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : false }));
	app.use(express.json());

	app.get('/api/health', (req, res) => {
		res.json({ status: 'healthy', application: 'NextChapter' });
	});

	app.get('/api/me', requireFirebaseUser, (req, res) => {
		res.set('Cache-Control', 'no-store');
		res.json({ uid: req.auth.uid });
	});

	app.use('/api/job-applications', createJobApplicationRouter({
		authenticate: requireFirebaseUser,
		getFirestore,
	}));

	app.use('/api/career-goals', createCareerGoalRouter({
		authenticate: requireFirebaseUser,
		getFirestore,
	}));

	app.use('/api', createResumeSkillsRouter({
		authenticate: requireFirebaseUser,
		getFirestore,
	}));

	app.use('/api/community', createCommunityRouter({
		authenticate: requireFirebaseUser,
		getFirestore,
		firestoreApi: communityFirestoreApi,
	}));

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

	app.get('/authenticated-api.mjs', (req, res) => {
		res.sendFile(path.join(frontendDirectory, 'authenticated-api.mjs'));
	});

	app.get('/application-filters.mjs', (req, res) => {
		res.sendFile(path.join(frontendDirectory, 'application-filters.mjs'));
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

	return app;
}

const app = createApp();

// AI-assisted testing change: importing the app stays side-effect-free; direct startup still honors Cloud Run's PORT.
if (require.main === module) {
	const port = process.env.PORT || 8080;

	app.listen(port, () => {
		console.log(`NextChapter server listening on port ${port}`);
	});
}

module.exports = { app, createApp, parseAllowedOrigins };
