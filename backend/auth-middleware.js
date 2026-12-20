const { verifyFirebaseIdToken } = require('./firebase-admin');

const invalidTokenErrorCodes = new Set([
	'auth/argument-error',
	'auth/id-token-expired',
	'auth/id-token-revoked',
	'auth/invalid-id-token',
	'auth/user-disabled',
	'auth/user-not-found',
]);

function unauthorized(res, message) {
	return res
		.set('WWW-Authenticate', 'Bearer')
		.status(401)
		.json({ error: message });
}

function createAuthMiddleware(verifyToken = verifyFirebaseIdToken) {
	return async function requireFirebaseUser(req, res, next) {
		res.set('Cache-Control', 'no-store');
		const authorization = req.get('authorization');
		if (!authorization) {
			return unauthorized(res, 'Authentication required.');
		}

		const match = /^Bearer ([^\s]+)$/i.exec(authorization);
		if (!match) {
			return unauthorized(res, 'Malformed Authorization header.');
		}

		let decodedToken;
		try {
			decodedToken = await verifyToken(match[1]);
		} catch (error) {
			if (invalidTokenErrorCodes.has(error?.code)) {
				return unauthorized(res, 'Invalid or expired authentication token.');
			}

			const errorCode = typeof error?.code === 'string' ? error.code : error?.name;
			console.error('Firebase ID token verification failed.', errorCode || 'unknown');
			return res.status(503).json({ error: 'Authentication temporarily unavailable.' });
		}

		if (typeof decodedToken?.uid !== 'string' || decodedToken.uid.trim().length === 0) {
			return unauthorized(res, 'Invalid or expired authentication token.');
		}

		req.auth = Object.freeze({
			uid: decodedToken.uid,
			displayName: typeof decodedToken.name === 'string' ? decodedToken.name : '',
		});
		return next();
	};
}

module.exports = { createAuthMiddleware };
