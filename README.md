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

The MVP demonstrates the application flow and authentication, but several screens remain prototypes. It does **not** yet provide Firestore persistence, protected application-data APIs, or shared multi-user community data. GitHub Actions is configured for backend CI and main-branch Cloud Run deployment; the deployment workflow still needs a successful remote run to validate its Google Cloud integration.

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
- **Prototype only:** Sample community content and browser-local post, saved-post, profile, and interaction data.
- **Not implemented yet:** Persistent database storage, real shared community posts, server-side ownership checks for user data, and a working job and internship tracker.

Additional application features and secure data persistence are planned for later development.

## Planned Technology Stack

- **Frontend:** HTML, CSS, and JavaScript
- **Backend:** Node.js and Express.js
- **Database:** Cloud Firestore (planned; not currently integrated)
- **Authentication:** Firebase Authentication (client-side flows and backend token verification for `/api/me`; authorization for user-data APIs remains planned)
- **Testing:** Jest and Supertest (backend test suite implemented)
- **Containerization:** Docker and Docker Compose
- **CI/CD:** GitHub Actions (backend test CI and main-branch deployment workflow configured; remote deployment verification pending)
- **Deployment:** Google Cloud Run (initial manual source deployment completed)
- **Version Control:** Git and GitHub
- **Project Management:** Jira
- **Documentation:** Confluence
- **AI Development Tools:** GitHub Copilot and ChatGPT

## Privacy and Security

The product is intended to give users control over information shared with the community. The current prototype is not a secure data platform: some demo interactions are stored in browser `localStorage`, scoped by Firebase user ID, and are not synchronized between devices. The backend verifies tokens only for `/api/me`; there is no Firestore persistence or server-side authorization for application data. Do not treat the prototype's local data or UI as an authorization boundary. Private career goals, applications, resume information, and skills data still require secure backend ownership checks before they can be considered private.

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

- The multi-stage Node.js 22 `Dockerfile`, including `npm ci --omit=dev`, explicit copies of the required frontend files, and the non-root `node` runtime user.
- `.dockerignore` rules excluding local dependencies, environment files, and private credential formats, and `docker-compose.yml` mapping host port `8082` to container port `8080` with a health check.
- The Cloud Run workflow safeguards, including a traffic tag formed from `ci-` plus the first seven commit-SHA characters, a check that the tag and service name together stay within Cloud Run's 46-character limit, and use of the full commit SHA for the Docker image tag.

GitHub Copilot supported in-editor code completion and implementation refinement. ChatGPT helped break down the project tasks, reason through the Firebase initialization failure, review containerization and deployment choices, and draft testing and documentation. The Firebase initialization issue was diagnosed as a stale local Express process serving an older route table; restarting the server loaded the updated explicit JavaScript module routes. AI-assisted output was checked against the repository and tested rather than treated as automatically correct.

AI-generated changes are reviewed and tested before use.

## Current Implementation Status

The project is an incremental MVP. The frontend currently contains an interactive prototype with sample community posts, profiles, journey milestones, and career advice. These samples are not real user content or Firestore records.

- **Existing:** Responsive HTML/CSS/JavaScript interface and application navigation; public Express `/api/health` and protected `/api/me` identity endpoint; Firebase Email/Password client authentication and backend ID-token verification; account-UID-scoped browser storage for prototype interactions; Node.js 22 Docker/Compose setup; initial Cloud Run service.
- **Partially implemented:** Registration, login, logout, and password reset are wired to Firebase Authentication when the Firebase Web App configuration is present in `firebase-config.js`. The feed, saved posts, profile editing, and interactions operate on sample content and temporary browser storage; they are not shared across users or persisted to Firestore. The My Journey and Career pages are illustrative experiences, not a persisted milestone timeline or personalized career dashboard.
- **Planned:** Server-side ownership and authorization for data APIs, Firestore integration and security rules, real shared community features, private journey milestones, job and internship tracking, expanded authentication/integration coverage, and CI/CD.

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
3. From the repository root, run:

   ```sh
   npm --prefix backend install
   npm --prefix backend run dev
   ```

