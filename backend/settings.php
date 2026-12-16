<?php

    $page_title = "Settings";
    include("includes/header.php");
	require_once __DIR__ . '/includes/admin_guard.php';
	// CSRF: every POST below mutates admin data.
	if ($_SERVER['REQUEST_METHOD'] === 'POST') { admin_csrf_check(); }

    require_once("includes/function.php");
    require("language/language.php");


    $qry = "SELECT * FROM tbl_settings where id='1'";
    $result = mysqli_query($mysqli, $qry);
    $settings_row = mysqli_fetch_assoc($result);
    $update_mode_value = (string)($settings_row['app_update_mode'] ?? '');
    if (!in_array($update_mode_value, ['off', 'reminder', 'lock'], true)) {
      $legacy_update_on = strtolower((string)($settings_row['app_update_status'] ?? 'false')) === 'true';
      $legacy_cancel_on = strtolower((string)($settings_row['cancel_update_status'] ?? 'false')) === 'true';
      $update_mode_value = !$legacy_update_on ? 'off' : ($legacy_cancel_on ? 'reminder' : 'lock');
    }

    $_SESSION['class'] = "success";

    if (isset($_POST['submit'])) {

      // Public store links: blank or absolute http(s) only (legacy admin).
      $valid_store_url = function ($value) {
        $url = trim((string) $value);
        if ($url === '') return '';
        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
        return (($scheme === 'http' || $scheme === 'https') && parse_url($url, PHP_URL_HOST))
          ? $url
          : '';
      };
      $play_store_url = $valid_store_url($_POST['play_store_url'] ?? '');
      $app_store_url = $valid_store_url($_POST['app_store_url'] ?? '');

      $img_res = mysqli_query($mysqli, "SELECT * FROM tbl_settings WHERE id='1'");
      $img_row = mysqli_fetch_assoc($img_res);


      if($_FILES['app_logo']['name'] != "") {

        $allowed_img_exts = ['png', 'jpg', 'jpeg'];
        $allowed_img_mimes = ['image/png', 'image/jpeg'];
        
        $logo_ext = strtolower(pathinfo($_FILES['app_logo']['name'], PATHINFO_EXTENSION));
        
        if (!in_array($logo_ext, $allowed_img_exts)) {
            echo '<div class="alert alert-danger">Invalid image type. Allowed: png, jpg, jpeg</div>';
        } else {
          $finfo = new finfo(FILEINFO_MIME_TYPE);
          $real_mime = $finfo->file($_FILES['app_logo']['tmp_name']);
          
          if (!in_array($real_mime, $allowed_img_mimes)) {
              echo '<div class="alert alert-danger">Invalid image content.</div>';
          } else {
            unlink('images/' . $img_row['app_logo']);
            
            $app_logo = rand(0,99999) . '_' . sanitize_filename($_FILES['app_logo']['name']);
            $tpath1 = 'images/' . $app_logo;
            move_uploaded_file($_FILES['app_logo']['tmp_name'], $tpath1);

        $data = array(
          'email_from'  =>  '-',
          'app_name'  =>  cleanInput($_POST['app_name']),
          'app_logo'  =>  $app_logo,
          'app_description'  => addslashes($_POST['app_description']),
          'app_version'  =>  cleanInput($_POST['app_version']),
          'app_author'  =>  cleanInput($_POST['app_author']),
          'app_contact'  =>  cleanInput($_POST['app_contact']),
          'app_email'  =>  cleanInput($_POST['app_email']),
          'app_website'  =>  cleanInput($_POST['app_website']),
          'play_store_url'  =>  $play_store_url,
          'app_store_url'  =>  $app_store_url,
          'app_developed_by'  =>  cleanInput($_POST['app_developed_by'])

        );
        }
      }
      } else {

        $data = array(
          'email_from'  =>  '-',
          'app_name'  =>  cleanInput($_POST['app_name']),
          'app_description' => addslashes($_POST['app_description']),
          'app_version'  =>  cleanInput($_POST['app_version']),
          'app_author'  =>  cleanInput($_POST['app_author']),
          'app_contact'  =>  cleanInput($_POST['app_contact']),
          'app_email'  =>  cleanInput($_POST['app_email']),
          'app_website'  =>  cleanInput($_POST['app_website']),
          'play_store_url'  =>  $play_store_url,
          'app_store_url'  =>  $app_store_url,
          'app_developed_by'  =>  cleanInput($_POST['app_developed_by'])

        );
      }

      $settings_edit = Update('tbl_settings', $data, "WHERE id = '1'");

      $_SESSION['msg'] = "11";
      header("Location:settings.php");
      exit;
    }
    else if(isset($_POST['download_submit'])) {

      $data = array(
        'song_download' => cleanInput($_POST['song_download'])
      );

      $settings_edit = Update('tbl_settings', $data, "WHERE id = '1'");

      $_SESSION['msg'] = "11";
      header("Location:settings.php");
      exit;
    }
    else if(isset($_POST['admob_submit'])) {

      $data = array(
        'publisher_id'  =>  cleanInput($_POST['publisher_id']),
        'interstital_ad'  => ($_POST['interstital_ad']) ? 'true' : 'false',
        'interstital_ad_type'  =>  cleanInput($_POST['interstital_ad_type']),
        'interstital_ad_id'  =>  cleanInput($_POST['interstital_ad_id']),
        'interstital_facebook_id'  =>  cleanInput($_POST['interstital_facebook_id']),
        'interstital_ad_click'  =>  cleanInput($_POST['interstital_ad_click']),
        'banner_ad'  => ($_POST['banner_ad']) ? 'true' : 'false',
        'banner_ad_type'  =>  cleanInput($_POST['banner_ad_type']),
        'banner_ad_id'  =>  cleanInput($_POST['banner_ad_id']),
        'banner_facebook_id'  =>  cleanInput($_POST['banner_facebook_id']),
        'native_ad'  => ($_POST['native_ad']) ? 'true' : 'false',
        'native_ad_type'  =>  cleanInput($_POST['native_ad_type']),
        'native_ad_id'  =>  cleanInput($_POST['native_ad_id']),
        'native_facebook_id'  =>  cleanInput($_POST['native_facebook_id']),
        'native_position'  =>  cleanInput($_POST['native_position']),
      );

      $settings_edit = Update('tbl_settings', $data, "WHERE id = '1'");

      $_SESSION['msg'] = "11";
      header("Location:settings.php");
      exit;
    }
    else if(isset($_POST['api_submit'])) {

      $data = array(

        'api_latest_limit'  =>  cleanInput($_POST['api_latest_limit']),
        'api_cat_order_by'  =>  cleanInput($_POST['api_cat_order_by']),
        'api_cat_post_order_by'  =>  cleanInput($_POST['api_cat_post_order_by'])
      );


      $settings_edit = Update('tbl_settings', $data, "WHERE id = '1'");
      $_SESSION['msg'] = "11";
      header("Location:settings.php");
      exit;
    }
    else if(isset($_POST['app_pri_poly'])) {

      $data = array(
        'app_privacy_policy'  =>  addslashes($_POST['app_privacy_policy'])
      );

      $settings_edit = Update('tbl_settings', $data, "WHERE id = '1'");
      $_SESSION['msg'] = "11";
      header("Location:settings.php");
      exit;
    }
    else if(isset($_POST['app_update_popup']))
    {
      $update_mode = strtolower(trim((string)($_POST['app_update_mode'] ?? 'off')));
      if (!in_array($update_mode, ['off', 'reminder', 'lock'], true)) {
        $update_mode = 'off';
      }

      $min_version_code = trim((string)($_POST['app_min_version_code'] ?? '2'));
      if (!preg_match('/^[1-9][0-9]{0,9}$/', $min_version_code) || (int)$min_version_code > 2100000000) {
        $min_version_code = '2';
      }

      $update_url = trim((string)($_POST['app_redirect_url'] ?? ''));
      $update_scheme = strtolower((string)parse_url($update_url, PHP_URL_SCHEME));
      if (!filter_var($update_url, FILTER_VALIDATE_URL)
          || !in_array($update_scheme, ['http', 'https'], true)
          || !parse_url($update_url, PHP_URL_HOST)) {
        $update_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';
      }

      $data = array(
        'app_update_mode' => $update_mode,
        'app_min_version_code' => $min_version_code,
        'app_update_status' => $update_mode === 'off' ? 'false' : 'true',
        'app_update_desc'  =>  addslashes(trim($_POST['app_update_desc'])),
        'app_redirect_url' => $update_url,
        'cancel_update_status' => $update_mode === 'reminder' ? 'true' : 'false',
      );


      $settings_edit=Update('tbl_settings', $data, "WHERE id = '1'");

      $_SESSION['msg']="11";
      header("Location:settings.php");
      exit;

    }
