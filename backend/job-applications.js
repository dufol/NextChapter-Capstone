const express = require('express');
const {
	createJobApplicationStore,
	isSafeFirestoreUid,
	validJobApplicationStatus,
} = require('./firestore-data');

const editableFields = new Set([
	'company',
	'position',
	'status',
	'location',
	'jobUrl',
	'notes',
	'appliedAt',
	'deadline',
]);
const recordIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function sanitizedText(value, maxLength, required = false) {
	if (typeof value !== 'string') return null;
	const text = value.replace(controlCharacters, '').trim();
	if (text.length > maxLength || (required && text.length === 0)) return null;
	return text;
}

function validDate(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function sanitizedJobUrl(value) {
	const text = sanitizedText(value, 2048);
	if (text === null) return null;
	if (text === '') return '';

	try {
		const url = new URL(text);
		if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
			return null;
		}
		return url.toString();
	} catch {
		return null;
	}
}

function validateJobApplication(input, partial = false) {
	if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
	const keys = Object.keys(input);
	if (keys.length === 0 || keys.some((key) => !editableFields.has(key))) return null;
	if (!partial && (!Object.hasOwn(input, 'company') || !Object.hasOwn(input, 'position'))) {
		return null;
	}

	const result = {};
	for (const [field, maxLength, required] of [
		['company', 120, true],
		['position', 120, true],
		['location', 120, false],
		['notes', 4000, false],
	]) {
		if (Object.hasOwn(input, field)) {
			const value = sanitizedText(input[field], maxLength, required);
			if (value === null) return null;
			result[field] = value;
		} else if (!partial && !required) {
			result[field] = '';
		}
	}

	if (Object.hasOwn(input, 'status')) {
		if (!validJobApplicationStatus(input.status)) return null;
		result.status = input.status;
	} else if (!partial) {
		result.status = 'saved';
	}

	if (Object.hasOwn(input, 'jobUrl')) {
		const jobUrl = sanitizedJobUrl(input.jobUrl);
		if (jobUrl === null) return null;
		result.jobUrl = jobUrl;
	} else if (!partial) {
		result.jobUrl = '';
	}

	for (const field of ['appliedAt', 'deadline']) {
		if (Object.hasOwn(input, field)) {
			if (input[field] !== null && !validDate(input[field])) return null;
			result[field] = input[field];
		} else if (!partial) {
			result[field] = null;
		}
	}

	return result;
}

function invalidRecordId(recordId) {
	return !recordIdPattern.test(recordId);
}

function databaseUnavailable(res, error) {
	const errorCode = typeof error?.code === 'string' || typeof error?.code === 'number'
		? String(error.code)
		: error?.name;
	console.error('Career record storage operation failed.', errorCode || 'unknown');
	return res.status(503).json({ error: 'Career records are temporarily unavailable.' });
}

function createJobApplicationRouter({ authenticate, getFirestore }) {
	const router = express.Router();
	const store = createJobApplicationStore(getFirestore);
	router.use(authenticate);
	router.use((req, res, next) => {
		if (!isSafeFirestoreUid(req.auth.uid)) {
			return res.status(403).json({ error: 'This account cannot access career records.' });
		}
		return next();
	});

	router.get('/', async (req, res) => {
		try {
			const records = await store.list(req.auth.uid);
			return res.json({ records });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.post('/', async (req, res) => {
		const fields = validateJobApplication(req.body);
		if (!fields) return res.status(400).json({ error: 'Invalid career record data.' });

		try {
			const record = await store.create(req.auth.uid, fields);
			return res.status(201).json({ record });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.get('/:recordId', async (req, res) => {
		if (invalidRecordId(req.params.recordId)) {
			return res.status(400).json({ error: 'Invalid career record ID.' });
		}

		try {
			const record = await store.get(req.auth.uid, req.params.recordId);
			if (!record) return res.status(404).json({ error: 'Career record not found.' });
			return res.json({ record });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.patch('/:recordId', async (req, res) => {
		if (invalidRecordId(req.params.recordId)) {
			return res.status(400).json({ error: 'Invalid career record ID.' });
		}
		const fields = validateJobApplication(req.body, true);
		if (!fields) return res.status(400).json({ error: 'Invalid career record data.' });

		try {
			const updated = await store.update(req.auth.uid, req.params.recordId, fields);
			if (!updated) return res.status(404).json({ error: 'Career record not found.' });
			return res.status(204).end();
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.delete('/:recordId', async (req, res) => {
		if (invalidRecordId(req.params.recordId)) {
			return res.status(400).json({ error: 'Invalid career record ID.' });
		}

		try {
			const deleted = await store.delete(req.auth.uid, req.params.recordId);
			if (!deleted) return res.status(404).json({ error: 'Career record not found.' });
			return res.status(204).end();
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	return router;
}

module.exports = { createJobApplicationRouter, validateJobApplication };
