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

The MVP demonstrates the application flow and authentication, but several screens remain prototypes. It does **not** yet provide Firestore persistence, protected backend APIs, shared multi-user community data, or automated deployment. Backend test CI is now configured; cloud deployment remains manual. These incomplete application features and deployment automation are planned work.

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
- **Not implemented yet:** Persistent database storage, real shared community posts, server-side authorization, and a working job and internship tracker.

Additional application features and secure data persistence are planned for later development.

## Planned Technology Stack

- **Frontend:** HTML, CSS, and JavaScript
- **Backend:** Node.js and Express.js
- **Database:** Cloud Firestore (planned; not currently integrated)
- **Authentication:** Firebase Authentication (client-side integration implemented; backend authorization remains planned)
- **Testing:** Jest and Supertest (backend test suite implemented)
- **Containerization:** Docker and Docker Compose
- **CI/CD:** GitHub Actions (backend test CI implemented; automated deployment planned)
- **Deployment:** Google Cloud Run (initial manual source deployment completed)
- **Version Control:** Git and GitHub
- **Project Management:** Jira
- **Documentation:** Confluence
- **AI Development Tools:** GitHub Copilot and ChatGPT

## Privacy and Security

The product is intended to give users control over information shared with the community. The current prototype is not a secure data platform: some demo interactions are stored in browser `localStorage`, scoped by Firebase user ID, and are not synchronized between devices. There is no Firestore persistence or server-side verification of Firebase ID tokens. Do not treat the prototype's local data or UI as an authorization boundary. Private career goals, applications, resume information, and skills data still require secure backend authorization and database rules before they can be considered private.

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

GitHub Copilot supported in-editor code completion and implementation refinement. ChatGPT helped break down the project tasks, reason through the Firebase initialization failure, review containerization and deployment choices, and draft testing and documentation. The Firebase initialization issue was diagnosed as a stale local Express process serving an older route table; restarting the server loaded the updated explicit JavaScript module routes. AI-assisted output was checked against the repository and tested rather than treated as automatically correct.

AI-generated changes are reviewed and tested before use.

## Current Implementation Status

The project is an incremental MVP. The frontend currently contains an interactive prototype with sample community posts, profiles, journey milestones, and career advice. These samples are not real user content or Firestore records.

- **Existing:** Responsive HTML/CSS/JavaScript interface and application navigation; Express `/api/health` endpoint; Firebase Email/Password client authentication; account-UID-scoped browser storage for prototype interactions; Node.js 22 Docker/Compose setup; initial Cloud Run service.
- **Partially implemented:** Registration, login, logout, and password reset are wired to Firebase Authentication when the Firebase Web App configuration is present in `firebase-config.js`. The feed, saved posts, profile editing, and interactions operate on sample content and temporary browser storage; they are not shared across users or persisted to Firestore. The My Journey and Career pages are illustrative experiences, not a persisted milestone timeline or personalized career dashboard.
- **Planned:** Server-side token verification and authorization, Firestore integration and security rules, real shared community features, private journey milestones, job and internship tracking, expanded authentication/integration coverage, and CI/CD.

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

The app does not initialize Firebase Admin or use Firestore yet. Firebase client authentication alone does not authorize protected Express endpoints or replace Firestore security rules.

### Automated Backend Tests

From the repository root, install the backend dependencies and run the test suite:

```sh
npm --prefix backend ci
npm --prefix backend test
```

Jest runs in a single process with the Node.js test environment for predictable local and CI execution. Supertest imports the Express app directly, so tests do not bind the production port or need a running server, Firebase credentials, external Firebase requests, or Google Cloud access. The suite covers the health response, homepage and static/module routes, unknown API routes, non-public backend/environment paths, malformed JSON responses, and the CORS-origin parsing helper.

Authentication-related coverage is intentionally limited to verifying that the existing Firebase authentication module and public web configuration routes are served. The browser Firebase sign-in flows are not exercised by these backend tests. Backend authorization, Firebase ID-token verification, and Firestore access have not been implemented or tested.

