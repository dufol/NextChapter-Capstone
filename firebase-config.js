export const firebaseConfig = {
	apiKey: 'AIzaSyAKOV6zO8mgyzzE8mxWJZfS9Hgl19-QHL8',
	authDomain: 'nextchapter-capstone.firebaseapp.com',
	projectId: 'nextchapter-capstone',
	storageBucket: 'nextchapter-capstone.firebasestorage.app',
	messagingSenderId: '966173512445',
	appId: '1:966173512445:web:716acc541c85bb46c7a494',
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
	(value) => value && !value.startsWith('YOUR_') && !value.includes('your-firebase-project-id'),
);
