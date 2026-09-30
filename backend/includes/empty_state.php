<?php
/**
 * Shared empty-state panel for list pages.
 *
 * Ambient variables (set BEFORE including):
 *   $empty_title     (string, required)  headline, e.g. "No users yet"
 *   $empty_text      (string, optional)  supporting line
 *   $empty_icon      (string, optional)  FontAwesome 4 class (default fa-inbox)
 *   $empty_cta_url   (string, optional)  CTA href — renders a button when set
 *   $empty_cta_label (string, optional)  CTA label
 *   $empty_colspan   (int,    optional)  when > 0 the panel is wrapped in a
 *                                        <tr><td colspan=N> for table contexts;
 *                                        grid pages leave it 0.
 *
 * Stale values are cleared after rendering so each page starts fresh.
 */
if (!isset($empty_title))     $empty_title = 'Nothing here yet';
if (!isset($empty_text))      $empty_text = '';
if (!isset($empty_icon))      $empty_icon = 'fa-inbox';
if (!isset($empty_cta_url))   $empty_cta_url = '';
if (!isset($empty_cta_label)) $empty_cta_label = '';
if (!isset($empty_colspan))   $empty_colspan = 0;
?>
<?php if ($empty_colspan > 0) { ?><tr>
  <td colspan="<?= (int)$empty_colspan ?>">
<?php } ?>
    <div class="jb-empty">
      <div class="jb-empty-icon"><i class="fa <?= htmlspecialchars($empty_icon, ENT_QUOTES, 'UTF-8') ?>" aria-hidden="true"></i></div>
      <p class="jb-empty-title"><?= htmlspecialchars($empty_title, ENT_QUOTES, 'UTF-8') ?></p>
      <?php if ($empty_text !== '') { ?>
      <p class="jb-empty-text"><?= htmlspecialchars($empty_text, ENT_QUOTES, 'UTF-8') ?></p>
      <?php } ?>
      <?php if ($empty_cta_url !== '') { ?>
      <a class="btn btn-primary" href="<?= htmlspecialchars($empty_cta_url, ENT_QUOTES, 'UTF-8') ?>"><?= htmlspecialchars($empty_cta_label, ENT_QUOTES, 'UTF-8') ?></a>
      <?php } ?>
    </div>
<?php if ($empty_colspan > 0) { ?>
  </td>
</tr>
<?php }
$empty_title = 'Nothing here yet';
$empty_text = '';
$empty_icon = 'fa-inbox';
$empty_cta_url = '';
$empty_cta_label = '';
$empty_colspan = 0;
