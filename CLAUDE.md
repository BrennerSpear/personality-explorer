# CLAUDE.md - Personality Explorer

## Project Overview

Personality Explorer is a Next.js application built with the T3 Stack that serves as a PromptLayer integration dashboard for managing AI personality templates and chat interactions. The application combines AI model access through OpenRouter with prompt management via PromptLayer and includes voice transcription capabilities using Deepgram.

## Tech Stack

- **Framework**: Next.js 15.2.3 with Pages Router
- **Language**: TypeScript with strict configuration
- **Styling**: Tailwind CSS v4.0.15
- **Database**: PostgreSQL with Prisma ORM
- **API Layer**: tRPC for type-safe API routes
- **State Management**: TanStack Query (@tanstack/react-query)
- **Linting/Formatting**: Biome (configured for 2-space indentation, semicolons as needed)
- **Package Manager**: pnpm
- **Font**: Geist (Google Fonts)

## Key Integrations

- **PromptLayer**: Template management and prompt execution tracking
- **OpenRouter**: Multi-model AI provider access (Claude, GPT-4, Llama, etc.)
- **Deepgram**: Real-time voice transcription
- **Radix UI**: Accessible components (HoverCard)

## Common Development Commands

```bash
# Development
pnpm dev                 # Start development server with Turbo (NEVER USE, only the human runs the server.)

# Code Quality
pnpm lint               # Run Biome linting with auto-fixes
pnpm typecheck          # TypeScript type checking
pnpm precommit          # Run typecheck and lint (pre-commit hook)

```

## Architecture Overview

### Directory Structure

```
src/
├── env.js              # Environment validation with @t3-oss/env-nextjs
├── hooks/              # Custom React hooks
│   └── useDeepgram.ts # Voice transcription hook
├── pages/              # Next.js Pages Router
│   ├── _app.tsx       # App wrapper with tRPC
│   ├── index.tsx      # Dashboard homepage
│   ├── api/           # API routes
│   │   ├── trpc/      # tRPC handler
│   │   └── deepgram/  # Deepgram authentication
│   └── templates/     # Template detail pages
│       └── [name].tsx # Dynamic template page with chat
├── server/            # Backend server code
│   ├── api/           # tRPC API layer
│   │   ├── root.ts    # Main router
│   │   ├── trpc.ts    # tRPC setup and context
│   │   └── routers/   # API route handlers
│   │       ├── chat.ts        # OpenRouter chat integration
│   │       ├── post.ts        # Basic CRUD operations
│   │       └── promptLayer.ts # PromptLayer operations
│   └── db.ts          # Prisma database client
├── styles/            # Global CSS
└── utils/             # Utility functions
    └── api.ts         # tRPC client setup
```

### Core Architecture Patterns

#### 1. tRPC API Layer
- **Location**: `src/server/api/`
- **Purpose**: Type-safe API routes with automatic TypeScript inference
- **Key Features**:
  - Centralized router in `root.ts`
  - Context creation with database access
  - Public procedures with timing middleware
  - Superjson transformer for serialization
  - Automatic error handling with Zod validation

#### 2. Pages Router Structure
- **Location**: `src/pages/`
- **Pattern**: File-based routing with dynamic routes
- **Key Pages**:
  - `index.tsx`: Dashboard with template listing and API overview
  - `templates/[name].tsx`: Interactive template chat interface
  - `api/trpc/[trpc].ts`: tRPC API handler
  - `api/deepgram/auth.ts`: Deepgram authentication endpoint

#### 3. External Service Integration
- **PromptLayer**: Template management, request logging, and execution tracking
- **OpenRouter**: Multi-model AI provider with streaming support
- **Deepgram**: Real-time voice transcription with WebSocket connection

#### 4. State Management
- **Query State**: TanStack Query with tRPC integration
- **Component State**: React hooks for local UI state
- **Form State**: Controlled inputs with TypeScript validation

## Key Features

### 1. Template Management
- Browse and view PromptLayer templates
- Template versioning and metadata display
- System prompt visualization with hover cards
- Template execution with variable substitution

