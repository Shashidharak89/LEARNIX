# Learnix academic access audit

## Changes and boundaries

- Study Materials file listings, file-level shared links, nested search, and legacy study-material URLs require a verified Learnix session. Question-paper detail, compiled groups, image branches and PDF exports also require a session. The admin question-paper tree previously lacked an authorization check and now requires an administrator.
- Directory levels, public education introductions, articles, approved crawler paths and temporary sharing retain their existing public purpose. Public paper trees and lists omit sample image URLs and visit links. Anonymous Resources listings omit uploaded images and document content.
- Campus Updates listing and edit paths use the session user rather than a caller-supplied identity. Public listings exclude unlisted updates, while direct unlisted links retain their link-sharing behavior. Public responses omit attachment records and dedicated link fields. The update download proxy checks the asset against accessible records.
- Shared guest sessions can browse academic documents after sign-in. Guarded mutations, reset flows and administrative privileges reject the shared guest identity. Update upload signing and cleanup bind to the caller’s Cloudinary folder. Historical assets outside the caller-owned folder are not deleted by member cleanup operations. Temporary upload signing remains available in its own folder.
- Protected route responses use private, no-store and vary by Authorization. Next.js adds no-store for Update, Admin, Resource and user document paths. Server-side PDF fetches use approved HTTPS origins with no redirect following. The existing resource crawler exception is identity-verified and outside this migration.
- The deployment’s effective Nginx and Cloudflare cache rules are not available in this workspace. Verify that edge rules honor no-store, never cache authenticated responses, and purge historically cached protected API responses after deployment. Public articles and directory introductions may remain cacheable.

## Storage limitations

A read-only inventory counted 721 GitHub raw links in Study Materials, 262 ordinary-delivery Cloudinary image links in Question Papers, 1,975 ordinary-delivery Cloudinary links and 4 GitHub raw links in Resources, and 181 ordinary-delivery Cloudinary links in Updates. These are URL occurrences rather than unique assets. Existing URLs can still be opened directly if their storage provider serves them publicly. The app-side session check does not revoke previously shared URLs. Securing those origins requires authenticated storage delivery and replacement of the old public URLs. No records or assets were migrated, deleted or rewritten.

## Endpoint inventory

