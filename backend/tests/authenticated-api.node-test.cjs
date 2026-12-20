const assert = require('node:assert/strict');
const { test } = require('node:test');

const origin = 'https://nextchapter.example';

async function createRequest(options) {
	const { createAuthenticatedApiRequest } = await import('../../authenticated-api.mjs');
	return createAuthenticatedApiRequest(options);
}

test('rejects an external URL before requesting a token or making a request', async () => {
	let tokenRequested = false;
	let requestMade = false;
	const authenticatedApiRequest = await createRequest({
		getCurrentUser: () => ({
			getIdToken: async () => {
				tokenRequested = true;
				return 'test-token';
			},
		}),
		getOrigin: () => origin,
		fetchImpl: async () => {
			requestMade = true;
			return new Response();
		},
	});

	await assert.rejects(
		authenticatedApiRequest('https://attacker.example/api/me'),
		/same-origin/,
	);
	assert.equal(tokenRequested, false);
	assert.equal(requestMade, false);
});

test('sends a same-origin API request with redirect errors enforced', async () => {
	const authenticatedApiRequest = await createRequest({
		getCurrentUser: () => ({ getIdToken: async () => 'test-token' }),
		getOrigin: () => origin,
		fetchImpl: async (url, options) => {
			assert.equal(url.origin, origin);
			assert.equal(options.headers.get('authorization'), 'Bearer test-token');
			assert.equal(options.redirect, 'error');
			return new Response(null, { status: 200 });
		},
	});

	const response = await authenticatedApiRequest('/api/me', { redirect: 'follow' });
	assert.equal(response.status, 200);
});

test('propagates Fetch rejection when a request would redirect', async () => {
	const redirectError = new TypeError('Fetch rejected a redirect');
	const authenticatedApiRequest = await createRequest({
		getCurrentUser: () => ({ getIdToken: async () => 'test-token' }),
		getOrigin: () => origin,
		fetchImpl: async (_url, options) => {
			assert.equal(options.redirect, 'error');
			throw redirectError;
		},
	});

	await assert.rejects(
		authenticatedApiRequest('/api/me'),
		(error) => error === redirectError,
	);
});