4. Open `http://localhost:8080`. The app checks Firebase Authentication state before showing the prototype. The backend health endpoint is `http://localhost:8080/api/health`.

The frontend Firebase configuration is public Web App configuration, not a service-account credential. Do not put Firebase Admin keys in the frontend or repository.

### Backend Authentication (SCRUM-9)

The Express backend now protects `GET /api/me` with Firebase ID-token verification. It returns only the UID from verified token claims. `/api/health` and the explicit frontend routes remain public. Invalid, malformed, or expired tokens receive HTTP 401; if verification cannot be performed, the middleware fails closed with HTTP 503 and does not expose verifier details.

`auth.js` exports `authenticatedApiRequest(path, options)`, implemented in `authenticated-api.mjs`. It obtains the signed-in user's ID token from Firebase Auth for each request, rejects external origins, and configures Fetch to reject redirects rather than follow them with authentication headers. The helper does not manually persist tokens. Existing registration, login, logout, password-reset, and session-restoration behavior is unchanged.

Firebase Admin is initialized once, lazily, for project `nextchapter-capstone` using Application Default Credentials (ADC). For local authenticated API requests, configure ADC with `gcloud auth application-default login`; without ADC, the server and public routes still work, while `/api/me` fails closed if verification cannot be performed. The Jest tests inject a token verifier and do not need credentials or network access. In Cloud Run, ADC uses the service's attached runtime identity; no service-account key is needed. The GitHub deployment identity is separate, and this change does not modify IAM. Token signature and expiration are verified; revocation checks are not enabled.

The backend uses `firebase-admin@14.7.0` with `@firebase/database-compat@2.1.7` and `@firebase/database-types@1.0.22` overrides. Those semver-compatible releases keep the resolved Firebase dependency tree within Node.js 22's declared engine support. Several newer versions allowed by the broader Firebase ranges (including Database Compat 2.1.8+) require Node.js 24.12+. Recheck the engine ranges and production audit when updating these overrides:

```sh
npm --prefix backend ci --engine-strict
npm --prefix backend audit --omit=dev
```

This is only the authentication foundation: Firestore and persistent application-data APIs are not implemented. Firebase Admin bypasses Firestore Security Rules, so future Admin-backed data routes must enforce authorization and ownership in Express.

### Automated Backend Tests

From the repository root, install the backend dependencies and run the test suite:

```sh
npm --prefix backend ci
npm --prefix backend test
```

`npm test` runs Jest in a single process with the Node.js test environment, then runs the focused authenticated API helper tests with Node's built-in test runner. Supertest imports the Express app directly, so backend tests do not bind the production port or need a running server, Firebase credentials, external Firebase requests, or Google Cloud access. The suite covers the health response, homepage and static/module routes, unknown API routes, non-public backend/environment paths, malformed JSON responses, CORS parsing, `/api/me` authentication (missing/malformed/invalid/expired tokens, verified identity, spoofed UID parameters, verifier failure, and public-route access), external URL rejection, and redirect refusal.

The token-verifier dependency is injected in tests; no test uses real Firebase credentials or verifies a live Firebase token. Firestore access and ownership of persisted records are not implemented or tested.

GitHub Copilot assisted with outlining the Supertest cases, adding an injectable Firebase token-verification boundary, and writing regression tests for invalid credentials, verified UID handling, request-parameter spoofing, and fail-closed verifier errors. It also helped shape the same-origin frontend token helper and review the Node 22-compatible Admin dependency overrides. The final code and tests were checked locally; tests do not rely on Copilot or external services at execution time.

### Continuous Integration (SCRUM-64)

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs the backend Jest/Supertest suite on pushes to all branches and pull requests targeting `main`. It uses an Ubuntu runner with Node.js 22, caches npm dependencies using `backend/package-lock.json`, installs with `npm ci` in `backend`, and runs `npm test`. A failing test exits non-zero and prevents deployment.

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

