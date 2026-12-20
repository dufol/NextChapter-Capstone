const express = require('express');
const { isSafeFirestoreUid } = require('./firestore-data');

const editableFields = new Set(['title', 'description', 'targetDate', 'status']);
const goalStatuses = new Set(['Not Started', 'In Progress', 'Completed']);
const goalIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function sanitizedText(value, maxLength) {
	if (typeof value !== 'string') return null;
	const text = value.replace(controlCharacters, '').trim();
	return text.length > 0 && text.length <= maxLength ? text : null;
}

function validDate(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateCareerGoal(input, partial = false) {
	if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
	const keys = Object.keys(input);
	if (keys.length === 0 || keys.some((key) => !editableFields.has(key))) return null;
	if (!partial && (!Object.hasOwn(input, 'title') || !Object.hasOwn(input, 'description'))) {
		return null;
	}

	const result = {};
	for (const [field, maxLength] of [['title', 120], ['description', 2000]]) {
		if (Object.hasOwn(input, field)) {
			const value = sanitizedText(input[field], maxLength);
			if (value === null) return null;
			result[field] = value;
		}
	}

	if (Object.hasOwn(input, 'targetDate')) {
		if (input.targetDate !== null && !validDate(input.targetDate)) return null;
		result.targetDate = input.targetDate;
	} else if (!partial) {
		result.targetDate = null;
	}

	if (Object.hasOwn(input, 'status')) {
		if (!goalStatuses.has(input.status)) return null;
		result.status = input.status;
	} else if (!partial) {
		result.status = 'Not Started';
	}

	return result;
}

function publicCareerGoal(id, data = {}) {
	return {
		id,
		title: typeof data.title === 'string' ? data.title : '',
		description: typeof data.description === 'string' ? data.description : '',
		targetDate: typeof data.targetDate === 'string' ? data.targetDate : null,
		status: goalStatuses.has(data.status) ? data.status : 'Not Started',
		createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
		updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
	};
}

function isNotFound(error) {
	return error?.code === 5 || error?.code === '5' || error?.code === 'not-found';
}

function createCareerGoalStore(getFirestore, now = () => new Date()) {
	async function userCollection(uid) {
		if (!isSafeFirestoreUid(uid)) {
			throw new TypeError('Unsafe Firebase UID for Firestore document path.');
		}

		return (await getFirestore())
			.collection('users')
			.doc(uid)
			.collection('careerGoals');
	}

	return {
		async list(uid) {
			const snapshot = await (await userCollection(uid)).get();
			return snapshot.docs.map((document) => publicCareerGoal(document.id, document.data()));
		},

		async create(uid, fields) {
			const collection = await userCollection(uid);
			const document = collection.doc();
			const timestamp = now().toISOString();
			const data = {
				...fields,
				createdAt: timestamp,
				updatedAt: timestamp,
			};
			await document.create(data);
			return publicCareerGoal(document.id, data);
		},

		async update(uid, goalId, fields) {
			const collection = await userCollection(uid);
			const document = collection.doc(goalId);
			const snapshot = await document.get();
			if (!snapshot.exists) return null;

			const data = { ...snapshot.data(), ...fields, updatedAt: now().toISOString() };
			try {
				await document.update({ ...fields, updatedAt: data.updatedAt });
				return publicCareerGoal(goalId, data);
			} catch (error) {
				if (isNotFound(error)) return null;
				throw error;
			}
		},

		async delete(uid, goalId) {
			const collection = await userCollection(uid);
			const document = collection.doc(goalId);
			const snapshot = await document.get();
			if (!snapshot.exists) return false;

			try {
				await document.delete();
				return true;
			} catch (error) {
				if (isNotFound(error)) return false;
				throw error;
			}
		},
	};
}

function databaseUnavailable(res, error) {
	const errorCode = typeof error?.code === 'string' || typeof error?.code === 'number'
		? String(error.code)
		: error?.name;
	console.error('Career goal storage operation failed.', errorCode || 'unknown');
	return res.status(503).json({ error: 'Career goals are temporarily unavailable.' });
}

function createCareerGoalRouter({ authenticate, getFirestore }) {
	const router = express.Router();
	const store = createCareerGoalStore(getFirestore);

	router.use(authenticate);
	router.use((req, res, next) => {
		if (!isSafeFirestoreUid(req.auth.uid)) {
			return res.status(403).json({ error: 'This account cannot access career goals.' });
		}
		return next();
	});

	router.get('/', async (req, res) => {
		try {
			const goals = await store.list(req.auth.uid);
			return res.json({ goals });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.post('/', async (req, res) => {
		const fields = validateCareerGoal(req.body);
		if (!fields) return res.status(400).json({ error: 'Invalid career goal data.' });

		try {
			const goal = await store.create(req.auth.uid, fields);
			return res.status(201).json({ goal });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.patch('/:goalId', async (req, res) => {
		if (!goalIdPattern.test(req.params.goalId)) {
			return res.status(400).json({ error: 'Invalid career goal ID.' });
		}
		const fields = validateCareerGoal(req.body, true);
		if (!fields) return res.status(400).json({ error: 'Invalid career goal data.' });

		try {
			const goal = await store.update(req.auth.uid, req.params.goalId, fields);
			if (!goal) return res.status(404).json({ error: 'Career goal not found.' });
			return res.json({ goal });
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	router.delete('/:goalId', async (req, res) => {
		if (!goalIdPattern.test(req.params.goalId)) {
			return res.status(400).json({ error: 'Invalid career goal ID.' });
		}

		try {
			const deleted = await store.delete(req.auth.uid, req.params.goalId);
			if (!deleted) return res.status(404).json({ error: 'Career goal not found.' });
			return res.status(204).end();
		} catch (error) {
			return databaseUnavailable(res, error);
		}
	});

	return router;
}

module.exports = {
	createCareerGoalRouter,
	createCareerGoalStore,
	goalStatuses,
	validateCareerGoal,
};
