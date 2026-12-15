# Railway deployment

Production runs the official `keygen/api` image. Railway does not build this
repository. The repository holds the upstream source of the deployed version
and the Railway configuration in `railway.ts`.

## What runs

| Service | Source | Command | Limits |
|---|---|---|---|
| `web` | `keygen/api:v1.7.5`, pinned by digest | Image default (`entrypoint.sh web`) | 1 vCPU, 1 GB |
| `worker` | Same image and digest | `/app/scripts/entrypoint.sh worker` | 0.5 vCPU, 500 MB |
| `Redis` | Railway Redis, 5 GB volume | See `railway.ts` | 1 vCPU, 1 GB |

`railway.ts` does not manage variables (`variables: { managed: false }`).
Variables and secrets stay in Railway. Do not write them into this file.

## Check the configuration

1. Install the SDK in this folder:

   ```bash
   cd .railway && npm ci
   ```

2. Run the plan from the repository root. Run the `railway` binary directly,
   not through a wrapper such as `nix run` or `npx`, because the SDK reads the
   CLI version from the invoked executable:

   ```bash
   railway link --project keygen-api --environment production
   railway config plan
   ```

   Expected result: `Your Railway configuration is already up to date.`

`railway config plan` does not change Railway. Run `railway config apply` only
after you review the plan.

## Upgrade Keygen

1. Read the upstream release notes and the new migrations.
2. Merge the upstream release tag into `master`.
3. Change the image tag and digest of `web` and `worker` in `railway.ts`.
   Always use the same digest for both services.
4. If the release has migrations, set a temporary `MIGRATION_DATABASE_URL`
   variable on `web` for a role that owns the tables. The database user of
   `web` cannot run migrations. Then set a temporary `preDeploy` on `web`:

   ```sh
   /bin/sh -c 'cd /app && export DATABASE_URL="$MIGRATION_DATABASE_URL" PGOPTIONS="-c lock_timeout=10s" && bundle exec rails db:migrate && bundle exec rails db:seed'
   ```
5. Run `railway config plan`, then `railway config apply`.
6. Deploy `worker` immediately after `web`. An old worker fails on job classes
   that only the new version has.
7. Remove the temporary `preDeploy` and `MIGRATION_DATABASE_URL`. Then reset
   the password of the migration role.

## Roll back

If a release added `NOT NULL` constraints, a rollback of the image alone makes
writes fail. First remove those constraints, then roll back `web` and
`worker` in Railway.

The tag `legacy-pre-v1.7.5` marks the last source that Railway built before
the change to the official image.