GitHub Copilot assisted with extending the existing test-only workflow rather than adding a second workflow; gating the deployment job on successful tests and `main` pushes; limiting OIDC permissions to deployment; and drafting the SHA-tagged Buildx image, candidate health retries, runtime-setting fingerprint, traffic promotion, and rollback steps. After Cloud Run rejected the original full-SHA traffic tag because the combined service/tag length exceeded 46 characters, Copilot helped shorten only that tag to `ci-` plus seven SHA characters and add a pre-deployment length check. The Docker image still uses the full commit SHA for traceability. The action versions and command options were checked against their manifests and Cloud Run CLI documentation. The remote deployment workflow has **not** been run from this local change, so its WIF/IAM bindings, registry access, and Cloud Run behavior still require confirmation in GitHub Actions.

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

- **Firebase initialization error:** The local browser displayed “Sign-in is temporarily unavailable” because the process on port `8080` was an older Express server that did not have the new explicit `/auth.js` and `/firebase-config.js` routes. Restarting Express loaded the current routes and resolved the module-loading problem; authentication was not bypassed.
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

The multi-stage `Dockerfile` uses Node.js 22, runs `npm ci --omit=dev` for production dependencies, copies only the server, authentication modules, and required frontend files, and runs as the non-root `node` user. The container defaults to port `8080`; Cloud Run can supply its `PORT` environment variable. Firebase Web SDK configuration remains in `firebase-config.js` and is public client configuration, not a private key. Do not add service-account credentials or `.env` files to the image. `.dockerignore` excludes those files and local dependencies.

Local container checks: the image built successfully with `npm ci --omit=dev` and npm reported zero vulnerabilities. The Compose service became healthy on host port `8082`; `/api/health` returned `{"status":"healthy","application":"NextChapter"}`; the frontend, CSS, application scripts, and Firebase module routes returned HTTP 200; backend file paths were not served; and the runtime used the non-root `node` user. Browser checks confirmed that Firebase SDK 13.5.0 modules loaded and the sign-in interface initialized without browser console errors.

Authentication foundation container validation: the Linux/amd64 image also built with the Node.js 22 runtime, Firebase Admin app/auth modules loaded in the container, and unauthenticated `/api/me` returned HTTP 401 while the health and homepage routes remained public. This smoke check does not verify a live Firebase token or Cloud Run runtime credentials.

### Unit 14 and Future Improvements

Prioritized work for the next development milestone:

1. **Secure backend authorization and Firestore integration:** Extend the `/api/me` token-verification foundation to user-data routes and enforce per-user ownership in the server before storing private data. Admin SDK calls bypass Firestore rules, so authorization must be enforced by the API; separately test any direct client Firestore access against security rules.
2. **Student Community:** Replace demo feed content with persistent, shared student posts and supportive interactions, with appropriate moderation and safe rendering.
3. **My Journey:** Build a personal, private-by-default timeline for milestones, reflections, skills, and goals, with intentional sharing controls.
4. **Job and Internship Tracker:** Add personal applications, deadlines, interviews, follow-ups, and notes.
5. **Career Dashboard and Resume/Skills Tracker:** Connect goals and progress to milestones, applications, skills, and resume versions.
6. **Automated quality and delivery:** Expand tests to cover authenticated browser behavior and future API integrations; validate the new main-branch deployment workflow in GitHub Actions and monitor its rollback path. Backend test CI is implemented; the container-based Cloud Run deployment workflow is configured but has not yet been remotely verified.
7. **Operational readiness:** Establish suitable monitoring, billing alerts, and a test/staging workflow before expanding usage.

## Project Resources

- **Jira Project:** [NextChapter Project](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)

- **Confluence Documentation:** [NextChapter Project Documentation](https://ldufo54.atlassian.net/wiki/spaces/NC/pages/720897/Project+Overview)
- **GitHub Repository:** [dufol/NextChapter-Capstone](https://github.com/dufol/NextChapter-Capstone)
- **Live Application:** [NextChapter on Cloud Run](https://nextchapter-966173512445.us-central1.run.app)

## Developer

Lalise Dufo
