# Mortgage Document Checker schema

## Tables

| Table | What one row means |
| --- | --- |
| `profiles` | An Auth user's display name and app role. Signup creates an applicant profile. The migration also creates applicant profiles for existing Auth users. |
| `applications` | One mortgage application. `created_by` identifies its owner. It starts as a draft and records when it was created and last updated. |
| `documents` | One uploaded ID, paystub, or bank statement. The row links the application to a private PDF and tracks extraction as pending, done, or failed. |
| `extractions` | One extraction result for a document, including the model, extracted fields and confidence values. Multiple runs can be recorded for the same PDF. |
| `flags` | One finding from a TypeScript rule. It records severity, evidence, reviewer-facing text, and any resolution or override. |
| `audit_log` | One recorded action on an application, with its actor, details and time. To correct an entry, append another entry. |

## Who can do what

Row Level Security applies to all six tables. Signed-out clients have no access. Reviewers can manage profiles, applications, documents, extractions, flags, and objects in the private `documents` bucket. Reviewers can read audit entries and append entries under their own user ID.

Applicants can create and read their own applications and document rows, and upload and read the matching PDFs. New applicant-created applications must be drafts and new document rows must be pending. Applicants have no update or delete permissions, and no direct access to profiles, extraction results, flags, or audit entries.

Audit entries reject updates, deletes, and truncation, including ordinary service-role operations. An application or Auth user referenced by an audit entry cannot be deleted. Deleting an eligible application removes its document rows, extraction results and flags. Storage files have a separate lifecycle. Delete their objects through the Storage API before removing document rows or applications. An Auth user who owns applications must have those applications reassigned or removed before deletion.

Application code must append audit entries when recording reviewer actions. For an operation such as approval with a reason, write the status change and audit entry in one database transaction. The migration supplies the schema and permissions for that workflow.

## Uploading a PDF

1. Generate a document UUID. Construct the object name as `<application-uuid>/<document-uuid>.pdf` using lowercase UUIDs. The bucket name is separate.
2. Insert the document row with that UUID, the application ID, document type, and exact object name in `storage_path`. The database checks that the path matches the row.
3. Upload the PDF to the private `documents` bucket at that name using the signed-in user's session. Use a new upload with upsert disabled. If the upload fails before creating the object, retry at the same path.

## Applying the migration

The migration targets a Supabase project with Auth and Storage already initialized. It expects the six application tables and the `documents` bucket to be new. Review any existing policies on `storage.objects` that could grant broader access to this bucket.

1. Open the intended Supabase project and confirm the project name or reference.
2. Open **SQL Editor**, start a new query, and paste the complete contents of [the migration](../supabase/migrations/20261208000100_mortgage_schema.sql).
3. Run it once. The statements are wrapped in one transaction. Check **Table Editor** for the six tables and **Storage** for the private `documents` bucket.

If the project already uses Supabase CLI migration history, apply the file through that workflow instead. From the repository root, link the intended project with `supabase link --project-ref <project-ref>`, inspect the pending list with `supabase db push --dry-run`, then run `supabase db push` when the list is correct. Choose one application method to avoid applying the same migration twice.

### First reviewer

Sign up a user and copy their UUID from **Authentication → Users**. A trusted administrator can then run the following in SQL Editor after replacing the placeholder. Signup metadata can supply a display name only. It cannot grant reviewer access.

```sql
update public.profiles
set role = 'reviewer'
where id = '<reviewer-auth-user-uuid>'::uuid
returning id, role;
```

### Checking access after applying

Use two fictional applicant accounts and one reviewer in a development project. Exercise requests with each user's session because the SQL Editor normally runs with elevated privileges.

- Applicant A can create a draft, register a pending document, upload the PDF, and read it. Applicant B cannot list or download A's document or upload to A's path.
- An applicant cannot create an approved application, create a completed extraction, change their role, overwrite a PDF, or read flags or audit entries.
- A reviewer can read both applications, resolve a flag, and append an audit entry as themselves. Attempts to edit or delete the entry or delete its parent application must fail.
