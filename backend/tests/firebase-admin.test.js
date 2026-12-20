const { spawn } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { createFirestoreProvider } = require('../firebase-admin');

function createProvider(getAccessToken, getFirestore = () => ({})) {
	const app = { options: { credential: { getAccessToken } } };
	return {
		app,
		getApp: jest.fn(() => app),
		getFirestore: jest.fn(getFirestore),
	};
}

function waitForReady(child, timeoutMs = 4000) {
	return new Promise((resolve, reject) => {
		let output = '';
		const cleanup = () => {
			clearTimeout(timeout);
			child.stdout.removeListener('data', onData);
			child.removeListener('exit', onExit);
			child.removeListener('error', onError);
		};
		const timeout = setTimeout(() => {
			cleanup();
			reject(new Error('Timed out waiting for the Firestore regression child process.'));
		}, timeoutMs);
		const onData = (chunk) => {
			output += chunk;
			const match = output.match(/READY:(\d+)/);
			if (match) {
				cleanup();
				resolve(Number(match[1]));
			}
		};
		const onExit = () => {
			cleanup();
			reject(new Error('The Firestore regression child process exited before starting.'));
		};
		const onError = () => {
			cleanup();
			reject(new Error('The Firestore regression child process could not start.'));
		};

		child.stdout.on('data', onData);
		child.once('exit', onExit);
		child.once('error', onError);
	});
}

async function stopChild(child) {
	if (child.exitCode !== null || child.signalCode !== null) return;

	const exited = new Promise((resolve) => child.once('exit', resolve));
	child.kill('SIGTERM');
	const stopped = await Promise.race([
		exited.then(() => true),
		new Promise((resolve) => setTimeout(() => resolve(false), 1000)),
	]);
	if (!stopped && child.exitCode === null && child.signalCode === null) {
		const killed = new Promise((resolve) => child.once('exit', resolve));
		child.kill('SIGKILL');
		await Promise.race([
			killed,
			new Promise((resolve) => setTimeout(resolve, 1000)),
		]);
	}
}

describe('Firebase Admin Firestore provider', () => {
	test('shares concurrent initialization and caches successful setup', async () => {
		let resolveCredentials;
		const credentialPromise = new Promise((resolve) => {
			resolveCredentials = resolve;
		});
		const getAccessToken = jest.fn(() => credentialPromise);
		const firestore = {};
		const { app, getApp, getFirestore } = createProvider(getAccessToken, () => firestore);
		const provideFirestore = createFirestoreProvider({ getApp, getFirestore });

		const first = provideFirestore();
		const second = provideFirestore();
		expect(getAccessToken).toHaveBeenCalledTimes(1);
		resolveCredentials({ access_token: 'test-token', expires_in: 3600 });

		await expect(Promise.all([first, second])).resolves.toEqual([firestore, firestore]);
		await expect(provideFirestore()).resolves.toBe(firestore);
		expect(getApp).toHaveBeenCalledTimes(1);
		expect(getFirestore).toHaveBeenCalledTimes(1);
		expect(app.options.credential.getAccessToken).toBe(getAccessToken);
	});

	test('clears a rejected initialization so a later request can retry', async () => {
		const failure = new Error('credentials unavailable');
		const getAccessToken = jest.fn()
			.mockRejectedValueOnce(failure)
			.mockResolvedValueOnce({ access_token: 'test-token', expires_in: 3600 });
		const firestore = {};
		const { getApp, getFirestore } = createProvider(getAccessToken, () => firestore);
		const provideFirestore = createFirestoreProvider({ getApp, getFirestore });

		await expect(provideFirestore()).rejects.toBe(failure);
		await expect(provideFirestore()).resolves.toBe(firestore);
		expect(getAccessToken).toHaveBeenCalledTimes(2);
		expect(getFirestore).toHaveBeenCalledTimes(1);
	});

	test('missing ADC returns 503 while the child process stays alive and serves health', async () => {
		const script = `
			const { createApp } = require('./server');
			const app = createApp({ verifyIdToken: async () => ({ uid: 'adc-regression-user' }) });
			const server = app.listen(0, '127.0.0.1', () => {
				console.log('READY:' + server.address().port);
			});
		`;
		const child = spawn(process.execPath, ['-e', script], {
			cwd: path.resolve(__dirname, '..'),
			env: {
				...process.env,
				GOOGLE_APPLICATION_CREDENTIALS: path.join(
					os.tmpdir(),
					`nextchapter-missing-adc-${randomUUID()}.json`,
				),
			},
			stdio: ['ignore', 'pipe', 'ignore'],
		});

		try {
			const port = await waitForReady(child);
			const baseUrl = `http://127.0.0.1:${port}`;
			const unavailable = await fetch(`${baseUrl}/api/job-applications`, {
				headers: { Authorization: 'Bearer stub-token' },
				signal: AbortSignal.timeout(3000),
			});
			const unavailableBody = await unavailable.json();
			const health = await fetch(`${baseUrl}/api/health`, {
				signal: AbortSignal.timeout(3000),
			});

			expect(unavailable.status).toBe(503);
			expect(unavailableBody).toEqual({
				error: 'Career records are temporarily unavailable.',
			});
			expect(JSON.stringify(unavailableBody)).not.toContain('credentials');
			expect(health.status).toBe(200);
			expect(await health.json()).toEqual({
				status: 'healthy',
				application: 'NextChapter',
			});
			expect(child.exitCode).toBeNull();
			expect(child.signalCode).toBeNull();
		} finally {
			await stopChild(child);
		}
	}, 12000);
});
