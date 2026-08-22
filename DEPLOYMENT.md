# Deployment checklist

1. Use Node.js 18+.
2. Copy `.env.example` to `.env` and set a strong unique `ADMIN_PASSWORD`.
3. Set `NODE_ENV=production` and `PORT` as required by the host.
4. Set `WHATSAPP_NUMBER` to the school's real WhatsApp number in international format without `+`.
5. Optional: add WhatsApp Cloud API credentials if automated outbound messages are required.
6. Run `node server.js` behind the hosting provider's HTTPS/TLS layer.
7. Confirm `/api/health` returns `ok: true`.
8. Sign in through `/admin/login.html`.
9. Change the default development credentials before exposing the server publicly.
10. Verify backups are being created in `data/backups/` and configure external storage for production disaster recovery.

## Important
The package intentionally has no third-party runtime dependencies, so it can be started immediately. The JSON content store is suitable for this deployment prototype and low-volume use. For multi-admin/high-volume production, replace the JSON store with PostgreSQL/MySQL while keeping the API contract.
