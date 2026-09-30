<?php
/**
 * Shared bulk-actions bar for manage_users / manage_mp3.
 *
 * Static markup only — the JS hooks (id="checkall_input", .actions[data-action])
 * are identical on both pages and are wired by each page's own inline script.
 * Rendered inside .page_title_block via page_head.php's $ph_extra slot.
 */
?>
<div class="jb-bulk-bar">
  <div class="checkbox">
    <input type="checkbox" id="checkall_input">
    <label for="checkall_input">Select All</label>
  </div>
  <div class="dropdown">
    <button class="btn btn-primary dropdown-toggle btn_cust" type="button" data-toggle="dropdown">Action
      <span class="caret"></span></button>
    <ul class="dropdown-menu">
      <li><a href="" class="actions" data-action="enable">Enable</a></li>
      <li><a href="" class="actions" data-action="disable">Disable</a></li>
      <li><a href="" class="actions" data-action="delete">Delete !</a></li>
    </ul>
  </div>
</div>
