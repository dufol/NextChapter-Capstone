const request = require('supertest');
const { createApp } = require('../server');

function createFirestoreMock() {
	const collections = new Map();
	let nextId = 0;
	let failingOperation;
	const clone = (value) => structuredClone(value);

	function recordsFor(uid, collectionName) {
		const key = `${uid}/${collectionName}`;
		if (!collections.has(key)) collections.set(key, new Map());
		return collections.get(key);
	}

	function failIfRequested(operation) {
		if (failingOperation === operation) {
			failingOperation = undefined;
			throw Object.assign(new Error('private storage detail'), { code: 'permission-denied' });
		}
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
							if (!['resumes', 'skills'].includes(subcollectionName)) {
								throw new Error('Unexpected user subcollection');
							}
							const records = recordsFor(uid, subcollectionName);
							return {
								doc(recordId) {
									const id = recordId || `${subcollectionName}-${++nextId}`;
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

describe('private resume and skills APIs', () => {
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

	async function createResume(token = 'user-a-token', overrides = {}) {
		return asUser('post', '/api/resumes', token).send({
			name: '  Product Designer Resume  ',
			version: '  v2  ',
			updatedDate: '2026-10-15',
			...overrides,
		});
	}

	async function createSkill(token = 'user-a-token', overrides = {}) {
		return asUser('post', '/api/skills', token).send({
			name: '  Product thinking  ',
			category: 'Professional',
			proficiency: 'Intermediate',
			improvementPriority: true,
			...overrides,
		});
	}

	test('requires verified authentication for resume and skill endpoints', async () => {
		const resume = await request(app).get('/api/resumes');
		const skill = await asUser('get', '/api/skills', 'invalid-token');

		expect(resume.status).toBe(401);
		expect(skill.status).toBe(401);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('creates and lists private resume metadata across app instances', async () => {
		const created = await createResume();
		const secondApp = createApp({ verifyIdToken, getFirestore });
		const ownerList = await request(secondApp)
			.get('/api/resumes')
			.set('Authorization', 'Bearer user-a-token');
		const otherList = await request(secondApp)
			.get('/api/resumes')
			.set('Authorization', 'Bearer user-b-token');

		expect(created.status).toBe(201);
		expect(created.body.record).toMatchObject({
			id: 'resumes-1',
			name: 'Product Designer Resume',
			version: 'v2',
			updatedDate: '2026-10-15',
		});
		expect(created.body.record.createdAt).toEqual(expect.any(String));
		expect(created.body.record.updatedAt).toEqual(expect.any(String));
		expect(created.body.record).not.toHaveProperty('uid');
		expect(created.body.record).not.toHaveProperty('ownerId');
		expect(ownerList.body.resumes).toEqual([created.body.record]);
		expect(otherList.body.resumes).toEqual([]);
	});

	test.each([
		['blank name', { name: '  ' }],
		['blank version', { version: '\n ' }],
		['missing version', { version: undefined }],
		['oversized name', { name: 'r'.repeat(121) }],
		['oversized version', { version: 'v'.repeat(41) }],
		['invalid calendar date', { updatedDate: '2026-02-30' }],
		['malformed date', { updatedDate: '2026/10/15' }],
		['timestamp instead of date-only value', { updatedDate: '2026-10-15T00:00:00Z' }],
		['spoofed owner', { ownerId: 'user-b' }],
		['spoofed UID', { uid: 'user-b' }],
		['client-created timestamp', { createdAt: '2026-10-15T00:00:00Z' }],
		['client-updated timestamp', { updatedAt: '2026-10-15T00:00:00Z' }],
	])('rejects resume %s', async (_label, invalidField) => {
		const response = await createResume('user-a-token', invalidField);

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('updates and deletes resume metadata for its owner', async () => {
		const created = await createResume();
		const updated = await asUser('patch', `/api/resumes/${created.body.record.id}`)
			.send({ name: 'Design Resume', version: 'v3', updatedDate: '2026-12-01' });
		const afterUpdate = await asUser('get', '/api/resumes');
		const deleted = await asUser('delete', `/api/resumes/${created.body.record.id}`);
		const afterDelete = await asUser('get', '/api/resumes');

		expect(updated.status).toBe(200);
		expect(updated.body.record).toMatchObject({
			id: created.body.record.id,
			name: 'Design Resume',
			version: 'v3',
			updatedDate: '2026-12-01',
		});
		expect(afterUpdate.body.resumes).toEqual([updated.body.record]);
		expect(deleted.status).toBe(204);
		expect(afterDelete.body.resumes).toEqual([]);
	});

	test('creates, lists, and updates skill records with their full metadata', async () => {
		const created = await createSkill();
		const listed = await asUser('get', '/api/skills');
		const updated = await asUser('patch', `/api/skills/${created.body.record.id}`)
			.send({
				category: 'Technical',
				proficiency: 'Advanced',
				improvementPriority: false,
			});
		const secondApp = createApp({ verifyIdToken, getFirestore });
		const ownerList = await request(secondApp)
			.get('/api/skills')
			.set('Authorization', 'Bearer user-a-token');
		const otherList = await request(secondApp)
			.get('/api/skills')
			.set('Authorization', 'Bearer user-b-token');
		const deleted = await asUser('delete', `/api/skills/${created.body.record.id}`);
		const afterDelete = await asUser('get', '/api/skills');

		expect(created.status).toBe(201);
		expect(created.body.record).toMatchObject({
			name: 'Product thinking',
			category: 'Professional',
			proficiency: 'Intermediate',
			improvementPriority: true,
		});
		expect(created.body.record.createdAt).toEqual(expect.any(String));
		expect(listed.body.skills).toEqual([created.body.record]);
		expect(updated.status).toBe(200);
		expect(updated.body.record).toMatchObject({
			id: created.body.record.id,
			category: 'Technical',
			proficiency: 'Advanced',
			improvementPriority: false,
		});
		expect(ownerList.body.skills).toEqual([updated.body.record]);
		expect(otherList.body.skills).toEqual([]);
		expect(deleted.status).toBe(204);
		expect(afterDelete.body.skills).toEqual([]);
	});

	test.each([
		['blank name', { name: '  ' }],
		['oversized name', { name: 's'.repeat(101) }],
		['invalid category', { category: 'Personal' }],
		['invalid proficiency', { proficiency: 'Expert' }],
		['non-boolean priority', { improvementPriority: 'true' }],
		['missing priority', { improvementPriority: undefined }],
		['spoofed owner', { ownerId: 'user-b' }],
		['spoofed UID', { uid: 'user-b' }],
		['client-created timestamp', { createdAt: '2026-10-15T00:00:00Z' }],
		['client-updated timestamp', { updatedAt: '2026-10-15T00:00:00Z' }],
	])('rejects skill %s', async (_label, invalidField) => {
		const response = await createSkill('user-a-token', invalidField);

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test.each([
		['Beginner', 'Professional'],
		['Intermediate', 'Technical'],
		['Advanced', 'Professional'],
	])('accepts the %s proficiency level and %s category', async (proficiency, category) => {
		const response = await createSkill('user-a-token', { proficiency, category });

		expect(response.status).toBe(201);
		expect(response.body.record).toMatchObject({ proficiency, category });
	});

	test('prevents another account from updating or deleting private records', async () => {
		const resume = await createResume();
		const skill = await createSkill();
		const resumeUpdate = await asUser('patch', `/api/resumes/${resume.body.record.id}`, 'user-b-token')
			.send({ version: 'stolen' });
		const skillDelete = await asUser('delete', `/api/skills/${skill.body.record.id}`, 'user-b-token');
		const ownerResumes = await asUser('get', '/api/resumes');
		const ownerSkills = await asUser('get', '/api/skills');

		expect(resumeUpdate.status).toBe(404);
		expect(skillDelete.status).toBe(404);
		expect(ownerResumes.body.resumes).toEqual([resume.body.record]);
		expect(ownerSkills.body.skills).toEqual([skill.body.record]);
	});

	test('validates resume and skill record identifiers', async () => {
		const invalidResume = await asUser('patch', '/api/resumes/not.valid').send({ version: 'v3' });
		const invalidSkill = await asUser('delete', '/api/skills/not.valid');

		expect(invalidResume.status).toBe(400);
		expect(invalidSkill.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test.each([
		['resume list', 'list', 'get', '/api/resumes', null],
		['resume create', 'create', 'post', '/api/resumes', {
			name: 'Resume',
			version: 'v1',
			updatedDate: '2026-10-15',
		}],
		['skill update', 'update', 'patch', '/api/skills/skills-1', { proficiency: 'Advanced' }],
		['skill delete', 'delete', 'delete', '/api/skills/skills-1', null],
	])('returns sanitized errors when %s storage fails', async (_label, failure, method, path, body) => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		if (failure === 'update' || failure === 'delete') {
			await createSkill();
		}
		firestore.failNext(failure);
		let operation = asUser(method, path);
		if (body) operation = operation.send(body);
		const response = await operation;

		expect(response.status).toBe(503);
		expect(JSON.stringify(response.body)).not.toContain('private storage detail');
		expect(errorLog).toHaveBeenCalledWith(
			expect.stringMatching(/^(Resumes|Skills) storage operation failed\.$/),
			'permission-denied',
		);
	});
});
