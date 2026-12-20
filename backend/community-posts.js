const express = require('express');
const {
	CommunityCursorError,
	CommunityForbiddenError,
	CommunityNotFoundError,
	createCommunityStore,
	parseDeletionPageOptions,
	parsePageOptions,
} = require('./community-data');

const categories = new Set([
	'College Life',
	'Career',
	'Academic',
	'Achievement',
	'Advice',
]);
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const documentIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
const authorNameFallback = 'NextChapter member';

function sanitizedText(value, maxLength, minimumLength = 1) {
	if (typeof value !== 'string') return null;
	const text = value.replace(controlCharacters, '').trim();
	if (text.length < minimumLength || text.length > maxLength) return null;
	return text;
}

function safeAuthorName(value) {
	return sanitizedText(value, 100) || authorNameFallback;
}

function onlyKeys(input, allowedKeys) {
	return input
		&& typeof input === 'object'
		&& !Array.isArray(input)
		&& Object.keys(input).every((key) => allowedKeys.has(key));
}

function validatePost(input) {
	if (!onlyKeys(input, new Set(['text', 'category']))) return null;
	const text = sanitizedText(input.text, 1200, 5);
	if (!text || typeof input.category !== 'string' || !categories.has(input.category)) {
		return null;
	}
	return { text, category: input.category };
}

function validateComment(input) {
	if (!onlyKeys(input, new Set(['text']))) return null;
	const text = sanitizedText(input.text, 400);
	return text ? { text } : null;
}

function invalidDocumentId(id) {
	return typeof id !== 'string' || !documentIdPattern.test(id);
}

function serviceUnavailable(res, error) {
	const errorCode = typeof error?.code === 'string' || typeof error?.code === 'number'
		? String(error.code)
		: error?.name;
	console.error('Community storage operation failed.', errorCode || 'unknown');
	return res.status(503).json({ error: 'Community service is temporarily unavailable.' });
}

function handleCommunityError(res, error) {
	if (error instanceof CommunityCursorError) {
		return res.status(400).json({ error: error.message });
	}
	if (error instanceof CommunityNotFoundError) {
		return res.status(404).json({ error: 'Community post not found.' });
	}
	if (error instanceof CommunityForbiddenError) {
		return res.status(403).json({ error: 'You cannot delete this community post.' });
	}
	return serviceUnavailable(res, error);
}

function createCommunityRouter({ authenticate, getFirestore, firestoreApi }) {
	const router = express.Router();
	const store = createCommunityStore(getFirestore, firestoreApi);

	router.use(authenticate);

	router.get('/posts', async (req, res) => {
		try {
			const page = parsePageOptions(req.query);
			const result = await store.listPosts(req.auth.uid, page);
			return res.json(result);
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	router.get('/deletion-retries', async (req, res) => {
		try {
			const page = parseDeletionPageOptions(req.query);
			const result = await store.listDeletionRetries(req.auth.uid, page);
			return res.json(result);
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	router.post('/posts', async (req, res) => {
		const fields = validatePost(req.body);
		if (!fields) {
			return res.status(400).json({
				error: 'Post text must be 5 to 1200 characters and use a supported category.',
			});
		}

		try {
			const post = await store.createPost({
				uid: req.auth.uid,
				authorName: safeAuthorName(req.auth.displayName),
				...fields,
			});
			return res.status(201).json({ post });
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	router.get('/posts/:postId/comments', async (req, res) => {
		if (invalidDocumentId(req.params.postId)) {
			return res.status(400).json({ error: 'Invalid community post ID.' });
		}

		try {
			const page = parsePageOptions(req.query, 50);
			const result = await store.listComments(req.params.postId, page);
			return res.json(result);
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	router.post('/posts/:postId/comments', async (req, res) => {
		if (invalidDocumentId(req.params.postId)) {
			return res.status(400).json({ error: 'Invalid community post ID.' });
		}
		const fields = validateComment(req.body);
		if (!fields) {
			return res.status(400).json({ error: 'Comment text must contain 1 to 400 characters.' });
		}

		try {
			const comment = await store.createComment({
				postId: req.params.postId,
				uid: req.auth.uid,
				authorName: safeAuthorName(req.auth.displayName),
				...fields,
			});
			return res.status(201).json({ comment });
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	router.delete('/posts/:postId', async (req, res) => {
		if (invalidDocumentId(req.params.postId)) {
			return res.status(400).json({ error: 'Invalid community post ID.' });
		}

		try {
			await store.deletePost(req.params.postId, req.auth.uid);
			return res.status(204).end();
		} catch (error) {
			return handleCommunityError(res, error);
		}
	});

	return router;
}

module.exports = {
	createCommunityRouter,
	validateComment,
	validatePost,
};
