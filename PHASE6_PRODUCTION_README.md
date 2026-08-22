# INIF Phase 6 — WhatsApp + Backups + Real Authentication

This build upgrades the Phase 6 prototype into a server-backed deployment package.

## Included
- Real admin login with server-side password hashing (`crypto.scrypt`).
- HttpOnly, SameSite session cookie with server-side session storage.
- CSRF token protection for authenticated write requests.
- Protected `/admin` routes.
- Server-side content API for announcements, admissions, gallery and media metadata.
- Public website reads published content from the API.
- WhatsApp click-to-chat integration via `wa.me`.
- Optional WhatsApp Cloud API adapter when `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_API_TOKEN` are supplied.
- Admin WhatsApp settings.
- Automatic content backups every 6 hours plus a rolling retention policy.
- Manual backup endpoint from the admin API.
- Activity log persisted server-side.
- Security headers and input validation.
- Health endpoint: `/api/health`.

## First login
The package initializes the first admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` on first startup. **Change the default password before production deployment.**

Default development credentials in this package are:
- Email: `admin@inif.edu.ng`
- Password: `ChangeMe-Immediately-2026!`

Set environment variables to different credentials for production.

## Run
```bash
node server.js
```
Then open `http://localhost:8080`.

## WhatsApp
Without Cloud API credentials, public users get a WhatsApp click-to-chat link. For automated outbound Cloud API messages, set:
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_API_TOKEN`

## Production note
The dependency-free JSON content store is deliberately used so the package can run immediately without external packages. Before high-volume production use, migrate `data/content.json` to PostgreSQL/MySQL while keeping the same API contract.
