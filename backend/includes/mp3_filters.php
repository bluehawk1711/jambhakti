<?php
/**
 * manage_mp3 filter row — category/album selects + shared bulk-actions bar.
 * Rendered inside .page_title_block via page_head.php's $ph_extra_file slot.
 * GET names, ids and JS hooks (#filterForm, .filter, #checkall_input,
 * .actions) are unchanged — UI re-layout only.
 */
?>
<div class="clearfix"></div>
<form id="filterForm" accept="" method="GET">
  <div class="col-md-3 col-xs-12">
    <select name="category" class="form-control select2 filter" data-type="category" style="padding: 5px 10px;height: 40px;">
      <option value="">All Category</option>
      <?php
      if (!isset($_GET['category'])) {
        $sql = "SELECT * FROM tbl_category ORDER BY category_name LIMIT 10";
        $res = mysqli_query($mysqli, $sql);
      } else {
        $filter_cat_id = intval($_GET['category']);
        $stmt = $mysqli->prepare("SELECT * FROM tbl_category WHERE `cid` = ? ORDER BY category_name LIMIT 10");
        $stmt->bind_param("i", $filter_cat_id);
        $stmt->execute();
        $res = $stmt->get_result();
        $stmt->close();
      }
      while ($row = mysqli_fetch_array($res)) {
      ?>
        <option value="<?php echo $row['cid']; ?>" <?php if (isset($_GET['category']) && $_GET['category'] == $row['cid']) { echo 'selected'; } ?>><?php echo htmlspecialchars($row['category_name'] ?? '', ENT_QUOTES, 'UTF-8'), ' (' . get_total_songs($row['cid']) . ')'; ?></option>
      <?php
      }
      mysqli_free_result($row);
      ?>
    </select>
  </div>
  <div class="col-md-3 col-xs-12">
    <select name="album" class="form-control select2 filter" data-type="album" style="padding: 5px 10px;height: 40px;">
      <option value="">All Album</option>
      <?php
      if (!isset($_GET['album'])) {
        $sql_album = "SELECT * FROM tbl_album ORDER BY album_name LIMIT 10";
        $res_album = mysqli_query($mysqli, $sql_album);
      } else {
        $filter_album_id = intval($_GET['album']);
        $stmt_album = $mysqli->prepare("SELECT * FROM tbl_album WHERE `aid` = ? ORDER BY album_name LIMIT 10");
        $stmt_album->bind_param("i", $filter_album_id);
        $stmt_album->execute();
        $res_album = $stmt_album->get_result();
        $stmt_album->close();
      }
      while ($row_album = mysqli_fetch_array($res_album)) {
      ?>
        <option value="<?php echo $row_album['aid']; ?>" <?php if (isset($_GET['album']) && $_GET['album'] == $row_album['aid']) { echo 'selected'; } ?>><?php echo $row_album['album_name']; ?></option>
      <?php
      }
      ?>
    </select>
  </div>
</form>
<?php include("includes/bulk_actions.php"); ?>