?>

<style type="text/css">
  .field_lable {
    margin-bottom: 10px;
    margin-top: 10px;
    color: #666;
    padding-left: 15px;
    font-size: 14px;
    line-height: 24px;
  }

  .banner_ads_block .toggle_btn,
  .interstital_ad_item .toggle_btn {
    margin-top: 6px;
  }
</style>

<div class="row">
  <div class="col-md-12">
    <div class="card">
      <div class="page_title_block">
        <div class="col-md-5 col-xs-12">
          <div class="page_title"><?= $page_title ?></div>
        </div>
      </div>
      <div class="clearfix"></div>
      <div class="card-body mrg_bottom" style="padding: 0px;">
        <!-- Nav tabs -->
        <ul class="nav nav-tabs" role="tablist">
          <li role="presentation" class="active"><a href="#app_settings" aria-controls="app_settings" role="tab" data-toggle="tab">App Settings</a></li>
          <li role="presentation"><a href="#download_settings" aria-controls="download_settings" role="tab" data-toggle="tab">Download</a></li>
          <li role="presentation"><a href="#admob_settings" aria-controls="admob_settings" role="tab" data-toggle="tab">Admob Settings</a></li>
          <li role="presentation"><a href="#api_settings" aria-controls="api_settings" role="tab" data-toggle="tab">API Settings</a></li>
          <li role="presentation"><a href="#api_privacy_policy" aria-controls="api_privacy_policy" role="tab" data-toggle="tab">App Privacy Policy</a></li>
          <li role="presentation"><a href="#app_update_popup" aria-controls="app_update_popup" role="tab" data-toggle="tab">App Update Popup</a></li>
        </ul>

        <div class="rows">
          <div class="col-md-12">
            <div class="tab-content">
            
              <div role="tabpanel" class="tab-pane active" id="app_settings">
                <form action="" name="settings_from" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
                  <div class="section">
                    <div class="section-body">
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Name :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_name" id="app_name" value="<?php echo $settings_row['app_name']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Logo :-</label>
                        <div class="col-md-6">
                          <div class="fileupload_block">
                            <input type="file" name="app_logo" accept=".png, .jpg, .JPG .PNG" onchange="fileValidation()" id="fileupload">

                            <?php if ($settings_row['app_logo'] != "") { ?>
                              <div class="fileupload_img" id="uploadPreview"><img type="image" src="images/<?php echo $settings_row['app_logo']; ?>" alt="image" style="width: 100px;height: 100px" /></div>
                            <?php } else { ?>
                              <div class="fileupload_img" id="uploadPreview"><img type="image" src="assets/images/square.jpg" alt="image" style="width: 100px;height: 100px" /></div>
                            <?php } ?>

                          </div>
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Description :-</label>
                        <div class="col-md-6">

                          <textarea name="app_description" id="app_description" class="form-control"><?php echo stripslashes($settings_row['app_description']); ?></textarea>

                          <script>
                            CKEDITOR.replace('app_description');
                          </script>
                        </div>
                      </div>
                      <div class="form-group">&nbsp;</div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Version :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_version" id="app_version" value="<?php echo $settings_row['app_version']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Author :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_author" id="app_author" value="<?php echo $settings_row['app_author']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Contact :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_contact" id="app_contact" value="<?php echo $settings_row['app_contact']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Email :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_email" id="app_email" value="<?php echo $settings_row['app_email']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Website :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_website" id="app_website" value="<?php echo $settings_row['app_website']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Google Play URL :-</label>
                        <div class="col-md-6">
                          <input type="url" name="play_store_url" id="play_store_url" value="<?php echo htmlspecialchars($settings_row['play_store_url'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" class="form-control" placeholder="https://play.google.com/store/apps/details?id=...">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Store URL :-</label>
                        <div class="col-md-6">
                          <input type="url" name="app_store_url" id="app_store_url" value="<?php echo htmlspecialchars($settings_row['app_store_url'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" class="form-control" placeholder="https://apps.apple.com/app/id...">
                        </div>
                      </div>
                      <div class="form-group">
                        <label class="col-md-3 control-label">Developed By :-</label>
                        <div class="col-md-6">
                          <input type="text" name="app_developed_by" id="app_developed_by" value="<?php echo $settings_row['app_developed_by']; ?>" class="form-control">
                        </div>
                      </div>
                      <div class="form-group">
                        <div class="col-md-9 col-md-offset-3">
                          <button type="submit" name="submit" class="btn btn-primary">Save</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              <!-- ads settings -->
              <div role="tabpanel" class="tab-pane" id="admob_settings">
                <div class="container-fluid">
                  <div class="row">
                    <div class="col-md-12">
                      <form action="" name="admob_settings" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
                        <div class="section">
                          <div class="section-body">
                            <div class="form-group">
                              <label class="col-md-2 control-label"><strong>Publisher ID</strong> <a href="#target-content5"></a>:-</label>
                              <div class="col-md-10">
                                <input type="text" name="publisher_id" id="publisher_id" value="<?php echo $settings_row['publisher_id']; ?>" class="form-control">
                              </div>
                            </div>
                            <hr />
                            <div class="row">
                              <div class="form-group">
                                <div class="col-md-12">
                                  <div class="col-md-4">
                                    <div class="banner_ads_block">
                                      <div class="banner_ad_item">
                                        <label class="control-label">Banner Ads:-</label>
                                        <div class="row toggle_btn">
                                          <input type="checkbox" id="checked1" name="banner_ad" value="true" class="cbx hidden" <?php if ($settings_row['banner_ad'] == 'true') { ?>checked <?php } ?> />
                                          <label for="checked1" class="lbl"></label>
                                        </div>
                                      </div>
                                      <div class="col-md-12">
                                        <div class="form-group" id="#admob_banner_id">
                                          <p class="field_lable">Banner Ad Type :-</p>
                                          <div class="col-md-12">
                                            <select name="banner_ad_type" id="banner_ad_type" class="select2">
                                              <option value="admob" <?php if ($settings_row['banner_ad_type'] == 'admob') { ?>selected<?php } ?>>Admob</option>
                                              <option value="facebook" <?php if ($settings_row['banner_ad_type'] == 'facebook') { ?>selected<?php } ?>>Facebook</option>
                                            </select>
                                          </div>

                                          <p class="field_lable">Banner Ad ID :-</p>
                                          <div class="col-md-12 banner_ad_id" style="display: none">
                                            <input type="text" name="banner_ad_id" id="banner_ad_id" value="<?php echo $settings_row['banner_ad_id']; ?>" class="form-control">
                                          </div>
                                          <div class="col-md-12 banner_facebook_id" style="display: none">
                                            <input type="text" name="banner_facebook_id" id="banner_facebook_id" value="<?php echo $settings_row['banner_facebook_id']; ?>" class="form-control">
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  <div class="col-md-4">
                                    <div class="interstital_ads_block">
                                      <div class="interstital_ad_item">
                                        <label class="control-label">Interstitial Ads:-</label>
                                        <div class="row toggle_btn">
                                          <input type="checkbox" id="checked2" name="interstital_ad" value="true" class="cbx hidden" <?php if ($settings_row['interstital_ad'] == 'true') { ?>checked <?php } ?> />
                                          <label for="checked2" class="lbl"></label>
                                        </div>
                                      </div>
                                      <div class="col-md-12">
                                        <div class="form-group" id="interstital_ad_id">

                                          <p class="field_lable">Interstitial Ad Type :-</p>
                                          <div class="col-md-12">
                                            <select name="interstital_ad_type" id="interstital_ad_type" class="select2">
                                              <option value="admob" <?php if ($settings_row['interstital_ad_type'] == 'admob') { ?>selected<?php } ?>>Admob</option>
                                              <option value="facebook" <?php if ($settings_row['interstital_ad_type'] == 'facebook') { ?>selected<?php } ?>>Facebook</option>

                                            </select>
                                          </div>

                                          <p class="field_lable">Interstitial Ad ID :-</p>

                                          <div class="col-md-12 interstital_ad_id" style="display: none">
                                            <input type="text" name="interstital_ad_id" id="interstital_ad_id" value="<?php echo $settings_row['interstital_ad_id']; ?>" class="form-control">
                                          </div>

                                          <div class="col-md-12 interstital_facebook_id" style="display: none">
                                            <input type="text" name="interstital_facebook_id" id="interstital_facebook_id" value="<?php echo $settings_row['interstital_facebook_id']; ?>" class="form-control">
                                          </div>
                                          <p class="field_lable">Interstitial Ad Clicks :-</p>
                                          <div class="col-md-12">
                                            <input type="text" name="interstital_ad_click" id="interstital_ad_click" value="<?php echo $settings_row['interstital_ad_click']; ?>" class="form-control ads_click">
                                          </div>
                                        </div>

                                      </div>
                                    </div>
                                  </div>

                                  <div class="col-md-4">
                                    <div class="banner_ads_block">
                                      <div class="banner_ad_item">
                                        <label class="control-label">Native Ads:-</label>
                                        <div class="row toggle_btn">
                                          <input type="checkbox" id="checked4" name="native_ad" value="true" class="cbx hidden" <?php if ($settings_row['native_ad'] == 'true') { ?>checked <?php } ?> />
                                          <label for="checked4" class="lbl"></label>
                                        </div>
                                      </div>
                                      <div class="col-md-12">
                                        <div class="form-group" id="#admob_banner_id">
                                          <p class="field_lable">Native Ad Type :-</p>
                                          <div class="col-md-12">
                                            <select name="native_ad_type" id="native_ad_type" class="select2">
                                              <option value="admob" <?php if ($settings_row['native_ad_type'] == 'admob') { ?>selected<?php } ?>>Admob</option>
                                              <option value="facebook" <?php if ($settings_row['native_ad_type'] == 'facebook') { ?>selected<?php } ?>>Facebook</option>

                                            </select>
                                          </div>

                                          <p class="field_lable">Native Ad ID :-</p>

                                          <div class="col-md-12 native_ad_id" style="display: none">
                                            <input type="text" name="native_ad_id" id="native_ad_id" value="<?php echo $settings_row['native_ad_id']; ?>" class="form-control">
                                          </div>
                                          <div class="col-md-12 native_facebook_id" style="display: none">
                                            <input type="text" name="native_facebook_id" id="native_facebook_id" value="<?php echo $settings_row['native_facebook_id']; ?>" class="form-control">
                                          </div>
                                          <p class="field_lable">Position of Ads:- (MUST USE ODD NUMBER)</p>
                                          <div class="col-md-12">
                                            <input type="text" name="native_position" id="native_position" value="<?php echo $settings_row['native_position']; ?>" class="form-control ads_click">
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div class="form-group">
                              <div class="col-md-9">
                                <button type="submit" name="admob_submit" class="btn btn-primary">Save</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              </div>

              <div role="tabpanel" class="tab-pane" id="download_settings">
                <form action="" name="download_api" method="post" class="form form-horizontal" enctype="multipart/form-data" id="api_form">
