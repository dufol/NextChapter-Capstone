const { createHash } = require('node:crypto');
const {
	FieldPath,
	FieldValue,
	Timestamp,
} = require('firebase-admin/firestore');

const collectionName = 'communityPosts';
const deletionRetryCollectionName = 'communityDeletionRetries';
const maxPageSize = 50;
const maxScanPerPage = 200;
const commentDeleteBatchSize = 400;
const minTimestampSeconds = -62135596800;
const maxTimestampSeconds = 253402300799;
const maxTimestampNanoseconds = 999999999;
const documentIdPattern = /^[A-Za-z0-9_-]{1,128}$/;

class CommunityNotFoundError extends Error {}
class CommunityForbiddenError extends Error {}
class CommunityCursorError extends Error {}

function timestampToIso(value) {
	if (value && typeof value.toDate === 'function') {
		return value.toDate().toISOString();
	}
	if (value instanceof Date && !Number.isNaN(value.getTime())) {
		return value.toISOString();
	}
	return null;
}

function timestampCursorParts(value) {
	if (Number.isSafeInteger(value?.seconds)
		&& value.seconds >= minTimestampSeconds
		&& value.seconds <= maxTimestampSeconds
		&& Number.isSafeInteger(value?.nanoseconds)
		&& value.nanoseconds >= 0
		&& value.nanoseconds <= maxTimestampNanoseconds) {
		return { seconds: value.seconds, nanoseconds: value.nanoseconds };
	}
	if (value && typeof value.toMillis === 'function') {
		const milliseconds = value.toMillis();
		if (Number.isSafeInteger(milliseconds) && milliseconds >= 0) {
			const seconds = Math.floor(milliseconds / 1000);
			const nanoseconds = (milliseconds - seconds * 1000) * 1_000_000;
			if (seconds <= maxTimestampSeconds && nanoseconds <= maxTimestampNanoseconds) {
				return { seconds, nanoseconds };
			}
		}
	}
	throw new Error('Community document is missing its creation timestamp.');
}

function encodeCursor(document) {
	return Buffer.from(JSON.stringify({
		...timestampCursorParts(document.get('createdAt')),
		id: document.id,
	})).toString('base64url');
}

function decodeCursor(value) {
	if (typeof value !== 'string'
		|| value.length > 512
		|| !/^[A-Za-z0-9_-]+$/.test(value)) {
		throw new CommunityCursorError('Invalid community pagination cursor.');
	}

	try {
		const decoded = Buffer.from(value, 'base64url').toString('utf8');
		if (Buffer.from(decoded).toString('base64url') !== value) {
			throw new Error('Non-canonical cursor.');
		}
		const cursor = JSON.parse(decoded);
		if (!cursor
			|| typeof cursor !== 'object'
			|| Array.isArray(cursor)
			|| Object.keys(cursor).length !== 3
			|| !Number.isSafeInteger(cursor.seconds)
			|| cursor.seconds < minTimestampSeconds
			|| cursor.seconds > maxTimestampSeconds
			|| !Number.isSafeInteger(cursor.nanoseconds)
			|| cursor.nanoseconds < 0
			|| cursor.nanoseconds > maxTimestampNanoseconds
			|| typeof cursor.id !== 'string'
			|| !documentIdPattern.test(cursor.id)) {
			throw new Error('Invalid cursor fields.');
		}
		return cursor;
	} catch {
		throw new CommunityCursorError('Invalid community pagination cursor.');
	}
}

function parsePageOptions(query = {}, defaultLimit = 20) {
	let limit = defaultLimit;
	if (Object.hasOwn(query, 'limit')) {
		if (typeof query.limit !== 'string' || !/^[1-9]\d{0,2}$/.test(query.limit)) {
			throw new CommunityCursorError('Invalid community page size.');
		}
		limit = Number(query.limit);
	}
	if (limit < 1 || limit > maxPageSize) {
		throw new CommunityCursorError('Invalid community page size.');
	}

	const cursor = Object.hasOwn(query, 'cursor')
		? decodeCursor(query.cursor)
		: null;
	return { limit, cursor };
}

