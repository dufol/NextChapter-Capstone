# NextChapter

**Your journey. Their inspiration. The next generation.**

## Project Description

NextChapter is a student community and career development application designed to help college students and recent graduates connect, share experiences, celebrate achievements, and manage their academic and professional journeys.

This project builds upon an existing frontend application that I previously developed using GitHub Copilot. For my capstone project, I plan to expand NextChapter into a full-stack web application that combines student networking with career management tools.

## Core Features

- **Student Community:** Share experiences, achievements, advice, and connect with other students.
- **Career Dashboard:** Set career goals and track personal and professional progress.
- **Job and Internship Tracker:** Manage applications, deadlines, interviews, and application statuses.
- **Resume and Skills Tracker:** Organize resume versions and track professional skills and development.

## Minimum Viable Product (MVP)

- User registration and secure authentication.
- Application navigation.
- Creating and viewing community posts.
- Basic job and internship tracking.
- Persistent database storage.
- Docker containerization and initial cloud deployment.

Additional features will be implemented in later sprints.

## Planned Technology Stack

- **Frontend:** HTML, CSS, and JavaScript
- **Backend:** Node.js and Express.js
- **Database:** Cloud Firestore
- **Authentication:** Firebase Authentication
- **Testing:** Jest and Supertest
- **Containerization:** Docker and Docker Compose
- **CI/CD:** GitHub Actions
- **Deployment:** Google Cloud Run
- **Version Control:** Git and GitHub
- **Project Management:** Jira
- **Documentation:** Confluence
- **AI Development Tools:** GitHub Copilot and ChatGPT

## Privacy and Security

Users will have control over the information they share with the student community. Personal career goals, job applications, resume information, and skills records will remain private and accessible only to authorized users.

## AI-Assisted Development

GitHub Copilot and ChatGPT assist with code generation, debugging, testing, and documentation. Examples from this containerization work include:

- Generating the multi-stage Node.js 22 `Dockerfile`, including `npm ci --omit=dev`, explicit frontend file copies, and the non-root runtime user.
- Creating `.dockerignore` rules for local dependencies, environment files, and private credential formats.
- Creating `docker-compose.yml` with host port `8082` mapped to container port `8080` and a health check for `/api/health`.
- Reviewing the Express entry point and validating the image, frontend/module routes, Firebase initialization, and health endpoint in the container.

AI-generated changes are reviewed and tested before use.

## Current Implementation Status

The project is an incremental MVP. The frontend currently contains an interactive prototype with sample community posts, profiles, journey milestones, and career advice. These samples are not real user content or Firestore records.

- **Existing:** Responsive HTML/CSS/JavaScript interface, Express health endpoint, Firebase Email/Password authentication integration, per-account browser storage for prototype interactions, and a Node.js 22 Docker/Compose setup.
- **Partially implemented:** Registration, login, logout, and password reset use Firebase Authentication after the Web App configuration is added to `firebase-config.js`. Demo posts, likes, and follows are temporary `localStorage` data on the current browser; they are not shared with the community or stored in Firestore.
- **Planned:** Secure backend authorization, Firestore persistence, real community interactions, private journey milestones, application tracking, and deployment automation.

### Run Locally

1. Replace the placeholder values in `firebase-config.js` with the Firebase **Web App** configuration from Project settings. This browser configuration is public; do not put service-account credentials or private keys in the frontend.
2. Confirm Email/Password sign-in is enabled in Firebase Authentication.
3. From the repository root, run:

   ```sh
   npm --prefix backend install
   npm --prefix backend run dev
   ```

4. Open `http://localhost:8080`. The app checks Firebase Authentication state before showing the prototype. The backend health endpoint is `http://localhost:8080/api/health`.

The app does not initialize Firebase Admin or use Firestore yet. Firebase client authentication alone does not authorize protected Express endpoints or replace Firestore security rules.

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

Container checks on this branch: the image builds successfully; the Compose service responds on host port `8082`; `/api/health` returns `{"status":"healthy","application":"NextChapter"}`; frontend and Firebase module routes respond; Firebase Authentication initializes using the configured Web SDK; and the runtime user is non-root.

### Recommended Future Branches

Prioritized development beyond this authentication branch:

1. **Secure backend authorization and Firestore integration:** Verify Firebase ID tokens on protected API routes and enforce per-user access in Firestore security rules before persisting private data.
2. **Student Community:** Replace sample feed content with moderated, persistent student posts and supportive interactions.
3. **My Journey:** Add private-by-default milestones, reflections, skills, and goals with intentional sharing controls.
4. **Job and Internship Tracker:** Add personal applications, deadlines, interviews, follow-ups, and notes.
5. **Career Dashboard:** Summarize a student's goals and progress using their own saved milestones and applications.
6. **Resume and Skills Tracker:** Manage resume versions and connect documented skills to journey milestones and career goals.
7. **Containerization, deployment, testing, and CI/CD:** Add Docker/Compose, Cloud Run deployment, automated tests, and GitHub Actions after the core data and authorization flows are defined.

## Project Resources

- **Jira Project:** [NextChapter Project](https://ldufo54.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)

- **Confluence Documentation:** [NextChapter Project Documentation](https://ldufo54.atlassian.net/wiki/spaces/NC/pages/720897/Project+Overview)
- **Live Application:** Pending deployment

## Developer

Lalise Dufo