<?php echo admin_csrf_field(); ?>
                  <div class="section">
                    <div class="section-body">
                      <div class="form-group">
                        <label class="col-md-3 control-label">Song Dowload :-</label>
                        <div class="col-md-6">

                          <select name="song_download" id="song_download" class="select2">
                            <option value="true" <?php if ($settings_row['song_download'] == 'true') { ?>selected<?php } ?>>On</option>
                            <option value="false" <?php if ($settings_row['song_download'] == 'false') { ?>selected<?php } ?>>Off</option>

                          </select>
                        </div>
                      </div>

                      <div class="form-group">
                        <div class="col-md-9 col-md-offset-3">
                          <button type="submit" name="download_submit" class="btn btn-primary">Save</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </div>
              
              <div role="tabpanel" class="tab-pane" id="api_settings">
                <form action="" name="settings_api" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
                  <div class="section">
                    <div class="section-body">
                      <div class="col-md-6">
                        <div class="form-group">
                          <label class="col-md-5 control-label">Latest Limit:-</label>
                          <div class="col-md-6">

                            <input type="number" name="api_latest_limit" id="api_latest_limit" value="<?php echo $settings_row['api_latest_limit']; ?>" class="form-control">
                          </div>

                        </div>
                        <div class="form-group">
                          <label class="col-md-5 control-label">Category List Order By:-</label>
                          <div class="col-md-6">


                            <select name="api_cat_order_by" id="api_cat_order_by" class="select2">
                              <option value="cid" <?php if ($settings_row['api_cat_order_by'] == 'cid') { ?>selected<?php } ?>>ID</option>
                              <option value="category_name" <?php if ($settings_row['api_cat_order_by'] == 'category_name') { ?>selected<?php } ?>>Name</option>

                            </select>

                          </div>

                        </div>
                      </div>
                      <div class="col-md-6">
                        <div class="form-group">
                          <label class="col-md-5 control-label">Category Post Order:-</label>
                          <div class="col-md-6">


                            <select name="api_cat_post_order_by" id="api_cat_post_order_by" class="select2">
                              <option value="ASC" <?php if ($settings_row['api_cat_post_order_by'] == 'ASC') { ?>selected<?php } ?>>ASC</option>
                              <option value="DESC" <?php if ($settings_row['api_cat_post_order_by'] == 'DESC') { ?>selected<?php } ?>>DESC</option>

                            </select>

                          </div>

                        </div>

                      </div>

                      <div class="form-group">
                        <div class="col-md-9 col-md-offset-3">
                          <button type="submit" name="api_submit" class="btn btn-primary">Save</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              <div role="tabpanel" class="tab-pane" id="api_privacy_policy">
                <form action="" name="api_privacy_policy" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
                  <div class="section">
                    <div class="section-body">
                      <?php 
                        if(file_exists('privacy_policy.php'))
                        {
                      ?>
                        <div class="form-group">
                          <label class="col-md-3 control-label">App Privacy Policy URL :-</label>
                          <div class="col-md-9">
                            <input type="text" readonly class="form-control" value="<?=getBaseUrl().'privacy_policy.php'?>">
                          </div>
                        </div>
                      <?php } ?>
                      <div class="form-group">
                        <label class="col-md-3 control-label">App Privacy Policy :-</label>
                        <div class="col-md-9">
                          <textarea name="app_privacy_policy" id="privacy_policy" class="form-control"><?php echo stripslashes($settings_row['app_privacy_policy']); ?></textarea>
                          <script>
                            CKEDITOR.replace('privacy_policy');
                          </script>
                        </div>
                      </div>
                      <br/>
                      
                      <div class="form-group">
                        <div class="col-md-9 col-md-offset-3">
                          <button type="submit" name="app_pri_poly" class="btn btn-primary">Save</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              <div role="tabpanel" class="tab-pane" id="app_update_popup">   
                  <form action="" name="app_update_popup" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
                    
                    <div class="section">
                      <div class="section-body">
                        <div class="form-group">
                          <label class="col-md-3 control-label" for="app_update_mode">Update policy :-
                            <p class="control-label-help">Choose whether older Android builds get a dismissible reminder or are blocked.</p>
                          </label>
                          <div class="col-md-6">
                            <select name="app_update_mode" id="app_update_mode" class="form-control">
                              <option value="off" <?php echo $update_mode_value === 'off' ? 'selected' : ''; ?>>Off — allow every build</option>
                              <option value="reminder" <?php echo $update_mode_value === 'reminder' ? 'selected' : ''; ?>>Reminder — listeners can continue</option>
                              <option value="lock" <?php echo $update_mode_value === 'lock' ? 'selected' : ''; ?>>Lock older builds — update required</option>
                            </select>
                          </div>
                        </div>
                        <div class="form-group">
                          <label class="col-md-3 control-label" for="app_min_version_code">Minimum supported Android versionCode :-
                            <a href="assets/images/android_version_code.png" target="_blank"><p class="control-label-help" style="color:#F00">How to get version code</p></a>
                          </label>
                          <div class="col-md-6">
                            <input type="number" min="1" max="2100000000" step="1" name="app_min_version_code" id="app_min_version_code" required value="<?php echo htmlspecialchars((string)($settings_row['app_min_version_code'] ?? 2), ENT_QUOTES, 'UTF-8');?>" class="form-control">
                          </div>
                        </div>
                        <div class="form-group">
                          <label class="col-md-3 control-label">Update message :-</label>
                          <div class="col-md-6">
                            <textarea name="app_update_desc" class="form-control"><?php echo htmlspecialchars((string)($settings_row['app_update_desc'] ?? ''), ENT_QUOTES, 'UTF-8');?></textarea>
                          </div>
                        </div> 
                        <div class="form-group">
                          <label class="col-md-3 control-label" for="app_redirect_url">Update / Play Store link :-
                            <p class="control-label-help">Used by the update prompt. The Play Store listing is used when this is blank.</p>
                          </label>
                          <div class="col-md-6">
                            <input type="url" name="app_redirect_url" id="app_redirect_url" value="<?php echo htmlspecialchars((string)($settings_row['app_redirect_url'] ?? ''), ENT_QUOTES, 'UTF-8');?>" class="form-control">
                          </div>
                        </div>
                        <div class="form-group">
                          <div class="col-md-9 col-md-offset-3">
                            <button type="submit" name="app_update_popup" class="btn btn-primary">Save</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </form>
              </div>

            </div>
          </div>
        </div>

        <div class="clearfix"></div>

      </div>
    </div>
  </div>
