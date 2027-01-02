# Copyright and content provenance review

## Scope and evidence

Learnix stores academic files in MongoDB-backed models and direct file URLs, coding problems in DynamoDB, several quiz question sets in the repository, and additional question banks that the Learn page requests from Firestore or OpenTDB. The `rightsDeclaration` fields on resource, study-material, question-paper, update, and coding-problem records capture a contributor's assertion. They are not independent evidence of ownership or distribution rights.

This workspace does not have a verified read-only snapshot of the production MongoDB, DynamoDB, Firestore, or Cloudinary records. Therefore it cannot report truthful live totals, identify every creator, validate licences, or confirm each provider's access control. The administrator inventory at `/admin/content-provenance` reads the configured data sources after sign-in and records decisions separately in `content_provenance_reviews`. Unreviewed and stale records default to **Pending verification**.

The code repository contains 23 published Learnix articles and 80 questions across four local computer-science quiz files (DBMS, DCN, OS, and FOC). The article author field is `Learnix Team`, but an author label alone does not establish legal ownership; these records remain pending until an administrator reviews their provenance. The quiz files contain individual questions with no per-question source declaration in the repository. The inventory also lists nine Firestore collection references and the OpenTDB API as source-level records; those are not counts of remote questions.

## Inventory sources

| Review collection | Record source | Contributor and visibility evidence currently available |
| --- | --- | --- |
| Study materials | `SMFiles` with its `SMSubject` hierarchy | File name and URL are stored. The model has no contributor or visibility field. Current academic access checks must be considered separately from provider URL access. |
| University and college question papers | `QPImages` plus subject, college, batch, and exam type records | Image URLs and taxonomy are stored. The record model does not store contributor or visibility. |
| Resources and student notes | `Topic` and `Subject` | Topic owner and visibility are stored. Existing rights declarations and attachment declarations are shown as unverified contributor claims. |
| Campus updates and files | `Update` | Contributor, visibility, files, links, and available declarations are shown. A public visibility setting is not a copyright permission record. |
| Learnix Code | Configured DynamoDB problems table | Problem record, optional author/source and optional upload declaration are listed. No declaration is treated as administrator verification. |
| Local quiz questions | Four repository JSON files | Repository path is shown; question-level authorship/licence is not recorded. |
| Daily quiz questions | MongoDB `DailyQuiz.questions` | Question and explanation are listed; the model does not store question-level contributor or provenance. |
| External question banks | Firestore collections used by Learn and OpenTDB used by QuizDeck | The inventory lists collection/API sources only; it does not claim question-level authorship, licence, or an exact remote question count. |
| Published articles | `articlesData.json` | Existing title, author label, publication metadata and content remain intact; provenance review is separate. |

## Direct external file access

The application stores URLs for study-material files, question-paper images, resource files and images, and update attachments. Upload and read paths include Cloudinary, raw GitHub URLs, and external URLs. The provenance inventory displays each stored link and provider to an administrator. A URL's presence in a protected Learnix record does not make the provider enforce Learnix authentication; direct accessibility depends on the provider's delivery type and ACL. This workspace could not query production records or make provider requests, so the exact count of directly accessible protected files remains unresolved.

## Migration plan (not performed)

1. Export a read-only manifest of every academic file with the stable Learnix record ID, attachment position, provider public ID or path, checksum, MIME type, current visibility, rights-review status, and known owner. Keep this manifest access restricted.
2. Review distribution permission before migrating or republishing any item. Mark uncertain items for administrator action and use existing moderation controls when a record must be restricted.
3. Add private object storage or authenticated delivery. Copy approved files while preserving Learnix record IDs and creating a mapping from each existing URL/public ID to its new private object key. Verify checksums and document-to-record associations before cutover.
4. Add an authorized download endpoint that resolves the existing record ID, applies the current session and visibility policy, then streams the file or issues a short-lived signed URL. Return `Cache-Control: private, no-store` and remove direct provider URLs from protected API responses and page HTML.
5. Run owner, guest, registered-user, administrator, expired-session, and direct-provider access checks. Keep a reversible read fallback during validation; only after sign-off should old public Cloudinary/GitHub delivery be disabled. Do not delete source objects as part of the initial migration.

The admin review tool can set existing `Topic` and `Update` visibility to private only after an administrator explicitly confirms the action. Study-material and question-paper schemas do not have the same visibility field; use their current admin managers for any restriction, and do not delete those records as an automated review side effect.
