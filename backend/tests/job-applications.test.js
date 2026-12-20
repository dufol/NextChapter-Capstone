const request = require('supertest');
const { createApp } = require('../server');

function createFirestoreMock() {
	const users = new Map();
	let nextId = 0;
	let failingOperation;
	const clone = (value) => structuredClone(value);

	function failIfRequested(operation) {
		if (failingOperation === operation) {
			failingOperation = undefined;
			throw Object.assign(new Error('sensitive database detail'), {
				code: 'permission-denied',
			});
		}
	}

	function snapshot(id, data) {
		return {
			id,
			exists: data !== undefined,
			data: () => (data === undefined ? undefined : clone(data)),
		};
	}

	function recordsFor(uid) {
		if (!users.has(uid)) users.set(uid, new Map());
		return users.get(uid);
	}

	return {
		collection(collectionName) {
			if (collectionName !== 'users') throw new Error('Unexpected root collection');
			return {
				doc(uid) {
					return {
						collection(subcollectionName) {
							if (subcollectionName !== 'jobApplications') {
								throw new Error('Unexpected user subcollection');
							}
							const records = recordsFor(uid);
							return {
								doc(recordId) {
									const id = recordId || `record-${++nextId}`;
									return {
										id,
										async create(data) {
											failIfRequested('create');
											if (records.has(id)) {
												throw Object.assign(new Error('Already exists'), { code: 6 });
											}
											records.set(id, clone(data));
										},
										async get() {
											return snapshot(id, records.get(id));
										},
										async update(fields) {
											failIfRequested('update');
											const current = records.get(id);
											if (!current) {
												throw Object.assign(new Error('Not found'), { code: 5 });
											}
											records.set(id, { ...current, ...clone(fields) });
										},
										async delete() {
											failIfRequested('delete');
											records.delete(id);
										},
									};
								},
								async get() {
									return {
										docs: [...records].map(([id, data]) => snapshot(id, data)),
									};
								},
							};
						},
					};
				},
			};
		},
		failNext(operation) {
			failingOperation = operation;
		},
		seedRecord(uid, id, data) {
			recordsFor(uid).set(id, clone(data));
		},
	};
}

