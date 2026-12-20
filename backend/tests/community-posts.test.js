const request = require('supertest');
const { createHash } = require('node:crypto');
const { createApp } = require('../server');

class MockTimestamp {
	constructor(value, nanoseconds) {
		this.milliseconds = nanoseconds === undefined
			? value
			: value * 1000 + nanoseconds / 1_000_000;
		this.seconds = Math.floor(this.milliseconds / 1000);
		this.nanoseconds = Math.round((this.milliseconds - this.seconds * 1000) * 1_000_000);
	}

	static now() {
		return new MockTimestamp(Date.now());
	}

	static fromMillis(milliseconds) {
		return new MockTimestamp(milliseconds);
	}

	toMillis() {
		return this.milliseconds;
	}

	toDate() {
		return new Date(this.milliseconds);
	}
}

function createFirestoreMock() {
	const documents = new Map();
	let nextId = 0;
	let pendingFailure;
	let transactionTail = Promise.resolve();
	let largestBatchSize = 0;
	let batchCommitCount = 0;
	let successfulBatchesBeforeFailure = null;

	function fail(operation) {
		if (pendingFailure === operation) {
			pendingFailure = undefined;
			throw Object.assign(new Error('sensitive database implementation detail'), {
				code: 'permission-denied',
			});
		}
	}

	function compare(left, right) {
		const leftValue = left instanceof MockTimestamp ? left.toMillis() : left;
		const rightValue = right instanceof MockTimestamp ? right.toMillis() : right;
		return leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0;
	}

	function applyFields(current, fields) {
		const updated = { ...current };
		for (const [key, value] of Object.entries(fields)) {
			updated[key] = value && typeof value === 'object' && '_increment' in value
				? (Number(updated[key]) || 0) + value._increment
				: value;
		}
		return updated;
	}

	function snapshot(reference) {
		const data = documents.get(reference.path);
		return {
			id: reference.id,
			ref: reference,
			exists: data !== undefined,
			size: data === undefined ? 0 : 1,
			data: () => (data === undefined ? undefined : { ...data }),
			get: (field) => data?.[field],
		};
	}

	class DocumentReference {
		constructor(path) {
			this.path = path;
			this.id = path.split('/').at(-1);
		}

		collection(name) {
			return new CollectionReference(`${this.path}/${name}`);
		}

		async get() {
			fail('get');
			return snapshot(this);
		}

		async create(data) {
			fail('create');
			if (documents.has(this.path)) {
				throw Object.assign(new Error('Already exists'), { code: 6 });
			}
			documents.set(this.path, { ...data });
		}
	}

	class Query {
		constructor(path, orders = [], cursorValues = null, maxResults = Infinity) {
			this.path = path;
			this.orders = orders;
			this.cursorValues = cursorValues;
			this.maxResults = maxResults;
		}

		orderBy(field, direction = 'asc') {
			return new Query(
				this.path,
				[...this.orders, { field: field === '__document_id__' ? '__name__' : field, direction }],
				this.cursorValues,
				this.maxResults,
			);
		}

		startAfter(...values) {
			return new Query(this.path, this.orders, values, this.maxResults);
		}

		limit(maxResults) {
			return new Query(this.path, this.orders, this.cursorValues, maxResults);
		}

		async get() {
			fail('query');
			const prefix = `${this.path}/`;
			let references = [...documents.keys()]
				.filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
				.map((path) => new DocumentReference(path));
			const valueFor = (reference, field) => (
				field === '__name__' ? reference.id : documents.get(reference.path)?.[field]
			);
			const compareRows = (reference, values) => {
				for (let index = 0; index < this.orders.length; index += 1) {
					const { field, direction } = this.orders[index];
					const result = compare(valueFor(reference, field), values[index]);
					if (result !== 0) return direction === 'desc' ? -result : result;
				}
				return 0;
			};

			references.sort((left, right) => {
				for (const { field, direction } of this.orders) {
					const result = compare(valueFor(left, field), valueFor(right, field));
					if (result !== 0) return direction === 'desc' ? -result : result;
				}
				return 0;
			});
			if (this.cursorValues) {
				references = references.filter((reference) => (
					compareRows(reference, this.cursorValues) > 0
				));
			}
			references = references.slice(0, this.maxResults);
			const docs = references.map(snapshot);
			return { docs, size: docs.length, empty: docs.length === 0 };
		}
	}

	class CollectionReference extends Query {
		doc(id) {
			return new DocumentReference(`${this.path}/${id || `post-${++nextId}`}`);
		}
	}

	const firestore = {
		collection(name) {
			return new CollectionReference(name);
		},
		batch() {
			const references = [];
			return {
				delete(reference) {
					references.push(reference);
				},
				async commit() {
					if (successfulBatchesBeforeFailure === 0) {
						successfulBatchesBeforeFailure = null;
						throw Object.assign(new Error('sensitive database implementation detail'), {
							code: 'permission-denied',
						});
					}
					if (successfulBatchesBeforeFailure !== null) {
						successfulBatchesBeforeFailure -= 1;
					}
					fail('batch');
					largestBatchSize = Math.max(largestBatchSize, references.length);
					batchCommitCount += 1;
					for (const reference of references) documents.delete(reference.path);
				},
			};
		},
		async runTransaction(callback) {
			let release;
			const previous = transactionTail;
			transactionTail = new Promise((resolve) => {
				release = resolve;
			});
			await previous;
			try {
				fail('transaction');
				const writes = [];
				const transaction = {
					get: (reference) => reference.get(),
					create: (reference, data) => {
						writes.push({ operation: 'create', reference, data });
					},
					update: (reference, fields) => {
						writes.push({ operation: 'update', reference, fields });
					},
					delete: (reference) => {
						writes.push({ operation: 'delete', reference });
					},
				};
				const result = await callback(transaction);
				for (const write of writes) {
					if (write.operation === 'create') {
						if (documents.has(write.reference.path)) {
							throw Object.assign(new Error('Already exists'), { code: 6 });
						}
						documents.set(write.reference.path, { ...write.data });
					} else if (write.operation === 'update') {
						const current = documents.get(write.reference.path);
						if (!current) throw Object.assign(new Error('Not found'), { code: 5 });
						documents.set(write.reference.path, applyFields(current, write.fields));
					} else {
						documents.delete(write.reference.path);
					}
				}
				return result;
			} finally {
				release();
			}
		},
	};

	return {
		firestore,
		failNext(operation) {
			pendingFailure = operation;
		},
		failBatchAfterSuccessfulCommits(count) {
			successfulBatchesBeforeFailure = count;
		},
		seedPost(id, data) {
			documents.set(`communityPosts/${id}`, { ...data });
		},
		seedComment(postId, id, data) {
			documents.set(`communityPosts/${postId}/comments/${id}`, { ...data });
		},
		countComments(postId) {
			const prefix = `communityPosts/${postId}/comments/`;
			return [...documents.keys()].filter((path) => path.startsWith(prefix)).length;
		},
		getPostData(postId) {
			const data = documents.get(`communityPosts/${postId}`);
			return data === undefined ? undefined : { ...data };
		},
		hasRetryMarker(uid, postId) {
			const ownerKey = createHash('sha256').update(uid, 'utf8').digest('hex');
			return documents.has(`communityDeletionRetries/${ownerKey}/posts/${postId}`);
		},
		batchStats() {
			return { largestBatchSize, batchCommitCount };
		},
	};
}

