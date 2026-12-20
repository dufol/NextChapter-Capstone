const request = require('supertest');
const { app, parseAllowedOrigins } = require('../server');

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
		const configResponse = await request(app).get('/firebase-config.js');

		expect(authResponse.status).toBe(200);
		expect(authResponse.text).toContain('onAuthStateChanged');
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

// TEMPORARY controlled CI failure demonstration for SCRUM-67; retain until approved for removal.
describe('controlled CI failure demonstration', () => {
	test('intentionally fails to verify CI blocks production deployment', () => {
		expect('controlled failure').toBe('passing test');
	});
});
