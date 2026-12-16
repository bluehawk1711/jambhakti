-- ============================================================
-- Jambh Bhakti - canonical seed data
-- ============================================================
-- Seeds the catalogue, the settings row and one development listener
-- account. Every reference below resolves against the schema created by
-- install/database.sql plus the migrations in backend/migrations.
--
-- APPLY IN THIS ORDER on a fresh database:
--
--   mysql -u root -p online_mp3_app_buyer < install/database.sql
--   mysql -u root -p online_mp3_app_buyer < migrations/001_create_tbl_push_tokens.sql
--   mysql -u root -p online_mp3_app_buyer < migrations/002_create_tbl_admin_tokens.sql
--   mysql -u root -p online_mp3_app_buyer < migrations/003_create_tbl_notifications_log.sql
--   mysql -u root -p online_mp3_app_buyer < migrations/004_create_tbl_user_tokens.sql
--   mysql -u root -p online_mp3_app_buyer < migrations/add_indexes.sql
--   mysql -u root -p online_mp3_app_buyer < install/seed.sql
--
-- This file writes DATA only. It creates no tables, so the schema and the
-- migrations must be in place first.
--
-- IDEMPOTENT: every write is INSERT ... ON DUPLICATE KEY UPDATE keyed on the
-- primary key, so running it any number of times leaves the same rows. The
-- integrity sweep at the end removes orphan rows left by the installer dump.
--
-- DATA CONTRACT
--   * image columns hold bare file names from backend/images/ and every one
--     of them exists on disk
--   * audio rows use absolute https://app.jambhbhakti.com/uploads/... URLs, and the
--     matching file exists in backend/uploads/
--   * package_name is com.jambhbhakti.app and every public URL is
--     https://music.jambhbhakti.com
--   * banner_songs / playlist_songs / tbl_mp3_views / tbl_favourite /
--     tbl_rating only reference song ids that exist
--   * no admin row is seeded on purpose (see install/database.sql)
--
-- ACCOUNTS
--   admin / Jambh Bhakti@2026            (panel administrator, bcrypt)
--   user.viavi@gmail.com / password   (listener, bcrypt, status active)
--
-- The admin row is created here on purpose so a fresh install can sign in.
-- CHANGE THE PASSWORD after the first login (Settings → or
-- `UPDATE tbl_admin SET password = '<bcrypt hash>' WHERE username = 'admin';`).
-- Re-running this file does not overwrite an existing admin password.
--
-- The catalogue is the same curated devotional library as seed.php: 10 genres,
-- 10 artists, 10 albums, one row per unique bhajan in backend/uploads, and
-- playlists/banners built from those real song ids. Titles were derived from
-- the uploaded file names, with sensible devotional names where a file name
-- carried no usable hint.
-- ============================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
START TRANSACTION;
-- Clean up the installer dump's demo catalogue first. Matched by exact
-- name so any real content added by an operator is never touched.
DELETE FROM `tbl_mp3` WHERE `mp3_title` IN ('2 Shots (All Eyez on Me)', 'Main Hoon - Munna Michael', 'Mere Rashke Qamar', 'Namo Namo - Kedarnath', 'Issaqbaazi -Zero', 'Vashmale - Thugs Of Hindustn');
DELETE FROM `tbl_album` WHERE `album_name` IN ('Soul of a Woman', 'Turn Out the Lights', 'Baadsahho');
DELETE FROM `tbl_artist` WHERE `artist_name` IN ('Arijit Singh', 'Pritam', 'Lata Mangeshkar', 'Kishore Kumar', 'A. R. Rahman', 'Shreya Ghoshal', 'Badshah', 'Sonu Nigam', 'Alka Yagnik', 'Justin Bieber', 'Papon');
DELETE FROM `tbl_category` WHERE `category_name` IN ('Bollywood Music', 'DJ Remix Mp3 Songs', 'Punjabi Music', 'Indipop Mp3 Songs', 'Instrumental Songs Collections', 'Hollywood');
DELETE FROM `tbl_banner` WHERE `banner_title` IN ('Party Songs', 'Bollywood Songs', 'DJ Rock', 'Hip Hop', 'Old Classicals');
DELETE FROM `tbl_playlist` WHERE `playlist_name` IN ('Playlist 1', 'Trending Classical Songs 2017 - 2018');

-- tbl_category (10 rows)
INSERT INTO `tbl_category` (`cid`, `category_name`, `category_image`, `status`) VALUES
('1', 'Jambheshwar Bhajan', '55558_category.png', '1'),
('2', 'Aarti & Vandana', '57575_category.png', '1'),
('3', 'Guru Mahima', '66180_category.png', '1'),
('4', 'Hanuman Bhajan', '68581_category.png', '1'),
('5', 'Krishna Bhajan', '43276_category.png', '1'),
('6', 'Ram Bhajan', '45323_category.png', '1'),
('7', 'Chetawani & Sakhi', '51680_category.png', '1'),
('8', 'Katha & Vani', '54099_category.png', '1'),
('9', 'Mayra Geet', '30910_category.png', '1'),
('10', 'Bhakti Nonstop', '35444_category.png', '1')
ON DUPLICATE KEY UPDATE `category_name` = VALUES(`category_name`), `category_image` = VALUES(`category_image`), `status` = VALUES(`status`);

-- tbl_artist (10 rows)
INSERT INTO `tbl_artist` (`id`, `artist_name`, `artist_image`) VALUES
('1', 'Sant Rajuram Ji', '11955_artist.jpg'),
('2', 'Champalal Karir', '12383_artist.jpg'),
('3', 'Sachidanand Ji Maharaj', '28145_artist.jpg'),
('4', 'Bharmal Godara', '28256_artist.jpg'),
('5', 'Sundar Bishnoi', '28695_artist.jpg'),
('6', 'Ashoka Bishnoi', '33941_artist.jpg'),
('7', 'Manisha Khara', '47162_artist.jpg'),
('8', 'Madhu Bishnoi', '47316_artist.jpg'),
('9', 'Siyaram Ji Maharaj', '59366_artist.jpg'),
('10', 'Traditional Bhajan Mandali', '64183_artist.jpg')
ON DUPLICATE KEY UPDATE `artist_name` = VALUES(`artist_name`), `artist_image` = VALUES(`artist_image`);

-- tbl_album (10 rows)
INSERT INTO `tbl_album` (`aid`, `artist_ids`, `album_name`, `album_image`, `status`) VALUES
('1', '4,10,1,5,2,8,3', 'Jambheshwar Bhajan Ratna', '14136_album.png', '1'),
('2', '10,1', 'Aarti Sangrah', '55043_album.png', '1'),
('3', '10,1', 'Guru Mahima', '63214_album.png', '1'),
('4', '10', 'Hanuman Vandana', '75063_album.png', '1'),
('5', '3,2,10,6,7', 'Shyam Bhajan Sangrah', '78284_album.png', '1'),
('6', '9,10', 'Ram Naam Ras', '8631_album.png', '1'),
('7', '2,10,1', 'Sakhi Vani', '92946_album.png', '1'),
('8', '4,10', 'Jambheshwar Katha', '92946_album.png', '1'),
('9', '10', 'Mayra Geet', '8631_album.png', '1'),
('10', '3,10', 'Bhakti Nonstop', '14136_album.png', '1')
ON DUPLICATE KEY UPDATE `artist_ids` = VALUES(`artist_ids`), `album_name` = VALUES(`album_name`), `album_image` = VALUES(`album_image`), `status` = VALUES(`status`);

