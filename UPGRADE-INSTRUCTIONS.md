# DevTrack account and profile upgrade

This package updates the existing DevTrack project with:
- Full name collected during new account registration.
- A nullable `users.full_name` database migration, preserving all existing accounts.
- Authenticated `GET /users/me` and `PATCH /users/me` endpoints.
- A dedicated `/dashboard/profile` page where the signed-in user can edit their full name.
- Dashboard initials and account label loaded from the authenticated profile endpoint.
- The old workspace dropdown removed; the top-right avatar and sidebar account link open the profile page.
- Existing email/password login remains unchanged. Existing accounts can sign in and add their name from Profile.

## Important data-safety notes

- The migration only adds a nullable column; it does not delete or rewrite users, projects, or tasks.
- Do not run `docker compose down -v`.
- The old email/password login flow remains valid.
- Existing accounts have `full_name = NULL` until they save a name on the Profile page.

## Install

1. Back up your database before applying any schema change. From the project root, for example:

   ```powershell
   docker exec devtrack-db pg_dump -U devtrack_user -d devtrack -Fc -f /tmp/devtrack-before-profile.dump
   docker cp devtrack-db:/tmp/devtrack-before-profile.dump .\devtrack-before-profile.dump
   ```

2. Stop the frontend dev server with `Ctrl+C`. Keep your PostgreSQL volume; do not remove it.

3. Replace the matching files in your existing project with the files in this package. Keep your local `.env` files and secrets; they are not included here. Do not replace your database volume.

4. From the project root:

   ```powershell
   docker compose up -d --build
   docker compose logs api --tail 80
   ```

   The API container runs `python -m alembic upgrade head` at startup. Confirm it reports the new revision `b7c4d91e2a10`.

5. In a second PowerShell window:

   ```powershell
   cd .\frontend
   npm install
   npm run dev
   ```

6. Open `http://localhost:3000/register` to create a new account with full name, email, and password. Existing users should sign in at `/login`, then open Profile and add their name.

## Verify

- API docs: http://localhost:8000/docs
- Profile API: `GET /users/me` and `PATCH /users/me` (requires Bearer token)
- Profile page: http://localhost:3000/dashboard/profile

## Notes

This package was prepared from the source ZIP provided for this task. The source archive included a duplicate nested `frontend/frontend` tree and local environment/build folders; this upgrade package contains the active outer `frontend` source tree only. Local secrets, database dumps, `.git`, `.venv`, `node_modules`, and `.next` are intentionally excluded. The app source was inspected and backend Python syntax-compiled; a live database/browser integration test could not be run in this environment.
