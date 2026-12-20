const express = require('express');
const { isSafeFirestoreUid } = require('./firestore-data');

const resumeFields = new Set(['name', 'version', 'updatedDate']);
const skillFields = new Set(['name', 'category', 'proficiency', 'improvementPriority']);
const skillCategories = new Set(['Professional', 'Technical']);
const skillProficiencies = new Set(['Beginner', 'Intermediate', 'Advanced']);
const recordIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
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

function validateFields(input, allowedFields, requiredFields, partial = false) {
	if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
	const keys = Object.keys(input);
	if (keys.length === 0 || keys.some((key) => !allowedFields.has(key))) return null;
	if (!partial && requiredFields.some((field) => !Object.hasOwn(input, field))) return null;
	return keys;
}

function validateResume(input, partial = false) {
	const keys = validateFields(input, resumeFields, ['name', 'version', 'updatedDate'], partial);
	if (!keys) return null;

	const result = {};
	if (Object.hasOwn(input, 'name')) {
		result.name = sanitizedText(input.name, 120);
		if (!result.name) return null;
	}
	if (Object.hasOwn(input, 'version')) {
		result.version = sanitizedText(input.version, 40);
		if (!result.version) return null;
	}
	if (Object.hasOwn(input, 'updatedDate')) {
		if (!validDate(input.updatedDate)) return null;
		result.updatedDate = input.updatedDate;
	}
	return result;
}

function validateSkill(input, partial = false) {
	const keys = validateFields(
		input,
		skillFields,
		['name', 'category', 'proficiency', 'improvementPriority'],
		partial,
	);
	if (!keys) return null;

	const result = {};
	if (Object.hasOwn(input, 'name')) {
		result.name = sanitizedText(input.name, 100);
		if (!result.name) return null;
	}
	if (Object.hasOwn(input, 'category')) {
		if (!skillCategories.has(input.category)) return null;
		result.category = input.category;
	}
	if (Object.hasOwn(input, 'proficiency')) {
		if (!skillProficiencies.has(input.proficiency)) return null;
		result.proficiency = input.proficiency;
	}
	if (Object.hasOwn(input, 'improvementPriority')) {
		if (typeof input.improvementPriority !== 'boolean') return null;
		result.improvementPriority = input.improvementPriority;
	}
	return result;
}

function publicResume(id, data = {}) {
	return {
		id,
		name: typeof data.name === 'string' ? data.name : '',
		version: typeof data.version === 'string' ? data.version : '',
		updatedDate: typeof data.updatedDate === 'string' && validDate(data.updatedDate)
			? data.updatedDate
			: null,
		createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
		updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
	};
}

function publicSkill(id, data = {}) {
	return {
		id,
		name: typeof data.name === 'string' ? data.name : '',
		category: skillCategories.has(data.category) ? data.category : '',
		proficiency: skillProficiencies.has(data.proficiency) ? data.proficiency : '',
		improvementPriority: data.improvementPriority === true,
		createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
		updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
	};
}

function isNotFound(error) {
	return error?.code === 5 || error?.code === '5' || error?.code === 'not-found';
}