-- tbl_mp3 (148 rows)
INSERT INTO `tbl_mp3` (`id`, `cat_id`, `album_id`, `mp3_type`, `mp3_title`, `mp3_url`, `mp3_thumbnail`, `mp3_duration`, `mp3_artist`, `mp3_description`, `total_rate`, `rate_avg`, `total_views`, `total_download`, `status`) VALUES
('1', '3', '3', 'server_url', 'Balihari Jaaun Mhara Sadguru Ne', 'https://app.jambhbhakti.com/uploads/103_बलिहारी_जाऊँ_म्हारा_सद्गुरू_ने_,किया_भरम_सब_दूर!!_गुरू_पूर्णिमा_स्पेशल_!!_गुरू_महिमा_भजन(256k)', '10136_mp3_thumb.jpg', '5:30', 'Traditional Bhajan Mandali', '<p>Balihari Jaaun Mhara Sadguru Ne — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '87', '18', '1'),
('2', '1', '1', 'server_url', 'Dhaam Lalasar Chala', 'https://app.jambhbhakti.com/uploads/10429_dhaam-laalasar-chala.mp3', '10239_mp3_thumb.jpg', '8:25', 'Bharmal Godara', '<p>Dhaam Lalasar Chala — bhajan by Bharmal Godara</p>', '0', '0', '124', '31', '1'),
('3', '4', '4', 'server_url', 'Hanuman Mhara Veera Re', 'https://app.jambhbhakti.com/uploads/11157_hanuman-mhara-veera-re.mp3', '12324_mp3_thumb.jpg', '12:25', 'Traditional Bhajan Mandali', '<p>Hanuman Mhara Veera Re — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '161', '44', '1'),
('4', '5', '5', 'server_url', 'Saiyaan Aaj Punam Ri Raat', 'https://app.jambhbhakti.com/uploads/11674_saiyaan_aaj_punam_ri_raat_Sachidanand_ji_mahraj(256k)', '12350_mp3_thumb.jpg', '11:12', 'Sachidanand Ji Maharaj', '<p>Saiyaan Aaj Punam Ri Raat — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '198', '57', '1'),
('5', '1', '1', 'server_url', 'Jambh Naam Ki Mahima', 'https://app.jambhbhakti.com/uploads/1212255_mp3.mp3', '12859_mp3_thumb.jpg', '6:23', 'Traditional Bhajan Mandali', '<p>Jambh Naam Ki Mahima — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '235', '70', '1'),
('6', '7', '7', 'server_url', 'Mat Bholi Aatma Nigraro Sag Re', 'https://app.jambhbhakti.com/uploads/12889_mat-bholi-aatma-nigraro-sag-re-!!-चमपलल-करर.mp3', '13082_mp3_thumb.jpg', '7:01', 'Champalal Karir', '<p>Mat Bholi Aatma Nigraro Sag Re — bhajan by Champalal Karir</p>', '0', '0', '272', '83', '1'),
('7', '3', '3', 'server_url', 'Jambh Guru Nayya', 'https://app.jambhbhakti.com/uploads/13268_Jambh_Guru_Nayya(256k)', '14208_mp3_thumb.jpg', '6:52', 'Traditional Bhajan Mandali', '<p>Jambh Guru Nayya — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '309', '16', '1'),
('8', '3', '3', 'server_url', 'Maane Guru Ji Diyo Updesh', 'https://app.jambhbhakti.com/uploads/14382_Maane_Guru_Ji_Diyo_Updesh(256k)', '14835_mp3_thumb.jpg', '8:44', 'Traditional Bhajan Mandali', '<p>Maane Guru Ji Diyo Updesh — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '346', '29', '1'),
('9', '1', '1', 'server_url', 'Hari Jambheshwar Kade To', 'https://app.jambhbhakti.com/uploads/14640_HARI-JAMBHESHWAR-KADE-TO%22by-BHARMAL-GODARA', '15480_mp3_thumb.jpg', '4:51', 'Bharmal Godara', '<p>Hari Jambheshwar Kade To — bhajan by Bharmal Godara</p>', '0', '0', '383', '42', '1'),
('10', '7', '7', 'server_url', 'Tune Hiro So Janam', 'https://app.jambhbhakti.com/uploads/15260_tune-hiro-so-janam.mp3', '15721_mp3_thumb.jpg', '5:10', 'Traditional Bhajan Mandali', '<p>Tune Hiro So Janam — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '420', '55', '1'),
('11', '2', '2', 'server_url', 'Gannayak Vighan Haro Deva', 'https://app.jambhbhakti.com/uploads/16035_Gannayak-Vighan-Haro-Deva.mp3', '16465_mp3_thumb.jpg', '11:45', 'Traditional Bhajan Mandali', '<p>Gannayak Vighan Haro Deva — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '457', '68', '1'),
('12', '7', '7', 'server_url', 'Kanchan Vali Kaya', 'https://app.jambhbhakti.com/uploads/16172_Kanchan-Vali-Kaya.mp3', '18606_mp3_thumb.jpg', '10:02', 'Champalal Karir', '<p>Kanchan Vali Kaya — bhajan by Champalal Karir</p>', '0', '0', '494', '81', '1'),
('13', '5', '5', 'server_url', 'Karle Karle Sawriye Ne Yaad', 'https://app.jambhbhakti.com/uploads/16227_Karle-Karle-Sawriye-n-yaad.mp3', '18931_mp3_thumb.jpg', '5:55', 'Sachidanand Ji Maharaj', '<p>Karle Karle Sawriye Ne Yaad — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '531', '14', '1'),
('14', '1', '1', 'server_url', 'Thari Uma Jove Baat', 'https://app.jambhbhakti.com/uploads/16741_Thari_Uma_Jove_Baat(256k)', '18957_mp3_thumb.jpg', '6:29', 'Traditional Bhajan Mandali', '<p>Thari Uma Jove Baat — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '568', '27', '1'),
('15', '5', '5', 'server_url', 'Shyam Teri Bansi Pagal Kar Jati Hai', 'https://app.jambhbhakti.com/uploads/17485_स्वामी_सच्चिदानंद_जी_का_सबसे_प्यारा_भजन_-श्याम_तेरी_बंसी_पागल_कर_जाती_हैं_-मेहराना_धोर(256k)', '1956_mp3_thumb.jpg', '12:37', 'Sachidanand Ji Maharaj', '<p>Shyam Teri Bansi Pagal Kar Jati Hai — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '605', '40', '1'),
('16', '8', '8', 'server_url', 'Jambheshwar Katha — Pahli Varsha', 'https://app.jambhbhakti.com/uploads/17997_JAMBHESHWAR_KATHA_1(4)_%22PAHLI_VARSHA_%22_by_BHARMALGODARA(256k)', '19621_mp3_thumb.jpg', '5:57', 'Bharmal Godara', '<p>Jambheshwar Katha — Pahli Varsha — bhajan by Bharmal Godara</p>', '0', '0', '642', '53', '1'),
('17', '4', '4', 'server_url', 'Anjani No Jaayo', 'https://app.jambhbhakti.com/uploads/18148_anjani-no-jaayo.mp3', '19805_mp3_thumb.jpg', '11:49', 'Traditional Bhajan Mandali', '<p>Anjani No Jaayo — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '679', '66', '1'),
('18', '3', '3', 'server_url', 'Guru Maharaj Hazar Sakhi', 'https://app.jambhbhakti.com/uploads/18559_yt1s.com---गर-महरज-हजर-सख--बवन-कसव-नव--आण-जमब-न-फरत-र--जगलबद-2020.mp3', '20143_mp3_thumb.jpg', '15:51', 'Traditional Bhajan Mandali', '<p>Guru Maharaj Hazar Sakhi — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '716', '79', '1'),
('19', '1', '1', 'server_url', 'Umavdo', 'https://app.jambhbhakti.com/uploads/18791_उमावडो_umavdo_!!_जागरण_का_अंतिम_समापन_!!_sant_raju_maharaj(256k).mp3', '20209_mp3_thumb.jpg', '9:34', 'Sant Rajuram Ji', '<p>Umavdo — bhajan by Sant Rajuram Ji</p>', '0', '0', '753', '12', '1'),
('20', '5', '5', 'server_url', 'Thari Radha Mohani', 'https://app.jambhbhakti.com/uploads/19536_THARI-RADHA-MOHANI-थर-रध-महन-madhur-bhajan-चमपलल-करर-!!-Krishana-Bhajan-Karir.mp3', '20500_mp3_thumb.jpg', '6:01', 'Champalal Karir', '<p>Thari Radha Mohani — bhajan by Champalal Karir</p>', '0', '0', '790', '25', '1'),
('21', '7', '7', 'server_url', 'Manakh Jamar Bad Ais Mat Khai', 'https://app.jambhbhakti.com/uploads/2222_चतवन-भजन-!!-मनक-जमर-बद-ऐस-मत-खई-!!-Chetawani-bhajan-!!-Champalal-karir.mp3', '20535_mp3_thumb.jpg', '9:02', 'Champalal Karir', '<p>Manakh Jamar Bad Ais Mat Khai — bhajan by Champalal Karir</p>', '0', '0', '827', '38', '1'),
('22', '1', '1', 'server_url', 'Jambh Naam Ki Dhun', 'https://app.jambhbhakti.com/uploads/2462146_mp3.mp3', '20900_mp3_thumb.jpg', '5:05', 'Traditional Bhajan Mandali', '<p>Jambh Naam Ki Dhun — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '864', '51', '1'),
('23', '3', '3', 'server_url', 'Main Jisko Parnaam Karu', 'https://app.jambhbhakti.com/uploads/25092_Main_Jisko_Parnaam_Karu(256k)', '21150_mp3_thumb.jpg', '8:11', 'Traditional Bhajan Mandali', '<p>Main Jisko Parnaam Karu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '901', '64', '1'),
('24', '5', '5', 'server_url', 'Saiyaan Aaj Punam Ri Raat (Live)', 'https://app.jambhbhakti.com/uploads/25350_saiyaan_aaj_punam_ri_raat_Sachidanand_ji_mahraj(256k)', '21335_mp3_thumb.jpg', '11:12', 'Sachidanand Ji Maharaj', '<p>Saiyaan Aaj Punam Ri Raat (Live) — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '938', '77', '1'),
('25', '8', '8', 'server_url', 'Beta Sharwan Payas Lag', 'https://app.jambhbhakti.com/uploads/27187_Beta-Sharwan-Payas-Lag.mp3', '21844_mp3_thumb.jpg', '17:28', 'Traditional Bhajan Mandali', '<p>Beta Sharwan Payas Lag — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '975', '10', '1'),
('26', '7', '7', 'server_url', 'Nindra Pari Re Nivar', 'https://app.jambhbhakti.com/uploads/27914_nindra-pari-re-nivar.mp3', '21938_mp3_thumb.jpg', '8:23', 'Traditional Bhajan Mandali', '<p>Nindra Pari Re Nivar — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '62', '23', '1'),
('27', '1', '1', 'server_url', 'Dhin Dhin Maro Bhag', 'https://app.jambhbhakti.com/uploads/28061_Dhin_Dhin_Maro_Bhag(256k)', '22011_mp3_thumb.jpg', '8:21', 'Traditional Bhajan Mandali', '<p>Dhin Dhin Maro Bhag — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '99', '36', '1'),
('28', '7', '7', 'server_url', 'Thane Puchu Pandit', 'https://app.jambhbhakti.com/uploads/28700_thane-puchu-pandit.mp3', '22197_mp3_thumb.jpg', '7:02', 'Traditional Bhajan Mandali', '<p>Thane Puchu Pandit — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '136', '49', '1'),
('29', '1', '1', 'server_url', 'Bishnoi Samaj Geet', 'https://app.jambhbhakti.com/uploads/29795_बिश्नोई-समाज-का-एक-और-नया-डीजे-सॉन्ग-2019', '22606_mp3_thumb.jpg', '5:45', 'Traditional Bhajan Mandali', '<p>Bishnoi Samaj Geet — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '173', '62', '1'),
('30', '1', '1', 'server_url', 'Are Bhali Howe', 'https://app.jambhbhakti.com/uploads/3024_are-bhali-howe.mp3', '22818_mp3_thumb.jpg', '9:41', 'Traditional Bhajan Mandali', '<p>Are Bhali Howe — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '210', '75', '1'),
('31', '1', '1', 'server_url', 'Charo Dham Hai Mat Pita Me', 'https://app.jambhbhakti.com/uploads/31335_charo-dham-hai-mat-pita-me.mp3', '22955_mp3_thumb.jpg', '6:05', 'Traditional Bhajan Mandali', '<p>Charo Dham Hai Mat Pita Me — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '247', '8', '1'),
('32', '9', '9', 'server_url', 'Beera The Bhatah Bharne Aayejo', 'https://app.jambhbhakti.com/uploads/31429_Mayra_Geet_!!_BEERA_THE_BHATAH_BHARNE_AAYEJO_!!_बीरा_थे_भात_भरने_आयजो_!!_मायरा_गीत(256k).mp3', '23019_mp3_thumb.jpg', '9:03', 'Traditional Bhajan Mandali', '<p>Beera The Bhatah Bharne Aayejo — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '284', '21', '1'),
('33', '2', '2', 'server_url', 'Sohan Kalash Gangajal Bhariyo', 'https://app.jambhbhakti.com/uploads/31_Sohan-Kalash-Gangajal-Bhariyo.mp3', '23157_86167_mp3_thumb.jpg', '7:33', 'Traditional Bhajan Mandali', '<p>Sohan Kalash Gangajal Bhariyo — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '321', '34', '1'),
('34', '7', '7', 'server_url', 'Bhul Vishar Mati Jayi', 'https://app.jambhbhakti.com/uploads/33280_bhul-vishar-mati-jayi.mp3', '23552_mp3_thumb.jpg', '7:23', 'Champalal Karir', '<p>Bhul Vishar Mati Jayi — bhajan by Champalal Karir</p>', '0', '0', '358', '47', '1'),
('35', '1', '1', 'server_url', 'Marudhar Dharti Mandya Pagliya', 'https://app.jambhbhakti.com/uploads/3427_marudhar-dharti-Mandya-pagliya', '23554_mp3_thumb.jpg', '8:35', 'Traditional Bhajan Mandali', '<p>Marudhar Dharti Mandya Pagliya — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '395', '60', '1'),
('36', '5', '5', 'server_url', 'Bhul Visar Mat Jai Re Saanvariya', 'https://app.jambhbhakti.com/uploads/34309_bhul-visar-mat-jai-re-saanvariya', '23646_mp3_thumb.jpg', '3:59', 'Sachidanand Ji Maharaj', '<p>Bhul Visar Mat Jai Re Saanvariya — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '432', '73', '1'),
('37', '6', '6', 'server_url', 'Odh Chunar Me To Gai Re Satsang Me', 'https://app.jambhbhakti.com/uploads/34348_ओढ_चुनर_मे_तो_गई_रे_सत्संग_में॥सियाराम_जी_महाराज॥_siyaram_ji(256k)', '24390_mp3_thumb.jpg', '10:41', 'Siyaram Ji Maharaj', '<p>Odh Chunar Me To Gai Re Satsang Me — bhajan by Siyaram Ji Maharaj</p>', '0', '0', '469', '6', '1'),
('38', '7', '7', 'server_url', 'Taran Har Thala Sir Ayo', 'https://app.jambhbhakti.com/uploads/35522_Taran-Har-Thala-Sir-AyoSAKHI--Raju-Ram-G-जमभण-सख.mp3', '24692_mp3_thumb.jpg', '9:46', 'Sant Rajuram Ji', '<p>Taran Har Thala Sir Ayo — bhajan by Sant Rajuram Ji</p>', '0', '0', '506', '19', '1'),
('39', '5', '5', 'server_url', 'Govind Ra Gun Gay', 'https://app.jambhbhakti.com/uploads/36169_Govind-Ra-Gun-Gay.mp3', '24848_mp3_thumb.jpg', '6:11', 'Traditional Bhajan Mandali', '<p>Govind Ra Gun Gay — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '543', '32', '1'),
('40', '8', '8', 'server_url', 'Jambheshwar Katha — Bhagvi Topi Bhagvi Chadar', 'https://app.jambhbhakti.com/uploads/36411_JAMBHESHWAR_KATHA_3(2)_\'BHAGAVI_TOPI_BHAGVI_CHADAR\',by_BHARMAL_GODARA(128k)', '25240_mp3_thumb.jpg', '16:53', 'Bharmal Godara', '<p>Jambheshwar Katha — Bhagvi Topi Bhagvi Chadar — bhajan by Bharmal Godara</p>', '0', '0', '580', '45', '1'),
('41', '6', '6', 'server_url', 'Apni Vaani Mein Amrit Ghol', 'https://app.jambhbhakti.com/uploads/36745_Apni_Vaani_Mein_Amrit_Ghol,_O_Rasna_Radhe_Radhe_Bol_[Hindi_Lyrics](256k)', '25388_mp3_thumb.jpg', '9:15', 'Traditional Bhajan Mandali', '<p>Apni Vaani Mein Amrit Ghol — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '617', '58', '1'),
('42', '5', '5', 'server_url', 'Govinda Govinda Gayega', 'https://app.jambhbhakti.com/uploads/37053_Govinda-Govinda-gayega-!!-Krishna-bhajan.mp3', '25459_mp3_thumb.jpg', '6:50', 'Traditional Bhajan Mandali', '<p>Govinda Govinda Gayega — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '654', '71', '1'),
('43', '1', '1', 'server_url', 'Jambheshwar Bhagwan Dayalu', 'https://app.jambhbhakti.com/uploads/37104_jambaswar-bhagwan-dayalu', '26472_mp3_thumb.jpg', '8:12', 'Traditional Bhajan Mandali', '<p>Jambheshwar Bhagwan Dayalu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '691', '84', '1'),
('44', '7', '7', 'server_url', 'Hansla Ud Ja', 'https://app.jambhbhakti.com/uploads/37924_hansla-ud-ja.mp3', '27063_mp3_thumb.jpg', '10:50', 'Traditional Bhajan Mandali', '<p>Hansla Ud Ja — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '728', '17', '1'),
('45', '1', '1', 'server_url', 'Mat Dijo Mawdli Ne Dosh', 'https://app.jambhbhakti.com/uploads/38342_Mat-dijo-mawdli-ne-dosh.mp3', '27522_mp3_thumb.jpg', '8:59', 'Traditional Bhajan Mandali', '<p>Mat Dijo Mawdli Ne Dosh — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '765', '30', '1'),
('46', '6', '6', 'server_url', 'Tod Diwi Gadh Lanka', 'https://app.jambhbhakti.com/uploads/38354_tod-diwi-gadh-lanka.mp3', '27603_mp3_thumb.jpg', '9:24', 'Traditional Bhajan Mandali', '<p>Tod Diwi Gadh Lanka — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '802', '43', '1'),
('47', '1', '1', 'server_url', 'Thari Mata Kewe', 'https://app.jambhbhakti.com/uploads/38502_thari-mata-kewe.mp3', '29313_mp3_thumb.jpg', '7:10', 'Traditional Bhajan Mandali', '<p>Thari Mata Kewe — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '839', '56', '1'),
('48', '1', '1', 'server_url', 'Halo Samrathal Hala', 'https://app.jambhbhakti.com/uploads/39207_Halo_Samrathal_Hala(256k)', '2932_mp3_thumb.jpg', '8:39', 'Traditional Bhajan Mandali', '<p>Halo Samrathal Hala — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '876', '69', '1'),
('49', '1', '1', 'server_url', 'Jinjaale Sene Ke Ghar', 'https://app.jambhbhakti.com/uploads/41506_Jinjaale_Sense_Ke_Ghar(256k)', '30677_99930_mp3_thumb.jpg', '5:34', 'Traditional Bhajan Mandali', '<p>Jinjaale Sene Ke Ghar — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '913', '82', '1'),
('50', '8', '8', 'server_url', 'Jambheshwar Vani', 'https://app.jambhbhakti.com/uploads/41599_%22_by_BHARMAL_GODARA(128k)', '30805_mp3_thumb.jpg', '5:57', 'Bharmal Godara', '<p>Jambheshwar Vani — bhajan by Bharmal Godara</p>', '0', '0', '950', '15', '1'),
('51', '7', '7', 'server_url', 'Mat Kar Manva', 'https://app.jambhbhakti.com/uploads/42915_mat-kar-manva.mp3', '31582_mp3_thumb.png', '8:21', 'Traditional Bhajan Mandali', '<p>Mat Kar Manva — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '987', '28', '1'),
('52', '2', '2', 'server_url', 'Aarti Jai Jambheshwar Ki', 'https://app.jambhbhakti.com/uploads/43777_Aarti_Jai_Jambheshwar_Ki(256k)', '31687_mp3_thumb.jpg', '7:58', 'Traditional Bhajan Mandali', '<p>Aarti Jai Jambheshwar Ki — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '74', '41', '1'),
('53', '1', '1', 'server_url', 'Chakar Dhari Samarathal', 'https://app.jambhbhakti.com/uploads/44271_chakar-dhari-samarathal.mp3', '32283_mp3_thumb.jpg', '12:58', 'Traditional Bhajan Mandali', '<p>Chakar Dhari Samarathal — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '111', '54', '1'),
('54', '2', '2', 'server_url', 'Om Namaskar Jambheshwar Deva Aarti', 'https://app.jambhbhakti.com/uploads/451_Om-Namaskar-Jambheshwar-Deva-Aarti.mp3', '32652_mp3_thumb.jpg', '14:24', 'Traditional Bhajan Mandali', '<p>Om Namaskar Jambheshwar Deva Aarti — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '148', '67', '1'),
('55', '5', '5', 'server_url', 'Mitha Lage Bhilni Ka Bor', 'https://app.jambhbhakti.com/uploads/45514_Mitha-Lage-Bhilni-Ka-Bor.mp3', '33741_mp3_thumb.jpg', '8:24', 'Traditional Bhajan Mandali', '<p>Mitha Lage Bhilni Ka Bor — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '185', '80', '1'),
('56', '5', '5', 'server_url', 'Shyam Teri Bansi (Studio)', 'https://app.jambhbhakti.com/uploads/46730_shyaam-Teri-bansi.mp3', '37185_mp3_thumb.jpg', '12:37', 'Sachidanand Ji Maharaj', '<p>Shyam Teri Bansi (Studio) — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '222', '13', '1'),
('57', '8', '8', 'server_url', 'Param Bhakat Parhlad', 'https://app.jambhbhakti.com/uploads/47203_param-bhakat-parhlad.mp3', '3822_mp3_thumb.jpg', '10:34', 'Traditional Bhajan Mandali', '<p>Param Bhakat Parhlad — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '259', '26', '1'),
('58', '1', '1', 'server_url', 'Veenati Sunau Tumhe', 'https://app.jambhbhakti.com/uploads/48055_Veenati_Sunau_Tumhe(256k)', '382_mp3_thumb.jpg', '5:40', 'Traditional Bhajan Mandali', '<p>Veenati Sunau Tumhe — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '296', '39', '1'),
('59', '6', '6', 'server_url', 'Ram Ji Mil Jawe', 'https://app.jambhbhakti.com/uploads/50306_Ram-Ji-Mil-Jawe.mp3', '39080_mp3_thumb.jpg', '5:56', 'Traditional Bhajan Mandali', '<p>Ram Ji Mil Jawe — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '333', '52', '1'),
('60', '7', '7', 'server_url', 'Sorath Sakhi — Aajkal Aisi Sakhi Kahan Sunan Ko Milat Hai', 'https://app.jambhbhakti.com/uploads/50400_परभत-सरठ-सख-आजकल-ऐस-सख-कह-सनन-क-मलत-ह-सत-रजदरनद-ज-महरज-जजवल-धर.mp3', '39147_mp3_thumb.jpg', '12:58', 'Sant Rajuram Ji', '<p>Sorath Sakhi — Aajkal Aisi Sakhi Kahan Sunan Ko Milat Hai — bhajan by Sant Rajuram Ji</p>', '0', '0', '370', '65', '1'),
('61', '7', '7', 'server_url', 'Tum Ghar Jao Ved', 'https://app.jambhbhakti.com/uploads/50416_tum-ghar-jao-ved.mp3', '39346_mp3_thumb.jpg', '6:54', 'Traditional Bhajan Mandali', '<p>Tum Ghar Jao Ved — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '407', '78', '1'),
('62', '4', '4', 'server_url', 'Moriya Mhare Manade Ro Malik Tu', 'https://app.jambhbhakti.com/uploads/51043_Moriya-Mhare-Manade-Ro-Malik-Tu.mp3', '39606_mp3_thumb.png', '11:33', 'Traditional Bhajan Mandali', '<p>Moriya Mhare Manade Ro Malik Tu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '444', '11', '1'),
('63', '1', '1', 'server_url', 'Mein To Jou Re Thari Baa', 'https://app.jambhbhakti.com/uploads/52816_m-to-jou-re-thari-baa', '39873_mp3_thumb.jpg', '11:16', 'Traditional Bhajan Mandali', '<p>Mein To Jou Re Thari Baa — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '481', '24', '1'),
('64', '1', '1', 'server_url', 'Chaand Sooraj Su Pyara Mhara Jambhoji', 'https://app.jambhbhakti.com/uploads/53419_चांद-सूरज-सु-प्यारा-म्हारा-जांभोजी', '40401_mp3_thumb.jpg', '9:39', 'Traditional Bhajan Mandali', '<p>Chaand Sooraj Su Pyara Mhara Jambhoji — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '518', '37', '1'),
('65', '3', '3', 'server_url', 'Ek Aasro Tharo Guruji', 'https://app.jambhbhakti.com/uploads/54120_ek-aasro-tharo-Guruji-in-kaliyug-re-mahi-mera-ram-.mp3', '41168_mp3_thumb.jpg', '8:46', 'Traditional Bhajan Mandali', '<p>Ek Aasro Tharo Guruji — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '555', '50', '1'),
('66', '1', '1', 'server_url', 'Navan Karu', 'https://app.jambhbhakti.com/uploads/55334_navan-karu', '41876_mp3_thumb.jpg', '5:31', 'Traditional Bhajan Mandali', '<p>Navan Karu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '592', '63', '1'),
('67', '7', '7', 'server_url', 'Karle Karle Kaaya Ro', 'https://app.jambhbhakti.com/uploads/56288_karle-karle-kaaya-ro.mp3', '41878_mp3_thumb.jpg', '9:57', 'Traditional Bhajan Mandali', '<p>Karle Karle Kaaya Ro — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '629', '76', '1'),
('68', '1', '1', 'server_url', 'Jai Jai Ho Vilho Ji Baba', 'https://app.jambhbhakti.com/uploads/56565_Jai_Jai_Ho_Vilho_Ji_Baba(256k)', '42045_mp3_thumb.jpg', '7:39', 'Traditional Bhajan Mandali', '<p>Jai Jai Ho Vilho Ji Baba — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '666', '9', '1'),
('69', '5', '5', 'server_url', 'Suto Rano Sukh Bhar Nid', 'https://app.jambhbhakti.com/uploads/57274_suto-Rano-sukh-Bhar-Nid.mp3', '43084_mp3_thumb.jpg', '9:15', 'Traditional Bhajan Mandali', '<p>Suto Rano Sukh Bhar Nid — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '703', '22', '1'),
('70', '5', '5', 'server_url', 'Jinki Pratima Itni Sundar', 'https://app.jambhbhakti.com/uploads/58891_Jinki-pratima-itni-sundar-wo-kitna-sundr-hoga-song', '44337_mp3_thumb.jpg', '10:57', 'Traditional Bhajan Mandali', '<p>Jinki Pratima Itni Sundar — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '740', '35', '1'),
('71', '8', '8', 'server_url', 'Siv Ra Vacha', 'https://app.jambhbhakti.com/uploads/58921_siv-ra-vacha', '44629_mp3_thumb.jpg', '16:59', 'Traditional Bhajan Mandali', '<p>Siv Ra Vacha — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '777', '48', '1'),
('72', '1', '1', 'server_url', 'Bhakti Geet — Jambh Naam', 'https://app.jambhbhakti.com/uploads/58966178_mp3.mp3', '45182_95911_mp3_thumb.jpg', '4:13', 'Traditional Bhajan Mandali', '<p>Bhakti Geet — Jambh Naam — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '814', '61', '1'),
('73', '5', '5', 'server_url', 'Keso Khel Rachyo Mere Data', 'https://app.jambhbhakti.com/uploads/59335_keso-khel-rachyo-mere-data.mp3', '45419_mp3_thumb.jpg', '9:54', 'Traditional Bhajan Mandali', '<p>Keso Khel Rachyo Mere Data — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '851', '74', '1'),
('74', '1', '1', 'server_url', 'Babo Jambhu Dipe', 'https://app.jambhbhakti.com/uploads/60079_Babo-jambhu-dipe-(बब-जमभ-दप)(Umaho--Sakhi)---Sant-Raju-Ram-Ji.mp3', '4552_mp3_thumb.jpg', '15:49', 'Sant Rajuram Ji', '<p>Babo Jambhu Dipe — bhajan by Sant Rajuram Ji</p>', '0', '0', '888', '7', '1'),
('75', '3', '3', 'server_url', 'Guru Vandana', 'https://app.jambhbhakti.com/uploads/60984144_mp3.mp3', '46446_mp3_thumb.jpg', '9:06', 'Traditional Bhajan Mandali', '<p>Guru Vandana — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '925', '20', '1'),
('76', '1', '1', 'server_url', 'Kum Kum Kera Charan Pacharo Guru Jambh Dev', 'https://app.jambhbhakti.com/uploads/61159_Kum_Kum_Kera_Charan_Pacharo_Guru_Jambh_Dev_Bhajan(256k)', '47323_mp3_thumb.jpg', '10:43', 'Traditional Bhajan Mandali', '<p>Kum Kum Kera Charan Pacharo Guru Jambh Dev — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '962', '33', '1'),
('77', '7', '7', 'server_url', 'Sade Momane Kiyo Re Hiloch', 'https://app.jambhbhakti.com/uploads/62228_Sade-Momane-Kiyo-Re-Hiloch.mp3', '47501_mp3_thumb.jpeg', '9:31', 'Traditional Bhajan Mandali', '<p>Sade Momane Kiyo Re Hiloch — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '999', '46', '1'),
('78', '1', '1', 'server_url', 'Jambheshwar Nagri Main Bhid', 'https://app.jambhbhakti.com/uploads/63438_Jambheshwar_Nagri_Main_Bhid(256k)', '48084_mp3_thumb.jpg', '8:33', 'Traditional Bhajan Mandali', '<p>Jambheshwar Nagri Main Bhid — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '86', '59', '1'),
('79', '7', '7', 'server_url', 'Kisi Sujh Vali Aankh Ne', 'https://app.jambhbhakti.com/uploads/66255_Kisi-Sujh-Vali-Aankh-Ne.mp3', '48104_mp3_thumb.jpg', '7:55', 'Traditional Bhajan Mandali', '<p>Kisi Sujh Vali Aankh Ne — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '123', '72', '1'),
('80', '1', '1', 'server_url', 'Jai Jai Jambhshyam', 'https://app.jambhbhakti.com/uploads/66526_Jai_jai_jambhshyam_।_New_jambheshwr_bhajan।‌_Sundar_Bishnoi_।_Ashoka_Bishnoi(256k)', '48700_mp3_thumb.jpg', '4:21', 'Sundar Bishnoi', '<p>Jai Jai Jambhshyam — bhajan by Sundar Bishnoi</p>', '0', '0', '160', '5', '1'),
('81', '5', '5', 'server_url', 'Kesariye Baane Ra Babo Banwari', 'https://app.jambhbhakti.com/uploads/67610_केशरिये_बाने_रा_बाबो_बनवारी।।बिश्नोई_महिलाओं_द्वारा_गाया_शानदार_भजन।।जम्भ_भक्ति।।(256k).mp3', '49841_mp3_thumb.jpg', '4:17', 'Ashoka Bishnoi', '<p>Kesariye Baane Ra Babo Banwari — bhajan by Ashoka Bishnoi</p>', '0', '0', '197', '18', '1'),
('82', '1', '1', 'server_url', 'Jambh Naam Ke Heera Moti', 'https://app.jambhbhakti.com/uploads/68328_जम्भ_नाम_के_हीरा_मोती_जम्भेश्वर_भजन(128k).m4a', '5060_mp3_thumb.jpg', '7:52', 'Traditional Bhajan Mandali', '<p>Jambh Naam Ke Heera Moti — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '234', '31', '1'),
('83', '8', '8', 'server_url', 'Aguni Dharti Su', 'https://app.jambhbhakti.com/uploads/68965_aguni-dharti-su.mp3', '5088_mp3_thumb.jpg', '13:45', 'Traditional Bhajan Mandali', '<p>Aguni Dharti Su — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '271', '44', '1'),
('84', '1', '1', 'server_url', 'Mara Jambho Ji Hain Taranwala', 'https://app.jambhbhakti.com/uploads/69385_Mara_Jambho_Ji_Hain_Taranwala(256k)', '5140_mp3_thumb.jpg', '10:05', 'Traditional Bhajan Mandali', '<p>Mara Jambho Ji Hain Taranwala — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '308', '57', '1'),
('85', '7', '7', 'server_url', 'Hans Hans Mitho Jag Me', 'https://app.jambhbhakti.com/uploads/69672_Hans-hans-mitho-jag-me.mp3', '52019_mp3_thumb.jpg', '6:35', 'Traditional Bhajan Mandali', '<p>Hans Hans Mitho Jag Me — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '345', '70', '1'),
('86', '7', '7', 'server_url', 'Kya Leke Aaya Bande', 'https://app.jambhbhakti.com/uploads/6968_Kya-leke-aaya-bande.mp3', '52356_mp3_thumb.jpg', '8:45', 'Traditional Bhajan Mandali', '<p>Kya Leke Aaya Bande — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '382', '83', '1'),
('87', '2', '2', 'server_url', 'Har Har Shambhu', 'https://app.jambhbhakti.com/uploads/70072_Har_Har_Shambhu.mp3', '52459_mp3_thumb.jpg', '5:57', 'Traditional Bhajan Mandali', '<p>Har Har Shambhu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '419', '16', '1'),
('88', '7', '7', 'server_url', 'Sai Raja Jug Datar', 'https://app.jambhbhakti.com/uploads/70512_Sai-Raja-Jug-Datar-!!-सई-रज-जग-दतर-!!-दनदत-सख-!!-चमपलल-करर.mp3', '52710_mp3_thumb.jpg', '8:09', 'Champalal Karir', '<p>Sai Raja Jug Datar — bhajan by Champalal Karir</p>', '0', '0', '456', '29', '1'),
('89', '7', '7', 'server_url', 'Visnu Vichar Mat', 'https://app.jambhbhakti.com/uploads/70842_Visnu-Vichar-Mat.mp3', '53399_mp3_thumb.png', '10:18', 'Traditional Bhajan Mandali', '<p>Visnu Vichar Mat — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '493', '42', '1'),
('90', '1', '1', 'server_url', 'Hindo To Ghalade Re', 'https://app.jambhbhakti.com/uploads/71098_Hindo-to-Ghalade-Re.mp3', '53878_mp3_thumb.jpg', '8:20', 'Traditional Bhajan Mandali', '<p>Hindo To Ghalade Re — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '530', '55', '1'),
('91', '1', '1', 'server_url', 'Sarvar Pal Kadi Bae Neni', 'https://app.jambhbhakti.com/uploads/71598_sarvar-pal-kadi-bae-neni.mp3', '53957_mp3_thumb.jpg', '6:41', 'Traditional Bhajan Mandali', '<p>Sarvar Pal Kadi Bae Neni — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '567', '68', '1'),
('92', '2', '2', 'server_url', 'Aarti Shree Jambh Tumari', 'https://app.jambhbhakti.com/uploads/72019_Aarti_Shree_Jambh_Tumari(256k)', '54303_mp3_thumb.jpg', '6:20', 'Traditional Bhajan Mandali', '<p>Aarti Shree Jambh Tumari — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '604', '81', '1'),
('93', '1', '1', 'server_url', 'Chalo Bhaya Chalo', 'https://app.jambhbhakti.com/uploads/72670_Chalo_Bhaya_Chalo(256k)', '54508_mp3_thumb.jpg', '7:50', 'Traditional Bhajan Mandali', '<p>Chalo Bhaya Chalo — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '641', '14', '1'),
('94', '7', '7', 'server_url', 'Minkha Dehi He Anmoli', 'https://app.jambhbhakti.com/uploads/7280_Minkha_Dehi_He_Anmoli_मिनखा_देहि_हे_अनमोली_चेतावनी_साखी_भजन_Old_is_Gold_Jambheshwar_Bhagwan_Bhajan(256k).mp3', '54716_mp3_thumb.jpg', '7:22', 'Traditional Bhajan Mandali', '<p>Minkha Dehi He Anmoli — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '678', '27', '1'),
('95', '3', '3', 'server_url', 'Nivan Karu Guru Jambh Ne', 'https://app.jambhbhakti.com/uploads/7358_Nivan-Karu-Guru-Jambh-ne.mp3', '55418_mp3_thumb.jpg', '12:28', 'Traditional Bhajan Mandali', '<p>Nivan Karu Guru Jambh Ne — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '715', '40', '1'),
('96', '5', '5', 'server_url', 'Sanwariya Aay Man Me', 'https://app.jambhbhakti.com/uploads/74875_sanwariya-aay-man-me.mp3', '55573_mp3_thumb.jpg', '6:50', 'Sachidanand Ji Maharaj', '<p>Sanwariya Aay Man Me — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '752', '53', '1'),
('97', '1', '1', 'server_url', 'Mein To Jou Re', 'https://app.jambhbhakti.com/uploads/75814_mein-to-jou-re.mp3', '557_mp3_thumb.jpg', '9:47', 'Traditional Bhajan Mandali', '<p>Mein To Jou Re — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '789', '66', '1'),
('98', '7', '7', 'server_url', 'Bhai Sakhi Re Sawan', 'https://app.jambhbhakti.com/uploads/75873_Bhai-Sakhi-Re-Sawan-SantJan----Sant-RajuRam-Ji-Maharaj', '56628_mp3_thumb.jpg', '10:48', 'Sant Rajuram Ji', '<p>Bhai Sakhi Re Sawan — bhajan by Sant Rajuram Ji</p>', '0', '0', '826', '79', '1'),
('99', '3', '3', 'server_url', 'Dhin Gurusa Mhara Jambh Gurusa', 'https://app.jambhbhakti.com/uploads/76740_Dhin_Gurusa_Mhara_Jambh_Gurusa(48k).mp3', '57923_mp3_thumb.jpg', '9:37', 'Traditional Bhajan Mandali', '<p>Dhin Gurusa Mhara Jambh Gurusa — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '863', '12', '1'),
('100', '3', '3', 'server_url', 'Dwar Pe Gurudev Ke Hum', 'https://app.jambhbhakti.com/uploads/76753_Dwar_Pe_Gurudev_Ke_Hum(256k)', '58167_mp3_thumb.jpg', '6:40', 'Traditional Bhajan Mandali', '<p>Dwar Pe Gurudev Ke Hum — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '900', '25', '1'),
('101', '3', '3', 'server_url', 'Guruji Thoro', 'https://app.jambhbhakti.com/uploads/77213_Guruji-thoro', '58700_mp3_thumb.jpg', '4:22', 'Traditional Bhajan Mandali', '<p>Guruji Thoro — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '937', '38', '1'),
('102', '4', '4', 'server_url', 'Anjani Ne Jayo', 'https://app.jambhbhakti.com/uploads/78364_anjani-ne-jayo.mp3', '58960_mp3_thumb.jpg', '8:59', 'Traditional Bhajan Mandali', '<p>Anjani Ne Jayo — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '974', '51', '1'),
('103', '7', '7', 'server_url', 'Akhiya Khol Jara Re', 'https://app.jambhbhakti.com/uploads/79058_akhiya-khol-jara-re', '59181_mp3_thumb.jpg', '10:19', 'Traditional Bhajan Mandali', '<p>Akhiya Khol Jara Re — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '61', '64', '1'),
('104', '3', '3', 'server_url', 'Guruji Dhore Upar Dhoro', 'https://app.jambhbhakti.com/uploads/800_guruji-dhore-upar-dhoro', '5951_mp3_thumb.jpg', '5:52', 'Traditional Bhajan Mandali', '<p>Guruji Dhore Upar Dhoro — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '98', '77', '1'),
('105', '1', '1', 'server_url', 'Bigad Gayo Kaam', 'https://app.jambhbhakti.com/uploads/80394_bigad', '60047_mp3_thumb.jpg', '5:58', 'Traditional Bhajan Mandali', '<p>Bigad Gayo Kaam — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '135', '10', '1'),
('106', '7', '7', 'server_url', 'Thodi Der Sabar Kar', 'https://app.jambhbhakti.com/uploads/80431_thodi-der-sabar-kar.mp3', '60331_mp3_thumb.jpg', '10:34', 'Traditional Bhajan Mandali', '<p>Thodi Der Sabar Kar — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '172', '23', '1'),
('107', '5', '5', 'server_url', 'Saawan Aayo Aao Nandlal', 'https://app.jambhbhakti.com/uploads/80887_saawan-aayo-aao-nandlal.mp3', '61171_mp3_thumb.jpg', '10:37', 'Traditional Bhajan Mandali', '<p>Saawan Aayo Aao Nandlal — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '209', '36', '1'),
('108', '5', '5', 'server_url', 'Bhaya Rang Su Re Rang', 'https://app.jambhbhakti.com/uploads/82510_bhaya-rang-su-re-rang.mp3', '62312_mp3_thumb.jpg', '7:48', 'Traditional Bhajan Mandali', '<p>Bhaya Rang Su Re Rang — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '246', '49', '1'),
('109', '2', '2', 'server_url', 'Bhakti Vandana', 'https://app.jambhbhakti.com/uploads/82603179_mp3.mp3', '63019_mp3_thumb.jpg', '4:14', 'Traditional Bhajan Mandali', '<p>Bhakti Vandana — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '283', '62', '1'),
('110', '7', '7', 'server_url', 'Lohat Tanije Lajah Jiyo', 'https://app.jambhbhakti.com/uploads/82943_लोहट_तनिजे_लाजह_जीयो-जम्भेश्वर_साखी-_राजूराम_जी_महाराज_जाजीवाल(256k).mp3', '6356_mp3_thumb.jpg', '8:26', 'Sant Rajuram Ji', '<p>Lohat Tanije Lajah Jiyo — bhajan by Sant Rajuram Ji</p>', '0', '0', '320', '75', '1'),
('111', '3', '3', 'server_url', 'Guruji Thnasu Miln Ro Kod', 'https://app.jambhbhakti.com/uploads/83201_guruji-thnasu-miln-ro-kod.mp3', '63671_mp3_thumb.jpg', '9:20', 'Traditional Bhajan Mandali', '<p>Guruji Thnasu Miln Ro Kod — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '357', '8', '1'),
('112', '1', '1', 'server_url', 'Chhora Bishnoi Ka', 'https://app.jambhbhakti.com/uploads/84343_New_bishnoi_song_2020_chhora_bishnoi_ka.mp3', '64387_mp3_thumb.jpg', '5:21', 'Traditional Bhajan Mandali', '<p>Chhora Bishnoi Ka — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '394', '21', '1'),
('113', '1', '1', 'server_url', 'Mhare Ghar Aaye Jambh Bhagwan', 'https://app.jambhbhakti.com/uploads/85492_Raju_Maharaj_ll_म्हारे_घर_आये_जम्भ_भगवान_ll_Jambheshwar_bhagwan_bhajan_ll_Bishnoi_bhajan_ll(128k).m4a', '65137_mp3_thumb.jpg', '7:48', 'Sant Rajuram Ji', '<p>Mhare Ghar Aaye Jambh Bhagwan — bhajan by Sant Rajuram Ji</p>', '0', '0', '431', '34', '1'),
('114', '7', '7', 'server_url', 'Arhan Nahi Hathora', 'https://app.jambhbhakti.com/uploads/85560_arhan-nahi-hathora.mp3', '65998_mp3_thumb.jpeg', '7:43', 'Traditional Bhajan Mandali', '<p>Arhan Nahi Hathora — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '468', '47', '1'),
('115', '3', '3', 'server_url', 'Gurudev Jagave Sutoda Jaago', 'https://app.jambhbhakti.com/uploads/85923_gurudev-jagave-sutoda-jaago.mp3', '66025_mp3_thumb.jpg', '7:42', 'Traditional Bhajan Mandali', '<p>Gurudev Jagave Sutoda Jaago — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '505', '60', '1'),
('116', '3', '3', 'server_url', 'Guruji Aap Samarathal Aaye', 'https://app.jambhbhakti.com/uploads/85950_guruji-aap-samarathal-aaye.mp3', '68575_mp3_thumb.jpg', '13:30', 'Traditional Bhajan Mandali', '<p>Guruji Aap Samarathal Aaye — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '542', '73', '1'),
('117', '1', '1', 'server_url', 'Jambh Bhajan — Bhakti Ras', 'https://app.jambhbhakti.com/uploads/86198108_mp3.mp3', '68610_mp3_thumb.jpg', '8:27', 'Traditional Bhajan Mandali', '<p>Jambh Bhajan — Bhakti Ras — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '579', '6', '1'),
('118', '7', '7', 'server_url', 'Minkha Dehi Hai', 'https://app.jambhbhakti.com/uploads/86638_minkha-dehi-hai.mp3', '69677_mp3_thumb.jpg', '7:50', 'Traditional Bhajan Mandali', '<p>Minkha Dehi Hai — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '616', '19', '1'),
('119', '2', '2', 'server_url', 'Jyoti Ki Jagamag', 'https://app.jambhbhakti.com/uploads/87370_Jyoti-ki-jagamag', '69803_mp3_thumb.jpg', '5:28', 'Traditional Bhajan Mandali', '<p>Jyoti Ki Jagamag — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '653', '32', '1'),
('120', '7', '7', 'server_url', 'Minkha Dehi He Anmoli (Champalal Karir)', 'https://app.jambhbhakti.com/uploads/88689_MINKHA_DEHI_HE_ANMOLI_!!_चेतावनी_भजन_!!कि_मिनखा_देहि_हे_अनमोलि_।_चम्पालाल_करीर(256k)', '70354_mp3_thumb.jpg', '4:41', 'Champalal Karir', '<p>Minkha Dehi He Anmoli (Champalal Karir) — bhajan by Champalal Karir</p>', '0', '0', '690', '45', '1'),
('121', '6', '6', 'server_url', 'Puchhu Pandit Joshi, Ram Milan Kab Hosi', 'https://app.jambhbhakti.com/uploads/88952_Puchhu-pandit-joshi,-Ram-milan-kab-hosi.mp3', '71115_mp3_thumb.jpg', '5:59', 'Traditional Bhajan Mandali', '<p>Puchhu Pandit Joshi, Ram Milan Kab Hosi — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '727', '58', '1'),
('122', '3', '3', 'server_url', 'Guru Jambheshwar Yaad Aate H', 'https://app.jambhbhakti.com/uploads/90106_Guru-jambheshwer-Yaad-aate-h', '71206_mp3_thumb.jpg', '8:45', 'Traditional Bhajan Mandali', '<p>Guru Jambheshwar Yaad Aate H — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '764', '71', '1'),
('123', '3', '3', 'server_url', 'Nivan Karu Guru Jambh Ne (Raju Ram Ji)', 'https://app.jambhbhakti.com/uploads/90310_Nivan-Karu-Guru-Jambh-ne------Raju-Ram-G--', '71316_mp3_thumb.jpg', '12:28', 'Sant Rajuram Ji', '<p>Nivan Karu Guru Jambh Ne (Raju Ram Ji) — bhajan by Sant Rajuram Ji</p>', '0', '0', '801', '84', '1'),
('124', '2', '2', 'server_url', 'Shri Hari Stotram', 'https://app.jambhbhakti.com/uploads/91629_Shri_Hari_Stotram___Meaning_in_Hindi(256k).mp3', '71892_mp3_thumb.jpg', '4:40', 'Traditional Bhajan Mandali', '<p>Shri Hari Stotram — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '838', '17', '1'),
('125', '1', '1', 'server_url', 'Man Pyaro Lage Bhagwan Darshan', 'https://app.jambhbhakti.com/uploads/92198_मन-पयर-र-लग-भगवन-दरशन-जमभज-र-!!-Jambheshwar-Bhajan-!!-चपलल-करर.mp3', '72637_mp3_thumb.jpg', '6:57', 'Champalal Karir', '<p>Man Pyaro Lage Bhagwan Darshan — bhajan by Champalal Karir</p>', '0', '0', '875', '30', '1'),
('126', '4', '4', 'server_url', 'Ram Ram Ram Shri Ram — Sankat Mochan Hanuman', 'https://app.jambhbhakti.com/uploads/93705_Ram_Ram_Ram_Shri_Ram_Ram____Melodious_Chanting____Sankat_Mochan_Mahabali_Hanuman_Bhajan-3(48k).mp3', '74240_mp3_thumb.jpg', '3:17', 'Traditional Bhajan Mandali', '<p>Ram Ram Ram Shri Ram — Sankat Mochan Hanuman — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '912', '43', '1'),
('127', '7', '7', 'server_url', 'Sun Mhari Laadli', 'https://app.jambhbhakti.com/uploads/9403_sun-mhari-laadli.mp3', '74320_mp3_thumb.jpg', '8:01', 'Traditional Bhajan Mandali', '<p>Sun Mhari Laadli — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '949', '56', '1'),
('128', '8', '8', 'server_url', 'Samara Nagri Sowani', 'https://app.jambhbhakti.com/uploads/9620_samara-nagri-sowani.mp3', '74584_mp3_thumb.jpg', '18:01', 'Traditional Bhajan Mandali', '<p>Samara Nagri Sowani — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '986', '69', '1'),
('129', '7', '7', 'server_url', 'Sorath Sakhi — Manwa Bhaje Hai To Vishnu Bhaj', 'https://app.jambhbhakti.com/uploads/96217_सोरठ-साखी-मनवा-भजे-है-तो-विष्णु-भज-Sorth-Sakhi-Manwa-Bhaje-h-Sant-Rajuram-ji--संत-राजूराम.m4a', '74645_mp3_thumb.jpg', '15:17', 'Sant Rajuram Ji', '<p>Sorath Sakhi — Manwa Bhaje Hai To Vishnu Bhaj — bhajan by Sant Rajuram Ji</p>', '0', '0', '73', '82', '1'),
('130', '1', '1', 'server_url', 'Mhane Aachho Lage Jambh Dev', 'https://app.jambhbhakti.com/uploads/96258_mhane-aachho-lage-jambh-dev-madhu-bishnoi.mp3', '74955_mp3_thumb.jpg', '8:14', 'Madhu Bishnoi', '<p>Mhane Aachho Lage Jambh Dev — bhajan by Madhu Bishnoi</p>', '0', '0', '110', '15', '1'),
('131', '1', '1', 'server_url', 'Dhan Dhan Mharo Bhaag', 'https://app.jambhbhakti.com/uploads/97167_dhan-dhan-mharo-bhaag.mp3', '75361_mp3_thumb.jpg', '6:57', 'Traditional Bhajan Mandali', '<p>Dhan Dhan Mharo Bhaag — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '147', '28', '1'),
('132', '1', '1', 'server_url', 'Jambheshwar Bhajan — Aastha', 'https://app.jambhbhakti.com/uploads/9817147_mp3.mp3', '76719_mp3_thumb.jpg', '6:01', 'Traditional Bhajan Mandali', '<p>Jambheshwar Bhajan — Aastha — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '184', '41', '1'),
('133', '5', '5', 'server_url', 'Chaumaso Aayo Re Upar Badal Chhaya', 'https://app.jambhbhakti.com/uploads/99236_चौमासो_आयो_रे_ऊपर_बादल_छाया_।_मनीषा_खारा_Manisha_Khara(256k)', '76818_mp3_thumb.jpg', '6:36', 'Manisha Khara', '<p>Chaumaso Aayo Re Upar Badal Chhaya — bhajan by Manisha Khara</p>', '0', '0', '221', '54', '1'),
('134', '10', '10', 'server_url', 'Nonstop 7 Aartiyan — Guru Jambheshwar', 'https://app.jambhbhakti.com/uploads/99237_yt1s.com---गर-जमभशवर--भगवन-क-ननसटप-7-आरतय-nonstop-7-guru-jambheswar-Aartiyamp3सचचदनद-ज.mp3', '76896_mp3_thumb.png', '50:42', 'Sachidanand Ji Maharaj', '<p>Nonstop 7 Aartiyan — Guru Jambheshwar — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '258', '67', '1'),
('135', '1', '1', 'server_url', 'Bhakti Dhara', 'https://app.jambhbhakti.com/uploads/9985099_mp3.mp3', '77436_mp3_thumb.jpg', '8:06', 'Traditional Bhajan Mandali', '<p>Bhakti Dhara — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '295', '80', '1'),
('136', '1', '1', 'server_url', 'Duniya Me Datar Bado', 'https://app.jambhbhakti.com/uploads/Duniya me datar bado.mp3', '77923_mp3_thumb.jpg', '15:45', 'Traditional Bhajan Mandali', '<p>Duniya Me Datar Bado — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '332', '13', '1'),
('137', '2', '2', 'server_url', 'Jambhani Aartiyan', 'https://app.jambhbhakti.com/uploads/Jambhani Aartiya By Sant Rajuram Ji.mp3', '7796_mp3_thumb.jpg', '50:32', 'Sant Rajuram Ji', '<p>Jambhani Aartiyan — bhajan by Sant Rajuram Ji</p>', '0', '0', '369', '26', '1'),
('138', '5', '5', 'server_url', 'Radhe Radhe Barsane Wali', 'https://app.jambhbhakti.com/uploads/ORIGINAL RADHE RADHE BARSANE WALI RADHE .mp3', '7840_mp3_thumb.jpg', '44:54', 'Traditional Bhajan Mandali', '<p>Radhe Radhe Barsane Wali — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '406', '39', '1'),
('139', '6', '6', 'server_url', 'Ram Simarle Praniya', 'https://app.jambhbhakti.com/uploads/Ram Simarle Praniya.mp3', '78591_mp3_thumb.jpg', '8:23', 'Traditional Bhajan Mandali', '<p>Ram Simarle Praniya — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '443', '52', '1'),
('140', '8', '8', 'server_url', 'Shabdvani — Jambheshwar Vani', 'https://app.jambhbhakti.com/uploads/Shabdvani.mp3', '78673_mp3_thumb.jpg', '91:21', 'Traditional Bhajan Mandali', '<p>Shabdvani — Jambheshwar Vani — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '480', '65', '1'),
('141', '7', '7', 'server_url', 'Tu Bulbul Hai Pani Ka', 'https://app.jambhbhakti.com/uploads/Tu Bulbul H Pani Ka.mp3', '79737_97192_mp3_thumb.jpg', '12:08', 'Traditional Bhajan Mandali', '<p>Tu Bulbul Hai Pani Ka — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '517', '78', '1'),
('142', '1', '1', 'server_url', 'Chopaniya Ra Pana Me', 'https://app.jambhbhakti.com/uploads/chopaniya ra pana me sachidanand ji New Bhajan .mp3', '80120_mp3_thumb.jpg', '6:44', 'Sachidanand Ji Maharaj', '<p>Chopaniya Ra Pana Me — bhajan by Sachidanand Ji Maharaj</p>', '0', '0', '554', '11', '1'),
('143', '1', '1', 'server_url', 'Digi Re Sarawariya Thari Pal', 'https://app.jambhbhakti.com/uploads/digi re sarawariya thari pal.mp3', '80197_mp3_thumb.jpg', '14:08', 'Traditional Bhajan Mandali', '<p>Digi Re Sarawariya Thari Pal — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '591', '24', '1'),
('144', '6', '6', 'server_url', 'Jo Din Jave Ram Bhajan Me', 'https://app.jambhbhakti.com/uploads/jo din jave Ram bhajan me.mp3', '80277_mp3_thumb.jpg', '5:39', 'Traditional Bhajan Mandali', '<p>Jo Din Jave Ram Bhajan Me — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '628', '37', '1'),
('145', '4', '4', 'server_url', 'Mhane Payara Lage Balaji', 'https://app.jambhbhakti.com/uploads/mhane payara lage balaji.mp3', '80817_mp3_thumb.jpg', '8:08', 'Traditional Bhajan Mandali', '<p>Mhane Payara Lage Balaji — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '665', '50', '1'),
('146', '10', '10', 'server_url', 'Nonstop 5 Superhit Mira Bhajan', 'https://app.jambhbhakti.com/uploads/nonstop 5 superhit mira bhajan.mp3', '81750_19621_mp3_thumb.jpg', '41:34', 'Traditional Bhajan Mandali', '<p>Nonstop 5 Superhit Mira Bhajan — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '702', '63', '1'),
('147', '1', '1', 'server_url', 'Ubi Bai Sarwariya', 'https://app.jambhbhakti.com/uploads/ubi bai sarwariya.mp3', '82002_mp3_thumb.png', '4:16', 'Traditional Bhajan Mandali', '<p>Ubi Bai Sarwariya — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '739', '76', '1'),
('148', '1', '1', 'server_url', 'Mandir Ro Malik Tu', 'https://app.jambhbhakti.com/uploads/मरय भजन - मनड र मलक त -सजत लटयल जजवल धर 2019.mp3', '82238_mp3_thumb.jpg', '5:38', 'Traditional Bhajan Mandali', '<p>Mandir Ro Malik Tu — bhajan by Traditional Bhajan Mandali</p>', '0', '0', '776', '9', '1')
ON DUPLICATE KEY UPDATE `cat_id` = VALUES(`cat_id`), `album_id` = VALUES(`album_id`), `mp3_type` = VALUES(`mp3_type`), `mp3_title` = VALUES(`mp3_title`), `mp3_url` = VALUES(`mp3_url`), `mp3_thumbnail` = VALUES(`mp3_thumbnail`), `mp3_duration` = VALUES(`mp3_duration`), `mp3_artist` = VALUES(`mp3_artist`), `mp3_description` = VALUES(`mp3_description`), `total_rate` = VALUES(`total_rate`), `rate_avg` = VALUES(`rate_avg`), `total_views` = VALUES(`total_views`), `total_download` = VALUES(`total_download`), `status` = VALUES(`status`);

-- tbl_banner (6 rows)
INSERT INTO `tbl_banner` (`bid`, `banner_title`, `banner_sort_info`, `banner_image`, `banner_songs`, `status`) VALUES
('1', 'Jambheshwar Bhajan Sandhya', 'Bhakti ke sur, Jambh Naam ke sang', '1396_maxresdefault.jpg', '2,5,9,14,19,22,27,29', '1'),
('2', 'Aarti Sangrah', 'Subah aur shaam ki aartiyan', '2013_maxresdefault.jpg', '11,33,52,54,87,92,109,119', '1'),
('3', 'Guru Mahima', 'Guru charnon mein samarpit bhajan', '24158_maxresdefault.jpg', '1,7,8,18,23,65,75,95', '1'),
('4', 'Shyam Bhajan', 'Krishna ke gun gaayein', '25532_sddefault.jpg', '4,13,15,20,24,36,39,42', '1'),
('5', 'Sakhi Vani', 'Chetawani aur Sakhiyan', '26306_hqdefault.jpg', '6,10,12,21,26,28,34,38', '1'),
('6', 'Hanuman Vandana', 'Bajrangbali ki bhakti', '57530_maxresdefault.jpg', '3,17,62,102,126,145', '1')
ON DUPLICATE KEY UPDATE `banner_title` = VALUES(`banner_title`), `banner_sort_info` = VALUES(`banner_sort_info`), `banner_image` = VALUES(`banner_image`), `banner_songs` = VALUES(`banner_songs`), `status` = VALUES(`status`);

-- tbl_playlist (10 rows)
INSERT INTO `tbl_playlist` (`pid`, `playlist_name`, `playlist_image`, `playlist_songs`, `status`) VALUES
('1', 'Jambheshwar Bhajan Sandhya', '37171_album.png', '2,5,9,14,19,22,27,29,30,31,35,43,45,47,48,49,53,58,63,64,66,68,72,74,76,78,80,82,84,90,91,93,97,105,112,113,117,125,130,131,132,135,136,142,143,147,148', '1'),
('2', 'Aarti Sangrah', '55043_album.png', '11,33,52,54,87,92,109,119,124,137', '1'),
('3', 'Guru Mahima', '63214_album.png', '1,7,8,18,23,65,75,95,99,100,101,104,111,115,116,122,123', '1'),
('4', 'Hanuman Vandana', '75063_album.png', '3,17,62,102,126,145', '1'),
('5', 'Shyam Bhajan', '78284_album.png', '4,13,15,20,24,36,39,42,55,56,69,70,73,81,96,107,108,133,138', '1'),
('6', 'Ram Naam Ras', '8631_album.png', '37,41,46,59,121,139,144', '1'),
('7', 'Sakhi Vani', '92946_album.png', '6,10,12,21,26,28,34,38,44,51,60,61,67,77,79,85,86,88,89,94,98,103,106,110,114,118,120,127,129,141', '1'),
('8', 'Jambheshwar Katha', '92946_album.png', '16,25,40,50,57,71,83,128,140', '1'),
('9', 'Mayra Geet', '8631_album.png', '32', '1'),
('10', 'Bhakti Nonstop', '14136_album.png', '134,146', '1')
ON DUPLICATE KEY UPDATE `playlist_name` = VALUES(`playlist_name`), `playlist_image` = VALUES(`playlist_image`), `playlist_songs` = VALUES(`playlist_songs`), `status` = VALUES(`status`);

-- tbl_users (1 row)
INSERT INTO `tbl_users` (`id`, `user_type`, `name`, `email`, `password`, `phone`, `auth_id`, `registered_on`, `status`) VALUES
('1', 'Normal', 'User', 'user.viavi@gmail.com', '$2y$12$gHoIy2rlx5UMQaYkmAx6KusPl1GSDBe5nGvUQUb.mA1GQV1AdzbLy', '1234567891', '0', '1598935550', '1')
ON DUPLICATE KEY UPDATE `user_type` = VALUES(`user_type`), `name` = VALUES(`name`), `email` = VALUES(`email`), `password` = VALUES(`password`), `phone` = VALUES(`phone`), `auth_id` = VALUES(`auth_id`), `registered_on` = VALUES(`registered_on`), `status` = VALUES(`status`);
-- tbl_admin (1 row)
-- Inserted by username (not id) so re-running can never create a second
-- "admin" account, whichever id the admin panel happened to assign. The
-- password is only set on insert: a password changed in production is never
-- reset by a later seed run.
INSERT INTO `tbl_admin` (`username`, `password`, `email`, `image`)
SELECT 'admin', '$2y$12$f3qJ6ELY2mswqf2MdKd5eeoAJ6MQN1w/5i.KUOcT9ZMAz7LMfUpO.', 'info@jambhbhakti.com', 'jambhakti-logo.png'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_admin` WHERE `username` = 'admin');

UPDATE `tbl_admin`
SET `email` = 'info@jambhbhakti.com', `image` = 'jambhakti-logo.png'
WHERE `username` = 'admin';
-- tbl_favourite (5 rows) — one saved bhajan per seeded song, newest first.
INSERT INTO `tbl_favourite` (`id`, `post_id`, `user_id`, `type`, `created_at`) VALUES
('1', '1', '1', 'song', '1599543498'),
('2', '2', '1', 'song', '1599543508'),
('3', '3', '1', 'song', '1599543518'),
('4', '4', '1', 'song', '1599543528'),
('5', '5', '1', 'song', '1599543538')
ON DUPLICATE KEY UPDATE `post_id` = VALUES(`post_id`), `user_id` = VALUES(`user_id`), `type` = VALUES(`type`), `created_at` = VALUES(`created_at`);

-- tbl_mp3_views (10 rows) — last week of plays for the first ten bhajans.
INSERT INTO `tbl_mp3_views` (`view_id`, `mp3_id`, `views`, `date`) VALUES
('1', '1', '11', '2026-09-04'),
('2', '2', '18', '2026-09-05'),
('3', '3', '25', '2026-09-06'),
('4', '4', '32', '2026-09-07'),
('5', '5', '39', '2026-09-08'),
('6', '6', '6', '2026-09-09'),
('7', '7', '13', '2026-09-10'),
('8', '8', '20', '2026-09-04'),
('9', '9', '27', '2026-09-05'),
('10', '10', '34', '2026-09-06')
ON DUPLICATE KEY UPDATE `mp3_id` = VALUES(`mp3_id`), `views` = VALUES(`views`), `date` = VALUES(`date`);

-- tbl_rating (1 row)
INSERT INTO `tbl_rating` (`id`, `post_id`, `ip`, `rate`, `dt_rate`) VALUES
('1', '1', '1', '5', '2026-09-08 11:07:07')
ON DUPLICATE KEY UPDATE `post_id` = VALUES(`post_id`), `ip` = VALUES(`ip`), `rate` = VALUES(`rate`), `dt_rate` = VALUES(`dt_rate`);

-- tbl_active_log (1 row)
INSERT INTO `tbl_active_log` (`id`, `user_id`, `date_time`) VALUES
('1', '1', '1599543956')
ON DUPLICATE KEY UPDATE `user_id` = VALUES(`user_id`), `date_time` = VALUES(`date_time`);
-- tbl_song_suggest (1 row)
INSERT INTO `tbl_song_suggest` (`id`, `user_id`, `song_title`, `song_image`, `message`) VALUES
('1', '1', 'suggested song name', '500X500-removebg-preview.png', 'lorem ipsum lorem ipsum lorem ipsum lorem ipsum')
ON DUPLICATE KEY UPDATE `user_id` = VALUES(`user_id`), `song_title` = VALUES(`song_title`), `song_image` = VALUES(`song_image`), `message` = VALUES(`message`);
-- tbl_settings (1 row)
INSERT INTO `tbl_settings` (`id`, `envato_buyer_name`, `envato_purchase_code`, `envato_buyer_email`, `envato_purchased_status`, `package_name`, `email_from`, `app_name`, `app_logo`, `app_email`, `app_version`, `app_author`, `app_contact`, `app_website`, `app_description`, `app_developed_by`, `app_privacy_policy`, `api_latest_limit`, `api_cat_order_by`, `api_cat_post_order_by`, `publisher_id`, `interstital_ad`, `interstital_ad_id`, `interstital_ad_click`, `banner_ad`, `banner_ad_id`, `banner_ad_type`, `banner_facebook_id`, `interstital_ad_type`, `interstital_facebook_id`, `native_ad`, `native_ad_type`, `native_ad_id`, `native_facebook_id`, `native_position`, `app_update_status`, `app_new_version`, `app_update_desc`, `app_redirect_url`, `cancel_update_status`, `song_download`) VALUES
('1', '', '', '', '0', 'com.jambhbhakti.app', 'info@jambhbhakti.com', 'Jambh Bhakti', 'jambhakti-logo.png', 'info@jambhbhakti.com', '1.0.1', 'Jambh Bhakti Team', '+91 82391 03970', 'https://music.jambhbhakti.com', '<p><strong>Jambh Bhakti</strong> is a devotional music app. Stream bhajans, aartis, kirtans and satsang recordings, browse categories and artists, build playlists and keep your favourites in sync across devices.</p>', 'Jambh Bhakti Team', '<p><strong>We are committed to protecting your privacy</strong></p>\n\n<p>We collect the minimum amount of information about you that is commensurate with providing you with a satisfactory service. This policy indicates the type of processes that may result in data being collected about you. Your use of this website gives us the right to collect that information.&nbsp;</p>\n\n<p><strong>Information Collected</strong></p>\n\n<p>We may collect any or all of the information that you give us depending on the type of transaction you enter into, including your name, address, telephone number, and email address, together with data about your use of the website. Other information that may be needed from time to time to process a request may also be collected as indicated on the website.</p>\n\n<p><strong>Information Use</strong></p>\n\n<p>We use the information collected primarily to process the task for which you visited the website. Data collected in the UK is held in accordance with the Data Protection Act. All reasonable precautions are taken to prevent unauthorised access to this information. This safeguard may require you to provide additional forms of identity should you wish to obtain information about your account details.</p>\n\n<p><strong>Cookies</strong></p>\n\n<p>Your Internet browser has the in-built facility for storing small files - &quot;cookies&quot; - that hold information which allows a website to recognise your account. Our website takes advantage of this facility to enhance your experience. You have the ability to prevent your computer from accepting cookies but, if you do, certain functionality on the website may be impaired.</p>\n\n<p><strong>Disclosing Information</strong></p>\n\n<p>We do not disclose any personal information obtained about you from this website to third parties unless you permit us to do so by ticking the relevant boxes in registration or competition forms. We may also use the information to keep in contact with you and inform you of developments associated with us. You will be given the opportunity to remove yourself from any mailing list or similar device. If at any time in the future we should wish to disclose information collected on this website to any third party, it would only be with your knowledge and consent.&nbsp;</p>\n\n<p>We may from time to time provide information of a general nature to third parties - for example, the number of individuals visiting our website or completing a registration form, but we will not use any information that could identify those individuals.&nbsp;</p>\n\n<p>In addition Dummy may work with third parties for the purpose of delivering targeted behavioural advertising to the Dummy website. Through the use of cookies, anonymous information about your use of our websites and other websites will be used to provide more relevant adverts about goods and services of interest to you. For more information on online behavioural advertising and about how to turn this feature off, please visit youronlinechoices.com/opt-out.</p>\n\n<p><strong>Changes to this Policy</strong></p>\n\n<p>Any changes to our Privacy Policy will be placed here and will supersede this version of our policy. We will take reasonable steps to draw your attention to any changes in our policy. However, to be on the safe side, we suggest that you read this document each time you use the website to ensure that it still meets with your approval.</p>\n\n<p><strong>Contacting Us</strong></p>\n\n<p>If you have any questions about our Privacy Policy, or if you want to know what information we have collected about you, please email us at hd@dummy.com. You can also correct any factual errors in that information or require us to remove your details form any list under our control.</p>\n', '15', 'category_name', 'DESC', 'pub-8356404931736973', 'true', 'ca-app-pub-3940256099942544/1033173712', '5', 'true', 'ca-app-pub-3940256099942544/6300978111', 'admob', '', 'admob', '', 'false', 'admob', '', '', '0', 'false', '1', '', '', 'false', 'true')
ON DUPLICATE KEY UPDATE `package_name` = VALUES(`package_name`), `email_from` = VALUES(`email_from`), `app_developed_by` = VALUES(`app_developed_by`), `app_name` = VALUES(`app_name`), `app_logo` = VALUES(`app_logo`), `app_email` = VALUES(`app_email`), `app_website` = VALUES(`app_website`), `envato_buyer_name` = VALUES(`envato_buyer_name`), `envato_purchase_code` = VALUES(`envato_purchase_code`), `envato_buyer_email` = VALUES(`envato_buyer_email`), `envato_purchased_status` = VALUES(`envato_purchased_status`), `app_version` = VALUES(`app_version`), `app_author` = VALUES(`app_author`), `app_contact` = VALUES(`app_contact`), `api_latest_limit` = VALUES(`api_latest_limit`), `api_cat_order_by` = VALUES(`api_cat_order_by`), `api_cat_post_order_by` = VALUES(`api_cat_post_order_by`), `app_description` = VALUES(`app_description`);
-- tbl_smtp_settings (1 row)
INSERT INTO `tbl_smtp_settings` (`id`, `smtp_type`, `smtp_host`, `smtp_email`, `smtp_password`, `smtp_secure`, `port_no`, `smtp_ghost`, `smtp_gemail`, `smtp_gpassword`, `smtp_gsecure`, `gport_no`) VALUES
('1', 'server', '', '', '', 'ssl', '465', '', '', '', '', '0')
ON DUPLICATE KEY UPDATE `smtp_type` = VALUES(`smtp_type`), `smtp_host` = VALUES(`smtp_host`), `smtp_email` = VALUES(`smtp_email`), `smtp_password` = VALUES(`smtp_password`), `smtp_secure` = VALUES(`smtp_secure`), `port_no` = VALUES(`port_no`), `smtp_ghost` = VALUES(`smtp_ghost`), `smtp_gemail` = VALUES(`smtp_gemail`), `smtp_gpassword` = VALUES(`smtp_gpassword`), `smtp_gsecure` = VALUES(`smtp_gsecure`), `gport_no` = VALUES(`gport_no`);
COMMIT;

-- ============================================================
-- Integrity sweep: remove rows that point at content this seed does not
-- define. The installer dump shipped views for song ids 0, 8, 9, 10, 12,
-- 19, 2943, 74916 and 76668, none of which exist.
-- ============================================================
DELETE v FROM `tbl_mp3_views` v
  LEFT JOIN `tbl_mp3` m ON m.`id` = v.`mp3_id`
  WHERE m.`id` IS NULL;

DELETE f FROM `tbl_favourite` f
  LEFT JOIN `tbl_mp3` m ON m.`id` = f.`post_id`
  LEFT JOIN `tbl_users` u ON u.`id` = f.`user_id`
  WHERE m.`id` IS NULL OR u.`id` IS NULL;

DELETE r FROM `tbl_rating` r
  LEFT JOIN `tbl_mp3` m ON m.`id` = r.`post_id`
  WHERE m.`id` IS NULL;

DELETE s FROM `tbl_song_suggest` s
  LEFT JOIN `tbl_users` u ON u.`id` = s.`user_id`
  WHERE u.`id` IS NULL;

DELETE l FROM `tbl_active_log` l
  LEFT JOIN `tbl_users` u ON u.`id` = l.`user_id`
  WHERE u.`id` IS NULL;

DELETE rp FROM `tbl_reports` rp
  LEFT JOIN `tbl_mp3` m ON m.`id` = rp.`song_id`
  LEFT JOIN `tbl_users` u ON u.`id` = rp.`user_id`
  WHERE m.`id` IS NULL OR u.`id` IS NULL;

DELETE ps FROM `tbl_user_playlist_songs` ps
  LEFT JOIN `tbl_mp3` m ON m.`id` = ps.`song_id`
  WHERE m.`id` IS NULL;

DELETE p FROM `tbl_user_playlists` p
  LEFT JOIN `tbl_users` u ON u.`id` = p.`user_id`
  WHERE u.`id` IS NULL;

-- Autoincrement floors: new rows are created above the seeded ids, so they
-- can never collide with the fixed ids above.
ALTER TABLE `tbl_category` AUTO_INCREMENT = 11;
ALTER TABLE `tbl_artist` AUTO_INCREMENT = 11;
ALTER TABLE `tbl_album` AUTO_INCREMENT = 11;
ALTER TABLE `tbl_mp3` AUTO_INCREMENT = 149;
ALTER TABLE `tbl_banner` AUTO_INCREMENT = 7;
ALTER TABLE `tbl_playlist` AUTO_INCREMENT = 11;
ALTER TABLE `tbl_users` AUTO_INCREMENT = 2;
ALTER TABLE `tbl_favourite` AUTO_INCREMENT = 7;
ALTER TABLE `tbl_mp3_views` AUTO_INCREMENT = 14;
ALTER TABLE `tbl_rating` AUTO_INCREMENT = 2;
ALTER TABLE `tbl_active_log` AUTO_INCREMENT = 2;
ALTER TABLE `tbl_song_suggest` AUTO_INCREMENT = 2;
ALTER TABLE `tbl_settings` AUTO_INCREMENT = 2;
ALTER TABLE `tbl_smtp_settings` AUTO_INCREMENT = 2;


-- ============================================================
-- Result: every count is expected to match the numbers in the header.
-- ============================================================
SELECT 'tbl_category'             AS `table`, COUNT(*) AS `rows` FROM `tbl_category`
UNION ALL SELECT 'tbl_artist',             COUNT(*) FROM `tbl_artist`
UNION ALL SELECT 'tbl_album',              COUNT(*) FROM `tbl_album`
UNION ALL SELECT 'tbl_mp3',                COUNT(*) FROM `tbl_mp3`
UNION ALL SELECT 'tbl_banner',             COUNT(*) FROM `tbl_banner`
UNION ALL SELECT 'tbl_playlist',           COUNT(*) FROM `tbl_playlist`
UNION ALL SELECT 'tbl_users',              COUNT(*) FROM `tbl_users`
UNION ALL SELECT 'tbl_favourite',          COUNT(*) FROM `tbl_favourite`
UNION ALL SELECT 'tbl_mp3_views',          COUNT(*) FROM `tbl_mp3_views`
UNION ALL SELECT 'tbl_rating',             COUNT(*) FROM `tbl_rating`
UNION ALL SELECT 'tbl_active_log',         COUNT(*) FROM `tbl_active_log`
UNION ALL SELECT 'tbl_song_suggest',       COUNT(*) FROM `tbl_song_suggest`
UNION ALL SELECT 'tbl_settings',           COUNT(*) FROM `tbl_settings`
UNION ALL SELECT 'tbl_smtp_settings',      COUNT(*) FROM `tbl_smtp_settings`
UNION ALL SELECT 'tbl_user_playlists',     COUNT(*) FROM `tbl_user_playlists`
UNION ALL SELECT 'tbl_user_playlist_songs',COUNT(*) FROM `tbl_user_playlist_songs`
UNION ALL SELECT 'tbl_reports',            COUNT(*) FROM `tbl_reports`;


-- Jambh Bhakti contact and store defaults
UPDATE tbl_settings SET app_contact = '+91 82391 03970', app_version = '1.0.1', play_store_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app', app_redirect_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app' WHERE id = '1';