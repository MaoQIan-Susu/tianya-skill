# Task Breakdown

## Phase 1 - Repo foundation
- initialize pnpm monorepo
- add TypeScript base config
- add linting and formatting
- add shared package
- add Prisma schema
- add env loading
- add seed pipeline

## Phase 2 - Shared contracts
- define enums
- define Zod schemas
- define API DTOs
- define site spec schema
- define execution trace schema

## Phase 3 - API server
- create health endpoint
- create skills endpoints
- create training session endpoints
- create upload metadata endpoints
- create draft endpoints
- create execution endpoints

## Phase 4 - Web console
- build dashboard
- build skill detail page
- build materials collection page
- build extracted facts review page
- build draft review page
- build execution run page

## Phase 5 - Extension MVP
- capture current tab metadata
- capture screenshots
- capture DOM snapshots
- capture user actions
- send training step data to API

## Phase 6 - Agent package
- training-to-spec transformer
- materials checklist generator
- file-to-field mapping pipeline
- draft generator
- conflict detector

## Phase 7 - Automation package
- load skill version
- convert spec steps to executor actions
- implement fill/select/click/upload/navigation actions
- checkpoint pausing
- screenshot capture
- error logging

## Phase 8 - Demo site and fixtures
- create local demo workflow website
- add sample skill seed
- add sample files
- add mock extracted facts

## Phase 9 - Polish
- README
- local setup docs
- architecture docs
- TODO list for productionization