function createPrivateRecordStore(getFirestore, collectionName, toPublicRecord, now = () => new Date()) {
	async function userCollection(uid) {
		if (!isSafeFirestoreUid(uid)) {
			throw new TypeError('Unsafe Firebase UID for Firestore document path.');
		}
		return (await getFirestore())
			.collection('users')
			.doc(uid)
			.collection(collectionName);
	}

	return {
		async list(uid) {
			const snapshot = await (await userCollection(uid)).get();
			return snapshot.docs.map((document) => toPublicRecord(document.id, document.data()));
		},

		async create(uid, fields) {
			const document = (await userCollection(uid)).doc();
			const timestamp = now().toISOString();
			const data = { ...fields, createdAt: timestamp, updatedAt: timestamp };
			await document.create(data);
			return toPublicRecord(document.id, data);
		},

		async update(uid, recordId, fields) {
			const document = (await userCollection(uid)).doc(recordId);
			const snapshot = await document.get();
			if (!snapshot.exists) return null;
			const updatedAt = now().toISOString();

			try {
				await document.update({ ...fields, updatedAt });
				return toPublicRecord(recordId, { ...snapshot.data(), ...fields, updatedAt });
			} catch (error) {
				if (isNotFound(error)) return null;
				throw error;
			}
		},

		async delete(uid, recordId) {
			const document = (await userCollection(uid)).doc(recordId);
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

function databaseUnavailable(res, resource, error) {
	const errorCode = typeof error?.code === 'string' || typeof error?.code === 'number'
		? String(error.code)
		: error?.name;
	console.error(`${resource} storage operation failed.`, errorCode || 'unknown');
	return res.status(503).json({ error: `${resource} are temporarily unavailable.` });
}

function createResumeSkillsRouter({ authenticate, getFirestore }) {
	const router = express.Router();
	const resources = [
		{
			path: 'resumes',
			label: 'Resumes',
			store: createPrivateRecordStore(getFirestore, 'resumes', publicResume),
			validate: validateResume,
		},
		{
			path: 'skills',
			label: 'Skills',
			store: createPrivateRecordStore(getFirestore, 'skills', publicSkill),
			validate: validateSkill,
		},
	];

	const verifyCareerRecordOwner = (req, res, next) => {
		if (!isSafeFirestoreUid(req.auth.uid)) {
			return res.status(403).json({ error: 'This account cannot access private career records.' });
		}
		return next();
	};

	for (const resource of resources) {
		const route = `/${resource.path}`;
		const responseKey = resource.path;
		router.get(route, authenticate, verifyCareerRecordOwner, async (req, res) => {
			try {
				const records = await resource.store.list(req.auth.uid);
				return res.json({ [responseKey]: records });
			} catch (error) {
				return databaseUnavailable(res, resource.label, error);
			}
		});

		router.post(route, authenticate, verifyCareerRecordOwner, async (req, res) => {
			const fields = resource.validate(req.body);
			if (!fields) return res.status(400).json({ error: `Invalid ${resource.path} data.` });
			try {
				const record = await resource.store.create(req.auth.uid, fields);
				return res.status(201).json({ record });
			} catch (error) {
				return databaseUnavailable(res, resource.label, error);
			}
		});

		router.patch(`${route}/:recordId`, authenticate, verifyCareerRecordOwner, async (req, res) => {
			if (!recordIdPattern.test(req.params.recordId)) {
				return res.status(400).json({ error: `Invalid ${resource.path} ID.` });
			}
			const fields = resource.validate(req.body, true);
			if (!fields) return res.status(400).json({ error: `Invalid ${resource.path} data.` });
			try {
				const record = await resource.store.update(req.auth.uid, req.params.recordId, fields);
				if (!record) return res.status(404).json({ error: `${resource.label.slice(0, -1)} not found.` });
				return res.json({ record });
			} catch (error) {
				return databaseUnavailable(res, resource.label, error);
			}
		});

		router.delete(`${route}/:recordId`, authenticate, verifyCareerRecordOwner, async (req, res) => {
			if (!recordIdPattern.test(req.params.recordId)) {
				return res.status(400).json({ error: `Invalid ${resource.path} ID.` });
			}
			try {
				const deleted = await resource.store.delete(req.auth.uid, req.params.recordId);
				if (!deleted) return res.status(404).json({ error: `${resource.label.slice(0, -1)} not found.` });
				return res.status(204).end();
			} catch (error) {
				return databaseUnavailable(res, resource.label, error);
			}
		});
	}

	return router;
}

module.exports = {
	createPrivateRecordStore,
	createResumeSkillsRouter,
	publicResume,
	publicSkill,
	validateResume,
	validateSkill,
};
