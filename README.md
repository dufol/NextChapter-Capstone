# NextChapter

**Your journey. Their inspiration. The next generation.**

## Project Overview

NextChapter is a student community and career-development platform for college students and recent graduates. Career planning can feel isolating, while advice, peer stories, and personal progress are often scattered across separate places. NextChapter brings shared student experiences together with private tools for organizing applications, goals, resume metadata, and skills.

The community is intended to help students learn from one another and celebrate progress; the Career area helps each signed-in user keep track of their own next steps. It is an organizational and peer-support tool, not a job-placement service or a promise of career outcomes.

**Developer:** Lalise Dufo<br>
**Project:** NextChapter capstone, Unit 14 production release<br>
**Release date:** December 20, 2026

## Unit 14 Production Release

The latest application merge is [PR #15](https://github.com/dufol/NextChapter-Capstone/pull/15), merge commit `8c0fcaa`. GitHub Actions workflow #31 completed successfully in 1 minute 55 seconds. The release includes the automated suite (165 Jest tests and 10 Node.js tests), Linux/amd64 Docker build, JavaScript syntax checks, Docker Compose validation, and `git diff --check`.

Related release documentation work: [SCRUM-68](https://ldufo54.atlassian.net/browse/SCRUM-68) and [SCRUM-69](https://ldufo54.atlassian.net/browse/SCRUM-69).

The production screenshots supplied for this release show goal creation and status updates, dashboard summaries, resume metadata creation, skill creation, proficiency changes, and improvement-priority selection. The Career Dashboard screenshot showed three goals: two completed, one incomplete, and 67% completion. These are manual production UI observations, not automated browser tests or a live-Firestore integration test suite.

**Live application:** [NextChapter on Cloud Run](https://nextchapter-966173512445.us-central1.run.app)<br>
**Health endpoint:** [Check application health](https://nextchapter-966173512445.us-central1.run.app/api/health)

## Table of Contents

- [Project Overview](#project-overview)
- [Unit 14 Production Release](#unit-14-production-release)
- [Deployed Functionality and Demonstrations](#deployed-functionality-and-demonstrations)
- [User Guide](#user-guide)
- [System Architecture](#system-architecture)
- [Privacy and Security Model](#privacy-and-security-model)
- [AI-Assisted Development](#ai-assisted-development)
- [Development Milestones](#development-milestones-through-pr-15)
- [Run Locally](#run-locally)
- [Backend Authentication](#backend-authentication-scrum-9)
- [Private Job-Application API](#private-job-application-api-scrum-10--scrum-27)
- [Private Career Goals and Career Dashboard](#private-career-goals-and-career-dashboard-scrum-23--scrum-34)
- [Resume and Skills Tracker](#resume-and-skills-tracker-scrum-38)
- [Shared Community Posts and Comments](#shared-community-posts-and-comments-scrum-14--scrum-18)
- [Automated Tests and Validation](#automated-tests-and-validation)
- [CI/CD and Cloud Run Deployment](#cicd-and-cloud-run-deployment)
- [Production Operations and Monitoring](#production-operations-and-monitoring)
- [Docker Build and Local Run](#docker-build-and-local-run)
- [Challenges, Lessons, and Remaining Limitations](#challenges-lessons-and-remaining-limitations)
- [Future Improvements](#future-improvements)
- [Project Resources](#project-resources)

## Deployed Functionality and Demonstrations

The production release includes Firebase Email/Password authentication; shared community posts and comments with owner-controlled post deletion; private job applications and application filters; career goals and a Career Dashboard; resume metadata; and professional and technical skills tracking.

The following interface content remains illustrative or browser-local and should not be confused with shared or persistent production records:

- Sample stories, likes, saves, and follows are browser-local demonstrations. They do not synchronize across users or devices. Existing local sample posts are not automatically migrated to the shared feed.
- My Journey milestones are illustrative and are not connected to private Career Goals.
- Resume tracking stores metadata only; actual resume file uploads are not supported.
- Profiles, trend counts, and other sample content are demonstrations, not shared user records.

## User Guide

1. Open the [live application](https://nextchapter-966173512445.us-central1.run.app) and register or sign in with Firebase Email/Password authentication.
2. **Community:** Create a post with its category, read shared posts, open comments to view or add one, and delete a post you own after confirming. Sample posts and local-only reactions are labeled as demonstrations.
3. **Career Dashboard:** Open **Career** to see application-stage counts and goal completion based on loaded records. A failed or pending request is presented as such rather than as a confirmed zero.
4. **Job applications:** Add, edit, or delete an application, including company, position, status, dates, notes, location, and optional job URL. Use the status filter to view a subset; dashboard totals continue to reflect the full loaded list.
5. **Career goals:** Add a title and description, optionally set a target date, and change a goal among Not Started, In Progress, and Completed. Goals are private and are not automatically posted to the community.
6. **Resume metadata:** Record a resume name, version, and update date; edit or delete the metadata as needed. This does not upload or store a resume file.
7. **Skills:** Add a skill, choose Professional or Technical, select Beginner, Intermediate, or Advanced proficiency, and mark whether you want to improve it. Edit or delete the record as needed.

The displayed production dashboard at release verification showed 3 goals, 2 completed, 1 incomplete, and 67% completion. Other users' career records are not shown in these private Career views.

## System Architecture

- **Browser:** Responsive HTML, CSS, and JavaScript frontend. Firebase Web SDK handles sign-in; `authenticated-api.mjs` obtains the current user's ID token for same-origin API requests. Private career records are held in page memory, not browser storage. Browser storage is used only for clearly labeled demo interactions.
- **Service:** A single Node.js 22 / Express application serves explicit frontend assets and the `/api` endpoints. It listens on `PORT` (default `8080`) and exposes `/api/health`.
- **Authentication and persistence:** The backend verifies Firebase ID tokens. Firebase Admin accesses Firestore using local Application Default Credentials in development and the attached Cloud Run runtime identity in production. Private career records use separate UID-scoped subcollections; shared community records use separate community collections.
- **Container and release:** The root multi-stage Dockerfile builds a non-root Node.js image. GitHub Actions tests changes and, after a successful test job on a `main` push, builds a `linux/amd64` image, deploys a no-traffic Cloud Run candidate, checks health/runtime settings, and promotes traffic after the candidate passes.

The deployment health route checks application availability only; it does not authenticate a user or verify Firestore access. Automated Firestore tests use in-memory mocks and do not establish production database behavior.

## Privacy and Security Model

Community posts/comments use a separate Firestore collection; private applications, goals, resumes, and skills use authenticated-user subcollections. The backend verifies Firebase ID tokens and uses the verified UID for private record ownership and owner-only post deletion. Community responses are designed not to include email addresses, tokens, or private career records. Firebase Admin bypasses Firestore Security Rules, so server-side route checks—not UI state or browser data—are the authorization boundary. These implementation details and mock-based tests are not a substitute for an independent security audit or live Firestore verification.

Existing browser-local posts and interactions are scoped by Firebase user ID, are not synchronized between devices, and are not migrated to Firestore. Likes, saves, follows, profiles, and sample content remain local/demo features. Private career records and Firebase tokens are not stored in browser storage.

## AI-Assisted Development

GitHub Copilot and ChatGPT supported implementation, debugging, test design, review, and documentation. Human review was used to compare suggestions with repository patterns and requirements; AI-generated changes were tested before acceptance. Examples include:

- The Express health handler in `backend/server.js`:

  ```js
  app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', application: 'NextChapter' });
  });
  ```

- The account-scoped browser storage key in `script.js`, which keeps prototype data separated by signed-in user ID:

  ```js
  const storageKey = (key) => `nextchapter-${currentUser.uid}-${key}`;
  ```

- The Firestore data-access module scopes job records to the UID supplied by verified authentication middleware:

  ```js
  async function userCollection(uid) {
    const firestore = await getFirestore();
    return firestore
      .collection('users')
      .doc(uid)
      .collection('jobApplications');
  }
  ```

- The job-application API validates an explicit field allowlist, rejects ownership fields, and tests cross-account reads, updates, and deletes using an injected Firestore mock.
- `backend/career-goals.js` reuses the authenticated Express and Firestore-provider patterns to scope goal CRUD to `users/{verifiedUid}/careerGoals/{goalId}`; request allowlists, date validation, and cross-account tests enforce the private-data boundary.
- `backend/resume-skills.js` scopes resume and skill CRUD to separate verified-user subcollections, rejects client ownership/timestamps, and tests validation, persistence, and cross-account access with a shared mock store.
- `application-filters.mjs` calculates Career Dashboard counts from complete application and goal records, independently of the selected application filter, and tests zero-record and updated-record summaries.
- `script.js` loads private career records with the authenticated API helper, escapes user-entered content, ignores stale responses after mutations or account changes, and renders dashboard values only after the relevant data source has loaded successfully.
- `backend/community-posts.js` and `backend/community-data.js` implement authenticated shared posts and comments, verified author identity, bounded pagination, and transactional owner-only deletion with a retryable cleanup tombstone.
- `script.js` renders shared posts/comments separately from existing local demo content, uses the authenticated API helper, and ignores responses from a prior account after sign-out or account switching.
- The multi-stage Node.js 22 `Dockerfile`, including `npm ci --omit=dev`, explicit copies of the required frontend files, and the non-root `node` runtime user.
- `.dockerignore` rules excluding local dependencies, environment files, and private credential formats, and `docker-compose.yml` mapping host port `8082` to container port `8080` with a health check.
- The Cloud Run workflow safeguards, including a traffic tag formed from `ci-` plus the first seven commit-SHA characters, a check that the tag and service name together stay within Cloud Run's 46-character limit, and use of the full commit SHA for the Docker image tag.

AI assistance also helped investigate the missing-local-ADC process failure. The debugging work isolated an asynchronous Firestore initialization rejection, added an awaited ADC preflight and retryable initialization, and added a child-process regression test using a nonexistent credentials path. This addresses the reproduced missing-ADC case; it does not eliminate the documented residual gRPC initialization risk. Other examples include testing account-switching and stale-response guards, adding mock-based deletion cleanup-retry tests, and diagnosing the Artifact Registry image path and Cloud Run traffic-tag length. AI suggestions were reviewed against the implementation and test results; they were not treated as proof of production behavior or security.

## Development Milestones Through PR #15

These milestones are present in the repository's merge history:

1. [PR #1 — Frontend foundation](https://github.com/dufol/NextChapter-Capstone/pull/1): brought the existing NextChapter interface into the capstone repository.
2. [PR #2 — Express backend](https://github.com/dufol/NextChapter-Capstone/pull/2): added the Node.js service, explicit frontend routes, and health endpoint.
3. [PR #3 — Firebase authentication](https://github.com/dufol/NextChapter-Capstone/pull/3): added registration, sign-in, sign-out, password reset, and authentication-state handling.
4. [PR #4 — Docker containerization](https://github.com/dufol/NextChapter-Capstone/pull/4): added the production image, `.dockerignore`, and Docker Compose.
5. [PR #5 — Cloud Run MVP documentation](https://github.com/dufol/NextChapter-Capstone/pull/5): documented the initial Cloud Run deployment.
6. [PR #6 — Automated testing](https://github.com/dufol/NextChapter-Capstone/pull/6): established automated backend tests.
7. [PR #7 — CI/CD pipeline](https://github.com/dufol/NextChapter-Capstone/pull/7): added GitHub Actions testing and a protected production deployment path.
8. [PR #8 — Cloud Run traffic-tag fix](https://github.com/dufol/NextChapter-Capstone/pull/8): addressed Cloud Run's combined service and traffic-tag length restriction.
9. [PR #9 — Backend authentication](https://github.com/dufol/NextChapter-Capstone/pull/9): added Firebase ID-token verification for backend endpoints.
10. [PR #10 — Firestore ownership](https://github.com/dufol/NextChapter-Capstone/pull/10): added owner-scoped Firestore persistence for job applications.
11. [PR #11 — Job-application tracker](https://github.com/dufol/NextChapter-Capstone/pull/11): added the Career tracker and improved Firestore initialization reliability.
12. [PR #12 — Application management](https://github.com/dufol/NextChapter-Capstone/pull/12): added application-status filtering and management flows.
13. [PR #13 — Community feed and interactions](https://github.com/dufol/NextChapter-Capstone/pull/13): added authenticated shared posts/comments and owner-controlled deletion.
14. [PR #14 — Career goals and dashboard](https://github.com/dufol/NextChapter-Capstone/pull/14): added private career goals and dynamic Career Dashboard calculations.
15. [PR #15 — Resume and skills tracker](https://github.com/dufol/NextChapter-Capstone/pull/15): added private resume metadata and professional/technical skills tracking.

## Run Locally

These are developer setup instructions. Local live Firestore integration was not performed for the Unit 14 release because local ADC was not configured.

1. Confirm `firebase-config.js` contains the Firebase **Web App** configuration from Project settings. This browser configuration is public; do not put service-account credentials or private keys in the frontend.
2. Confirm Email/Password sign-in is enabled in Firebase Authentication.
3. Configure local Application Default Credentials (ADC) for backend Firestore access. Use a Google Cloud identity with access to Firestore in the configured project. This Google Cloud identity is separate from the Firebase account used to sign into the browser. No service-account key is needed:

   ```sh
   gcloud auth application-default login
   ```

4. From the repository root, install dependencies and start the backend:

   ```sh
   npm --prefix backend ci
   npm --prefix backend run dev
   ```

5. Open `http://localhost:8080`. The app checks Firebase Authentication before showing shared community posts and private career tools. The backend health endpoint is `http://localhost:8080/api/health`.

If the backend reports `Could not load the default credentials`, local ADC has not been configured or cannot be read. Run `gcloud auth application-default login` with a Google account that has the required access to the `nextchapter-capstone` Firestore database, then restart the backend. `gcloud auth login` alone does not configure ADC. The Firebase account used in the browser authenticates the user; it does not provide Google Cloud credentials to the backend. On Cloud Run, the backend instead uses the service's attached runtime service account automatically, without a local ADC login or downloaded key. Without usable local ADC, the server and public health endpoint remain available, while Firestore-backed API requests return a generic HTTP 503 and can be retried after credentials are configured.

The frontend Firebase configuration is public Web App configuration, not a service-account credential. Do not put Firebase Admin keys in the frontend or repository.

## Backend Authentication (SCRUM-9)

The Express backend now protects `GET /api/me` with Firebase ID-token verification. It returns only the UID from verified token claims. `/api/health` and the explicit frontend routes remain public. Invalid, malformed, or expired tokens receive HTTP 401; if verification cannot be performed, the middleware fails closed with HTTP 503 and does not expose verifier details.

`auth.js` exports `authenticatedApiRequest(path, options)`, implemented in `authenticated-api.mjs`. It obtains the signed-in user's ID token from Firebase Auth for each request, rejects external origins, and configures Fetch to reject redirects rather than follow them with authentication headers. The helper does not manually persist tokens. Existing registration, login, logout, password-reset, and session-restoration behavior is unchanged.

Firebase Admin is initialized once, lazily, for project `nextchapter-capstone` using Application Default Credentials (ADC). Before starting Firestore operations, the backend asynchronously resolves its configured ADC credential. Concurrent provider calls share initialization; successful setup is cached, and failed credential preflight can be retried. The Firebase Admin SDK retains responsibility for refreshing credentials; the backend does not cache access tokens itself. Public health and frontend routes do not initialize Firestore. ID-token verification uses the configured Firebase project and Firebase signing certificates. The Jest tests inject a token verifier and do not need credentials or network access. Locally, ADC represents a Google Cloud identity and is separate from the browser's Firebase user. On Cloud Run, ADC uses the service's attached runtime service account; no service-account key is needed. The GitHub deployment identity is separate, and this change does not modify IAM. Token signature and expiration are verified; revocation checks are not enabled.

The backend uses `firebase-admin@14.7.0` with `@firebase/database-compat@2.1.7` and `@firebase/database-types@1.0.22` overrides. Those semver-compatible releases keep the resolved Firebase dependency tree within Node.js 22's declared engine support. Several newer versions allowed by the broader Firebase ranges (including Database Compat 2.1.8+) require Node.js 24.12+. Recheck the engine ranges and production audit when updating these overrides:

```sh
npm --prefix backend ci --engine-strict
npm --prefix backend audit --omit=dev
```

## Private Job-Application API (SCRUM-10 / SCRUM-27)

The deployed service provides an authenticated CRUD API for private job applications. The Firestore path is `users/{verifiedUid}/jobApplications/{recordId}`. The UID comes only from the verified Firebase ID token in `req.auth.uid`; clients cannot select an owner in a URL or payload, and ownership fields or unknown fields are rejected. Because Firebase Admin bypasses Firestore Security Rules, the Express router scopes requests to the verified UID.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/job-applications` | List records belonging to the authenticated user |
| `POST` | `/api/job-applications` | Create a record with a server-generated ID and timestamps |
| `GET` | `/api/job-applications/:recordId` | Retrieve one of the authenticated user's records |
| `PATCH` | `/api/job-applications/:recordId` | Update allowed fields on one of the authenticated user's records |
| `DELETE` | `/api/job-applications/:recordId` | Delete one of the authenticated user's records |

The allowlisted fields are `company`, `position`, `status`, `location`, `jobUrl`, `notes`, `appliedAt`, and the separate nullable `deadline`. Both date fields accept strict calendar dates in `YYYY-MM-DD` format or `null`; `appliedAt` is the date the application was submitted, while `deadline` is the application deadline. Existing records without a deadline are returned with `deadline: null`. Status is limited to `saved`, `applied`, `interviewing`, `offer`, `rejected`, or `withdrawn`. Text is trimmed, control characters are removed, and values are length-bounded; URLs must be credential-free HTTP(S) URLs. Record IDs are restricted to safe path characters. Verified UIDs are rejected unless they are valid single Firestore document path segments; their identity is never trimmed, encoded, or otherwise normalized. Record creation uses Firestore's create-only operation, so an ID collision cannot overwrite an existing record. Responses expose only the allowlisted record fields plus the document ID and server timestamps. Text is stored as plain text, so any future UI must render it through `textContent` or an HTML-escaping helper rather than treating it as markup.

The Firebase Admin Firestore client is initialized lazily through the existing ADC-backed project app. The ADC credential preflight is awaited before Firestore operations; it prevents the reproduced missing-credentials crash, and the isolated child-process regression verifies a generic HTTP 503 while the process remains alive and health stays available. Ordinary database operation errors also return a generic 503; logs contain only an error code/name, never tokens, user data, credentials, or raw error messages. Other asynchronous Firestore SDK or gRPC initialization failures after successful credential preflight have not been fully exercised and may still present process-level reliability risks.

The installed versions are `firebase-admin@14.7.0` and its `@google-cloud/firestore@9.4.1` dependency. The public Admin API supports `initializeFirestore(app, settings)`; its `preferRest: true` setting selects the HTTP/1.1 REST fallback until an operation requiring gRPC is used. The Firestore 9.4.1 API documents snapshot listeners as the operation requiring gRPC, while this backend uses reads, writes, queries, batches, and transactions. The installed SDK routes transactions through its normal unary request path, so they remain eligible for the REST fallback; this backend does not use snapshot listeners. The SDK's `initializeIfNeeded()` promise is marked private/internal and is not a supported application preflight hook. Using `preferRest: true` is a supported option to evaluate, but its behavior has not been verified against the project database. No transport setting was changed for this release. The post-preflight gRPC initialization reliability risk remains accepted and unresolved; do not infer it was eliminated by this release.

The Career page provides application creation, listing, editing, status changes, deletion, and client-side filtering by All Applications or any supported status. Filtering uses the already-loaded records without additional API requests; summary counts remain based on all applications. A clear-filter action and a distinct no-match state are provided. The filter module loads during authentication startup; if it fails to load, the application may not initialize. Application records and Firebase tokens are not written to browser storage. The tracker clears its in-memory state when authentication changes and ignores responses from an earlier account or Career-page visit. The release suite passes with 165 Jest and 10 Node.js tests. Local live Firestore integration was unavailable because local ADC was not configured; API persistence tests use mocks. Token revocation checks, application pagination, and API rate limiting are not implemented. This feature does not configure Firestore, modify IAM, or change Firestore Security Rules.

## Private Career Goals and Career Dashboard (SCRUM-23 / SCRUM-34)

Career goals are stored separately from applications and community data at `users/{verifiedUid}/careerGoals/{goalId}`. The API derives the UID only from verified Firebase authentication; unknown fields, client ownership/timestamps, unsafe IDs, invalid statuses, whitespace-only text, oversized content, and malformed or impossible calendar dates are rejected. Creation uses server-generated IDs and timestamps. Titles are limited to 120 characters and descriptions to 2,000 characters; `targetDate` is optional and uses strict `YYYY-MM-DD` dates. Goal statuses are `Not Started`, `In Progress`, and `Completed`. Firebase Admin bypasses Firestore Security Rules, so the Express route's verified-UID scoping is the authorization boundary.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/career-goals` | List goals belonging to the authenticated user |
| `POST` | `/api/career-goals` | Create a private goal with server-generated timestamps |
| `PATCH` | `/api/career-goals/:goalId` | Update allowed goal fields, including status |
| `DELETE` | `/api/career-goals/:goalId` | Delete one of the authenticated user's goals |

The Career page now shows application totals and counts for Saved, Applied, Interviewing, Offer, Rejected, and Withdrawn, plus total, completed, incomplete, and percentage-complete goals. The dashboard calculates from the complete loaded application and goal records, not the selected application filter. Pending or failed data loads are labeled as such instead of being presented as zero counts; a confirmed empty list displays zero and a 0% goal completion rate. Successful application or goal mutations update the in-memory records used for the summary. Goal creation, viewing, status updates, and deletion are private; no goal or completed milestone is automatically published.

My Journey retains its clearly labeled sample milestones. They are not connected to private Career Goals; the Career page is the source of truth for goals. The goals and dashboard use the existing asynchronous Firebase Admin provider and authenticated API helper. Production screenshots supplied for this release show goal creation, status changes, and dashboard calculations, including 3 total goals, 2 completed, 1 incomplete, and 67% completion. These are manual UI observations; automated goal persistence tests use an in-memory Firestore mock and do not establish live Firestore semantics. Local live Firestore integration was unavailable because local ADC was not configured.

## Resume and Skills Tracker (SCRUM-38)

Resume metadata and skills are private Firestore records stored separately at `users/{verifiedUid}/resumes/{resumeId}` and `users/{verifiedUid}/skills/{skillId}`. All endpoints require verified Firebase authentication and derive ownership exclusively from the verified UID. Unknown fields, client-supplied owner or timestamp fields, unsafe identifiers, whitespace-only names, invalid enum values, invalid dates, and non-boolean improvement priorities are rejected. Record timestamps and document IDs are generated by the server. These resources are not returned by community endpoints.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/resumes` | List the authenticated user's resume metadata |
| `POST` | `/api/resumes` | Create resume metadata (`name`, `version`, `updatedDate`) |
| `PATCH` | `/api/resumes/:recordId` | Update allowed resume metadata |
| `DELETE` | `/api/resumes/:recordId` | Delete an owned resume record |
| `GET` | `/api/skills` | List the authenticated user's skills |
| `POST` | `/api/skills` | Create a skill with category, proficiency, and improvement priority |
| `PATCH` | `/api/skills/:recordId` | Update allowed skill fields |
| `DELETE` | `/api/skills/:recordId` | Delete an owned skill record |

Resume names are limited to 120 characters, versions to 40 characters, and update dates use strict `YYYY-MM-DD` calendar dates. Skill names are limited to 100 characters; categories are `Professional` or `Technical`, proficiency is `Beginner`, `Intermediate`, or `Advanced`, and improvement priority is boolean. The Career page supports create, view, edit, and confirmed delete actions with loading, validation, error, and success states. Private records remain in memory only, use the existing authenticated API helper, and are not saved to browser storage. Resume file uploads, external storage, resume generation, and other integrations are intentionally not implemented.

Automated API tests use a shared in-memory Firestore mock across app instances to verify CRUD, validation, persistence behavior, UID isolation, and sanitized failures. Production screenshots supplied for this release show resume metadata creation, skill creation, proficiency changes, and improvement-priority selection. These manual UI observations do not prove live Firestore persistence or runtime permissions. Local live Firestore integration was unavailable because local ADC was not configured.

## Shared Community Posts and Comments (SCRUM-14 / SCRUM-18)

The community API is authenticated and uses a Firestore collection separate from private career records:

- `communityPosts/{postId}` stores the verified `authorUid`, a display name from the verified token (or `NextChapter member`), validated plain-text `text`, an allowlisted `category`, a server-generated `createdAt`, `commentCount`, and an `active`/`deleting` state.
- `communityPosts/{postId}/comments/{commentId}` stores verified author identity, validated plain-text comment text, and a server-generated timestamp.
- `communityDeletionRetries/{sha256(verifiedUid)}/posts/{postId}` stores a content-free retry marker created atomically when deletion is tombstoned and removed after cleanup. The retry endpoint queries only the verified caller's marker collection, so it does not enumerate other members' pending deletions.
- Private applications, career goals, resumes, and skills remain under their respective `users/{verifiedUid}` subcollections. Community responses never include email addresses, tokens, or private career information. The API derives ownership from the verified token rather than client fields.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/community/posts` | List shared posts for authenticated members using a bounded page and opaque cursor |
| `POST` | `/api/community/posts` | Create a post with a supported category and 5–1200 characters of text |
| `GET` | `/api/community/posts/:postId/comments` | Retrieve a bounded page of comments for an active post |
| `POST` | `/api/community/posts/:postId/comments` | Add a comment with 1–400 characters of text |
| `DELETE` | `/api/community/posts/:postId` | Begin or retry owner-authorized post and comment deletion |
| `GET` | `/api/community/deletion-retries` | List bounded, owner-only IDs for deletions that need retry |

Post and comment query pages are capped at 50 items. Post scans are additionally capped at 200 documents per request; if that scan budget is reached, the API returns a continuation cursor instead of claiming there are no more active posts. Post deletion transactionally marks a tombstone and creates the owner-scoped retry marker before cleanup, which blocks new comments and makes the post and its comments unavailable to feed/comment reads. The backend deletes comments in batches of at most 400 and removes the parent and retry marker after cleanup. If cleanup fails, the tombstone remains inaccessible and the authenticated owner can discover its ID through `deletion-retries` and retry `DELETE`; other users receive no retry IDs. Cleanup is not performed by a background worker, so a failed cleanup remains pending until the owner retries. Very large comment collections can require multiple bounded batch commits in one deletion request.

The queries use Firestore's default single-field indexes; no custom composite index is added by this implementation. Automated tests use deterministic in-memory Firestore mocks and do not verify live index availability, transaction conflict handling, or Firestore persistence. Local live Firestore integration was unavailable because local ADC was not configured. Content moderation, reporting, and API rate limiting are not implemented.

The existing community feed and composer now use the authenticated API for shared posts and comments. Shared cards show author, content, category, creation date, and owner-only delete controls. User-generated text is rendered through the existing HTML-escaping helper. Feed and comment pagination, loading/empty/error states, duplicate-submit guards, and account-generation checks are included. Feed request generations and mutation versions prevent an older list response from replacing a newly created post or restoring a deleted post; stale results are discarded and offer a manual refresh rather than triggering unbounded automatic fetching. Empty states distinguish an exhausted feed from currently loaded results when more pages are available. Legacy/sample posts and their comments are clearly marked local demos and are not migrated. Likes, saves, follows, sample profiles, trend counts, and other demonstration interactions remain browser-local; they do not affect shared Firestore posts.

Automated tests cover token requirements, invalid tokens, author spoofing, validation, shared visibility across accounts, a shared in-memory backing store across app instances, comments, owner-only deletion, cleanup retry after one deletion batch succeeds and a later batch fails, tombstone inaccessibility, owner-only retry-marker cleanup, Firestore timestamp cursor bounds, pagination, and sanitized storage failures. The partial-cleanup recovery test uses a deterministic in-memory Firestore mock; its serialized transaction execution does not model Firestore's real transaction conflicts, retries, or persistence. Automated browser DOM testing is not implemented. Local live Firestore integration was unavailable because local ADC was not configured. Production screenshots document the specific Career UI flows listed above; they are not a substitute for automated browser coverage or live Firestore integration tests.

## Automated Tests and Validation

From the repository root, install the backend dependencies and run the test suite:

```sh
npm --prefix backend ci
npm --prefix backend test
```

`npm test` runs Jest in a single process and then the authenticated API helper and application-filter/dashboard checks with Node's built-in test runner. The Unit 14 release suite passed **165 Jest tests and 10 Node.js tests (175 total)**. Coverage includes authenticated API validation and ownership, career-record CRUD, community post/comment operations and deletion recovery, filtering and dashboard calculations, and sanitized failures.

Firestore API tests inject deterministic in-memory stores, including shared stores across app instances. They do not connect to Firestore and do not establish live persistence, production permissions, transaction conflict behavior, or index availability. A child-process regression test exercises the real provider with a deliberately nonexistent ADC path and a stub token verifier; it uses no real credentials or metadata services. There is no automated browser DOM or end-to-end UI test suite. Local live Firestore integration was unavailable because local ADC was not configured.

The release validation also passed JavaScript syntax checks, `docker compose config --quiet`, `git diff --check`, and a Linux/amd64 Docker build. Production screenshots manually document the specific Career UI flows described above; they do not replace automated browser testing or live Firestore integration.

## CI/CD and Cloud Run Deployment

### Continuous Integration (SCRUM-64)

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs the backend Jest/Supertest suite on pushes to all branches and pull requests targeting `main`. It uses an Ubuntu runner with Node.js 22, caches npm dependencies using `backend/package-lock.json`, installs with `npm ci` in `backend`, and runs `npm test`. A failing test exits non-zero and prevents deployment. Candidate and production health checks verify application availability through `/api/health`; they do not authenticate or verify Firestore access. A successful CI/CD health check therefore does not establish that the Cloud Run runtime identity can access Firestore.

To see results, open the repository's **Actions** tab and select **NextChapter CI/CD**. Pull requests and non-main branch pushes run tests only. The deployment job depends on successful tests and is limited to pushes to `refs/heads/main`. The Unit 14 release completed in workflow #31; it succeeded in 1 minute 55 seconds.

GitHub Copilot assisted with drafting the trigger and job structure, selecting the lockfile-based npm cache path and backend working directory, and checking the test job's read-only permissions. The workflow was checked against the existing local npm scripts and tests.

### Continuous Deployment (SCRUM-65 / SCRUM-66)

Workflow SCRUM-65/66 extends the test job with a separate production deployment job. It uses the existing root `Dockerfile` and Cloud Run service; it does not create another service, change the public access policy, change IAM, or configure Firestore. Unit 14 release workflow #31 completed successfully in 1 minute 55 seconds after PR #15 merged.

#### Deployment configuration

These GitHub Actions **repository variables** are read by the deployment job:

| Variable | Configured value or purpose |
| --- | --- |
| `GCP_PROJECT_ID` | `nextchapter-capstone` |
| `GCP_REGION` | `us-central1` |
| `GCP_SERVICE_ACCOUNT` | Email address of the dedicated deployment service account |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Full Google Cloud Workload Identity Provider resource name |
| `GCP_ARTIFACT_REPOSITORY` | `cloud-run-source-deploy` |
| `GCP_CLOUD_RUN_SERVICE` | `nextchapter` |

The workflow uses `actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0`, `google-github-actions/auth@v3.1.0`, and `google-github-actions/setup-gcloud@v3.0.1`. These action versions use the Node.js 24 action runtime to avoid the Node.js 20 deprecation warning. The application and test runtime remains Node.js 22.

#### Authentication and deployment flow

1. The test job must pass before deployment can start.
2. The deployment job runs only for a push to `main`. Its permissions are limited to `contents: read` and `id-token: write`; the test job only has `contents: read`. A production concurrency group prevents overlapping workflow deployments.
3. `google-github-actions/auth` exchanges GitHub's short-lived OIDC identity for Google Cloud credentials through the configured Workload Identity Federation provider and deployment service account. No permanent service-account key is used. The auth action removes its temporary credential file after the job.
4. The workflow configures Docker authentication for `${GCP_REGION}-docker.pkg.dev`, builds the existing root `Dockerfile` for `linux/amd64`, and pushes `us-central1-docker.pkg.dev/nextchapter-capstone/cloud-run-source-deploy/nextchapter:<commit-sha>`.
5. Before deployment, it confirms the existing service is present and captures its current serving revision, revision traffic percentages, and a private fingerprint of the runtime environment, service account, port, CPU/memory, and scaling settings. The fingerprint is not printed because environment values may be sensitive.
6. It creates a tagged candidate revision with no production traffic. The candidate's `/api/health` endpoint is retried and must return both `status: healthy` and `application: NextChapter`. Runtime settings are compared with the captured fingerprint before any traffic promotion.
7. Once the candidate passes, traffic is moved to the new revision and the public service URL is checked again. The temporary candidate tag is removed. If candidate or production health verification fails after the candidate exists, the workflow restores the captured revision traffic allocation and removes the candidate tag.

The deployment uses no `--allow-unauthenticated` or `--no-allow-unauthenticated` flag, so it does not change the service's invoker IAM policy. It also omits environment, service-account, port, resources, and scaling overrides; the workflow checks these settings before promoting traffic. Generated `gha-creds-*.json` files are ignored by both Git and Docker.

#### Operating and troubleshooting deployments

- Merge the change to `main`; the successful push workflow is the deployment trigger. Pull requests never authenticate to Google Cloud or deploy.
- Follow the **Deploy production to Cloud Run** job in the repository's Actions tab. Confirm the image tag in Artifact Registry uses the triggering commit SHA.
- A missing-variable error means one of the six repository variables above is unset. Authentication failures should be investigated by checking the configured Workload Identity Provider trust conditions for this repository's `main` branch and the existing service-account binding; this workflow does not modify IAM.
- An image push failure usually means the configured region/repository or the deployment service account's existing Artifact Registry access is incorrect. A service lookup failure means the service or region variables do not identify the existing Cloud Run service; the workflow stops rather than intentionally creating a new service.
- The Cloud Run error `spec.traffic.tag: traffic tag and service name together are too long` is resolved by deriving the temporary traffic tag as `ci-` plus the first seven characters of `GITHUB_SHA`. The workflow checks the combined service-name and traffic-tag length before deployment; Docker image tags continue to use the full commit SHA.
- If health checks fail, the Actions log reports the failed attempt and runs traffic rollback. Check Cloud Run revision logs and the health endpoint before retrying. If automatic rollback itself fails, use the captured previous revision/percentages from the deployment log:

  ```sh
  gcloud run services update-traffic nextchapter \
    --project nextchapter-capstone \
    --region us-central1 \
    --to-revisions="PREVIOUS_REVISION=100"
  ```

  For a previously split allocation, pass every captured `REVISION=PERCENT` pair, with percentages totaling 100. The rollback changes revision traffic only; it does not change service IAM.

GitHub Copilot assisted with extending the existing test-only workflow rather than adding a second workflow; gating deployment on successful tests and `main` pushes; limiting OIDC permissions; and drafting the SHA-tagged image, candidate health checks, traffic promotion, and rollback steps. After Cloud Run rejected the original full-SHA traffic tag due to its combined service/tag length, the workflow was updated to use a shorter temporary traffic tag while retaining the full image SHA. PR #9 was an earlier deployment milestone; the Unit 14 PR #15 release was deployed by successful workflow #31. The workflow does not modify WIF/IAM bindings or Cloud Run runtime configuration.

### Cloud Run deployment reference

The initial Unit 12 deployment used Google Cloud project `nextchapter-capstone` and Cloud Run service `nextchapter` in `us-central1`. That initial deployment was performed manually from Cloud Shell using source deployment. The Unit 14 release was deployed from the GitHub Actions image workflow after PR #15 merged; workflow #31 completed successfully.

Current deployment configuration:

| Setting | Value |
| --- | --- |
| Service URL | [https://nextchapter-966173512445.us-central1.run.app](https://nextchapter-966173512445.us-central1.run.app) |
| Health endpoint | [https://nextchapter-966173512445.us-central1.run.app/api/health](https://nextchapter-966173512445.us-central1.run.app/api/health) |
| Project / service | `nextchapter-capstone` / `nextchapter` |
| Region | `us-central1` |
| Container port | `8080` (Cloud Run provides the `PORT` environment variable) |
| Latest application release | PR #15, merge commit `8c0fcaa` |
| Latest release workflow | #31 — successful, 1 minute 55 seconds |

Production releases use the existing GitHub Actions workflow and existing Cloud Run service. The initial manual source deployment is historical; the Unit 14 release was not deployed by a manual command. The workflow pushes images to the Artifact Registry path `us-central1-docker.pkg.dev/nextchapter-capstone/cloud-run-source-deploy/nextchapter:<full-commit-sha>`. To inspect the service URL and check health:

```sh
gcloud run services describe nextchapter \
  --region us-central1 \
  --format='value(status.url)'

curl -i https://nextchapter-966173512445.us-central1.run.app/api/health
```

The health endpoint returns `{"status":"healthy","application":"NextChapter"}` when the service is available. The project owner manually reviewed production pages and supplied screenshots for the Career flows recorded in the release summary. These observations are not an automated browser test suite. A health response does not test authentication or Firestore access.

#### Deployment Challenges and Resolutions

- **Local ADC configuration:** Firestore-backed tracker requests require local Application Default Credentials. If ADC is missing, the backend now returns a generic HTTP 503 and continues serving health checks; configure ADC with `gcloud auth application-default login` and restart the backend. Cloud Run uses its attached runtime service account instead.
- **Google Cloud CLI unavailable locally:** The local development environment did not have a usable `gcloud` CLI, so the source deployment was run manually from Google Cloud Shell instead.
- **Initial billing configuration:** Google Cloud billing had to be configured for the project before the Cloud Build, Artifact Registry, and Cloud Run deployment flow could complete.
- **Artifact Registry image naming:** The workflow composes the registry hostname from the region, then the project, repository, service, and immutable commit SHA. A mismatch in any of these components can cause a push or deploy failure; the configured repository is `cloud-run-source-deploy`.
- **Cloud Run traffic-tag length:** Cloud Run restricts the combined service name and temporary revision tag to 46 characters. The workflow uses `ci-` plus the first seven commit-SHA characters for the temporary tag while retaining the full SHA for the image tag.
- **Billing alerts:** Project billing is enabled for deployment, but this README does not verify a Billing budget or alert configuration.

The Firebase Web App configuration in `firebase-config.js` is client-side configuration, not a service-account credential. Do not add Firebase Admin private keys or other service-account credentials to the frontend, Docker image, or repository.

## Production Operations and Monitoring

- **Health:** Check `https://nextchapter-966173512445.us-central1.run.app/api/health` or run `curl -i https://nextchapter-966173512445.us-central1.run.app/api/health`. This endpoint checks that the service responds; it does not verify Firebase authentication, Firestore access, or user-facing workflows.
- **Deployment checks:** Review workflow #31 and later runs in the GitHub Actions **NextChapter CI/CD** workflow. It tests, health-checks the candidate and production service, and contains a previous-traffic restoration step. That rollback mechanism has not been exercised in a production failure.
- **Cloud Run logs:** Use the Cloud Run service's **Logs** tab in Google Cloud Console, or query recent entries with:

  ```sh
  gcloud run services logs read nextchapter \
    --project nextchapter-capstone \
    --region us-central1 \
    --limit 50
  ```

- **Metrics:** Review the service's Cloud Run metrics in Google Cloud Console when diagnosing request volume, latency, instance activity, or errors. No custom Cloud Monitoring dashboards or alert policies are claimed by this release.
- **Billing alerts:** In Google Cloud Console, open **Billing → Budgets & alerts**, select the `nextchapter-capstone` billing account/project scope, create a budget, choose a budget amount, and configure notification thresholds and recipients. Verify the budget and recipients in the console; they are not documented here as already configured. A budget alert notifies but does not cap or stop charges.

### Docker Build and Local Run

Docker and Docker Compose are used to run the single Express service, which serves both the frontend and API.

```sh
docker compose up --build -d
docker compose ps
curl http://localhost:8082/api/health
```

Open `http://localhost:8082` to use the app. Compose maps host port `8082` to container port `8080`, avoiding the existing local server on port `8080`. View logs with `docker compose logs -f nextchapter` and stop the container with `docker compose down`.

To build and run the image directly instead of using Compose:

```sh
docker build -t nextchapter-app:local .
docker run --rm -p 8082:8080 -e PORT=8080 nextchapter-app:local
```

The multi-stage `Dockerfile` uses Node.js 22, runs `npm ci --omit=dev` for production dependencies, copies the server, authentication, Firestore, job-application, career-goal, resume/skills, and community modules plus the required frontend files, and runs as the non-root `node` user. The container defaults to port `8080`; Cloud Run can supply its `PORT` environment variable. Firebase Web SDK configuration remains in `firebase-config.js` and is public client configuration, not a private key. Do not add service-account credentials or `.env` files to the image. `.dockerignore` excludes those files and local dependencies.

Earlier local container smoke checks built the image with `npm ci --omit=dev`, started the Compose service on host port `8082`, verified the health and frontend asset routes, confirmed backend file paths were not served, and confirmed the runtime used the non-root `node` user. Those checks also confirmed that Firebase SDK modules loaded and the sign-in interface initialized. They did not contact a live Firestore database or Cloud Run. Separately, the Unit 14 release passed a Linux/amd64 Docker build.

Authentication foundation container validation: the Linux/amd64 image also built with the Node.js 22 runtime, Firebase Admin app/auth modules loaded in the container, and unauthenticated `/api/me` returned HTTP 401 while the health and homepage routes remained public. This smoke check does not verify a live Firebase token or Cloud Run runtime credentials.

The Linux/amd64 image includes the Firestore data-access, job-application, career-goal, resume/skills, and community route modules. Automated route tests use mock Firestore providers; they do not establish live Firestore behavior or runtime permissions.

## Challenges, Lessons, and Remaining Limitations

### Challenges and Lessons

- **Local ADC:** Local Application Default Credentials were not configured for this release, so local live Firestore integration could not be run. The credential preflight is awaited before Firestore operations; without usable ADC, the health route remains available while Firestore-backed requests return a generic HTTP 503. Cloud Run uses its attached runtime identity.
- **Firestore initialization:** The preflight addresses the reproduced missing-ADC crash, but asynchronous Firestore/gRPC initialization failures after successful preflight remain a reliability risk. The production transport configuration was not changed for this release, and the residual risk is not proven eliminated by mock tests or screenshots.
- **Artifact Registry naming:** A valid image URI must use `<region>-docker.pkg.dev/<project>/<repository>/<image>:<tag>`. The release workflow constructs the URI from repository variables and uses the full commit SHA for the image tag; this makes region, project, repository, and service naming errors easier to isolate.
- **Cloud Run traffic tags:** Temporary traffic tags have a combined length limit with the service name. The workflow now checks the 46-character combined limit and uses a short `ci-<7-character-sha>` candidate tag.
- **Rollback:** The CI/CD workflow implements restoration of the previous revision traffic if candidate or production health checks fail. The rollback path has not been exercised in production.
- **Monitoring and billing:** Health checks and service logs are available as described above. No custom dashboards, alert policies, or Billing budget configuration are verified in this release.

### Remaining Limitations

- Sample stories, likes, saves, and follows are browser-local demonstrations; they are not shared Firestore features.
- My Journey milestones are illustrative and are not linked to private career goals.
- Resume records contain metadata only; users cannot upload resume files.
- Local live Firestore integration was unavailable because ADC was not configured. Automated Firestore tests use in-memory mocks.
- There is no automated browser DOM/end-to-end test suite. Production screenshots provide manual evidence only for the listed Career creation, status, dashboard, and skill/resume flows.
- A residual Firestore initialization reliability risk remains after ADC preflight, and production rollback has not been exercised.

## Future Improvements

- Add automated browser interaction tests and run live Firestore integration tests with an approved test identity and data set.
- Evaluate and validate a supported mitigation for the remaining Firestore initialization risk before changing production transport settings.
- Consider moderation, reporting, and rate limiting for the shared community.
- If product scope calls for it, connect private career goals to My Journey with explicit privacy controls, and evaluate resume file uploads as a separate feature.
- Configure and verify Cloud Monitoring alerts and a Billing budget with the project owner; this README does not claim either is configured.

## Project Resources

- **Jira Project:** [NextChapter Project](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)

- **Confluence Documentation:** [NextChapter Project Documentation](https://ldufo54.atlassian.net/wiki/spaces/NC/pages/720897/Project+Overview)
- **GitHub Repository:** [dufol/NextChapter-Capstone](https://github.com/dufol/NextChapter-Capstone)
- **Live Application:** [NextChapter on Cloud Run](https://nextchapter-966173512445.us-central1.run.app)

## Developer

Lalise Dufo
