# 📋 Changelog

All notable changes to VIZIQO will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- Multi-workspace membership support (primary + guest workspaces)
- Cross-tenant invitation system
- Workspace switching functionality
- "Create New Workspace" feature for invited users
- Workspace switcher dropdown in header
- Accept invitation page for logged-in users
- Resend invitation functionality
- Pre-registration invitation validation endpoint
- Comprehensive project status file with 16 phases
- Strategic development roadmap
- AI & Intelligence phase (Phase 12)
- Competitive features phase (Phase 14)
- Innovation & Market Leadership phase (Phase 16)
- Documentation cleanup and reorganization
- GETTING-STARTED.md guide
- CONTRIBUTING.md guide
- CHANGELOG.md (this file)

### Changed
- Database schema: Added `WorkspaceMember` table for many-to-many user-workspace relationships
- Removed direct `workspaceId` from `User` model
- Updated authentication flow to support multi-workspace
- Updated invitation email URLs to redirect existing users to `/accept-invitation`
- Frontend registration/login pages now redirect authenticated users with invite tokens
- Documentation structure reorganized into logical subfolders
- Updated all documentation to reflect PostgreSQL migration (removed MongoDB references)

### Fixed
- Fixed TypeScript implicit `any` type errors
- Fixed 404 error on `/api/v1/workspaces/list` endpoint
- Fixed 400 error on `/api/v1/workspaces/switch` endpoint
- Fixed issue where accepted invitations still showed as pending
- Fixed issue where owner's primary workspace appeared under "Guest Workspaces"
- Fixed issue where invited workspace disappeared after creating new workspace
- Fixed issue where primary workspace wasn't visible after switching to guest workspace
- Fixed issue where existing users couldn't see invited workspace after accepting invitation
- Fixed invitation email URL redirect flow for existing users
- Fixed broken links in documentation after cleanup

### Removed
- Deleted 20 redundant PDF/DOCX files from `Specs/` folder
- Deleted 1 outdated technical architecture markdown file
- Deleted 27 outdated/redundant files from `docs/` folder
- Removed MongoDB references from all documentation

---

## [0.1.0] - 2025-12-14

### Added
- Initial project setup
- Authentication system (email/password, WhatsApp OTP)
- User registration and login
- Workspace management
- Team management and invitations
- Role-based access control (RBAC)
- Campaign management
- Contact management
- Email campaigns (SendGrid integration)
- SMS campaigns (Twilio integration)
- WhatsApp campaigns (Meta WhatsApp integration)
- Conversation management
- Multi-channel messaging
- Email attachments (S3 integration)
- Gmail-like email composer with rich formatting
- Team assignment for conversations
- Workspace ownership transfer
- Database migrations (PostgreSQL with Prisma)
- Frontend dashboard (Next.js)
- Backend API (NestJS)
- Real-time updates (WebSocket)
- API documentation (Swagger)
- Docker setup for local development

### Technical Stack
- **Frontend**: Next.js 14, React Query, Tailwind CSS, TypeScript
- **Backend**: NestJS, PostgreSQL, Prisma ORM, Redis
- **Infrastructure**: Docker, Docker Compose
- **Messaging**: SendGrid, Twilio, Meta WhatsApp
- **Storage**: AWS S3
- **Authentication**: JWT, bcrypt

---

## Version History

- **0.1.0** - Initial release with core features
- **Unreleased** - Multi-workspace support, documentation improvements

---

## Notes

- This changelog is maintained manually
- For detailed feature status, see [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md)
- For API changes, see Swagger documentation at `/docs` endpoint
- Breaking changes will be clearly marked

---

**Last Updated**: December 14, 2025