GitHub Copilot assisted with outlining the Supertest cases, generating route and access-control regression checks, and iterating on malformed-JSON and CORS parsing tests after running Jest. The final tests were reviewed against the current Express routes and run locally; no test relies on Copilot or network services at execution time.

### Continuous Integration (SCRUM-64)

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs the backend Jest/Supertest suite on pushes to all branches and pull requests targeting `main`. It uses an Ubuntu runner with Node.js 22, caches npm dependencies using `backend/package-lock.json`, installs with `npm ci` in `backend`, and runs `npm test`. A failing test exits non-zero and fails the workflow job.

To see results, open the repository's **Actions** tab and select **Backend CI**. The workflow has read-only repository permissions and requires no Firebase credentials, Google Cloud authentication, or deployment secrets. GCP authentication and automated deployment remain out of scope for SCRUM-65 and SCRUM-66.

GitHub Copilot assisted with drafting the trigger and job structure, selecting the lockfile-based npm cache path and backend working directory, and checking that the workflow only runs tests with read-only permissions. The workflow was then checked against the existing local npm scripts and tests.

### Google Cloud Run Deployment

The initial deployment uses Google Cloud project `nextchapter-capstone` and Cloud Run service `nextchapter` in `us-central1`. It was deployed manually from Cloud Shell using source deployment; Cloud Build built the source using the repository's existing `Dockerfile`, with Artifact Registry used for the built image.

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

The multi-stage `Dockerfile` uses Node.js 22, runs `npm ci --omit=dev` for production dependencies, copies only the server and required frontend files, and runs as the non-root `node` user. The container defaults to port `8080`; Cloud Run can supply its `PORT` environment variable. Firebase Web SDK configuration remains in `firebase-config.js` and is public client configuration, not a private key. Do not add service-account credentials or `.env` files to the image. `.dockerignore` excludes those files and local dependencies.

Local container checks: the image built successfully with `npm ci --omit=dev` and npm reported zero vulnerabilities. The Compose service became healthy on host port `8082`; `/api/health` returned `{"status":"healthy","application":"NextChapter"}`; the frontend, CSS, application scripts, and Firebase module routes returned HTTP 200; backend file paths were not served; and the runtime used the non-root `node` user. Browser checks confirmed that Firebase SDK 13.5.0 modules loaded and the sign-in interface initialized without browser console errors.

### Unit 14 and Future Improvements

Prioritized work for the next development milestone:

1. **Secure backend authorization and Firestore integration:** Verify Firebase ID tokens on protected API routes and enforce per-user access with Firestore security rules before storing private data.
2. **Student Community:** Replace demo feed content with persistent, shared student posts and supportive interactions, with appropriate moderation and safe rendering.
3. **My Journey:** Build a personal, private-by-default timeline for milestones, reflections, skills, and goals, with intentional sharing controls.
4. **Job and Internship Tracker:** Add personal applications, deadlines, interviews, follow-ups, and notes.
5. **Career Dashboard and Resume/Skills Tracker:** Connect goals and progress to milestones, applications, skills, and resume versions.
6. **Automated quality and delivery:** Expand tests to cover authenticated browser behavior and future API integrations; add a controlled deployment workflow. Backend test CI is implemented, but the current Cloud Run deployment is manual and automated deployment is not implemented.
7. **Operational readiness:** Establish suitable monitoring, billing alerts, and a test/staging workflow before expanding usage.

## Project Resources

- **Jira Project:** [NextChapter Project](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)

- **Confluence Documentation:** [NextChapter Project Documentation](https://ldufo54.atlassian.net/wiki/spaces/NC/pages/720897/Project+Overview)
- **GitHub Repository:** [dufol/NextChapter-Capstone](https://github.com/dufol/NextChapter-Capstone)
- **Live Application:** [NextChapter on Cloud Run](https://nextchapter-966173512445.us-central1.run.app)

## Developer

Lalise Dufo
