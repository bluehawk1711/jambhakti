<?php
/**
 * ============================================================================
 *  Shared list-page header partial (legacy admin — Phase 4 UI pass)
 * ============================================================================
 *  Renders the .page_title_block used by every manage_* page:
 *    [ Title ]  [ search form ]  [ Add button ]  [ optional extra slot ]
 *
 *  Ambient variables (set BEFORE including this file — same style as
 *  pagination.php which relies on $page / $targetpage / $total_pages):
 *
 *    $page_title   (string, required)  heading text
 *    $ph_search    (bool,   optional)  render the search form      (default true)
 *    $ph_add_url   (string, optional)  primary "Add" button href   (default: none)
 *    $ph_add_label (string, optional)  primary "Add" button label
 *    $ph_crumb_url (string, optional)  breadcrumb back-link href (form pages)
 *    $ph_crumb_label(string, optional) breadcrumb back-link label
 *    $ph_extra     (string, optional)  raw HTML rendered inside the block
 *                                      AFTER the title/search row.
 *    $ph_extra_file(string, optional)  PHP partial included in the same slot
 *                                      (for extras containing PHP, e.g. the
 *                                      manage_mp3 filter form).
 *
 *  UI/hygiene only: URLs, form action and field names are unchanged; the
 *  keyword value is now always escaped (was raw on several pages).
 * ============================================================================
 */

if (!isset($ph_search))    $ph_search = true;
if (!isset($ph_add_url))   $ph_add_url = '';
if (!isset($ph_add_label)) $ph_add_label = '';
if (!isset($ph_crumb_url))  $ph_crumb_url = '';
if (!isset($ph_crumb_label)) $ph_crumb_label = '';
if (!isset($ph_extra))     $ph_extra = '';
if (!isset($ph_extra_file)) $ph_extra_file = '';

$ph_keyword = isset($_GET['keyword']) ? htmlspecialchars($_GET['keyword'], ENT_QUOTES, 'UTF-8') : '';
?>
<div class="page_title_block">
  <div class="col-md-5 col-xs-12">
    <?php if ($ph_crumb_url !== '') { ?>
    <div class="jb-crumb"><a href="<?= htmlspecialchars($ph_crumb_url, ENT_QUOTES, 'UTF-8') ?>"><i class="fa fa-arrow-left" aria-hidden="true"></i> <?= htmlspecialchars($ph_crumb_label, ENT_QUOTES, 'UTF-8') ?></a></div>
    <?php } ?>
    <div class="page_title"><?= htmlspecialchars($page_title, ENT_QUOTES, 'UTF-8') ?></div>
  </div>
  <?php if ($ph_search || $ph_add_url !== '') { ?>
  <div class="col-md-7 col-xs-12">
    <div class="search_list">
      <?php if ($ph_search) { ?>
      <div class="search_block">
        <form method="get" action="">
          <input class="form-control input-sm" placeholder="Search here..." type="search" name="keyword" value="<?= $ph_keyword ?>" required="required">
          <button type="submit" class="btn-search"><i class="fa fa-search"></i></button>
        </form>
      </div>
      <?php } ?>
      <?php if ($ph_add_url !== '') { ?>
      <div class="add_btn_primary"> <a href="<?= htmlspecialchars($ph_add_url, ENT_QUOTES, 'UTF-8') ?>"><?= htmlspecialchars($ph_add_label, ENT_QUOTES, 'UTF-8') ?></a> </div>
      <?php } ?>
    </div>
  </div>
  <?php } ?>
  <?= $ph_extra /* intentionally raw: caller-built filter/bulk markup */ ?>
  <?php if ($ph_extra_file !== '') include($ph_extra_file); ?>
</div>
<div class="clearfix"></div>
<?php
// Guard against stale values if a page ever includes this twice.
$ph_search = true;
$ph_add_url = '';
$ph_add_label = '';
$ph_crumb_url = '';
$ph_crumb_label = '';
$ph_extra = '';
$ph_extra_file = '';
