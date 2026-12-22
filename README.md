# Spring Path

An interactive Spring Boot curriculum for a React developer with some Java/OOP and Express experience. The course uses Java 21, Spring Boot 3.5.x, Spring MVC, Maven and PostgreSQL.

## Run

Use Node.js 22.24+ (or a current Node LTS) and npm.

```sh
npm ci
npm run dev -- --port 5177
```

## Verify and serve a production build

```sh
npm test
npm run build
npm start
```

The production server listens on `0.0.0.0:4173`. Set `PORT` to use another port. Windows users can set it with PowerShell's `$env:PORT` before running `npm start`.

## GitHub Pages

In [Settings → Pages](https://github.com/jtest0001/java-spring-boot-course/settings/pages), set the publishing source to **GitHub Actions**. The **Deploy to GitHub Pages** workflow publishes [Spring Path](https://jtest0001.github.io/java-spring-boot-course/) on pushes to `main` and can also be run manually from the Actions tab.

## Included

- 12 modules, 48 lessons, 12 hands-on labs, 24 quiz questions; approximately 64 hours.
- Java syntax and OOP, tooling, dependency injection, MVC, validation, persistence, transactions, security, React integration, testing and operations.
- Six side-by-side Express/Spring comparisons and four request-lifecycle scenarios.
- A 20-milestone fullstack Taskboard capstone tracker.
- Browser-local progress, notes, quiz results and pacing, with JSON backup export/import and reset.
- Responsive navigation, keyboard-accessible dialogs, local fonts, app manifest and PNG icons.

This is a learning application, not a Java runtime or a supplied Taskboard backend. Java examples omit imports and some supporting declarations; learners build the labs in their own local project. The lifecycle is an educational simulation. Browser data is local to each device and origin; no cloud progress sync or service worker is provided.

## Structure

- `src/course.ts`: curriculum, focused code references, labs and answer keys.
- `src/labs.ts`: Express comparisons and lifecycle explanations.
- `src/progress.ts`: validated browser-state parser and defaults.
- `src/App.tsx`: interactive course experience.
- `src/style.css`: a subject-specific green showroom layout over `@devin/ds-kit` controls.
- `server.mjs`: dependency-free production static server with path confinement.

The UI uses the vendored Devin design-system kit, not an existing product brand. The tarball is checked in so `npm ci` is reproducible.

Devin App hosting depends on its managing session remaining unarchived. A visit can wake a sleeping session; archiving the session takes the app offline until it is restored or redeployed.
