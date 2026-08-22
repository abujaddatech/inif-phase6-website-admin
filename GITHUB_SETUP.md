# GitHub Setup — INIF Phase 6

This repository is safe to publish because runtime data and secrets are excluded from Git.

## Important

Do NOT commit `.env`, `data/users.json`, `data/content.json`, or `data/backups/*.json`.

### Local development

```bash
npm install
NODE_ENV=development ADMIN_USERNAME=admin ADMIN_PASSWORD=123456 node server.js
```

The development default is `admin / 123456` unless overridden by environment variables.

### Production

Production requires `ADMIN_PASSWORD` to be supplied through the hosting provider's environment variables. The server refuses to start in production when it is missing.

Recommended production variables:

- `NODE_ENV=production`
- `ADMIN_USERNAME=admin`
- `ADMIN_PASSWORD=<strong unique password>`
- `ADMIN_EMAIL=<school admin email>`
- `WHATSAPP_NUMBER=<school WhatsApp number>`
- `WHATSAPP_PHONE_NUMBER_ID=<optional>`
- `WHATSAPP_API_TOKEN=<optional>`