describe('community API', () => {
	let firestore;
	let getFirestore;
	let verifyIdToken;
	let app;

	beforeEach(() => {
		firestore = createFirestoreMock();
		getFirestore = jest.fn(async () => firestore.firestore);
		verifyIdToken = jest.fn(async (token) => {
			if (token === 'invalid-token') {
				throw Object.assign(new Error('Invalid token'), { code: 'auth/invalid-id-token' });
			}
			if (token === 'user-b-token') return { uid: 'user-b', name: 'Student B' };
			if (token === 'no-name-token') return { uid: 'user-no-name' };
			return { uid: 'user-a', name: 'Student A' };
		});
		app = createApp({
			verifyIdToken,
			getFirestore,
			communityFirestoreApi: {
				FieldPath: { documentId: () => '__document_id__' },
				FieldValue: { increment: (amount) => ({ _increment: amount }) },
				Timestamp: MockTimestamp,
			},
		});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	function asUser(method, path, token = 'user-a-token') {
		return request(app)[method](path).set('Authorization', `Bearer ${token}`);
	}

	async function createPost(overrides = {}, token = 'user-a-token') {
		return asUser('post', '/api/community/posts', token).send({
			text: 'A thoughtful community post',
			category: 'College Life',
			...overrides,
		});
	}

	function timestampCursor(seconds, nanoseconds = 0, id = 'cursor-id') {
		return Buffer.from(JSON.stringify({ seconds, nanoseconds, id })).toString('base64url');
	}

	test('requires a valid Firebase token before accessing Firestore', async () => {
		const missing = await request(app).get('/api/community/posts');
		const invalid = await asUser('get', '/api/community/posts', 'invalid-token');

		expect(missing.status).toBe(401);
		expect(invalid.status).toBe(401);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('creates shared posts with verified author identity and server timestamps', async () => {
		const created = await createPost();
		const secondUser = await asUser('get', '/api/community/posts', 'user-b-token');

		expect(created.status).toBe(201);
		expect(created.body.post).toMatchObject({
			authorName: 'Student A',
			text: 'A thoughtful community post',
			category: 'College Life',
			commentCount: 0,
			isOwner: true,
		});
		expect(created.body.post.createdAt).toEqual(expect.any(String));
		expect(created.body.post).not.toHaveProperty('authorUid');
		expect(JSON.stringify(created.body)).not.toContain('email');
		expect(JSON.stringify(created.body)).not.toContain('token');
		expect(secondUser.status).toBe(200);
		expect(secondUser.body.posts).toHaveLength(1);
		expect(secondUser.body.posts[0]).toMatchObject({
			authorName: 'Student A',
			isOwner: false,
		});
	});

	test('uses a safe display-name fallback when the verified token has no name', async () => {
		const response = await createPost({}, 'no-name-token');

		expect(response.status).toBe(201);
		expect(response.body.post.authorName).toBe('NextChapter member');
	});

	test('rejects spoofed authorship and unexpected post fields', async () => {
		const response = await createPost({
			authorUid: 'user-b',
			authorName: 'Impersonated student',
		});

		expect(response.status).toBe(400);
		expect(response.body).toEqual({
			error: 'Post text must be 5 to 1200 characters and use a supported category.',
		});
	});

	test.each([
		['empty', ''],
		['whitespace-only', ' \n\t '],
		['oversized', 'x'.repeat(1201)],
		['too short after trimming', '  abc  '],
	])('rejects %s post content', async (_label, text) => {
		const response = await createPost({ text });

		expect(response.status).toBe(400);
	});

	test('rejects unsupported post categories', async () => {
		const response = await createPost({ category: 'Private Career Data' });

		expect(response.status).toBe(400);
	});

	test('returns paginated shared posts and validates limits and cursors', async () => {
		await createPost({ text: 'First post by student A' });
		await createPost({ text: 'Second post by student A' });
		await createPost({ text: 'Third post by student A' });

		const firstPage = await asUser('get', '/api/community/posts?limit=2');
		const secondPage = await asUser('get', `/api/community/posts?limit=2&cursor=${firstPage.body.nextCursor}`);
		const invalidLimit = await asUser('get', '/api/community/posts?limit=51');
		const invalidCursor = await asUser('get', '/api/community/posts?cursor=not-a-cursor');

		expect(firstPage.status).toBe(200);
		expect(firstPage.body.posts).toHaveLength(2);
		expect(firstPage.body.hasMore).toBe(true);
		expect(secondPage.body.posts).toHaveLength(1);
		expect(secondPage.body.hasMore).toBe(false);
		expect(invalidLimit.status).toBe(400);
		expect(invalidCursor.status).toBe(400);
	});

	test.each([
		['seconds below the Firestore range', -62135596801, 0],
		['seconds above the Firestore range', 253402300800, 0],
		['negative nanoseconds', 0, -1],
		['nanoseconds above the Firestore range', 0, 1_000_000_000],
	])('returns HTTP 400 for cursors with %s', async (_label, seconds, nanoseconds) => {
		const response = await asUser(
			'get',
			`/api/community/posts?cursor=${timestampCursor(seconds, nanoseconds)}`,
		);

		expect(response.status).toBe(400);
		expect(getFirestore).not.toHaveBeenCalled();
	});

	test('returns only the authenticated owner’s retryable tombstones', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		await asUser('post', `/api/community/posts/${postId}/comments`).send({ text: 'A comment.' });
		firestore.failNext('batch');

		const failedDelete = await asUser('delete', `/api/community/posts/${postId}`);
		const ownerRetries = await asUser('get', '/api/community/deletion-retries');
		const otherUserRetries = await asUser('get', '/api/community/deletion-retries', 'user-b-token');
		const invalidCursor = await asUser('get', '/api/community/deletion-retries?cursor=not-a-cursor');
		const retry = await asUser('delete', `/api/community/posts/${postId}`);
		const retriesAfterCleanup = await asUser('get', '/api/community/deletion-retries');

		expect(failedDelete.status).toBe(503);
		expect(ownerRetries.body.deletions).toEqual([{ id: postId }]);
		expect(otherUserRetries.body.deletions).toEqual([]);
		expect(invalidCursor.status).toBe(400);
		expect(retry.status).toBe(204);
		expect(retriesAfterCleanup.body.deletions).toEqual([]);
	});

	test('paginates comments using bounded pages', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		for (const text of ['First comment.', 'Second comment.', 'Third comment.']) {
			await asUser('post', `/api/community/posts/${postId}/comments`).send({ text });
		}

		const firstPage = await asUser('get', `/api/community/posts/${postId}/comments?limit=2`);
		const secondPage = await asUser(
			'get',
			`/api/community/posts/${postId}/comments?limit=2&cursor=${firstPage.body.nextCursor}`,
		);

		expect(firstPage.body.comments).toHaveLength(2);
		expect(firstPage.body.hasMore).toBe(true);
		expect(secondPage.body.comments).toHaveLength(1);
		expect(secondPage.body.hasMore).toBe(false);
	});

	test('continues pagination across tombstones within the bounded scan budget', async () => {
		const timestamp = new MockTimestamp(Date.now());
		firestore.seedPost('tombstone-a', {
			authorUid: 'user-a',
			authorName: 'Student A',
			text: 'Deleting',
			category: 'Advice',
			createdAt: timestamp,
			commentCount: 0,
			state: 'deleting',
		});
		firestore.seedPost('active-a', {
			authorUid: 'user-a',
			authorName: 'Student A',
			text: 'Active post one',
			category: 'Advice',
			createdAt: new MockTimestamp(timestamp.toMillis() - 1),
			commentCount: 0,
			state: 'active',
		});
		firestore.seedPost('active-b', {
			authorUid: 'user-b',
			authorName: 'Student B',
			text: 'Active post two',
			category: 'Advice',
			createdAt: new MockTimestamp(timestamp.toMillis() - 2),
			commentCount: 0,
			state: 'active',
		});

		const first = await asUser('get', '/api/community/posts?limit=1');
		const second = await asUser('get', `/api/community/posts?limit=1&cursor=${first.body.nextCursor}`);

		expect(first.body.posts.map((post) => post.id)).toEqual(['active-a']);
		expect(first.body.hasMore).toBe(true);
		expect(second.body.posts.map((post) => post.id)).toEqual(['active-b']);
		expect(second.body.hasMore).toBe(false);
	});

	test('preserves timestamp precision across post-page cursors', async () => {
		const base = {
			authorUid: 'user-a',
			authorName: 'Student A',
			category: 'Advice',
			commentCount: 0,
			state: 'active',
		};
		firestore.seedPost('earlier-nanos', {
			...base,
			text: 'The earlier timestamp.',
			createdAt: new MockTimestamp(1_700_000_000, 123_456_000),
		});
		firestore.seedPost('later-nanos', {
			...base,
			text: 'The later timestamp.',
			createdAt: new MockTimestamp(1_700_000_000, 123_789_000),
		});

		const first = await asUser('get', '/api/community/posts?limit=1');
		const second = await asUser('get', `/api/community/posts?limit=1&cursor=${first.body.nextCursor}`);

		expect(first.body.posts.map((post) => post.id)).toEqual(['later-nanos']);
		expect(second.body.posts.map((post) => post.id)).toEqual(['earlier-nanos']);
	});

	test('creates and retrieves shared comments with verified authorship', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		const comment = await asUser('post', `/api/community/posts/${postId}/comments`, 'user-b-token')
			.send({ text: 'Helpful advice, thank you.' });
		const comments = await asUser('get', `/api/community/posts/${postId}/comments`);
		const updatedPosts = await asUser('get', '/api/community/posts');

		expect(comment.status).toBe(201);
		expect(comment.body.comment).toMatchObject({
			authorName: 'Student B',
			text: 'Helpful advice, thank you.',
		});
		expect(comments.status).toBe(200);
		expect(comments.body.comments).toHaveLength(1);
		expect(comments.body.commentCount).toBe(1);
		expect(updatedPosts.body.posts[0].commentCount).toBe(1);
	});

	test.each([
		['empty', ''],
		['whitespace-only', ' \n\t '],
		['oversized', 'x'.repeat(401)],
	])('rejects %s comments', async (_label, text) => {
		const post = await createPost();
		const response = await asUser('post', `/api/community/posts/${post.body.post.id}/comments`)
			.send({ text });

		expect(response.status).toBe(400);
	});

	test('rejects comment access and creation for missing or invalid post identifiers', async () => {
		const missing = await asUser('get', '/api/community/posts/missing/comments');
		const invalid = await asUser('post', '/api/community/posts/bad.id/comments')
			.send({ text: 'Hello there.' });

		expect(missing.status).toBe(404);
		expect(invalid.status).toBe(400);
	});

	test('denies non-owner deletion and removes the owner post and comments', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		await asUser('post', `/api/community/posts/${postId}/comments`).send({ text: 'A comment.' });

		const forbidden = await asUser('delete', `/api/community/posts/${postId}`, 'user-b-token');
		const deleted = await asUser('delete', `/api/community/posts/${postId}`);
		const feed = await asUser('get', '/api/community/posts');
		const comments = await asUser('get', `/api/community/posts/${postId}/comments`);

		expect(forbidden.status).toBe(403);
		expect(deleted.status).toBe(204);
		expect(feed.body.posts).toHaveLength(0);
		expect(comments.status).toBe(404);
		expect(firestore.countComments(postId)).toBe(0);
	});

	test('keeps failed cleanup hidden and lets the owner retry deletion', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		await asUser('post', `/api/community/posts/${postId}/comments`).send({ text: 'A comment.' });
		firestore.failNext('batch');

		const failedDelete = await asUser('delete', `/api/community/posts/${postId}`);
		const hiddenFeed = await asUser('get', '/api/community/posts');
		const hiddenComments = await asUser('get', `/api/community/posts/${postId}/comments`);
		const retry = await asUser('delete', `/api/community/posts/${postId}`);

		expect(failedDelete.status).toBe(503);
		expect(hiddenFeed.body.posts).toHaveLength(0);
		expect(hiddenComments.status).toBe(404);
		expect(retry.status).toBe(204);
		expect(firestore.countComments(postId)).toBe(0);
	});

	test('recovers owner-only after cleanup fails on a later batch', async () => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		const post = await createPost();
		const postId = post.body.post.id;
		for (let index = 0; index < 401; index += 1) {
			firestore.seedComment(postId, `comment-${index}`, {
				authorUid: 'user-b',
				authorName: 'Student B',
				text: 'A comment.',
				createdAt: new MockTimestamp(index),
			});
		}
		firestore.failBatchAfterSuccessfulCommits(1);

		const failedDelete = await asUser('delete', `/api/community/posts/${postId}`);
		const tombstone = firestore.getPostData(postId);
		const ownerRetries = await asUser('get', '/api/community/deletion-retries');
		const otherRetries = await asUser('get', '/api/community/deletion-retries', 'user-b-token');
		const ownerFeed = await asUser('get', '/api/community/posts');
		const otherFeed = await asUser('get', '/api/community/posts', 'user-b-token');
		const ownerComments = await asUser('get', `/api/community/posts/${postId}/comments`);
		const otherComments = await asUser(
			'get',
			`/api/community/posts/${postId}/comments`,
			'user-b-token',
		);

		expect(failedDelete.status).toBe(503);
		expect(tombstone).toMatchObject({ authorUid: 'user-a', state: 'deleting' });
		expect(firestore.countComments(postId)).toBe(1);
		expect(firestore.hasRetryMarker('user-a', postId)).toBe(true);
		expect(firestore.batchStats().batchCommitCount).toBe(1);
		expect(ownerRetries.body.deletions).toEqual([{ id: postId }]);
		expect(otherRetries.body.deletions).toEqual([]);
		expect(ownerFeed.body.posts).toHaveLength(0);
		expect(otherFeed.body.posts).toHaveLength(0);
		expect(ownerComments.status).toBe(404);
		expect(otherComments.status).toBe(404);

		const retry = await asUser('delete', `/api/community/posts/${postId}`);
		const retriesAfterCleanup = await asUser('get', '/api/community/deletion-retries');

		expect(retry.status).toBe(204);
		expect(firestore.countComments(postId)).toBe(0);
		expect(firestore.getPostData(postId)).toBeUndefined();
		expect(firestore.hasRetryMarker('user-a', postId)).toBe(false);
		expect(retriesAfterCleanup.body.deletions).toEqual([]);
		expect(errorLog).toHaveBeenCalledTimes(1);
	});

	test('cleans comments in bounded batches', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		for (let index = 0; index < 401; index += 1) {
			firestore.seedComment(postId, `comment-${index}`, {
				authorUid: 'user-b',
				authorName: 'Student B',
				text: 'A comment.',
				createdAt: new MockTimestamp(index),
			});
		}

		const deleted = await asUser('delete', `/api/community/posts/${postId}`);

		expect(deleted.status).toBe(204);
		expect(firestore.countComments(postId)).toBe(0);
		expect(firestore.batchStats()).toEqual({ largestBatchSize: 400, batchCommitCount: 2 });
	});

	test('serializes concurrent comment creation and deletion without restoring deleted content', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		const [comment, deletion] = await Promise.all([
			asUser('post', `/api/community/posts/${postId}/comments`).send({ text: 'Racing comment.' }),
			asUser('delete', `/api/community/posts/${postId}`),
		]);

		const feed = await asUser('get', '/api/community/posts');
		const comments = await asUser('get', `/api/community/posts/${postId}/comments`);
		expect([201, 404]).toContain(comment.status);
		expect(deletion.status).toBe(204);
		expect(feed.body.posts).toHaveLength(0);
		expect(comments.status).toBe(404);
		expect(firestore.countComments(postId)).toBe(0);
	});

	test('allows concurrent owner deletion retries but never lets another user delete', async () => {
		const post = await createPost();
		const postId = post.body.post.id;
		const [ownerDelete, secondOwnerDelete, otherUserDelete] = await Promise.all([
			asUser('delete', `/api/community/posts/${postId}`),
			asUser('delete', `/api/community/posts/${postId}`),
			asUser('delete', `/api/community/posts/${postId}`, 'user-b-token'),
		]);

		expect([204, 404]).toContain(ownerDelete.status);
		expect([204, 404]).toContain(secondOwnerDelete.status);
		expect([403, 404]).toContain(otherUserDelete.status);
	});

	test('returns generic errors when Firestore operations fail', async () => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		firestore.failNext('query');

		const response = await asUser('get', '/api/community/posts');

		expect(response.status).toBe(503);
		expect(response.body).toEqual({
			error: 'Community service is temporarily unavailable.',
		});
		expect(JSON.stringify(response.body)).not.toContain('sensitive');
		expect(errorLog).toHaveBeenCalledWith(
			'Community storage operation failed.',
			'permission-denied',
		);
	});

	test('returns sanitized 503 responses for provider initialization and write failures', async () => {
		const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
		getFirestore.mockRejectedValueOnce(Object.assign(
			new Error('private credential and project details'),
			{ code: 'UNAVAILABLE' },
		));

		const initializationFailure = await asUser('get', '/api/community/posts');
		firestore.failNext('create');
		const writeFailure = await createPost();
		const health = await request(app).get('/api/health');

		for (const response of [initializationFailure, writeFailure]) {
			expect(response.status).toBe(503);
			expect(response.body).toEqual({
				error: 'Community service is temporarily unavailable.',
			});
			expect(JSON.stringify(response.body)).not.toContain('private');
			expect(JSON.stringify(response.body)).not.toContain('credential');
		}
		expect(health.status).toBe(200);
		expect(health.body).toEqual({ status: 'healthy', application: 'NextChapter' });
		expect(errorLog).toHaveBeenCalledTimes(2);
	});

	test('persists shared posts across app instances using the same backing store', async () => {
		const created = await createPost();
		const restartedApp = createApp({
			verifyIdToken,
			getFirestore,
			communityFirestoreApi: {
				FieldPath: { documentId: () => '__document_id__' },
				FieldValue: { increment: (amount) => ({ _increment: amount }) },
				Timestamp: MockTimestamp,
			},
		});
		const response = await request(restartedApp)
			.get('/api/community/posts')
			.set('Authorization', 'Bearer user-b-token');

		expect(created.status).toBe(201);
		expect(response.status).toBe(200);
		expect(response.body.posts).toHaveLength(1);
		expect(response.body.posts[0].id).toBe(created.body.post.id);
	});
});