describe('job application API ownership and validation', () => {
	let app;
	let firestore;
	let getFirestore;
	let verifyIdToken;

	beforeEach(() => {
		firestore = createFirestoreMock();
		getFirestore = jest.fn(() => firestore);
		verifyIdToken = jest.fn(async (token) => {
			if (token === 'invalid-token') {
				throw Object.assign(new Error('Invalid token'), { code: 'auth/invalid-id-token' });
			}
			return { uid: token === 'user-b-token' ? 'user-b' : 'user-a' };
		});
		app = createApp({ verifyIdToken, getFirestore });
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	function asUser(method, path, token = 'user-a-token') {
		return request(app)[method](path).set('Authorization', `Bearer ${token}`);
	}

	async function createRecord(token = 'user-a-token', overrides = {}) {
		return asUser('post', '/api/job-applications', token)
			.send({
				company: '  Acme Labs  ',
				position: '  Software Intern  ',
				...overrides,
			});
	}

	test('keeps Firestore lazy for public routes and does not initialize it for missing auth', async () => {
		const health = await request(app).get('/api/health');
		const missingAuth = await request(app).get('/api/job-applications');

		expect(health.status).toBe(200);
		expect(missingAuth.status).toBe(401);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('rejects invalid authentication before accessing Firestore', async () => {
		const response = await asUser('get', '/api/job-applications', 'invalid-token');

		expect(response.status).toBe(401);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test.each([
		['slash', 'user/a'],
		['dot path segment', '..'],
		['reserved Firestore ID', '__reserved__'],
		['control character', 'user\u0000a'],
	])('rejects verified UIDs containing an unsafe %s path segment', async (_label, uid) => {
		const unsafeApp = createApp({
			verifyIdToken: jest.fn(async () => ({ uid })),
			getFirestore,
		});
		const response = await request(unsafeApp)
			.get('/api/job-applications')
			.set('Authorization', 'Bearer verified-token');

		expect(response.status).toBe(403);
		expect(response.body).toEqual({ error: 'This account cannot access career records.' });
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('creates and retrieves a sanitized user-owned record', async () => {
		const created = await createRecord('user-a-token', {
			status: 'applied',
			location: ' Remote ',
			jobUrl: 'https://example.com/jobs/1',
			notes: '  Interested in accessibility work.\u0000  ',
			appliedAt: '2026-04-15',
			deadline: '2026-05-01',
		});

		expect(created.status).toBe(201);
		expect(created.body.record).toMatchObject({
			id: 'record-1',
			company: 'Acme Labs',
			position: 'Software Intern',
			status: 'applied',
			location: 'Remote',
			jobUrl: 'https://example.com/jobs/1',
			notes: 'Interested in accessibility work.',
			appliedAt: '2026-04-15',
			deadline: '2026-05-01',
		});
		expect(created.body.record).not.toHaveProperty('uid');
		expect(created.body.record).not.toHaveProperty('ownerId');
		expect(created.body.record.createdAt).toEqual(expect.any(String));
		expect(created.body.record.updatedAt).toEqual(expect.any(String));

		const list = await asUser('get', '/api/job-applications');
		const item = await asUser('get', `/api/job-applications/${created.body.record.id}`);

		expect(list.status).toBe(200);
		expect(list.body.records).toEqual([created.body.record]);
		expect(item.status).toBe(200);
		expect(item.body.record).toEqual(created.body.record);
	});

	test('isolates list results by verified UID and ignores a spoofed UID query', async () => {
		const created = await createRecord();

		const ownerList = await asUser('get', '/api/job-applications?uid=user-b');
		const otherUserList = await asUser('get', '/api/job-applications', 'user-b-token');

		expect(ownerList.body.records.map(({ id }) => id)).toEqual([created.body.record.id]);
		expect(otherUserList.body.records).toEqual([]);
	});

	test('returns a null deadline for an existing record created before deadline support', async () => {
		firestore.seedRecord('user-a', 'legacy-record', {
			company: 'Existing company',
			position: 'Existing position',
			status: 'saved',
			appliedAt: '2026-04-15',
		});

		const response = await asUser('get', '/api/job-applications/legacy-record');

		expect(response.status).toBe(200);
		expect(response.body.record).toMatchObject({
			id: 'legacy-record',
			appliedAt: '2026-04-15',
			deadline: null,
		});
	});

	test('creates an application without a deadline as a null deadline', async () => {
		const response = await createRecord();

		expect(response.status).toBe(201);
		expect(response.body.record).toHaveProperty('deadline', null);
	});

	test('denies another account get, update, and delete access without changing its record', async () => {
		const created = await createRecord();
		const recordId = created.body.record.id;

		const getResponse = await asUser('get', `/api/job-applications/${recordId}`, 'user-b-token');
		const updateResponse = await asUser('patch', `/api/job-applications/${recordId}`, 'user-b-token')
			.send({ status: 'offer', deadline: '2026-05-01' });
		const deleteResponse = await asUser('delete', `/api/job-applications/${recordId}`, 'user-b-token');
		const ownerRead = await asUser('get', `/api/job-applications/${recordId}`);

		expect(getResponse.status).toBe(404);
		expect(updateResponse.status).toBe(404);
		expect(deleteResponse.status).toBe(404);
		expect(ownerRead.body.record.status).toBe('saved');
		expect(ownerRead.body.record.deadline).toBeNull();
	});

	test('rejects ownership fields on create and update', async () => {
		const createResponse = await createRecord('user-a-token', { ownerId: 'user-b' });
		const created = await createRecord();
		const updateResponse = await asUser('patch', `/api/job-applications/${created.body.record.id}`)
			.send({ uid: 'user-b' });

		expect(createResponse.status).toBe(400);
		expect(updateResponse.status).toBe(400);
	});

	test.each(['__proto__', 'constructor', 'prototype'])(
		'rejects prototype-pollution field %s',
		async (field) => {
			const response = await asUser('post', '/api/job-applications')
				.set('Content-Type', 'application/json')
				.send(`{"company":"Acme","position":"Intern","${field}":{"polluted":true}}`);

			expect(response.status).toBe(400);
			expect(getFirestore).not.toHaveBeenCalled();
			expect({}.polluted).toBeUndefined();
		},
	);

	test('does not overwrite an existing record when a generated ID collides', async () => {
		firestore.seedRecord('user-a', 'record-1', {
			company: 'Existing company',
			position: 'Existing position',
			status: 'offer',
		});

		const response = await createRecord();
		const existing = await asUser('get', '/api/job-applications/record-1');

		expect(response.status).toBe(503);
		expect(response.body).toEqual({ error: 'Career records are temporarily unavailable.' });
		expect(existing.status).toBe(200);
		expect(existing.body.record).toMatchObject({
			company: 'Existing company',
			position: 'Existing position',
			status: 'offer',
		});
	});

	test.each([
		['non-string company', { company: 42 }],
		['blank position', { position: '   ' }],
		['unknown field', { arbitrary: 'value' }],
		['invalid status', { status: 'hired' }],
		['impossible deadline', { deadline: '2026-02-30' }],
		['malformed deadline', { deadline: '2026/04/15' }],
		['timestamp instead of date-only deadline', { deadline: '2026-04-15T00:00:00Z' }],
		['unsupported deadline type', { deadline: 20260415 }],
		['invalid appliedAt', { appliedAt: '2026-02-30' }],
		['unsafe URL scheme', { jobUrl: 'javascript:alert(1)' }],
		['URL credentials', { jobUrl: 'https://student:secret@example.com/job' }],
		['invalid date', { appliedAt: '2026-02-30' }],
		['oversized notes', { notes: 'x'.repeat(4001) }],
	])('rejects %s input', async (_label, invalidField) => {
		const response = await createRecord('user-a-token', invalidField);

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test.each([
		'saved',
		'applied',
		'interviewing',
		'offer',
		'rejected',
		'withdrawn',
	])('accepts the existing %s application status', async (status) => {
		const response = await createRecord('user-a-token', { status });

		expect(response.status).toBe(201);
		expect(response.body.record.status).toBe(status);
	});

	test('rejects invalid record identifiers', async () => {
		const response = await asUser('get', '/api/job-applications/invalid.id');

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('updates and deletes only the authenticated user record', async () => {
		const created = await createRecord();
		const recordId = created.body.record.id;

		const update = await asUser('patch', `/api/job-applications/${recordId}`)
			.send({ status: 'interviewing', notes: '  First round scheduled.  ' });
		const readAfterUpdate = await asUser('get', `/api/job-applications/${recordId}`);
		const remove = await asUser('delete', `/api/job-applications/${recordId}`);
		const readAfterDelete = await asUser('get', `/api/job-applications/${recordId}`);

		expect(update.status).toBe(204);
		expect(readAfterUpdate.body.record).toMatchObject({
			company: 'Acme Labs',
			status: 'interviewing',
			notes: 'First round scheduled.',
		});
		expect(remove.status).toBe(204);
		expect(readAfterDelete.status).toBe(404);
	});

	test('updates a deadline and allows clearing it without changing appliedAt', async () => {
		const created = await createRecord('user-a-token', {
			appliedAt: '2026-04-10',
			deadline: '2026-04-30',
		});
		const recordId = created.body.record.id;

		const update = await asUser('patch', `/api/job-applications/${recordId}`)
			.send({ deadline: '2026-05-15' });
		const afterUpdate = await asUser('get', `/api/job-applications/${recordId}`);
		const clear = await asUser('patch', `/api/job-applications/${recordId}`)
			.send({ deadline: null });
		const afterClear = await asUser('get', `/api/job-applications/${recordId}`);

		expect(update.status).toBe(204);
		expect(afterUpdate.body.record).toMatchObject({
			appliedAt: '2026-04-10',
			deadline: '2026-05-15',
		});
		expect(clear.status).toBe(204);
		expect(afterClear.body.record).toMatchObject({
			appliedAt: '2026-04-10',
			deadline: null,
		});
	});

	test('rejects an invalid deadline update without changing the saved deadline', async () => {
		const created = await createRecord('user-a-token', { deadline: '2026-04-30' });
		const recordId = created.body.record.id;

		const update = await asUser('patch', `/api/job-applications/${recordId}`)
			.send({ deadline: '2026-02-30' });
		const read = await asUser('get', `/api/job-applications/${recordId}`);

		expect(update.status).toBe(400);
		expect(read.body.record.deadline).toBe('2026-04-30');
	});

	test.each(['create', 'update', 'delete'])(
		'returns a generic response when Firestore %s fails',
		async (operation) => {
			const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
			const existing = operation === 'create' ? null : await createRecord();
			firestore.failNext(operation);

			const response = operation === 'create'
				? await createRecord()
				: operation === 'update'
					? await asUser('patch', `/api/job-applications/${existing.body.record.id}`)
						.send({ status: 'offer' })
					: await asUser('delete', `/api/job-applications/${existing.body.record.id}`);

			expect(response.status).toBe(503);
			expect(response.body).toEqual({ error: 'Career records are temporarily unavailable.' });
			expect(JSON.stringify(response.body)).not.toContain('sensitive');
			expect(errorLog.mock.calls).toEqual([
				['Career record storage operation failed.', 'permission-denied'],
			]);
		},
	);

	test('fails safely when Firestore reads are unavailable', async () => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		getFirestore.mockResolvedValueOnce({
			collection: () => ({
				doc: () => ({
					collection: () => ({
						get: async () => {
							throw Object.assign(new Error('sensitive database detail'), {
								code: 'permission-denied',
							});
						},
					}),
				}),
			}),
		});

		const response = await asUser('get', '/api/job-applications');

		expect(response.status).toBe(503);
		expect(response.body).toEqual({ error: 'Career records are temporarily unavailable.' });
		expect(JSON.stringify(response.body)).not.toContain('sensitive');
		expect(errorLog.mock.calls).toEqual([
			['Career record storage operation failed.', 'permission-denied'],
		]);
	});

	test.each([
		['list', 'get', '/api/job-applications'],
		['read', 'get', '/api/job-applications/record-1'],
		['create', 'post', '/api/job-applications'],
		['update', 'patch', '/api/job-applications/record-1'],
		['delete', 'delete', '/api/job-applications/record-1'],
	])('returns a generic 503 when Firestore initialization fails for %s', async (_label, method, path) => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		const privateFailure = 'Could not load default credentials: private-infrastructure-detail';
		const unavailableApp = createApp({
			verifyIdToken,
			getFirestore: jest.fn().mockRejectedValue(Object.assign(new Error(privateFailure), {
				code: 'firestore-initialization-failed',
			})),
		});
		let operation = request(unavailableApp)[method](path)
			.set('Authorization', 'Bearer user-a-token');
		if (method === 'post') {
			operation = operation.send({ company: 'Acme', position: 'Intern' });
		} else if (method === 'patch') {
			operation = operation.send({ status: 'offer' });
		}

		const response = await operation;
		const health = await request(unavailableApp).get('/api/health');

		expect(response.status).toBe(503);
		expect(response.body).toEqual({ error: 'Career records are temporarily unavailable.' });
		expect(JSON.stringify(response.body)).not.toContain('private');
		expect(JSON.stringify(response.body)).not.toContain('credentials');
		expect(health.status).toBe(200);
		expect(health.body).toEqual({ status: 'healthy', application: 'NextChapter' });
		expect(errorLog).toHaveBeenCalledWith(
			'Career record storage operation failed.',
			'firestore-initialization-failed',
		);
	});
});
