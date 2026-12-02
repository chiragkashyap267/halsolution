# Deploy on GitHub pushes

Repository: https://github.com/chiragkashyap267/halsolution

The workflow `.github/workflows/deploy-godaddy.yml` builds the stylesheet, packages only public runtime files and uploads them with certificate-verified explicit FTPS. It runs on pushes to `main` or manually from the Actions tab. It never deletes remote files or uploads database/SMS secrets.

## One-time setup

1. In GoDaddy cPanel, open **FTP Accounts**. Use a dedicated deployment account restricted to `/home/cu61msoznt20/public_html`. Record its full FTP username and the server hostname shown under FTP client configuration. Use the hostname rather than an IP so TLS certificate verification works.
2. Open the GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**.
3. Add:

| Secret | Value |
| --- | --- |
| `GODADDY_FTP_HOST` | Retained for reference; workflow uses the verified server `p3plzcpnl454193.prod.phx3.secureserver.net` because `ftp.halsolution.com` has no DNS record |
| `GODADDY_FTP_USER` | Full username of the dedicated deployment account |
| `GODADDY_FTP_PASSWORD` | That account's password |
| `GODADDY_FTP_DIR` | `/` when the FTP account is already restricted to public_html; otherwise use the existing website directory exposed to that FTP account |

Do not use the GoDaddy account sign-in password or database password. Enter credentials directly into GitHub Secrets, not chat, source files or screenshots. This setup gives this repository's main-branch workflow permission to overwrite the site's public files.

4. Commit and push the site fixes, package-lock.json, scripts, stylesheet sources and workflow to GitHub `main`.
5. Open **Actions → Deploy website to GoDaddy** and inspect the first run. A successful run ends with public homepage and PHP content checks. If TLS verification or FTP login fails, correct the hostname/account settings; do not disable TLS checks.

After this setup, subsequent pushes to `main` publish automatically. Database/OTP credentials remain private on GoDaddy; configuring deployment does not enable SMS sign-in. Because remote deletion is disabled, obsolete server files must be reviewed separately if a future change removes a page or API route.
