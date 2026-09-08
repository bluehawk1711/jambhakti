# Security Audit - Jambhakti Backend

**Audit Date:** 2026-09-07
**Risk Level:** CRITICAL
**Project:** Jambhakti (Jain Bhakti - Android Music App)
**Original Source:** Viaviwebtech Envato/CodeCanyon Template (pirated/nulled copy based on disabled license check)

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Critical Vulnerabilities (Immediate Fix Required)](#critical-vulnerabilities)
3. [SQL Injection (Full Database Compromise)](#sql-injection)
4. [Authentication & Session Issues](#authentication--session-issues)
5. [File Upload Vulnerabilities](#file-upload-vulnerabilities)
6. [XSS & Information Disclosure](#xss--information-disclosure)
7. [Third-Party Phone-Home Services](#third-party-phone-home-services)
8. [Outdated Libraries with Known CVEs](#outdated-libraries)
9. [Missing Security Controls](#missing-security-controls)
10. [Exposed File Manager](#exposed-file-manager)
11. [Code Origin & License Bypass](#code-origin--license-bypass)
12. [Cleanup Checklist (Files to Delete)](#cleanup-checklist)
13. [Recommended Remediation Plan](#recommended-remediation-plan)

---

## Executive Summary

This backend contains **multiple critical security vulnerabilities** that allow complete server compromise. The code is a purchased Viaviwebtech Envato template with the license verification deliberately disabled (a "nulled" copy).

**Most Critical Issues:**
1. SQL injection in 50+ query locations → Full database compromise
2. LicenseBox API → Vendor can push remote code updates
3. Hardcoded Envato API token exposed in source
4. Default admin credentials (admin/admin) hardcoded
5. Plain-text password storage and comparison
6. SSL certificate verification disabled (MITM possible)
7. Exposed file manager with weak access key
8. Unrestricted file upload

**Estimated Time to Compromise:** Minutes for an attacker with even basic skills.

---

## Critical Vulnerabilities

### CRIT-01: Exposed Envato API Token
- **File:** `includes/function.php:445`
- **Code:**
  ```php
  $personal_token = "M8tF6z8lzZBBkmZt4xm3dU4lw7Rlbrwp";
  ```
- **Risk:** Anyone with this token can access the Envato account API, verify purchase codes, and access sale records on behalf of the owner.
- **Fix:** Revoke this token immediately at https://build.envato.com/ and load from environment variable.

### CRIT-02: LicenseBox API (Remote Code Execution)
- **Files:** `includes/lb_helper_andriod.php`, `includes/lb_helper_bundle.php`
- **Risk:** Vendor (`license.viavilab.com`) can push ZIP updates that auto-extract to server root. This is **unauthenticated RCE by the vendor**.
- **Details:** See [Third-Party Phone-Home Services](#third-party-phone-home-services) section.

### CRIT-03: SQL Injection - Mass Compromise
- **Files:** `api.php`, `login_db.php`, `processData.php`, `includes/function.php`
- **Risk:** Database fully readable, writable, and destroyable.
- **Details:** See [SQL Injection](#sql-injection) section.

### CRIT-04: Default Admin Credentials
- **File:** `install/database.sql:62-63`
- **Code:**
  ```sql
  INSERT INTO `tbl_admin` (..., `password`, ...) VALUES (1, 'admin', 'admin', 'viaviwebtech@gmail.com', ...);
  ```
- **Risk:** Default `admin/admin` credentials grant full admin access.
- **File:** `index.php:70-73` also pre-fills these values in the login form HTML.

### CRIT-05: License Check Bypassed (Nulled Copy)
- **File:** `api.php:26-34` (commented out)
- **File:** `index.php:2-7` (commented out)
- **Risk:** Confirms this is a pirated/nulled copy. Using pirated software has legal implications and means the original maintainer is not accountable for vulnerabilities.

### CRIT-06: Exposed Filemanager
- **Directory:** `filemanager/`
- **Access Key:** `viaviweb` (hardcoded in `filemanager/config/config.php:254`)
- **Risk:** Full file management (upload, delete, edit, rename, chmod) accessible with a known key.

---

## SQL Injection

### 50+ SQL Injection Points Identified

The application uses raw string concatenation in SQL queries throughout. The `checkSignSalt()` function only does a hardcoded MD5 check, not input sanitization.

#### Critical Injection Points

| File | Line | Function/Method | Severity |
|------|------|-----------------|----------|
| `login_db.php` | 23 | Admin login | **CRITICAL** |
| `api.php` | 40 | `is_favourite()` | CRITICAL |
| `api.php` | 179, 318, 504, 616 | `cat_songs` | CRITICAL |
| `api.php` | 610 | `banner_songs` | CRITICAL |
| `api.php` | 732, 743 | `artist_album_list` | CRITICAL |
| `api.php` | 771, 785 | `artist_name_songs` | CRITICAL |
| `api.php` | 985 | `playlist_songs` | CRITICAL |
| `api.php` | 1068 | `single_song` | CRITICAL |
| `api.php` | 1116, 1152, 1154 | `song_download` | CRITICAL |
| `api.php` | 1174-1188, 1231-1244, 1354, 1374 | `song_search` (uses `addslashes()`) | HIGH |
| `api.php` | 1403, 1419, 1439 | `song_rating` | CRITICAL |
| `api.php` | 1461 | `song_report` | CRITICAL |
| `api.php` | 1473-1484 | `song_suggest` | CRITICAL |
| `api.php` | 1517-1559 | `user_register` | CRITICAL |
| `api.php` | 1803, 1898, 1957, 2014, 2108-2152 | `user_login`, `user_profile` | CRITICAL |
| `api.php` | 2226-2247 | `favourite_post` | CRITICAL |
| `processData.php` | 12-220 | All toggle/delete operations | **CRITICAL** |
| `includes/function.php` | 28 | `adminUser()` | **CRITICAL** |

### Worst Offender: `processData.php`

This file accepts `$POST['table']`, `$POST['tbl_nm']`, `$POST['id']` directly from user input and uses them in raw SQL. An attacker can:
- Drop entire tables: `POST tbl_nm=tbl_users; DROP TABLE tbl_admin;--`
- Read sensitive data via UNION injection
- Modify any data

### Example Vulnerable Code

```php
// api.php:1068
$query = "SELECT * FROM tbl_mp3
LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
WHERE tbl_mp3.`id`='" . $get_method['song_id'] . "' AND tbl_category.`status`='1' AND tbl_mp3.status='1'";
```

An attacker can send `song_id=1' OR 1=1;--` to dump all data.

### Fix Template

```php
// Use prepared statements
$stmt = $mysqli->prepare("SELECT * FROM tbl_mp3 WHERE id = ?");
$stmt->bind_param("i", $get_method['song_id']);
$stmt->execute();
```

---

## Authentication & Session Issues

### AUTH-01: Plaintext Password Comparison
- **File:** `login_db.php:23`
- **Code:**
  ```php
  $qry="select * from tbl_admin where username='".$username."' and password='".$password."'";
  ```
- **Risk:** Passwords compared in plaintext. Database compromise reveals all admin passwords.
- **Severity:** CRITICAL

### AUTH-02: MD5 Password Hashing (Weak)
- **File:** `includes/function.php:28`
- **Code:**
  ```php
  $sql = "SELECT id,username FROM tbl_admin where username = '" . $username . "' and password = '" . md5($password) . "'";
  ```
- **Risk:** MD5 is cryptographically broken. Modern hardware cracks MD5 in seconds.
- **Fix:** Use `password_hash($password, PASSWORD_BCRYPT)` and `password_verify()`.

### AUTH-03: Default Credentials Pre-Filled
- **File:** `index.php:70-73`
- **Code:**
  ```html
  <input type="text" name="username" id="username" value="admin">
  <input type="password" name="password" id="password" value="admin">
  ```
- **Risk:** The login form auto-fills `admin/admin`. Users may not change this.

### AUTH-04: No Session Regeneration
- **Files:** `includes/session_check.php`, login flow
- **Risk:** Session fixation attacks possible. After successful login, session ID should be regenerated.
- **Fix:** Call `session_regenerate_id(true)` on successful login.

### AUTH-05: Session Values Echoed to Output
- **File:** `includes/function.php:34-35`
- **Code:**
  ```php
  echo $_SESSION['ADMIN_ID'] = $row['id'];
  echo $_SESSION['ADMIN_USERNAME'] = $row['username'];
  ```
- **Risk:** The `echo` outputs the session assignment value (which is `$row['id']`). Session data leaks to response.

### AUTH-06: No Rate Limiting / Account Lockout
- **Files:** `login_db.php`, all auth endpoints
- **Risk:** Brute force attacks unlimited. No failed login tracking.

### AUTH-07: Hardcoded API Signing Key
- **File:** `includes/function.php:351`
- **Code:**
  ```php
  $key = "viaviweb";
  ```
- **Risk:** Used in `checkSignSalt()` for all API request signing. Static, easily extracted from source.
- **Fix:** Use unique per-user tokens with expiration.

---

## File Upload Vulnerabilities

### UPLOAD-01: Unrestricted File Upload
- **File:** `add_mp3.php:28-40`
- **Code:**
  ```php
  $mp3_local=rand(0,99999)."_".str_replace(" ", "-", $_FILES['mp3_local']['name']);
  if (move_uploaded_file($tmp, $path.$mp3_local))
  ```
- **Risk:** No MIME type check, no file content validation, no extension whitelist. An attacker can upload a PHP file renamed as `.mp3`.
- **Exploit:** Upload `shell.php.mp3`, then access `/uploads/shell.php.mp3` (PHP may execute if misconfigured).
- **Fix:** Validate with `finfo_file()` and whitelist extensions server-side.

### UPLOAD-02: Client-Side Only Validation
- **File:** `add_mp3.php:178`
- **Code:** `accept=".mp3"`
- **Risk:** This is HTML attribute - easily bypassed. Real validation must be server-side.

### UPLOAD-03: Settings Logo Upload
- **File:** `settings.php:22-30`
- **Code:** Uses `compress_image()` then `unlink('images/' . $img_row['app_logo'])` and `copy($pic1, $tpath1)`.
- **Risk:** Same file upload issues. Plus, `unlink` uses database value, so DB manipulation leads to arbitrary file deletion.

### UPLOAD-04: Filemanager URL Upload
- **File:** `filemanager/upload.php` (and `config/config.php:565`)
- **Config:** `'url_upload' => true`
- **Risk:** Can fetch arbitrary URLs and save them to disk. SSRF + potential RCE if the URL response contains PHP code.

---

## XSS & Information Disclosure

### XSS-01: Unescaped Output
- **File:** `includes/header.php:27`
- **Code:** `<title><?php echo (isset($page_title)) ? $page_title.' | '.APP_NAME : APP_NAME; ?></title>`
- **Risk:** `$page_title` not escaped. If set from user input elsewhere, stored XSS possible.

### XSS-02: Database Error Disclosure
- **File:** `includes/connection.php:27-28`
- **Code:**
  ```php
  echo "Failed to connect to MySQL: (" . $mysqli->connect_errno . ") " . $mysqli->connect_error;
  ```
- **Risk:** Exposes MySQL version, host, database name on connection failure.

### XSS-03: API Error Echoed in Production
- **Files:** Multiple, e.g., `api.php:629`, `api.php:1190`
- **Code:** `or die(mysqli_error())`
- **Risk:** Raw SQL errors exposed to API clients.

### INFO-01: Error Reporting Disabled
- **File:** `includes/connection.php:2`
- **Code:** `error_reporting(0);`
- **Risk:** Hides security-relevant errors. Makes debugging security issues difficult.

### INFO-02: jQuery Path Leak
- **Files:** `assets/js/app.js:1`, `assets/js/app1.js:1`
- **Code:**
  ```
  /Users/tui2tone/Documents/workspace/tui2tone/templates/flat-admin-bootstrap-templates/node_modules/jquery/dist/jquery.js
  ```
- **Risk:** Exposes template author's local filesystem path (privacy leak).

### INFO-03: Source Map / Build Comments
- **Files:** Throughout `assets/js/` and `assets/ckeditor/`
- **Risk:** Comments may reveal internal architecture, debug info.

---

## Third-Party Phone-Home Services

The application makes outbound network calls to multiple external servers. Some are legitimate (Google FCM), others are concerning.

### PHONE-01: LicenseBox API (CRITICAL)
- **Files:** `includes/lb_helper_andriod.php`, `includes/lb_helper_bundle.php`, `install/*_install.php`
- **Vendor Domain:** `https://license.viavilab.com/`
- **API Endpoints Used:**
  - `api/check_connection_ext`
  - `api/latest_version`
  - `api/activate_license`
  - `api/verify_license`
  - `api/deactivate_license`
  - `api/check_update`
  - `api/download_update/main/{id}`
  - `api/download_update/sql/{id}`
  - `api/get_update_size/main/{id}`
  - `api/get_update_size/sql/{id}`

**Data Transmitted:**
- Server URL (full path of admin panel)
- Server IP (fetched via `ipecho.net`)
- License file contents
- Product ID (`A787E4D9` for Android, `92960F90` for Bundle)
- API Key: `B2FEDAEF0F7302366227`
- Language

**Critical Capability - Remote Code Execution:**

```php
// From lb_helper_*.php:386-401
$destination = $this->root_path."/update_main_".$version.".zip"; 
$file = fopen($destination, "w+");
fputs($file, $data);
fclose($file);

$zip = new ZipArchive;
$res = $zip->open($destination);
if($res === TRUE){
    $zip->extractTo($this->root_path."/");  // EXTRACTS TO SERVER ROOT
    $zip->close();
```

**Automatic SQL Import:**

```php
// From lb_helper_*.php:463-490
$lines = file($destination);
foreach($lines as $line){
    // ...
    if(substr(trim($line), -1, 1) == ';'){
        $query = mysqli_query($con, $templine);  // EXECUTES SQL DIRECTLY
```

**Verdict:** The vendor (viavilab.com) has **unauthenticated remote code execution** capabilities on any server running this code. The vendor can:
1. Push ZIP file updates
2. Auto-extract to server root (overwriting any file)
3. Auto-import SQL (modifying database structure)
4. This can happen at any time the script runs

**Action:** DELETE these files immediately.

### PHONE-02: Viaviweb Tracking Server
- **File:** `includes/function.php:460-480`
- **URL:** `http://www.secureapp.viaviweb.in/verified_user.php`
- **Function:** `verify_data_on_server()`
- **Data Sent:**
  - `envato_product_id`
  - `envato_buyer_name`
  - `envato_purchase_code` (full purchase code!)
  - `envato_purchased_status`
  - `buyer_admin_url` (your admin URL)
  - `package_name`
  - `envato_buyer_email`
- **Risk:** Sensitive licensing data sent over **HTTP (not HTTPS)** to a third-party server.

### PHONE-03: IP Detection via ipecho.net
- **File:** `includes/lb_helper_*.php:536-545`
- **URL:** `http://ipecho.net/plain`
- **Risk:** Your server's public IP is sent as part of license checks.

### PHONE-04: Google FCM (Legitimate)
- **File:** `includes/function.php:114-156`
- **URL:** `https://fcm.googleapis.com/fcm/send`
- **Function:** Push notifications
- **Risk:** Low - legitimate Google service
- **Issue:** SSL verification disabled (`CURLOPT_SSL_VERIFYPEER, false`)

### PHONE-05: Envato API
- **File:** `includes/function.php:438-458`
- **URL:** `https://api.envato.com/v3/market/author/sale`
- **Function:** `verify_envato_purchase_code()`
- **Risk:** Token already exposed (CRIT-01). Plus SSL verification disabled.

### PHONE-06: Demo MP3 URLs (Hardcoded)
- **File:** `install/database.sql:222-227`
- **URLs:** `http://www.viaviweb.in/envato/cc/demo/mp3/...`
- **Risk:** If app plays demo MP3s from viaviweb.in, the vendor logs all user IPs hitting those URLs.

---

## Outdated Libraries

### LIB-01: PHPMailer 6.0.7 (Outdated)
- **Path:** `vendor/phpmailer/phpmailer/`
- **Release Date:** February 2019
- **Known CVEs:**
  - **CVE-2017-5223**: Remote Code Execution (versions ≤ 6.0.5)
  - **CVE-2018-19296**: `isMail()` sanitization bypass → RCE
- **Fix:** Update to 6.8.0+ via Composer

### LIB-02: jQuery 3.0.0 (Very Outdated)
- **Files:** `assets/js/app.js`, `assets/js/app1.js`
- **Release Date:** June 2016
- **Known CVEs:**
  - **CVE-2020-11022**: XSS via `htmlPrefilter()` (fixed in 3.5.0)
  - **CVE-2020-11023**: XSS via `htmlPrefilter()` regex bypass
  - Prototype pollution issues
- **Fix:** Update to 3.7.1+

### LIB-03: jQuery 3.1.0 in vendor.js
- **File:** `assets/js/vendor.js`
- **Release Date:** July 2016
- Same vulnerabilities as above

### LIB-04: CKEditor 4.x (Version Unknown)
- **Path:** `assets/ckeditor/`
- **Risk:** Multiple XSS and CSP bypass CVEs in older 4.x versions
- **Fix:** Check version, update to latest 4.x patch release

### LIB-05: Responsive FileManager 9.14.0
- **Path:** `filemanager/`
- **Current Version:** 9.14.0
- **Risk:** Multiple historical CVEs; URL upload is dangerous feature
- **Fix:** Either remove entirely or restrict access aggressively

### LIB-06: TUI Image Editor (Embedded in filemanager)
- **Risk:** Generally safe but bundled with the filemanager

---

## Missing Security Controls

### MISSING-01: No Security Headers
- **Files:** All PHP files
- **Missing Headers:**
  - `X-Frame-Options: DENY` (clickjacking)
  - `X-Content-Type-Options: nosniff` (MIME sniffing)
  - `Content-Security-Policy` (XSS)
  - `Strict-Transport-Security` (HTTPS)
  - `X-XSS-Protection: 1; mode=block`
  - `Referrer-Policy: no-referrer`
- **Fix:** Add to `.htaccess` or `includes/header.php`

### MISSING-02: No HTTPS Enforcement
- **Files:** `includes/connection.php:8-21` checks `HTTPS` but doesn't enforce
- **Risk:** Credentials sent over HTTP if user types `http://`

### MISSING-03: No CORS Configuration
- **Risk:** No explicit CORS = default browser policy. Could allow cross-origin attacks if misconfigured later.

### MISSING-04: No CSRF Protection
- **Files:** All admin forms
- **Risk:** CSRF attacks can perform actions on behalf of authenticated admins.
- **Examples:** `smtp_settings.php`, `settings.php`, `add_mp3.php`, etc.

### MISSING-05: No Rate Limiting
- **Files:** `login_db.php`, `api.php`
- **Risk:** Brute force attacks unlimited on admin and user accounts.

### MISSING-06: No Input Validation Library
- All user input flows directly to SQL/HTML without proper validation

---

## Exposed File Manager

### FILEMGR-01: Complete File Management Tool
- **Path:** `filemanager/`
- **Capabilities (from `filemanager/config/config.php`):**
  ```php
  'delete_files' => true
  'create_folders' => true
  'delete_folders' => true
  'upload_files' => true
  'rename_files' => true
  'rename_folders' => true
  'duplicate_files' => true
  'extract_files' => true  // ZIP extraction
  'copy_cut_files' => true
  'copy_cut_dirs' => true
  'chmod_files' => true    // Permission changes
  'chmod_dirs' => true
  'preview_text_files' => true
  'edit_text_files' => true  // Edit PHP, JS, HTML, CSS, XML
  'create_text_files' => true
  'download_files' => true
  'url_upload' => true       // URL-based upload (SSRF risk)
  ```

### FILEMGR-02: Editable File Extensions Include Server-Side Code
- **File:** `filemanager/config/config.php:427`
- **Code:**
  ```php
  'editable_text_file_exts' => array('txt', 'log', 'xml', 'html', 'css', 'htm', 'js', ''),
  ```
- **Risk:** Can edit `.js` and `.html` files. With proper access, can also create files without extensions which Apache may execute as PHP.

### FILEMGR-03: Weak Access Key
- **File:** `filemanager/config/config.php:254`
- **Code:** `'access_keys' => array('viaviweb')`
- **Risk:** Single hardcoded access key. If a user knows it, they have full access.

---

## Code Origin & License Bypass

### ORIGIN-01: This is a Pirated ("Nulled") Template
- **File:** `api.php:26-34` (commented out Envato check)
- **File:** `index.php:2-7` (commented out license check)
- **Evidence:** License verification code is present but commented out
- **Implications:**
  - Legal: May violate Envato's terms of service and copyright
  - Security: No vendor support for vulnerabilities
  - Updates: No way to receive security patches from vendor
  - Trust: The original developer (Viaviweb) can detect nulled copies and may retaliate

### ORIGIN-02: Original Author Identification
- **Envato Seller:** Viaviwebtech
- **Envato URL:** `https://codecanyon.net/user/viaviwebtech`
- **Contact:** `viaviwebtech@gmail.com`, `+91 9227777522`
- **Skype:** `viaviwebtech / support.viaviweb`
- **Template:** "Online MP3" music streaming app

### ORIGIN-03: Default Branding Not Removed
- **File:** `install/database.sql` (multiple references)
- **File:** `install/android_install.php:442`
- **Code:** "Copyright 2017 Viaviweb.com, All rights reserved"
- **Risk:** Template branding is intact, indicating this is the original/nulled version, not a custom fork.

### ORIGIN-04: Demo Data in Production Schema
- **File:** `install/database.sql`
- **Pre-populated:**
  - Admin: `admin/admin` (user `viaviwebtech@gmail.com`)
  - User: `user.viavi@gmail.com` / `123` (MD5: `202cb962ac59075b964b07152d234b70`)
  - Sample artists, albums, songs pointing to `viaviweb.in`
- **Risk:** If installed without cleanup, demo data is accessible in production.

---

## Cleanup Checklist

### Delete Immediately (CRITICAL)
- [ ] `includes/lb_helper_andriod.php`
- [ ] `includes/lb_helper_bundle.php`
- [ ] `includes/.lic`
- [ ] `install/android_install.php` (already installed)
- [ ] `install/bundle_install.php` (already installed)
- [ ] `install/database.sql` (after successful install)
- [ ] `install/index.php`

### Delete (HIGH)
- [ ] `includes/app.default` (duplicate of api.php)
- [ ] `filemanager/` directory (or restrict access)
- [ ] `import.log` (corrupt binary)
- [ ] `import_log.txt` (move outside webroot)
- [ ] `import_songs.php` (verify if needed)

### Delete (MEDIUM)
- [ ] All `.DS_Store` files (9 files in filemanager/)
- [ ] `well-known/` and `.well-known/` (empty)
- [ ] `add_mp3.php:206-208` (CKEditor file browser reference)

### Update (HIGH)
- [ ] PHPMailer 6.0.7 → 6.8.0+
- [ ] jQuery 3.0.0 / 3.1.0 → 3.7.1+
- [ ] CKEditor 4.x → Latest 4.x

### Remove from Code (HIGH)
- [ ] Line 27-32 of `includes/function.php` (CURLOPT_SSL_VERIFYPEER, false)
- [ ] Line 445 of `includes/function.php` (hardcoded Envato token)
- [ ] Lines 460-480 of `includes/function.php` (verify_data_on_server function)
- [ ] Commented Envato check in `api.php:26-34`
- [ ] Commented license check in `index.php:2-7`

---

## Recommended Remediation Plan

### Phase 1: Stop the Bleeding (Day 1)
1. **Delete LicenseBox files** - vendor can push code updates
2. **Revoke Envato API token** at envato.com
3. **Remove commented-out license bypass code** (legal cleanup)
4. **Change admin password** if service is live
5. **Disable filemanager** in production
6. **Block all traffic** if service is publicly exposed until Phase 2 complete

### Phase 2: Database Security (Day 1-2)
1. Convert all SQL to prepared statements (50+ files)
2. Hash all passwords with `password_hash()`
3. Change default admin credentials
4. Remove demo data from `database.sql`
5. Add database integrity constraints

### Phase 3: Authentication (Day 2-3)
1. Add `session_regenerate_id(true)` on login
2. Implement rate limiting (e.g., 5 attempts per 15 min)
3. Add CSRF tokens to all forms
4. Implement account lockout after failed attempts
5. Replace hardcoded API signing key

### Phase 4: Application Hardening (Day 3-5)
1. Add security headers in `includes/header.php`:
   ```php
   header("X-Frame-Options: DENY");
   header("X-Content-Type-Options: nosniff");
   header("X-XSS-Protection: 1; mode=block");
   header("Referrer-Policy: no-referrer");
   ```
2. Implement proper file upload validation (MIME, extension whitelist)
3. Enable HTTPS enforcement
4. Add Content-Security-Policy
5. Add input validation/sanitization

### Phase 5: Dependencies (Day 5-7)
1. Update PHPMailer via Composer
2. Update jQuery to 3.7.1+
3. Update CKEditor to latest 4.x
4. Remove or restrict FileManager

### Phase 6: Long-term (Week 2+)
1. Consider rewriting from scratch - this template has too many architectural issues
2. If keeping, separate concerns (MVC, framework)
3. Add automated security scanning (Snyk, OWASP ZAP)
4. Implement logging and monitoring
5. Add API authentication with proper tokens (JWT, OAuth)

---

## Security Testing Recommendations

After remediation, test with:
- **OWASP ZAP** - automated vulnerability scanning
- **SQLMap** - SQL injection testing
- **Burp Suite** - manual penetration testing
- **Nikto** - web server scanner
- **Nuclei** - vulnerability scanner with templates

Test cases:
- Login with `' OR 1=1--` in username field
- API call with SQL injection payloads in `data` parameter
- File upload with PHP payload disguised as MP3
- Direct access to `filemanager/` with `akey=viaviweb` parameter
- Brute force attack on login endpoint

---

## References

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [PHP Security Guide](https://www.php.net/manual/en/security.php)
- [PHPMailer Security](https://github.com/PHPMailer/PHPMailer/blob/master/SECURITY.md)
- [Envato API Tokens](https://build.envato.com/)
- [LicenseBox Documentation](https://licensebox.io/) (if legitimate)
- [CVE Database](https://cve.mitre.org/)

---

**Report Generated:** 2026-09-07
**Auditor:** opencode AI Security Audit
**Project Path:** `D:\side-projects\Apps\jambhakti\server&data\`
