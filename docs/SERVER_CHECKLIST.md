# Server checklist

Steps for the first real staging server. Practise first with `bash scripts/practise-release.sh`.

## You need

- A Linux server with at least 4 GB of memory (the virus scanner alone uses more than 1 GB), Docker 20.10 or later, Node 24, curl and Git.
- A domain name that points to the server, with HTTPS.
- An email service, when real email should go out. Staging catches all email in Mailpit.

## Set up the server

1. Send HTTPS traffic for the domain to `127.0.0.1:3101`. Open only ports 80, 443 and SSH in the firewall.
2. Choose a private folder outside the repository, such as `/srv/jobboard`, and create `/srv/jobboard/state` in it.
3. Create the settings file. It holds every password, so keep a copy in a password manager.

   ```bash
   bash scripts/create-staging-settings.sh /srv/jobboard/settings.env https://staging.example.com
   ```

4. Create `/srv/jobboard/backups` for the daily backups. Later, add it to the `staging` environment on GitHub as the variable `STAGING_BACKUP_DIR`.
5. For error alerts, add `MONITORING_STACK=stderr,slack`, `LOG_SLACK_WEBHOOK_URL` and `LOG_SLACK_LEVEL=error` to that file. [The backend README](../backend/README.md) has a command that sends a test alert.

## Connect GitHub

The repository is public, and a runner on your server executes code from it. Before you connect one:

1. In **Settings → Actions → General**, require approval for workflows from all outside contributors.
2. Create the environment `staging`, allow only the `main` branch, and add yourself as a required reviewer.
3. Register the runner with the label `jobboard-staging`, under its own user account.
4. Add the values listed under [Staging release](../README.md#staging-release).

## Release

1. Run the CI workflow from `main` with `release_staging` turned on.
2. Open the site, sign in and check the job list.
3. Backups start by themselves and are test-restored every day. Have them copied to another place as well: open a storage account, add the `BACKUP_COPY_…` settings, and keep the password outside the server. See [the backup steps](../backend/README.md#back-up-and-restore-applications-and-resumes).
4. Try `bash scripts/deploy-jobboard-staging.sh --rollback` once there have been two releases.