| Method and endpoint | Access after change |
|---|---|
| `GET /api/admin/qp-models/[id]` | Existing administrator checks |
| `PUT /api/admin/qp-models/[id]` | Existing administrator checks |
| `DELETE /api/admin/qp-models/[id]` | Existing administrator checks |
| `GET /api/admin/qp-models` | Existing administrator checks |
| `POST /api/admin/qp-models` | Existing administrator checks |
| `PUT /api/admin/qp-models` | Existing administrator checks |
| `DELETE /api/admin/qp-models` | Existing administrator checks |
| `POST /api/admin/qp-seed` | Existing administrator checks |
| `GET /api/admin/qp-seed` | Existing administrator checks |
| `GET /api/admin/qp-tree` | Admin session |
| `GET /api/admin/resources/subjects` | Existing administrator checks |
| `PATCH /api/admin/resources/subjects` | Existing administrator checks |
| `DELETE /api/admin/resources/subjects` | Existing administrator checks |
| `POST /api/admin/resources/subjects/transfer` | Existing administrator checks |
| `GET /api/admin/resources/topics` | Existing administrator checks |
| `PATCH /api/admin/resources/topics` | Existing administrator checks |
| `DELETE /api/admin/resources/topics` | Existing administrator checks |
| `POST /api/admin/resources/transfer` | Existing administrator checks |
| `GET /api/admin/resources/users` | Existing administrator checks |
| `GET /api/admin/resources/verify-user` | Existing administrator checks |
| `GET /api/admin/sm-models` | Existing administrator checks |
| `POST /api/admin/sm-models` | Existing administrator checks |
| `PUT /api/admin/sm-models` | Existing administrator checks |
| `DELETE /api/admin/sm-models` | Existing administrator checks |
| `GET /api/admin/sm-tree` | Existing administrator checks |
| `PATCH /api/admin/updates/transfer` | Existing administrator checks |
| `POST /api/auth/reset-password/send` | Existing authenticated or OTP flow; shared guest credentials blocked |
| `POST /api/auth/reset-password/verify` | Existing authenticated or OTP flow; shared guest credentials blocked |
| `GET /api/hero-search` | Public catalog metadata, counts or public ranking |
| `GET /api/public/fetch` | Existing intentional discovery policy; verified crawler context is required for crawler fetch |
| `GET /api/public/search` | Existing intentional discovery policy; verified crawler context is required for crawler fetch |
| `GET /api/qp/tree` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/batches` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/colleges/by-university` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/colleges` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/compiled/groups` | Valid session |
| `GET /api/qp/v1/courses/by-college` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/courses` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/examtypes` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/images` | Valid session |
| `GET /api/qp/v1/search/all` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/search/subjects` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/semesters/by-course` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/semesters` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/subjects/by-college` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/subjects/by-semester` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/subjects` | Public catalog metadata, counts or public ranking |
| `GET /api/qp/v1/tree/dynamic` | Valid session for file results; directory branches stay public |
| `GET /api/qp/v1/universities` | Public catalog metadata, counts or public ranking |
| `POST /api/question-papers/[id]/download-pdf` | Valid session |
| `DELETE /api/question-papers/[id]` | Existing method restrictions or delegates to guarded route |
| `GET /api/question-papers/[id]` | Valid session |
| `GET /api/question-papers` | Public catalog metadata, counts or public ranking |
| `POST /api/question-papers` | Existing method restrictions or delegates to guarded route |
| `POST /api/question-papers/subjects/[subject]/download-pdf` | Valid session |
| `GET /api/question-papers/subjects/[subject]` | Valid session |
| `GET /api/question-papers/subjects` | Public catalog metadata, counts or public ranking |
| `POST /api/question-papers/tree/[semester]/[batch]/[examType]/download-pdf` | Valid session |
| `GET /api/question-papers/tree/[semester]/[batch]/[examType]` | Valid session |
| `GET /api/question-papers/tree` | Public catalog metadata, counts or public ranking |
| `GET /api/resources/leaderboard` | Public catalog metadata, counts or public ranking |
| `GET /api/resources` | Public catalog metadata, counts or public ranking |
| `GET /api/resources/suggestions` | Public catalog metadata, counts or public ranking |
| `GET /api/resources/suggestions/subjects` | Public catalog metadata, counts or public ranking |
| `GET /api/resources/suggestions/topics` | Public catalog metadata, counts or public ranking |
| `GET /api/seed/qp` | Admin session |
| `GET /api/seed/qp-images` | Admin session |
| `GET /api/sm/tree` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/batches/by-semester` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/batches` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/colleges/by-university` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/colleges` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/courses/by-college` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/courses` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/files/by-subject` | Valid session |
| `GET /api/sm/v1/files` | Valid session |
| `GET /api/sm/v1/search/all` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/batches` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/colleges` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/courses` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/semesters` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/subjects` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/search/tree` | Valid session |
| `GET /api/sm/v1/search/universities` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/semesters/by-course` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/semesters` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/share-item` | Valid session for file results; directory branches stay public |
| `GET /api/sm/v1/subjects/by-batch` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/subjects` | Public catalog metadata, counts or public ranking |
| `GET /api/sm/v1/tree/dynamic` | Valid session for file results; directory branches stay public |
| `GET /api/sm/v1/universities` | Public catalog metadata, counts or public ranking |
| `GET /api/study-materials` | Valid session |
| `DELETE /api/subject/delete` | Registered non-guest session + existing ownership checks |
| `GET /api/subject/public` | Public catalog metadata, counts or public ranking |
| `PUT /api/subject/public` | Registered non-guest session + existing ownership checks |
| `PUT /api/subject/rename` | Registered non-guest session + existing ownership checks |
| `POST /api/subject` | Registered non-guest session + existing ownership checks |
| `PUT /api/subject/visibility` | Registered non-guest session + existing ownership checks |
| `GET /api/topic/by-subject` | Public catalog metadata, counts or public ranking |
| `DELETE /api/topic/delete` | Registered non-guest session + existing ownership checks |
| `PUT /api/topic/deleteimage` | Registered non-guest session + existing ownership checks |
| `GET /api/topic/edit/[topicId]/education` | Public catalog metadata, counts or public ranking |
| `PUT /api/topic/edit/[topicId]/education` | Registered non-guest session + existing ownership checks |
| `DELETE /api/topic/edit/[topicId]/image` | Registered non-guest session + existing ownership checks |
| `PATCH /api/topic/edit/[topicId]/reorder` | Registered non-guest session + existing ownership checks |
| `GET /api/topic/edit/[topicId]` | Public catalog metadata, counts or public ranking |
| `DELETE /api/topic/edit/images` | Registered non-guest session + existing ownership checks |
| `PUT /api/topic/public` | Existing method restrictions or delegates to guarded route |
| `PUT /api/topic/rename` | Registered non-guest session + existing ownership checks |
| `POST /api/topic` | Registered non-guest session + existing ownership checks |
| `PUT /api/topic/update` | Registered non-guest session + existing ownership checks |
| `POST /api/topic/upload` | Registered non-guest session + existing ownership checks |
| `PUT /api/topic/visibility` | Registered non-guest session + existing ownership checks |
| `GET /api/updates/[updateId]` | Public update text; guest responses omit attachment and link fields; private updates require owner or authorized admin where supported |
| `DELETE /api/updates/[updateId]` | Registered non-guest session + existing ownership checks |
| `POST /api/updates/delete` | Registered non-guest session + existing ownership checks |
| `GET /api/updates/download` | Valid session |
| `POST /api/updates/edit` | Registered non-guest session + existing ownership checks |
| `POST /api/updates/files/add` | Registered non-guest session + existing ownership checks |
| `GET /api/updates/latest` | Public update text; guest responses omit attachment and link fields; private updates require owner or authorized admin where supported |
| `GET /api/updates/leaderboard` | Public catalog metadata, counts or public ranking |
| `GET /api/updates/preview` | Public update text; guest responses omit attachment and link fields; private updates require owner or authorized admin where supported |
| `GET /api/updates` | Public update text; guest responses omit attachment and link fields; private updates require owner or authorized admin where supported |
| `POST /api/updates` | Registered non-guest session + existing ownership checks |
| `DELETE /api/updates` | Registered non-guest session + existing ownership checks |
| `POST /api/updates/upload/delete` | Registered non-guest session + existing ownership checks |
| `POST /api/updates/upload` | Registered non-guest session + existing ownership checks |
| `DELETE /api/updates/upload` | Registered non-guest session + existing ownership checks |
| `POST /api/updates/upload/signature` | Registered non-guest session + existing ownership checks |
| `GET /api/updates/upload/ws-info` | Public catalog metadata, counts or public ranking |
| `POST /api/updates/visibility` | Registered non-guest session + existing ownership checks |
| `PUT /api/user/change-name` | Registered non-guest session + existing ownership checks |
| `PUT /api/user/change-password` | Registered non-guest session + existing ownership checks |
| `PUT /api/user/change-profileimg` | Registered non-guest session + existing ownership checks |
| `GET /api/user/resources` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/user/subjects` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/user/topics` | Existing member or ownership policy; public subject routes return metadata when available |
| `PUT /api/user/update-profile` | Registered non-guest session + existing ownership checks |
| `GET /api/user/updates` | Existing member or ownership policy; public subject routes return metadata when available |
| `POST /api/work/download-pdf` | Valid session |
| `GET /api/work/get` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/work/getall` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/work/getbysubjectid/[id]` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/work/getbytopicid/[id]` | Existing member or ownership policy; public subject routes return metadata when available |
| `GET /api/work/oldest/paged` | Public catalog metadata, counts or public ranking |
| `GET /api/work/paged` | Public catalog metadata, counts or public ranking |
| `GET /api/work/relevant` | Public catalog metadata, counts or public ranking |
| `GET /api/work/search` | Public catalog metadata, counts or public ranking |
| `GET /api/work/search-oldest` | Public catalog metadata, counts or public ranking |

## Shared account settings

| Method and endpoint | Access after change |
|---|---|
| `GET /api/auth/sessions` | Signed-in users see their own account sessions; shared guest accounts see only the current session. |
| `DELETE /api/auth/sessions/[sessionId]` | Existing account ownership check; a shared guest may sign out only the current session. |
| `GET /api/user/upgrade-plan` | Requires the matching account session, and performs no write. |
| `POST /api/user/upgrade-plan` | Requires the matching registered account session and rejects the shared guest account. |

## Verification scope

Anonymous HEAD requests to a sampled GitHub raw file and a sampled ordinary-delivery Cloudinary file both returned HTTP 200. Those samples confirm provider-level access independently of Learnix.

The local production HTTP probe exercised the guarded academic methods with missing credentials, rejected invalid session inputs, and verified that public directory and article routes still responded. The regression suites exercised active guest, registered member, owner and administrator roles with mock sessions and storage, including education ownership and write denial. Live signed-in end-to-end testing for every endpoint and role was not performed. No production writes were exercised.
