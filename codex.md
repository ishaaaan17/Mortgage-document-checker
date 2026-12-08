# Mortgage Document Checker

## Reviewer workflow

A loan reviewer uploads PDFs of government IDs, paystubs, and bank statements for a mortgage application. A small Python worker converts each PDF to Markdown and preserves its tables. The AI model extracts fields from the Markdown.

A deterministic rules engine compares the fields and raises flags for missing documents, name mismatches, income mismatches, expired IDs, stale documents, employer mismatches, and low confidence. The reviewer inspects the flags and approves or rejects the application with a reason. Record every action in an append-only audit log.

## Stack

- Next.js App Router with TypeScript in strict mode
- Supabase for Postgres, Auth, Storage, and Row Level Security
- Tailwind CSS with shadcn/ui
- Python for PDF conversion and the Anthropic API for field extraction
- Zod for validation and Vitest for tests

## Project rules

1. Use AI only to extract fields. Implement all flags as plain TypeScript functions in `src/lib/rules`. Only a human reviewer can approve or reject an application.
2. Use entirely fictional sample data. Never use real personal data.
3. Never commit secrets. Store them in `.env.local`, exclude it from Git, and maintain a secret-free `.env.example` with placeholder values.
4. Write small, typed functions. Validate every model output with Zod before using any extracted fields.
5. After each task, run typecheck, lint, and tests. Report the results and explain the changes in plain language.
6. Ask the project owner before adding any new dependency.
7. Maintain `docs/AI_MISTAKES.md`. For each confirmed bug from AI-generated code, briefly record what went wrong, how we caught it, and how we fixed it. Include only bugs that actually occurred.
