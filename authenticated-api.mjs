export function createAuthenticatedApiRequest({ getCurrentUser, getOrigin, fetchImpl = fetch }) {
	return async function authenticatedApiRequest(path, options = {}) {
		const user = getCurrentUser();
		if (!user) {
			throw new Error('You must be signed in to make this request.');
		}

		const origin = getOrigin();
		const url = new URL(path, origin);
		if (url.origin !== origin || !url.pathname.startsWith('/api/')) {
			throw new Error('Authenticated API requests must target a same-origin /api/ route.');
		}

		const headers = new Headers(options.headers);
		headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
		return fetchImpl(url, { ...options, headers, redirect: 'error' });
	};
}
