# Recruitment Implementation Plan

**Goal:** Deliver a standalone, trilingual recruitment app backed by Convex.

**Architecture:** Convex queries expose availability; transactional mutations handle submissions and capacity. Researcher functions validate identity on the server.

**Tech Stack:** Convex, TypeScript, Vitest, browser frontend.

- [ ] Write and run failing backend tests for capacity, retries, and access.
- [ ] Implement and validate the schema and transactional API on synthetic data.
- [ ] Build the student and researcher interfaces and connect deployment authentication.
- [ ] Verify two-browser live updates and no disclosure before opening recruitment.
