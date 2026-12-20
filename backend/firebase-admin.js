const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');

const firebaseProjectId = 'nextchapter-capstone';
const firebaseAppName = 'nextchapter-backend';
let firebaseApp;
let firebaseAuth;
let firebaseFirestore;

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

function getFirebaseFirestore() {
	if (firebaseFirestore) return firebaseFirestore;

	const { getFirestore } = require('firebase-admin/firestore');
	firebaseFirestore = getFirestore(getFirebaseApp());
	return firebaseFirestore;
}

async function verifyFirebaseIdToken(idToken) {
	return getFirebaseAuth().verifyIdToken(idToken);
}

module.exports = { getFirebaseFirestore, verifyFirebaseIdToken };