</div>


<?php include("includes/footer.php"); ?>

<script type="text/javascript">
  $('a[data-toggle="tab"]').on('show.bs.tab', function(e) {
    localStorage.setItem('activeTab', $(e.target).attr('href'));
  });

  var activeTab = localStorage.getItem('activeTab');
  if (activeTab) {
    $('.nav-tabs a[href="' + activeTab + '"]').tab('show');
  }

  if ($("select[name='banner_ad_type']").val() === 'facebook') {
    $(".banner_ad_id").hide();
    $(".banner_facebook_id").show();
  } else {
    $(".banner_facebook_id").hide();
    $(".banner_ad_id").show();
  }

  $("select[name='banner_ad_type']").change(function(e) {
    if ($(this).val() === 'facebook') {
      $(".banner_ad_id").hide();
      $(".banner_facebook_id").show();
    } else {
      $(".banner_facebook_id").hide();
      $(".banner_ad_id").show();
    }
  });


  if ($("select[name='interstital_ad_type']").val() === 'facebook') {
    $(".interstital_ad_id").hide();
    $(".interstital_facebook_id").show();
  } else {
    $(".interstital_facebook_id").hide();
    $(".interstital_ad_id").show();
  }

  $("select[name='interstital_ad_type']").change(function(e) {

    if ($(this).val() === 'facebook') {
      $(".interstital_ad_id").hide();
      $(".interstital_facebook_id").show();
    } else {
      $(".interstital_facebook_id").hide();
      $(".interstital_ad_id").show();
    }
  });


  if ($("select[name='native_ad_type']").val() === 'facebook') {
    $(".native_ad_id").hide();
    $(".native_facebook_id").show();
  } else {
    $(".native_facebook_id").hide();
    $(".native_ad_id").show();
  }

  $("select[name='native_ad_type']").change(function(e) {

    if ($(this).val() === 'facebook') {
      $(".native_ad_id").hide();
      $(".native_facebook_id").show();
    } else {
      $(".native_facebook_id").hide();
      $(".native_ad_id").show();
    }
  });

  function fileValidation(){
    var fileInput = document.getElementById('fileupload');
    var filePath = fileInput.value;
    var allowedExtensions = /(\.png|.PNG|.jpg|.JPG)$/i;
    if(!allowedExtensions.exec(filePath)){
        alert('Please upload file having extension .png, .jpg, .PNG, .JPG only.');
        fileInput.value = '';
        return false;
    }else{
        //image preview
        if (fileInput.files && fileInput.files[0]) {
            var reader = new FileReader();
            reader.onload = function(e) {
                document.getElementById('uploadPreview').innerHTML = '<img src="'+e.target.result+'" style="width:100px;height:100px"/>';
            };
            reader.readAsDataURL(fileInput.files[0]);
        }
    }
  }
</script>
