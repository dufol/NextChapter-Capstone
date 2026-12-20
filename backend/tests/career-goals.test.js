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
			throw Object.assign(new Error('private database details'), {
				code: 'permission-denied',
			});
		}
	}

	function recordsFor(uid) {
		if (!users.has(uid)) users.set(uid, new Map());
		return users.get(uid);
	}

	function snapshot(id, data) {
		return {
			id,
			exists: data !== undefined,
			data: () => (data === undefined ? undefined : clone(data)),
		};
	}

	return {
		collection(collectionName) {
			if (collectionName !== 'users') throw new Error('Unexpected root collection');
			return {
				doc(uid) {
					return {
						collection(subcollectionName) {
							if (subcollectionName !== 'careerGoals') {
								throw new Error('Unexpected user subcollection');
							}
							const records = recordsFor(uid);
							return {
								doc(goalId) {
									const id = goalId || `goal-${++nextId}`;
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
									failIfRequested('list');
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
	};
}

describe('career goals API', () => {
	let firestore;
	let getFirestore;
	let verifyIdToken;
	let app;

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

	async function createGoal(token = 'user-a-token', overrides = {}) {
		return asUser('post', '/api/career-goals', token)
			.send({
				title: '  Become a product designer  ',
				description: '  Build a portfolio and learn from mentors.  ',
				...overrides,
			});
	}

	test('requires a verified user before accessing Firestore', async () => {
		const missingAuth = await request(app).get('/api/career-goals');
		const invalidAuth = await asUser('get', '/api/career-goals', 'invalid-token');

		expect(missingAuth.status).toBe(401);
		expect(invalidAuth.status).toBe(401);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('creates private goals with server timestamps and persists them across app instances', async () => {
		const created = await createGoal('user-a-token', { targetDate: '2027-06-30' });
		const secondApp = createApp({ verifyIdToken, getFirestore });
		const ownerList = await request(secondApp)
			.get('/api/career-goals')
			.set('Authorization', 'Bearer user-a-token');
		const otherList = await request(secondApp)
			.get('/api/career-goals')
			.set('Authorization', 'Bearer user-b-token');

		expect(created.status).toBe(201);
		expect(created.body.goal).toMatchObject({
			id: 'goal-1',
			title: 'Become a product designer',
			description: 'Build a portfolio and learn from mentors.',
			targetDate: '2027-06-30',
			status: 'Not Started',
		});
		expect(created.body.goal.createdAt).toEqual(expect.any(String));
		expect(created.body.goal.updatedAt).toEqual(expect.any(String));
		expect(created.body.goal).not.toHaveProperty('uid');
		expect(created.body.goal).not.toHaveProperty('ownerId');
		expect(ownerList.body.goals).toEqual([created.body.goal]);
		expect(otherList.body.goals).toEqual([]);
	});

	test('creates goals without a target date', async () => {
		const response = await createGoal();

		expect(response.status).toBe(201);
		expect(response.body.goal.targetDate).toBeNull();
	});

	test.each([
		['whitespace-only title', { title: '   ' }],
		['whitespace-only description', { description: ' \n ' }],
		['non-string title', { title: 22 }],
		['oversized title', { title: 't'.repeat(121) }],
		['oversized description', { description: 'd'.repeat(2001) }],
		['invalid status', { status: 'Paused' }],
		['impossible target date', { targetDate: '2027-02-29' }],
		['malformed target date', { targetDate: '2027/06/30' }],
		['timestamp instead of date-only target', { targetDate: '2027-06-30T00:00:00Z' }],
		['unsupported target date type', { targetDate: 20270630 }],
		['spoofed ownership', { uid: 'user-b' }],
		['client timestamp', { createdAt: '2027-01-01T00:00:00.000Z' }],
	])('rejects %s input', async (_label, invalidField) => {
		const response = await createGoal('user-a-token', invalidField);

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('rejects a missing required field and unknown update fields', async () => {
		const missingDescription = await asUser('post', '/api/career-goals')
			.send({ title: 'Learn illustration' });
		const created = await createGoal();
		const unknownField = await asUser('patch', `/api/career-goals/${created.body.goal.id}`)
			.send({ status: 'Completed', updatedAt: 'spoofed' });

		expect(missingDescription.status).toBe(400);
		expect(unknownField.status).toBe(400);
	});

	test('updates goal status and editable fields for the owner', async () => {
		const created = await createGoal();
		const updated = await asUser('patch', `/api/career-goals/${created.body.goal.id}`)
			.send({
				status: 'In Progress',
				title: 'Create a design portfolio',
				targetDate: '2027-12-01',
			});
		const listed = await asUser('get', '/api/career-goals');

		expect(updated.status).toBe(200);
		expect(updated.body.goal).toMatchObject({
			id: created.body.goal.id,
			title: 'Create a design portfolio',
			status: 'In Progress',
			targetDate: '2027-12-01',
		});
		expect(updated.body.goal.updatedAt).toEqual(expect.any(String));
		const completed = await asUser('patch', `/api/career-goals/${created.body.goal.id}`)
			.send({ status: 'Completed' });
		const completedList = await asUser('get', '/api/career-goals');

		expect(listed.body.goals).toEqual([updated.body.goal]);
		expect(completed.body.goal.status).toBe('Completed');
		expect(completedList.body.goals[0].status).toBe('Completed');
	});

	test('prevents another account from updating or deleting a goal', async () => {
		const created = await createGoal();
		const goalId = created.body.goal.id;
		const forbiddenUpdate = await asUser('patch', `/api/career-goals/${goalId}`, 'user-b-token')
			.send({ status: 'Completed' });
		const forbiddenDelete = await asUser('delete', `/api/career-goals/${goalId}`, 'user-b-token');
		const ownerList = await asUser('get', '/api/career-goals');

		expect(forbiddenUpdate.status).toBe(404);
		expect(forbiddenDelete.status).toBe(404);
		expect(ownerList.body.goals).toEqual([created.body.goal]);
	});

	test('validates goal IDs and deletes only the owner goal', async () => {
		const created = await createGoal();
		const invalid = await asUser('delete', '/api/career-goals/invalid.id');
		const deleted = await asUser('delete', `/api/career-goals/${created.body.goal.id}`);
		const listed = await asUser('get', '/api/career-goals');

		expect(invalid.status).toBe(400);
		expect(deleted.status).toBe(204);
		expect(listed.body.goals).toEqual([]);
	});

	test.each(['list', 'create', 'update', 'delete'])(
		'returns a sanitized error when Firestore %s fails',
		async (operation) => {
			const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
			const existing = operation === 'list' || operation === 'create'
				? null
				: await createGoal();
			firestore.failNext(operation);
			const goalId = existing?.body.goal.id || 'goal-1';
			const response = operation === 'list'
				? await asUser('get', '/api/career-goals')
				: operation === 'create'
					? await createGoal()
					: operation === 'update'
						? await asUser('patch', `/api/career-goals/${goalId}`).send({ status: 'Completed' })
						: await asUser('delete', `/api/career-goals/${goalId}`);

			expect(response.status).toBe(503);
			expect(response.body).toEqual({ error: 'Career goals are temporarily unavailable.' });
			expect(JSON.stringify(response.body)).not.toContain('private');
			expect(errorLog).toHaveBeenCalledWith(
				'Career goal storage operation failed.',
				'permission-denied',
			);
		},
	);
});
