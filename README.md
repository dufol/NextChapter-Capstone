# NextChapter

**Your journey. Their inspiration. The next generation.**

## Live Application and Project Links

- **Live application:** [https://nextchapter-966173512445.us-central1.run.app](https://nextchapter-966173512445.us-central1.run.app)
- **Health endpoint:** [https://nextchapter-966173512445.us-central1.run.app/api/health](https://nextchapter-966173512445.us-central1.run.app/api/health)
- **GitHub repository:** [dufol/NextChapter-Capstone](https://github.com/dufol/NextChapter-Capstone)
- **Jira backlog:** [NextChapter project board](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)
- **Confluence:** [NextChapter project space](https://ldufo54.atlassian.net/wiki/spaces/NC/overview?homepageId=655536)

## Unit 12 MVP Summary

The Unit 12 milestone delivered a working, manually deployed Cloud Run MVP. It combines the existing responsive frontend, a Node.js/Express service and health endpoint, Firebase Email/Password authentication, and a Docker image built from the repository's Dockerfile. The deployed service and its health endpoint are live at the links above.

The Unit 12 MVP demonstrated the application flow and authentication, but several screens remain prototypes. This branch adds private Firestore-backed job-application tracking, career goals, resume metadata, and skills; a Career Dashboard; and authenticated shared community posts and comments. The implementation passes the automated suite; local Firestore integration and browser verification have not been completed, and production deployment and verification remain pending. Other personal data, profiles, follows, and likes remain prototype-only. GitHub Actions workflow #12 successfully deployed the PR #9 authentication implementation; this branch has not been deployed.

## Project Description

NextChapter is a student community and career development application designed to help college students and recent graduates document growth, connect with others, share experiences, celebrate achievements, and prepare for life after college.

This project builds upon an existing frontend application developed with GitHub Copilot. The capstone work incrementally adds authentication, a Node.js and Express backend, containerization, and an initial cloud deployment. The longer-term goal is a full-stack application combining supportive student community features with personal career-development tools.

## Core Features

- **Student Community:** Share experiences, achievements, advice, and connect with other students.
- **Career Dashboard:** Set career goals and track personal and professional progress.
- **Job and Internship Tracker:** Manage applications, deadlines, interviews, and application statuses.
- **Resume and Skills Tracker:** Organize resume versions and track professional skills and development.

## Minimum Viable Product (MVP)

- **Implemented:** Firebase Email/Password registration, login, logout, password reset, and authentication-state handling in the frontend.
- **Implemented:** Responsive application navigation, an Express health endpoint, Docker containerization, and an initial Cloud Run deployment.
- **Implemented on this branch, not yet deployed:** Authenticated Firestore-backed shared community posts and comments, with validated text, verified author identity, bounded pagination, and owner-only post deletion. Automated tests pass; live Firestore integration, browser testing, and production verification remain pending.
- **Prototype only:** Sample community posts, saved posts, likes, follows, profile data, and other demonstration interactions remain browser-local; old local posts are not migrated to the shared feed.
- **Implemented on this branch, not yet deployed:** Firestore-backed job-application, career-goal, resume-metadata, and skills APIs with server-side ownership checks; the responsive Career Dashboard; and the tracker with client-side status filters. Automated tests pass; browser and production verification remain pending.
- **Prototype only:** My Journey milestones, profile data, resume file uploads, likes, follows, and other demonstration interactions remain local or illustrative; career goals, resume metadata, and skills are private and are not published to the community.

Additional application features and secure data persistence are planned for later development.

## Planned Technology Stack

- **Frontend:** HTML, CSS, and JavaScript
- **Backend:** Node.js and Express.js
- **Database:** Cloud Firestore (Admin SDK data access for private applications, goals, resume metadata, and skills plus shared community posts/comments is implemented on this branch; live integration and production verification remain pending)
- **Authentication:** Firebase Authentication (client-side flows and backend ID-token verification; protected user-data API ownership checks are implemented for applications, goals, resumes, and skills)
- **Testing:** Jest and Supertest (backend test suite implemented)
- **Containerization:** Docker and Docker Compose
- **CI/CD:** GitHub Actions (backend test CI and main-branch Cloud Run deployment; workflow #12 successfully deployed PR #9)
- **Deployment:** Google Cloud Run (initial manual source deployment completed)
- **Version Control:** Git and GitHub
- **Project Management:** Jira
- **Documentation:** Confluence
- **AI Development Tools:** GitHub Copilot and ChatGPT

## Privacy and Security

The product is intended to give users control over information shared with the community. Shared community posts/comments use a separate Firestore collection; private applications, goals, resumes, and skills are scoped under the authenticated user's Firestore path. Author identity and deletion ownership come from verified Firebase ID tokens; email addresses, tokens, and private career records are not included in community responses. Existing browser-local posts and interactions remain scoped by Firebase user ID, are not synchronized between devices, and are not migrated to Firestore. Likes, saves, follows, profiles, and sample content remain local/demo features. Private career records and Firebase tokens are not stored in browser storage. Firebase Admin bypasses Firestore Security Rules, so the server enforces UID ownership for private routes and post deletion; do not treat local browser data or UI checks as an authorization boundary.

## AI-Assisted Development

GitHub Copilot and ChatGPT assisted with implementation, debugging, validation planning, and documentation. Examples of AI-assisted code in the repository include:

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

GitHub Copilot supported in-editor code completion and implementation refinement. ChatGPT helped break down the project tasks, investigate the missing-ADC backend crash, review containerization and deployment choices, and draft testing and documentation. The reliability investigation traced the process exit to an asynchronous Firestore gRPC initialization rejection that escaped the request's handled promise path. The correction resolves ADC before Firestore calls, shares concurrent initialization, clears failures so requests can retry, and keeps health independent. Regression coverage uses an isolated child process with a stub token verifier and an explicitly unavailable ADC file path; it exercises the real Firestore provider without real credentials, metadata services, or a live database. AI-assisted output was checked against the repository and tested rather than treated as automatically correct.

AI-generated changes are reviewed and tested before use.

## Current Implementation Status

The project is an incremental MVP. The frontend contains real shared community posts/comments and clearly marked prototype posts, profiles, journey milestones, follows, and career guidance. Shared community records and private application, goal, resume, and skill records use separate Firestore paths. The Career page includes the authenticated application tracker, Career Goals, Career Dashboard, Resume metadata, and Skills tracker.

- **Implemented on this branch, not yet deployed:** Authenticated, validated community post/comment endpoints and authenticated frontend integration; transactional owner-only post deletion; private application, career-goal, resume-metadata, and skills CRUD; the Career Dashboard and client-side application filters. Automated tests pass. Local Firestore integration, manual browser verification, and production deployment and verification remain pending.
- **Prototype only:** Sample posts and their likes, comments, and saves; saved-post and follow interactions; sample profiles and trends; My Journey and non-tracker Career guidance remain illustrative or browser-local experiences.
- **Planned:** Verify Firestore operations with local ADC and the existing Cloud Run runtime identity; add browser DOM and live integration coverage; implement future private-data APIs, moderation, and remaining personal features. Goal, resume, and skill APIs are covered by mocked persistence tests, not live Firestore integration. Firestore Security Rules and IAM were not changed.

### Completed Development Milestones

The following pull requests have been merged into `main`:

1. [PR #1 — Frontend foundation](https://github.com/dufol/NextChapter-Capstone/pull/1): brought the existing NextChapter frontend into the capstone repository.
2. [PR #2 — Express backend](https://github.com/dufol/NextChapter-Capstone/pull/2): established the Express service, explicit frontend routes, and API health endpoint.
3. [PR #3 — Firebase authentication](https://github.com/dufol/NextChapter-Capstone/pull/3): added the client-side registration, sign-in, sign-out, password-reset, and authentication-state flows, with account-scoped prototype storage.
4. [PR #4 — Docker containerization](https://github.com/dufol/NextChapter-Capstone/pull/4): added the production Docker image, `.dockerignore`, and local Docker Compose setup.

After these code milestones, the service was manually deployed to Cloud Run for the Unit 12 MVP. The deployment was performed from Cloud Shell and is not an automated CI/CD pipeline.

### Run Locally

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

### Backend Authentication (SCRUM-9)

The Express backend now protects `GET /api/me` with Firebase ID-token verification. It returns only the UID from verified token claims. `/api/health` and the explicit frontend routes remain public. Invalid, malformed, or expired tokens receive HTTP 401; if verification cannot be performed, the middleware fails closed with HTTP 503 and does not expose verifier details.

`auth.js` exports `authenticatedApiRequest(path, options)`, implemented in `authenticated-api.mjs`. It obtains the signed-in user's ID token from Firebase Auth for each request, rejects external origins, and configures Fetch to reject redirects rather than follow them with authentication headers. The helper does not manually persist tokens. Existing registration, login, logout, password-reset, and session-restoration behavior is unchanged.

Firebase Admin is initialized once, lazily, for project `nextchapter-capstone` using Application Default Credentials (ADC). Before starting Firestore operations, the backend asynchronously resolves its configured ADC credential. Concurrent provider calls share initialization; successful setup is cached, and failed credential preflight can be retried. The Firebase Admin SDK retains responsibility for refreshing credentials; the backend does not cache access tokens itself. Public health and frontend routes do not initialize Firestore. ID-token verification uses the configured Firebase project and Firebase signing certificates. The Jest tests inject a token verifier and do not need credentials or network access. Locally, ADC represents a Google Cloud identity and is separate from the browser's Firebase user. On Cloud Run, ADC uses the service's attached runtime service account; no service-account key is needed. The GitHub deployment identity is separate, and this change does not modify IAM. Token signature and expiration are verified; revocation checks are not enabled.

The backend uses `firebase-admin@14.7.0` with `@firebase/database-compat@2.1.7` and `@firebase/database-types@1.0.22` overrides. Those semver-compatible releases keep the resolved Firebase dependency tree within Node.js 22's declared engine support. Several newer versions allowed by the broader Firebase ranges (including Database Compat 2.1.8+) require Node.js 24.12+. Recheck the engine ranges and production audit when updating these overrides:

```sh
npm --prefix backend ci --engine-strict
npm --prefix backend audit --omit=dev
```

### Private Job-Application API (SCRUM-10 / SCRUM-27)

This branch adds an authenticated CRUD API for private job applications. The Firestore path is `users/{verifiedUid}/jobApplications/{recordId}`. The UID comes only from the verified Firebase ID token in `req.auth.uid`; clients cannot select an owner in a URL or payload, and ownership fields or unknown fields are rejected. Because Firebase Admin bypasses Firestore Security Rules, authorization is enforced in the Express router and data-access layer.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/job-applications` | List records belonging to the authenticated user |
| `POST` | `/api/job-applications` | Create a record with a server-generated ID and timestamps |
| `GET` | `/api/job-applications/:recordId` | Retrieve one of the authenticated user's records |
| `PATCH` | `/api/job-applications/:recordId` | Update allowed fields on one of the authenticated user's records |
| `DELETE` | `/api/job-applications/:recordId` | Delete one of the authenticated user's records |

The allowlisted fields are `company`, `position`, `status`, `location`, `jobUrl`, `notes`, `appliedAt`, and the separate nullable `deadline`. Both date fields accept strict calendar dates in `YYYY-MM-DD` format or `null`; `appliedAt` is the date the application was submitted, while `deadline` is the application deadline. Existing records without a deadline are returned with `deadline: null`. Status is limited to `saved`, `applied`, `interviewing`, `offer`, `rejected`, or `withdrawn`. Text is trimmed, control characters are removed, and values are length-bounded; URLs must be credential-free HTTP(S) URLs. Record IDs are restricted to safe path characters. Verified UIDs are rejected unless they are valid single Firestore document path segments; their identity is never trimmed, encoded, or otherwise normalized. Record creation uses Firestore's create-only operation, so an ID collision cannot overwrite an existing record. Responses expose only the allowlisted record fields plus the document ID and server timestamps. Text is stored as plain text, so any future UI must render it through `textContent` or an HTML-escaping helper rather than treating it as markup.

The Firebase Admin Firestore client is initialized lazily through the existing ADC-backed project app. The ADC credential preflight is awaited before Firestore operations; it prevents the reproduced missing-credentials crash, and the isolated child-process regression verifies a generic HTTP 503 while the process remains alive and health stays available. Ordinary database operation errors also return a generic 503; logs contain only an error code/name, never tokens, user data, credentials, or raw error messages. Other asynchronous Firestore SDK or gRPC initialization failures after successful credential preflight have not been fully exercised and may still present process-level reliability risks.

The installed versions are `firebase-admin@14.7.0` and its `@google-cloud/firestore@9.4.1` dependency. The public Admin API supports `initializeFirestore(app, settings)`; its `preferRest: true` setting selects the HTTP/1.1 REST fallback until an operation requiring gRPC is used. The Firestore 9.4.1 API documents snapshot listeners as the operation requiring gRPC, while this backend uses reads, writes, queries, batches, and transactions. The installed SDK routes transactions through its normal unary request path, so they remain eligible for the REST fallback; this backend does not use snapshot listeners. The SDK's `initializeIfNeeded()` promise is marked private/internal and is not a supported application preflight hook. Therefore the smallest supported alternative to avoid the gRPC initialization path is to initialize Firestore with `preferRest: true`. Its behavior still needs verification against the project's Firestore before rollout. No transport setting has been changed without approval, and the post-preflight gRPC process-reliability risk remains until this option is approved and integration-tested.

The Career page uses the authenticated API for a private job and internship tracker with application creation, listing, editing, status changes, deletion, and client-side filtering by All Applications or any supported status. Filtering uses the user's already-loaded records without additional API requests; the match count is shown relative to the total, and summary counts remain based on all applications. A clear-filter action and a distinct no-match state are provided. The filter module currently loads during the authentication bootstrap; if it fails to load, the application may not initialize. The tracker never writes application records or Firebase tokens to browser storage; existing account-scoped community `localStorage` data is unchanged. The tracker clears its in-memory state when authentication changes and ignores API responses from an earlier account or Career-page visit. The full suite passes with 165 Jest tests and 10 Node.js tests. The previously deployed backend's CRUD ownership and persistence were manually verified; this branch's deadline support, local Firestore integration, and frontend have not yet had manual browser or post-deployment verification. Token revocation checks, pagination, and rate limiting are not implemented. This feature does not configure Firestore, modify IAM, or change Firestore Security Rules.

### Private Career Goals and Career Dashboard (SCRUM-23 / SCRUM-34)

Career goals are stored separately from applications and community data at `users/{verifiedUid}/careerGoals/{goalId}`. The API derives the UID only from verified Firebase authentication; unknown fields, client ownership/timestamps, unsafe IDs, invalid statuses, whitespace-only text, oversized content, and malformed or impossible calendar dates are rejected. Creation uses server-generated IDs and timestamps. Titles are limited to 120 characters and descriptions to 2,000 characters; `targetDate` is optional and uses strict `YYYY-MM-DD` dates. Goal statuses are `Not Started`, `In Progress`, and `Completed`. Firebase Admin bypasses Firestore Security Rules, so the Express route's verified-UID scoping is the authorization boundary.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `GET` | `/api/career-goals` | List goals belonging to the authenticated user |
| `POST` | `/api/career-goals` | Create a private goal with server-generated timestamps |
| `PATCH` | `/api/career-goals/:goalId` | Update allowed goal fields, including status |
| `DELETE` | `/api/career-goals/:goalId` | Delete one of the authenticated user's goals |

The Career page now shows application totals and counts for Saved, Applied, Interviewing, Offer, Rejected, and Withdrawn, plus total, completed, incomplete, and percentage-complete goals. The dashboard calculates from the complete loaded application and goal records, not the selected application filter. Pending or failed data loads are labeled as such instead of being presented as zero counts; a confirmed empty list displays zero and a 0% goal completion rate. Successful application or goal mutations update the in-memory records used for the summary. Goal creation, viewing, status updates, and deletion are private; no goal or completed milestone is automatically published.

My Journey retains its clearly labeled sample milestones. They are not yet connected to the private Career Goals records; the Career page is the source of truth for goals. The goals and dashboard use the existing asynchronous Firebase Admin provider and authenticated API helper. Local Firestore integration, browser DOM testing, and production verification remain pending; mocked tests do not establish live Firestore persistence or Cloud Run access. No new dependency, Firestore rule, IAM permission, transport, or CI/CD change was introduced.

### Resume and Skills Tracker (SCRUM-38)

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

Automated API tests use a shared in-memory Firestore mock across app instances to verify CRUD, validation, persistence behavior, UID isolation, and sanitized failures. They do not prove live Firestore persistence or runtime permissions. Local Firestore integration and browser verification remain pending.

### Shared Community Posts and Comments (SCRUM-14 / SCRUM-18)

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

The queries use Firestore's default single-field indexes; no custom composite index is added by this implementation. Live Firestore behavior, index availability, and transaction conflict handling have not yet been verified against the project database. Content moderation, reporting, and API rate limiting are not implemented.

The existing community feed and composer now use the authenticated API for shared posts and comments. Shared cards show author, content, category, creation date, and owner-only delete controls. User-generated text is rendered through the existing HTML-escaping helper. Feed and comment pagination, loading/empty/error states, duplicate-submit guards, and account-generation checks are included. Feed request generations and mutation versions prevent an older list response from replacing a newly created post or restoring a deleted post; stale results are discarded and offer a manual refresh rather than triggering unbounded automatic fetching. Empty states distinguish an exhausted feed from currently loaded results when more pages are available. Legacy/sample posts and their comments are clearly marked local demos and are not migrated. Likes, saves, follows, sample profiles, trend counts, and other demonstration interactions remain browser-local; they do not affect shared Firestore posts.

Automated tests cover token requirements, invalid tokens, author spoofing, validation, shared visibility across accounts, a shared in-memory backing store across app instances, comments, owner-only deletion, cleanup retry after one deletion batch succeeds and a later batch fails, tombstone inaccessibility, owner-only retry-marker cleanup, Firestore timestamp cursor bounds, pagination, and sanitized storage failures. The partial-cleanup recovery test uses a deterministic in-memory Firestore mock; its serialized transaction execution does not model Firestore's real transaction conflicts, retries, or persistence. Automated browser DOM testing is not implemented. Local Firestore integration was deferred because local ADC and Google Cloud CLI were unavailable; production browser and Firestore verification remain pending.

### Automated Backend Tests

From the repository root, install the backend dependencies and run the test suite:

```sh
npm --prefix backend ci
npm --prefix backend test
```

`npm test` runs Jest in a single process with the Node.js test environment, then runs the authenticated API helper and application-filter/dashboard tests with Node's built-in test runner. The current suite has 165 Jest tests and 10 Node.js tests (3 API helper tests and 7 filter/dashboard tests). Automated coverage exercises backend operations, community and private career-record APIs through deterministic in-memory Firestore mocks, the authenticated API helper, pure frontend filtering and dashboard-summary logic, and delivery of the filter module; automated browser DOM and interaction testing is not implemented. DOM interactions, account switching, responsive layout, and CRUD flows in a browser require manual verification. Supertest imports the Express app directly, so those tests do not bind the production port or need Firebase credentials, live Firestore, external Firebase requests, or Google Cloud access. The suite covers health and frontend routes; `/api/me` authentication; job-application, goal, resume, and skill CRUD and validation; owner isolation, persistence across app instances using shared mock stores, date validation, allowlisted fields, and sanitized failures; community authentication, identity, validation, shared visibility, comments, owner deletion, partial cleanup failure/retry, bounded batches, tombstones, pagination including timestamp precision and range validation, and sanitized failures; UID isolation and spoofing; safe database and initialization failure responses; provider concurrency and retry; child-process survival without ADC; and external API URL/redirect protections. Filter/dashboard tests cover all application stages independent of the active filter, zero-record summaries, goal completion percentages, and summary updates after record changes. Community and private career-record persistence/transaction tests use deterministic in-memory mocks and do not establish live Firestore semantics. A separate child-process test supplies an explicitly nonexistent ADC file path and does not access real credentials, metadata services, or a live database. These tests do not prove live Firestore IAM, rules, or Cloud Run connectivity. Local integration and production browser/Firestore verification remain pending.

The token-verifier dependency and Firestore provider are injected in the API unit tests. The isolated missing-ADC regression uses the real provider with a stub token verifier and a deliberately nonexistent credentials-file path; it confirms that the reproduced missing-credentials failure returns 503 without terminating the backend. No test uses real credentials, external metadata services, or a live Firestore database. Local Firestore integration testing was deferred because local ADC and the Google Cloud CLI were unavailable. Production browser and Firestore functionality verification remain pending.

GitHub Copilot assisted with outlining backend community tests, adding injectable Firestore boundaries, implementing verified-author validation, bounded post/comment queries, transactional deletion and retry, and integrating the shared feed with the existing authenticated API helper. It also helped add account-scoped stale-response guards, safe rendering, separate local-demo labels, and automated tests for community API operations. For career development, Copilot assisted with verified-UID-scoped goal, resume, and skill CRUD, strict field/date validation, stale-response guards, full-record dashboard calculations, responsive Career forms, and regression tests. Automated tests do not rely on Copilot or external services at execution time.

### Continuous Integration (SCRUM-64)

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs the backend Jest/Supertest suite on pushes to all branches and pull requests targeting `main`. It uses an Ubuntu runner with Node.js 22, caches npm dependencies using `backend/package-lock.json`, installs with `npm ci` in `backend`, and runs `npm test`. A failing test exits non-zero and prevents deployment. Candidate and production health checks verify application availability through `/api/health`; they do not authenticate or verify Firestore access. A successful CI/CD health check therefore does not establish that the Cloud Run runtime identity can access Firestore.

To see results, open the repository's **Actions** tab and select **NextChapter CI/CD**. Pull requests and non-main branch pushes run tests only. The deployment job depends on successful tests and is limited to pushes to `refs/heads/main`.

GitHub Copilot assisted with drafting the trigger and job structure, selecting the lockfile-based npm cache path and backend working directory, and checking the test job's read-only permissions. The workflow was checked against the existing local npm scripts and tests.

### Continuous Deployment to Cloud Run (SCRUM-65 / SCRUM-66)

The existing workflow extends the test job with a separate production deployment job. It uses the existing root `Dockerfile` and Cloud Run service; it does not create another service, change the public access policy, change IAM, or configure Firestore.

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

GitHub Copilot assisted with extending the existing test-only workflow rather than adding a second workflow; gating deployment on successful tests and `main` pushes; limiting OIDC permissions; and drafting the SHA-tagged image, candidate health checks, traffic promotion, and rollback steps. After Cloud Run rejected the original full-SHA traffic tag due to its combined service/tag length, Copilot helped shorten the traffic tag while retaining the full image SHA. PR #9 was successfully deployed by workflow #12. The Firestore API changes on this branch have not been deployed and do not change the workflow, WIF/IAM bindings, or Cloud Run configuration.

### Google Cloud Run Deployment

The initial deployment used Google Cloud project `nextchapter-capstone` and Cloud Run service `nextchapter` in `us-central1`. It was deployed manually from Cloud Shell using source deployment; Cloud Build built the source using the repository's existing `Dockerfile`, with Artifact Registry used for the built image. Future main-branch updates are configured to use the GitHub Actions container-image workflow described above.

Current deployment configuration:

| Setting | Value |
| --- | --- |
| Service URL | [https://nextchapter-966173512445.us-central1.run.app](https://nextchapter-966173512445.us-central1.run.app) |
| Health endpoint | [https://nextchapter-966173512445.us-central1.run.app/api/health](https://nextchapter-966173512445.us-central1.run.app/api/health) |
| Project / service | `nextchapter-capstone` / `nextchapter` |
| Region / revision | `us-central1` / `nextchapter-00001-jj4` |
| Traffic | 100% to the deployed revision |
| Container port | `8080` (Cloud Run provides the `PORT` environment variable) |
| Memory / CPU | `512 MiB` / `1` vCPU |
| Minimum / maximum instances | `0` / `2` |

Example commands for a subsequent **manual** source deployment from the repository root in Cloud Shell:

```sh
gcloud config set project nextchapter-capstone

gcloud run deploy nextchapter \
  --source . \
  --region us-central1 \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 2 \
  --allow-unauthenticated
```

`gcloud run deploy --source .` invokes the source build flow; Cloud Build builds the application using the repository's `Dockerfile`, and the build image is stored in Artifact Registry. The command above is provided for reproducibility; it has not been run as part of this README update. To inspect the service URL and check its health:

```sh
gcloud run services describe nextchapter \
  --region us-central1 \
  --format='value(status.url)'

curl -i https://nextchapter-966173512445.us-central1.run.app/api/health
```

The health endpoint returned HTTP 200 with `{"status":"healthy","application":"NextChapter"}` when checked. The project owner also manually verified the deployed application navigation and pages. These are manual smoke checks, not an automated browser test suite.

#### Deployment Challenges and Resolutions

- **Local ADC configuration:** Firestore-backed tracker requests require local Application Default Credentials. If ADC is missing, the backend now returns a generic HTTP 503 and continues serving health checks; configure ADC with `gcloud auth application-default login` and restart the backend. Cloud Run uses its attached runtime service account instead.
- **Google Cloud CLI unavailable locally:** The local development environment did not have a usable `gcloud` CLI, so the source deployment was run manually from Google Cloud Shell instead.
- **Initial billing configuration:** Google Cloud billing had to be configured for the project before the Cloud Build, Artifact Registry, and Cloud Run deployment flow could complete.

The Firebase Web App configuration in `firebase-config.js` is client-side configuration, not a service-account credential. Do not add Firebase Admin private keys or other service-account credentials to the frontend, Docker image, or repository.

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

Local container checks: the image built successfully with `npm ci --omit=dev` and npm reported zero vulnerabilities. The Compose service became healthy on host port `8082`; `/api/health` returned `{"status":"healthy","application":"NextChapter"}`; the frontend, CSS, application scripts, and Firebase module routes returned HTTP 200; backend file paths were not served; and the runtime used the non-root `node` user. Browser checks confirmed that Firebase SDK 13.5.0 modules loaded and the sign-in interface initialized without browser console errors.

Authentication foundation container validation: the Linux/amd64 image also built with the Node.js 22 runtime, Firebase Admin app/auth modules loaded in the container, and unauthenticated `/api/me` returned HTTP 401 while the health and homepage routes remained public. This smoke check does not verify a live Firebase token or Cloud Run runtime credentials.

Firestore, career-goal, resume/skills, and community container validation for this branch: the Linux/amd64 image includes the Firestore data-access, job-application, career-goal, resume/skills, and community route modules. Automated route tests use mock Firestore providers; no live Firestore database, Cloud Run identity, or production API was contacted.

### Unit 14 and Future Improvements

Prioritized work for the next development milestone:

1. **Job-application persistence rollout:** Manually verify the tracker in a browser, confirm Firestore is initialized and the existing Cloud Run runtime identity has approved access, then deploy and verify this branch. Add pagination and production integration coverage; Admin SDK routes must continue enforcing ownership because they bypass Firestore rules.
2. **Student Community:** Verify shared post and comment persistence in Firestore and in a browser; add moderation, reporting, and broader community interactions. Likes, saves, and follows are still local/demo features.
3. **My Journey:** Build a personal, private-by-default timeline for milestones and reflections, connect existing private goals intentionally, and add sharing controls.
4. **Job and Internship Tracker:** The current branch implements the application UI and API for records, deadlines, statuses, and notes. Manual browser and production verification remain pending; follow-up scheduling and richer interview tools are future enhancements.
5. **Resume/Skills Tracker:** Resume metadata and skill records are implemented on this branch; file uploads, external storage, resume generation, and richer professional-development integrations remain future work. Browser and production verification are pending.
6. **Automated quality and delivery:** Add automated browser DOM coverage and live Firestore integration tests; monitor the existing workflow's rollback path. PR #9's authentication deployment succeeded in workflow #12; this branch's community, tracker, goals, dashboard, resume, and skills changes have not been merged or deployed.
7. **Operational readiness:** Establish suitable monitoring, billing alerts, and a test/staging workflow before expanding usage.

## Project Resources

- **Jira Project:** [NextChapter Project](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)

- **Confluence Documentation:** [NextChapter Project Documentation](https://ldufo54.atlassian.net/wiki/spaces/NC/pages/720897/Project+Overview)
- **GitHub Repository:** [dufol/NextChapter-Capstone](https://github.com/dufol/NextChapter-Capstone)
- **Live Application:** [NextChapter on Cloud Run](https://nextchapter-966173512445.us-central1.run.app)

## Developer

Lalise Dufo
