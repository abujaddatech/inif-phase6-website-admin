# INIF Phase 6 — Admin Portal Preview

This build starts from `inif_website_phase5_gallery_contact.zip` and adds a professional Admin Portal preview at `admin/index.html`.

## Included in the preview
- Dashboard
- Announcement management with publish/unpublish/delete
- Admissions content editor
- Gallery management
- Media Library
- Website content editor
- Admin Activity Log
- Settings/architecture indicators
- Responsive sidebar/navigation
- Demo persistence with browser localStorage

## Architecture boundary
This is a front-end working prototype. Production implementation still needs a server-side database/API, real authentication, password hashing, sessions, authorization, secure file uploads, validation, backups and WhatsApp integration.

The announcement model is intentionally shared conceptually: homepage carousel + archive should consume the same announcement records.
