# Database migrations

Apply these in numeric order against the same database the API uses. Every file
after 006 is guarded so it can be re-run safely on an existing install.

| Order | File | Adds |
|---|---|---|
| 0 | `add_indexes.sql` | Secondary indexes; also creates the native push-token table |
| 1 | `001_create_tbl_push_tokens.sql` | Native FCM/APNs device tokens |
| 2 | `002_create_tbl_admin_tokens.sql` | Admin API bearer tokens |
| 3 | `003_create_tbl_notifications_log.sql` | Push delivery log |
| 4 | `004_create_tbl_user_tokens.sql` | Listener session tokens |
| 5 | `005_create_tbl_admin_password_resets.sql` | Admin reset codes |
| 6 | `006_add_tbl_users_google_sub.sql` | Google account subject |
| 7 | `007_create_tbl_user_password_resets.sql` | Listener reset codes |
| 8 | `007_add_tbl_users_avatar_url.sql` | Google profile avatar URL |
| 9 | `008_push_fcm_apns.sql` | FCM/APNs credentials + token schema cutover |
| 10 | `009_add_mobile_store_urls.sql` | Public Play Store / App Store links |
| 11 | `010_create_tbl_user_playlists.sql` | Shared web/mobile listener playlists |
| 12 | `011_app_update_access.sql` | Off / reminder / lock policy, minimum Android versionCode, support phone and Play Store defaults |

Both `007_*` files intentionally share a number: they were written for
different production deploys and either order is valid. Do not rename an
already-applied file unless the deployment runbook is updated too.

## Apply

```bash
mysql -u root -p online_mp3_app_buyer < backend/migrations/add_indexes.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/001_create_tbl_push_tokens.sql
# …continue in the table order above…
mysql -u root -p online_mp3_app_buyer < backend/migrations/009_add_mobile_store_urls.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/010_create_tbl_user_playlists.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/011_app_update_access.sql
```

`008` clears old relay tokens only when the old `player_id` column exists, so a
rerun does not wipe native tokens. `009` adds `play_store_url` and
`app_store_url`; until it runs the API returns empty strings and the web app
card stays hidden. `010` creates the shared listener playlist tables. The
create endpoint also creates them on demand so an older production DB recovers
on a code deploy, but run the migration so the schema is explicit and auditable.
`011` preserves the previous update prompt as either Reminder or Lock, then
adds a minimum Android `versionCode` control. Run it before deploying the
matching mobile and admin changes.