function parseDeletionPageOptions(query = {}) {
	let limit = 20;
	if (Object.hasOwn(query, 'limit')) {
		if (typeof query.limit !== 'string' || !/^[1-9]\d{0,2}$/.test(query.limit)) {
			throw new CommunityCursorError('Invalid community page size.');
		}
		limit = Number(query.limit);
	}
	if (limit < 1 || limit > maxPageSize) {
		throw new CommunityCursorError('Invalid community page size.');
	}

	let cursor = null;
	if (Object.hasOwn(query, 'cursor')) {
		try {
			const value = query.cursor;
			if (typeof value !== 'string'
				|| value.length > 256
				|| !/^[A-Za-z0-9_-]+$/.test(value)) {
				throw new Error('Invalid cursor.');
			}
			const decoded = Buffer.from(value, 'base64url').toString('utf8');
			if (Buffer.from(decoded).toString('base64url') !== value
				|| !documentIdPattern.test(decoded)) {
				throw new Error('Invalid cursor.');
			}
			cursor = decoded;
		} catch {
			throw new CommunityCursorError('Invalid community pagination cursor.');
		}
	}
	return { limit, cursor };
}

function publicPost(document, uid) {
	const data = document.data();
	return {
		id: document.id,
		authorName: data.authorName,
		text: data.text,
		category: data.category,
		createdAt: timestampToIso(data.createdAt),
		commentCount: Number.isSafeInteger(data.commentCount) ? data.commentCount : 0,
		isOwner: data.authorUid === uid,
	};
}

function publicComment(document) {
	const data = document.data();
	return {
		id: document.id,
		authorName: data.authorName,
		text: data.text,
		createdAt: timestampToIso(data.createdAt),
	};
}

