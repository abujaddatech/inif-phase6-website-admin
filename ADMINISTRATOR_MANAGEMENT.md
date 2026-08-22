# Administrator Management

## Default administrator
- Username: `admin`
- Initial password: `@inif_admin`

The credentials are not displayed on the login page. In production, set `ADMIN_PASSWORD` through the hosting provider's environment variables rather than committing secrets to Git.

## Registering administrators
Sign in as the primary Super Admin, then open **Admin Portal → Administrators → Register Administrator**.

Super Admins can:
- Register administrators with username, email, role and password.
- Reset an administrator's password.
- Remove non-primary administrator accounts.
- Review the administrator list.

The primary `admin` account cannot be removed through the portal.

## Roles
- `super_admin`: full administrator-management permissions.
- `admin`: normal Admin Portal access, but cannot create/remove administrator accounts.
- `editor`: intended for content-management permissions as the permission model expands.

Passwords are hashed server-side with Node.js `crypto.scrypt`; plaintext passwords are never stored.
