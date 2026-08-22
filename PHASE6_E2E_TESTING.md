# INIF Phase 6 — End-to-End Testing

## Result

**PASS — fixes applied and regression-tested.**

The public website and Admin Portal were tested against an isolated Node.js server.

### Public routes
- Home, About, Programs, Admissions, Gallery, Announcements, Contact, Search, Portal: HTTP 200
- Unknown route: HTTP 404 with the custom INIF 404 page

### Admin
- Invalid login rejected
- Valid login accepted
- Protected admin API rejected after logout
- Logout requires CSRF
- Session cookie is HttpOnly, SameSite=Strict, and Secure in production
- Production startup rejects the packaged default password

### Content integration
- Draft announcement stays hidden from the public API
- Publishing makes it visible
- Deleting/reverting works
- Activity logging works
- Backup status and manual backup work

### Security
- `server.js`, `data/*`, `.env`, `package.json` and project documentation are not publicly served
- URL traversal attempts are rejected
- Custom 404 returns the correct HTTP status

### Performance
- Brotli compression works
- ETag conditional requests return HTTP 304
- Static assets use immutable caching

### Accessibility checks
- All checked HTML documents have a language declaration
- Checked images have alt attributes
- Public skip links are present
- Loading states include status semantics and reduced-motion support

## Fixes applied during E2E testing

1. Corrected custom 404 status from 200 to 404.
2. Closed a static-file exposure/path traversal issue.
3. Added production password enforcement and environment-based admin password bootstrap.
4. Added CSRF protection to logout.
5. Corrected backup retention cleanup.
6. Made the public announcement archive use the API as the source of truth.
7. Made website search query current server content.
8. Added loading-state styling.

Test data was reverted before the final package was created.