function createCommunityStore(getFirestore, firestoreApi = {}) {
	const FieldPathImpl = firestoreApi.FieldPath || FieldPath;
	const FieldValueImpl = firestoreApi.FieldValue || FieldValue;
	const TimestampImpl = firestoreApi.Timestamp || Timestamp;

	function postReference(firestore, postId) {
		return firestore.collection(collectionName).doc(postId);
	}

	function deletionRetryReference(firestore, uid, postId) {
		const ownerKey = createHash('sha256').update(uid, 'utf8').digest('hex');
		return firestore.collection(deletionRetryCollectionName)
			.doc(ownerKey)
			.collection('posts')
			.doc(postId);
	}

	async function listPosts(uid, { limit, cursor }) {
		const firestore = await getFirestore();
		const postsCollection = firestore.collection(collectionName);
		const posts = [];
		let position = cursor;
		let lastScannedCursor = null;
		let scanned = 0;
		let exhausted = false;

		while (scanned < maxScanPerPage) {
			const queryLimit = Math.min(50, maxScanPerPage - scanned);
			let query = postsCollection
				.orderBy('createdAt', 'desc')
				.orderBy(FieldPathImpl.documentId(), 'desc');
			if (position) {
				query = query.startAfter(
					new TimestampImpl(position.seconds, position.nanoseconds),
					position.id,
				);
			}
			const snapshot = await query.limit(queryLimit).get();
			if (snapshot.empty) {
				exhausted = true;
				break;
			}

			for (const document of snapshot.docs) {
				lastScannedCursor = decodeCursor(encodeCursor(document));
				position = lastScannedCursor;
				scanned += 1;
				if (document.data().state !== 'deleting') {
					posts.push({ document, record: publicPost(document, uid) });
					if (posts.length > limit) {
						const page = posts.slice(0, limit);
						return {
							posts: page.map(({ record }) => record),
							nextCursor: encodeCursor(page[page.length - 1].document),
							hasMore: true,
						};
					}
				}
			}

			if (snapshot.size < queryLimit) {
				exhausted = true;
				break;
			}
		}

		return {
			posts: posts.map(({ record }) => record),
			nextCursor: exhausted ? null : encodeCursorFromValues(lastScannedCursor),
			hasMore: !exhausted,
		};
	}

	async function listComments(postId, { limit, cursor }) {
		const firestore = await getFirestore();
		const postRef = postReference(firestore, postId);
		const postSnapshot = await postRef.get();
		if (!postSnapshot.exists || postSnapshot.data().state === 'deleting') {
			throw new CommunityNotFoundError('Community post not found.');
		}

		const comments = postRef.collection('comments');
		let query = comments
			.orderBy('createdAt', 'asc')
			.orderBy(FieldPathImpl.documentId(), 'asc');
		if (cursor) {
			query = query.startAfter(
				new TimestampImpl(cursor.seconds, cursor.nanoseconds),
				cursor.id,
			);
		}
		const snapshot = await query.limit(limit + 1).get();
		const finalPostSnapshot = await postRef.get();
		if (!finalPostSnapshot.exists || finalPostSnapshot.data().state === 'deleting') {
			throw new CommunityNotFoundError('Community post not found.');
		}

		const hasMore = snapshot.docs.length > limit;
		const page = snapshot.docs.slice(0, limit);
		return {
			comments: page.map(publicComment),
			nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
			hasMore,
			commentCount: Number.isSafeInteger(finalPostSnapshot.data().commentCount)
				? finalPostSnapshot.data().commentCount
				: 0,
		};
	}

	async function listDeletionRetries(uid, { limit, cursor }) {
		const firestore = await getFirestore();
		const retries = firestore.collection(deletionRetryCollectionName)
			.doc(createHash('sha256').update(uid, 'utf8').digest('hex'))
			.collection('posts');
		let query = retries
			.orderBy(FieldPathImpl.documentId(), 'asc');
		if (cursor) query = query.startAfter(cursor);
		const snapshot = await query.limit(limit + 1).get();
		const hasMore = snapshot.docs.length > limit;
		const page = snapshot.docs.slice(0, limit);
		return {
			deletions: page.map((document) => ({ id: document.id })),
			nextCursor: hasMore ? Buffer.from(page[page.length - 1].id).toString('base64url') : null,
			hasMore,
		};
	}

	async function createPost({ uid, authorName, text, category }) {
		const firestore = await getFirestore();
		const reference = firestore.collection(collectionName).doc();
		const data = {
			authorUid: uid,
			authorName,
			text,
			category,
			createdAt: TimestampImpl.now(),
			commentCount: 0,
			state: 'active',
		};
		await reference.create(data);
		return publicPost(await reference.get(), uid);
	}

	async function createComment({ postId, uid, authorName, text }) {
		const firestore = await getFirestore();
		const postRef = postReference(firestore, postId);
		const commentRef = postRef.collection('comments').doc();
		const data = {
			authorUid: uid,
			authorName,
			text,
			createdAt: TimestampImpl.now(),
		};

		await firestore.runTransaction(async (transaction) => {
			const postSnapshot = await transaction.get(postRef);
			if (!postSnapshot.exists || postSnapshot.data().state === 'deleting') {
				throw new CommunityNotFoundError('Community post not found.');
			}
			transaction.create(commentRef, data);
			transaction.update(postRef, {
				commentCount: FieldValueImpl.increment(1),
			});
		});

		return publicComment({
			id: commentRef.id,
			data: () => data,
		});
	}

	async function deletePost(postId, uid) {
		const firestore = await getFirestore();
		const postRef = postReference(firestore, postId);
		const retryRef = deletionRetryReference(firestore, uid, postId);

		await firestore.runTransaction(async (transaction) => {
			const snapshot = await transaction.get(postRef);
			const retrySnapshot = await transaction.get(retryRef);
			if (!snapshot.exists) {
				if (retrySnapshot.exists) {
					transaction.delete(retryRef);
					return;
				}
				throw new CommunityNotFoundError('Community post not found.');
			}
			const post = snapshot.data();
			if (post.authorUid !== uid) {
				throw new CommunityForbiddenError('Only the post owner may delete it.');
			}
			if (post.state !== 'deleting') {
				transaction.update(postRef, {
					state: 'deleting',
					deletingAt: TimestampImpl.now(),
				});
			}
			if (!retrySnapshot.exists) {
				transaction.create(retryRef, { createdAt: TimestampImpl.now() });
			}
		});

		while (true) {
			const snapshot = await postRef.collection('comments')
				.orderBy(FieldPathImpl.documentId(), 'asc')
				.limit(commentDeleteBatchSize)
				.get();
			if (snapshot.empty) break;

			const batch = firestore.batch();
			for (const comment of snapshot.docs) {
				batch.delete(comment.ref);
			}
			await batch.commit();
		}

		await firestore.runTransaction(async (transaction) => {
			const snapshot = await transaction.get(postRef);
			const retrySnapshot = await transaction.get(retryRef);
			if (!snapshot.exists) {
				if (retrySnapshot.exists) transaction.delete(retryRef);
				return;
			}
			const post = snapshot.data();
			if (post.authorUid !== uid) {
				throw new CommunityForbiddenError('Only the post owner may delete it.');
			}
			if (post.state !== 'deleting') {
				throw new Error('Community post deletion state changed unexpectedly.');
			}
			transaction.delete(postRef);
			if (retrySnapshot.exists) transaction.delete(retryRef);
		});
	}

	return {
		createPost,
		createComment,
		deletePost,
		listComments,
		listDeletionRetries,
		listPosts,
	};
}

function encodeCursorFromValues(cursor) {
	if (!cursor) throw new Error('Community pagination cursor could not be created.');
	return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

module.exports = {
	CommunityCursorError,
	CommunityForbiddenError,
	CommunityNotFoundError,
	createCommunityStore,
	decodeCursor,
	parseDeletionPageOptions,
	parsePageOptions,
};
