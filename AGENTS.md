# Agent Instructions

Welcome, Agent. To ensure consistency and quality in this repository, please follow these guidelines:

## Coding Standards

- **TypeScript Only**: All new logic and components must be written in TypeScript (`.ts`).
- **Vanilla Web Components**: We use standard Web Components. Do not use 3rd party component libraries or frameworks (e.g., Lit, React, Vue).
- **No Runtime Dependencies**: Do not add 3rd party libraries to the runtime. 3rd party libraries are only allowed in `devDependencies` for tooling (e.g., Vite, Playwright, TypeScript).
- **Clean Vanilla Implementation**: Aim for a clean, simple, and standard-compliant implementation.

## Development Workflow

- **TDD (Test-Driven Development)**: Write tests before or alongside your code changes. Ensure that all new features and bug fixes are covered by tests.
- **Validation**: Before committing any changes, you must run the validation suite:
  ```bash
  npm run validate
  ```
  This command runs type checking, builds the project, and executes all tests.
- **Changelog**: Every significant change must be documented in `CHANGELOG.md`. Update it before you submit your work.

## GitHub Actions

- The CI pipeline runs `npm run validate` on every push to any branch and on all pull requests to `main`. Ensure your changes pass this suite locally before pushing.