### 2. Multi-Model Chat Interface
- Support for 10+ AI models through OpenRouter
- Real-time streaming chat responses
- Voice input with Deepgram transcription
- System message integration from templates

### 3. Voice Transcription
- Real-time voice-to-text with Deepgram
- WebSocket-based streaming transcription
- Interim and final transcript handling
- Audio processing with Web Audio API

### 4. PromptLayer Integration
- Template retrieval and management
- Request logging and tracking
- Metadata and scoring capabilities
- Group and workflow management

## Environment Configuration

Required environment variables (defined in `src/env.js`):
- `DATABASE_URL`: PostgreSQL connection string
- `PROMPTLAYER_API_KEY`: PromptLayer API key
- `OPENROUTER_API_KEY`: OpenRouter API key
- `DEEPGRAM_API_KEY`: Deepgram API key
- `NODE_ENV`: Environment (development/test/production)

## Development Patterns

### 1. Type Safety
- Strict TypeScript configuration
- Zod schema validation for API inputs
- tRPC provides end-to-end type safety
- Prisma generates database types

### 2. Error Handling
- tRPC error formatting with Zod error details
- Try-catch blocks in API procedures
- User-friendly error messages in UI
- Console logging for debugging

### 3. Code Organization
- Modular router structure
- Custom hooks for complex logic
- Separation of concerns between server and client
- Reusable utility functions

### 4. Specific typescript rules
- don't ever user `any`. always specify the correct type
- use `for ... each` instead of `.forEach` 

## Database Schema

Current schema includes:
- **Post**: Basic model with id, name, timestamps, and name index
- **Prisma Client**: Auto-generated with PostgreSQL provider

## Deployment

- **Target Platform**: Vercel (optimized for serverless)
- **Build Command**: `pnpm build`
- **Environment**: Production environment variables required
- **Database**: PostgreSQL (configured via `DATABASE_URL`)

## Development Guidelines

1. **Code Style**: Follow Biome configuration (2-space indentation, semicolons as needed)
2. **Type Safety**: Use TypeScript strictly, leverage tRPC for API type safety
3. **Error Handling**: Implement proper error handling in both API and UI
4. **Testing**: Run `pnpm check` and `pnpm typecheck` before commits
5. **Database**: Use Prisma for database operations and migrations

### Package and external API usage
- use the typescript-lsp to discover a package's functions and parameters
- research the docs to understand the canonical way to use the package

## Architecture Considerations

## Git Workflow - Merging PRs from Worktree Branches

When working with git worktrees and merging PRs, follow these steps:

### 0. Creating a New Worktree

When creating a new worktree for a feature branch:

```bash
# From the main git directory
git worktree add -b claude/<feature-name> ../<feature-name> main

# Copy the .env file from main directory to the new worktree
cp .env ../<feature-name>/.env
```

**Important:** The `.env` file is not tracked in git for security reasons, so you must manually copy it to each new worktree.

### 1. Merging a PR

**From the main git directory:**
```bash
# View the PR details
gh pr view <PR_NUMBER>

# Merge with squash (creates single commit)
gh pr merge <PR_NUMBER> --squash --delete-branch
```

This creates a single clean commit on main containing all changes from the PR, maintaining a linear history without merge commits.

**Important:** Always use `gh pr merge` instead of manually merging and pushing. This ensures:
- The PR is properly closed
- The merge is recorded in GitHub's history
- Branch protection rules are respected
- CI/CD checks are verified

### 2. Cleaning Up Worktree After Merge

After the PR is merged, clean up the local worktree:

```bash
# From the main git directory
cd /path/to/main/git/directory

# Remove the worktree
git worktree remove <worktree-name>

# Delete the local branch (if not already deleted by gh pr merge)
git branch -d claude/<feature-name>

# Verify cleanup
git worktree list  # Should not show the removed worktree
git branch         # Should not show the deleted branch
```

### 3. Common Mistakes to Avoid

- **Don't** merge locally and push directly to main - this bypasses the PR
- **Don't** use `git merge` or `git rebase` locally for PR branches
- **Don't** forget to clean up worktrees after merging