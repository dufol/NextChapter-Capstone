import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {
	createUserWithEmailAndPassword,
	getAuth,
	onAuthStateChanged,
	sendPasswordResetEmail,
	signInWithEmailAndPassword,
	signOut,
	updateProfile,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';
import { createAuthenticatedApiRequest } from './authenticated-api.mjs';

const firebaseApp = isFirebaseConfigured
	? getApps().length > 0
		? getApp()
		: initializeApp(firebaseConfig)
	: null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;

function requireAuth() {
	if (!auth) {
		throw new Error('Firebase is not configured. Add your Firebase Web App values to firebase-config.js.');
	}

	return auth;
}

export function listenForAuthState(onChange, onError) {
	if (!auth) {
		onChange(null);
		return () => {};
	}

	return onAuthStateChanged(auth, onChange, onError);
}

export async function registerAccount(fullName, email, password) {
	const userCredential = await createUserWithEmailAndPassword(
		requireAuth(),
		email,
		password,
	);
	await updateProfile(userCredential.user, { displayName: fullName });
	window.dispatchEvent(new CustomEvent('nextchapter:profile-updated', {
		detail: userCredential.user,
	}));
}

export async function loginAccount(email, password) {
	await signInWithEmailAndPassword(requireAuth(), email, password);
}

export async function logoutAccount() {
	await signOut(requireAuth());
}

export async function requestPasswordReset(email) {
	await sendPasswordResetEmail(requireAuth(), email);
}

export const authenticatedApiRequest = createAuthenticatedApiRequest({
	getCurrentUser: () => requireAuth().currentUser,
	getOrigin: () => window.location.origin,
});

function friendlyAuthError(error) {
	switch (error.code) {
		case 'auth/email-already-in-use':
			return 'An account already uses this email. Try signing in instead.';
		case 'auth/invalid-email':
			return 'Enter a valid email address.';
		case 'auth/weak-password':
			return 'Choose a stronger password with at least 6 characters.';
		case 'auth/invalid-credential':
		case 'auth/user-not-found':
		case 'auth/wrong-password':
			return 'The email or password is incorrect.';
		case 'auth/too-many-requests':
			return 'Too many attempts. Please wait a moment and try again.';
		case 'auth/network-request-failed':
			return 'A network error interrupted sign-in. Check your connection and try again.';
		case 'auth/operation-not-allowed':
			return 'Email and password sign-in is not enabled for this Firebase project.';
		default:
			return 'We could not complete that request. Please try again.';
	}
}

function authScreenMarkup(mode) {
	const configuredNotice = isFirebaseConfigured
		? ''
		: '<div class="auth-alert auth-setup" role="status">Firebase sign-in is not connected yet. Add your Firebase Web App values to <code>firebase-config.js</code> to enable accounts.</div>';
	const content = {
		login: `
			<div class="eyebrow">WELCOME BACK</div>
			<h1 class="auth-heading">Keep growing, one step at a time.</h1>
			<p class="auth-copy">Sign in to continue your NextChapter journey and community.</p>
			${configuredNotice}<div class="auth-alert" id="authFeedback" role="alert" hidden></div>
			<form class="auth-form" data-auth-form="login">
				<label class="auth-field">Email address<input name="email" type="email" autocomplete="email" required></label>
				<label class="auth-field">Password<input name="password" type="password" autocomplete="current-password" required></label>
				<button class="primary-btn auth-submit" type="submit">Sign in</button>
			</form>
			<div class="auth-links"><button class="auth-link" type="button" data-auth-mode="reset">Forgot password?</button><span>New here? <button class="auth-link" type="button" data-auth-mode="register">Create an account</button></span></div>`,
		register: `
			<div class="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
			<h1 class="auth-heading">Your journey is worth sharing.</h1>
			<p class="auth-copy">Create an account to document your growth and find your people.</p>
			${configuredNotice}<div class="auth-alert" id="authFeedback" role="alert" hidden></div>
			<form class="auth-form" data-auth-form="register">
				<label class="auth-field">Full name<input name="fullName" type="text" autocomplete="name" minlength="2" maxlength="100" required></label>
				<label class="auth-field">Email address<input name="email" type="email" autocomplete="email" required></label>
				<label class="auth-field">Password<input name="password" type="password" autocomplete="new-password" minlength="6" required></label>
				<label class="auth-field">Confirm password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="6" required></label>
				<button class="primary-btn auth-submit" type="submit">Create account</button>
			</form>
			<div class="auth-links"><span>Already a member?</span><button class="auth-link" type="button" data-auth-mode="login">Sign in</button></div>`,
		reset: `
			<div class="eyebrow">A FRESH START</div>
			<h1 class="auth-heading">Reset your password.</h1>
			<p class="auth-copy">Enter your account email and we will send password reset instructions.</p>
			${configuredNotice}<div class="auth-alert" id="authFeedback" role="alert" hidden></div>
			<form class="auth-form" data-auth-form="reset">
				<label class="auth-field">Email address<input name="email" type="email" autocomplete="email" required></label>
				<button class="primary-btn auth-submit" type="submit">Send reset link</button>
			</form>
			<div class="auth-links"><button class="auth-link" type="button" data-auth-mode="login">Back to sign in</button></div>`,
	};

	return `<section class="auth-card" aria-labelledby="authTitle"><div class="auth-brand"><span class="brand-mark">nc</span><span class="brand-name">Next<span>Chapter</span></span></div><div id="authTitle">${content[mode]}</div><div class="auth-tagline">Your journey. Their inspiration. The next generation.</div></section>`;
}

export function mountAuthScreen(root) {
	let mode = 'login';
	const render = (nextMode) => {
		mode = nextMode;
		root.innerHTML = authScreenMarkup(mode);
	};

	root.addEventListener('nextchapter:show-login', () => render('login'));
	root.addEventListener('click', (event) => {
		const modeButton = event.target.closest('[data-auth-mode]');
		if (modeButton) {
			render(modeButton.dataset.authMode);
		}
	});

	root.addEventListener('submit', async (event) => {
		const form = event.target.closest('form[data-auth-form]');
		if (!form) return;
		event.preventDefault();

		const values = new FormData(form);
		const submitButton = form.querySelector('button[type="submit"]');
		const feedback = root.querySelector('#authFeedback');
		const showFeedback = (message) => {
			feedback.textContent = message;
			feedback.hidden = false;
		};
		let busyLabel = 'Working...';

		if (mode === 'register') {
			const fullName = String(values.get('fullName') || '').trim();
			if (fullName.length < 2) {
				showFeedback('Enter your full name to create an account.');
				return;
			}
			if (values.get('password') !== values.get('confirmPassword')) {
				showFeedback('Your passwords do not match.');
				return;
			}
			busyLabel = 'Creating account...';
		} else if (mode === 'reset') {
			busyLabel = 'Sending email...';
		} else {
			busyLabel = 'Signing in...';
		}

		const originalLabel = submitButton.textContent;
		submitButton.disabled = true;
		submitButton.textContent = busyLabel;
		try {
			const email = String(values.get('email') || '').trim();
			if (mode === 'register') {
				await registerAccount(String(values.get('fullName')).trim(), email, String(values.get('password')));
			} else if (mode === 'reset') {
				await requestPasswordReset(email);
				showFeedback('If an account exists for that email, password reset instructions are on the way.');
			} else {
				await loginAccount(email, String(values.get('password')));
			}
		} catch (error) {
			showFeedback(error.code ? friendlyAuthError(error) : error.message);
		} finally {
			submitButton.disabled = false;
			submitButton.textContent = originalLabel;
		}
	});

	render('login');
}

export function showLoginScreen(root) {
	root.dispatchEvent(new Event('nextchapter:show-login'));
}

export function showAuthError(root, message) {
	const feedback = root.querySelector('#authFeedback');
	if (feedback) {
		feedback.textContent = message;
		feedback.hidden = false;
	}
}
