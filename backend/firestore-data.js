const collectionName = 'jobApplications';
const validStatuses = new Set([
	'saved',
	'applied',
	'interviewing',
	'offer',
	'rejected',
	'withdrawn',
]);
const unsafePathCharacters = /[\/\\\u0000-\u001F\u007F]/;
const reservedDocumentId = /^__.*__$/;

function validJobApplicationStatus(status) {
	return validStatuses.has(status);
}

function isSafeFirestoreUid(uid) {
	return typeof uid === 'string'
		&& uid.length >= 1
		&& uid.length <= 128
		&& uid !== '.'
		&& uid !== '..'
		&& !unsafePathCharacters.test(uid)
		&& !reservedDocumentId.test(uid);
}

function isNotFound(error) {
	return error?.code === 5 || error?.code === '5' || error?.code === 'not-found';
}

function publicRecord(id, data = {}) {
	return {
		id,
		company: typeof data.company === 'string' ? data.company : '',
		position: typeof data.position === 'string' ? data.position : '',
		status: validJobApplicationStatus(data.status) ? data.status : 'saved',
		location: typeof data.location === 'string' ? data.location : '',
		jobUrl: typeof data.jobUrl === 'string' ? data.jobUrl : '',
		notes: typeof data.notes === 'string' ? data.notes : '',
		appliedAt: typeof data.appliedAt === 'string' ? data.appliedAt : null,
		createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
		updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
	};
}

function createJobApplicationStore(getFirestore, now = () => new Date()) {
	function userCollection(uid) {
		if (!isSafeFirestoreUid(uid)) {
			throw new TypeError('Unsafe Firebase UID for Firestore document path.');
		}

		return getFirestore()
			.collection('users')
			.doc(uid)
			.collection(collectionName);
	}

	return {
		async list(uid) {
			const snapshot = await userCollection(uid).get();
			return snapshot.docs.map((document) => publicRecord(document.id, document.data()));
		},

		async create(uid, fields) {
			const document = userCollection(uid).doc();
			const timestamp = now().toISOString();
			const data = { ...fields, createdAt: timestamp, updatedAt: timestamp };
			await document.create(data);
			return publicRecord(document.id, data);
		},

		async get(uid, recordId) {
			const snapshot = await userCollection(uid).doc(recordId).get();
			return snapshot.exists
				? publicRecord(snapshot.id, snapshot.data())
				: null;
		},

		async update(uid, recordId, fields) {
			const document = userCollection(uid).doc(recordId);
			const snapshot = await document.get();
			if (!snapshot.exists) return false;

			try {
				await document.update({ ...fields, updatedAt: now().toISOString() });
				return true;
			} catch (error) {
				if (isNotFound(error)) return false;
				throw error;
			}
		},

		async delete(uid, recordId) {
			const document = userCollection(uid).doc(recordId);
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

module.exports = {
	createJobApplicationStore,
	isSafeFirestoreUid,
	validJobApplicationStatus,
};
