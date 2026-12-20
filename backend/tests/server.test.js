const request = require('supertest');
const { app, createApp, parseAllowedOrigins } = require('../server');

// AI-assisted: Supertest exercises the exported app without a fixed port, Firebase credentials, or cloud access.
describe('GET /api/health', () => {
	test('returns HTTP 200', async () => {
		const response = await request(app).get('/api/health');

		expect(response.status).toBe(200);
	});

	test('returns the healthy status and application name', async () => {
		const response = await request(app).get('/api/health');

		expect(response.body).toEqual({
			status: 'healthy',
			application: 'NextChapter',
		});
	});
});

describe('frontend routes', () => {
	test('serves the homepage with NextChapter content', async () => {
		const response = await request(app).get('/');

		expect(response.status).toBe(200);
		expect(response.text).toContain('NextChapter');
	});

	test('serves index.html explicitly', async () => {
		const response = await request(app).get('/index.html');

		expect(response.status).toBe(200);
		expect(response.text).toContain('NextChapter');
	});

	test.each([
		['/style.css', /text\/css/],
		['/script.js', /javascript/],
	])('serves %s', async (route, contentType) => {
		const response = await request(app).get(route);

		expect(response.status).toBe(200);
		expect(response.headers['content-type']).toMatch(contentType);
	});

	test('serves Firebase authentication module and public configuration routes', async () => {
		const authResponse = await request(app).get('/auth.js');
		const apiResponse = await request(app).get('/authenticated-api.mjs');
		const filterResponse = await request(app).get('/application-filters.mjs');
		const configResponse = await request(app).get('/firebase-config.js');

		expect(authResponse.status).toBe(200);
		expect(authResponse.text).toContain('onAuthStateChanged');
		expect(apiResponse.status).toBe(200);
		expect(apiResponse.headers['content-type']).toMatch(/javascript/);
		expect(filterResponse.status).toBe(200);
		expect(filterResponse.text).toContain('getApplicationFilterResult');
		expect(configResponse.status).toBe(200);
		expect(configResponse.text).toContain('firebaseConfig');
	});
});

describe('request and file handling', () => {
	test('returns HTTP 404 for unknown API endpoints', async () => {
		const response = await request(app).get('/api/not-a-route');

		expect(response.status).toBe(404);
	});

	test.each([
		'/server.js',
		'/backend/server.js',
		'/backend/package.json',
		'/.env',
		'/backend/.env',
	])('does not expose %s', async (route) => {
		const response = await request(app).get(route);

		expect(response.status).toBe(404);
	});

	test('returns a safe JSON 400 response for malformed JSON', async () => {
		const response = await request(app)
			.post('/api/health')
			.set('Content-Type', 'application/json')
			.send('{"malformed":');

		expect(response.status).toBe(400);
		expect(response.body).toEqual({ error: 'Invalid JSON payload' });
	});
});

describe('parseAllowedOrigins', () => {
	test('trims and omits empty CORS origin entries', () => {
		expect(parseAllowedOrigins(' https://one.example, ,https://two.example ')).toEqual([
			'https://one.example',
			'https://two.example',
		]);
	});

	test('returns no origins when configuration is empty', () => {
		expect(parseAllowedOrigins(' , ')).toEqual([]);
	});
});

describe('GET /api/me authentication', () => {
	let authApp;
	let verifyIdToken;

	beforeEach(() => {
		verifyIdToken = jest.fn().mockResolvedValue({ uid: 'verified-student-uid' });
		authApp = createApp({ verifyIdToken });
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	test('rejects a missing Authorization header', async () => {
		const response = await request(authApp).get('/api/me');

		expect(response.status).toBe(401);
		expect(response.headers['www-authenticate']).toBe('Bearer');
		expect(verifyIdToken).not.toHaveBeenCalled();
	});

	test('rejects a malformed bearer token', async () => {
		const response = await request(authApp)
			.get('/api/me')
			.set('Authorization', 'Bearer token extra');

		expect(response.status).toBe(401);
		expect(verifyIdToken).not.toHaveBeenCalled();
	});

	test.each([
		['invalid', 'auth/invalid-id-token'],
		['expired', 'auth/id-token-expired'],
	])('rejects an %s token', async (_label, code) => {
		verifyIdToken.mockRejectedValueOnce(Object.assign(new Error('Rejected token'), { code }));

		const response = await request(authApp)
			.get('/api/me')
			.set('Authorization', 'Bearer supplied-token');

		expect(response.status).toBe(401);
		expect(response.body).toEqual({ error: 'Invalid or expired authentication token.' });
	});

	test('returns only the UID from verified token claims', async () => {
		const response = await request(authApp)
			.get('/api/me')
			.set('Authorization', 'Bearer supplied-token');

		expect(response.status).toBe(200);
		expect(response.body).toEqual({ uid: 'verified-student-uid' });
		expect(verifyIdToken).toHaveBeenCalledWith('supplied-token');
	});

	test('ignores a spoofed UID in request parameters', async () => {
		const response = await request(authApp)
			.get('/api/me?uid=attacker-selected-uid')
			.set('Authorization', 'Bearer supplied-token');

		expect(response.status).toBe(200);
		expect(response.body).toEqual({ uid: 'verified-student-uid' });
	});

	test('fails closed when the token verifier is unavailable', async () => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		verifyIdToken.mockRejectedValueOnce(new Error('Firebase unavailable'));

		const response = await request(authApp)
			.get('/api/me')
			.set('Authorization', 'Bearer supplied-token');

		expect(response.status).toBe(503);
		expect(response.body).toEqual({ error: 'Authentication temporarily unavailable.' });
		expect(errorLog).toHaveBeenCalledWith('Firebase ID token verification failed.', 'Error');
	});

	test('keeps the health endpoint and homepage public', async () => {
		const healthResponse = await request(authApp).get('/api/health');
		const homepageResponse = await request(authApp).get('/');

		expect(healthResponse.status).toBe(200);
		expect(homepageResponse.status).toBe(200);
		expect(verifyIdToken).not.toHaveBeenCalled();
	});
});
