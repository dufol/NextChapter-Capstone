const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');

const firebaseProjectId = 'nextchapter-capstone';
const firebaseAppName = 'nextchapter-backend';
let firebaseApp;
let firebaseAuth;

function getFirebaseApp() {
	if (firebaseApp) return firebaseApp;

	firebaseApp = getApps().find(({ name }) => name === firebaseAppName)
		|| initializeApp({
			credential: applicationDefault(),
			projectId: firebaseProjectId,
		}, firebaseAppName);
	return firebaseApp;
}

function getFirebaseAuth() {
	if (firebaseAuth) return firebaseAuth;

	const { getAuth } = require('firebase-admin/auth');
	firebaseAuth = getAuth(getFirebaseApp());
	return firebaseAuth;
}

function createFirestoreProvider({ getApp, getFirestore }) {
	let firestore;
	let initialization;

	return async function provideFirestore() {
		if (firestore) return firestore;
		if (!initialization) {
			initialization = (async () => {
				const app = getApp();
				await app.options.credential.getAccessToken();
				firestore = getFirestore(app);
				return firestore;
			})().catch((error) => {
				initialization = undefined;
				throw error;
			});
		}
		return initialization;
	};
}

const getFirebaseFirestore = createFirestoreProvider({
	getApp: getFirebaseApp,
	getFirestore: (app) => require('firebase-admin/firestore').getFirestore(app),
});

async function verifyFirebaseIdToken(idToken) {
	return getFirebaseAuth().verifyIdToken(idToken);
}

module.exports = {
	createFirestoreProvider,
	getFirebaseFirestore,
	verifyFirebaseIdToken,
};
