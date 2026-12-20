const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');

const firebaseProjectId = 'nextchapter-capstone';
const firebaseAppName = 'nextchapter-backend';
let firebaseAuth;

function getFirebaseAuth() {
	if (firebaseAuth) return firebaseAuth;

	const { getAuth } = require('firebase-admin/auth');
	const app = getApps().find(({ name }) => name === firebaseAppName)
		|| initializeApp({
			credential: applicationDefault(),
			projectId: firebaseProjectId,
		}, firebaseAppName);
	firebaseAuth = getAuth(app);
	return firebaseAuth;
}

async function verifyFirebaseIdToken(idToken) {
	return getFirebaseAuth().verifyIdToken(idToken);
}

module.exports = { verifyFirebaseIdToken };
