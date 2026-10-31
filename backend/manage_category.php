<?php

    $page_title="Manage Categories"; 

    include("includes/header.php");

    require_once("includes/function.php");
    require("language/language.php");

    $tableName="tbl_category";   
    $targetpage = "manage_category.php"; 
    $limit = 12; 

    $keyword='';

    if(!isset($_GET['keyword'])){
      $query = "SELECT COUNT(*) as num FROM $tableName";
      $total_pages = mysqli_fetch_array(mysqli_query($mysqli,$query));
    }
    else{

      $keyword = trim($_GET['keyword']);
      $likePattern = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $keyword) . '%';

      $stmt = $mysqli->prepare("SELECT COUNT(*) as num FROM $tableName WHERE `category_name` LIKE ?");
      $stmt->bind_param("s", $likePattern);
      $stmt->execute();
      $count_result = $stmt->get_result();
      $total_pages = mysqli_fetch_array($count_result);
      $stmt->close();

      $targetpage = "manage_category.php?keyword=".urlencode($keyword);

    }

    $total_pages = $total_pages['num'];

    $stages = 3;
    $page=0;
    if(isset($_GET['page'])){
      $page = intval($_GET['page']);
    }
    if($page){
      $start = ($page - 1) * $limit; 
    }else{
      $start = 0; 
    } 

    if(!isset($_GET['keyword'])){
      $stmt = $mysqli->prepare("SELECT * FROM tbl_category ORDER BY tbl_category.`cid` DESC LIMIT ?, ?");
      $stmt->bind_param("ii", $start, $limit);
      $stmt->execute();
      $result = $stmt->get_result();
      $stmt->close();
    }
    else{
      $stmt = $mysqli->prepare("SELECT * FROM tbl_category WHERE `category_name` LIKE ? ORDER BY tbl_category.`cid` DESC LIMIT ?, ?");
      $stmt->bind_param("sii", $likePattern, $start, $limit);
      $stmt->execute();
      $result = $stmt->get_result();
      $stmt->close();
    }

    function get_total_songs($cat_id)
    { 

      global $mysqli;   
      $cat_id = intval($cat_id);
      $stmt = $mysqli->prepare("SELECT COUNT(*) as num FROM tbl_mp3 WHERE cat_id = ?");
      $stmt->bind_param("i", $cat_id);
      $stmt->execute();
      $total_songs = $stmt->get_result();
      $total_songs = mysqli_fetch_array($total_songs);
      $stmt->close();
      return $total_songs['num'];

    }

?>

<div class="row">
  <div class="col-xs-12">
    <div class="card mrg_bottom">
      <div class="page_title_block">
        <div class="col-md-5 col-xs-12">
          <div class="page_title"><?=$page_title?></div>
        </div>
        <div class="col-md-7 col-xs-12">
          <div class="search_list">
            <div class="search_block">
              <form method="get" action="">
                <input class="form-control input-sm" placeholder="Search here..." aria-controls="DataTables_Table_0" type="search" name="keyword" value="<?php if(isset($_GET['keyword'])){ echo htmlspecialchars($_GET['keyword']);} ?>" required="required">
                <button type="submit" class="btn-search"><i class="fa fa-search"></i></button>
              </form>  
            </div>
            <div class="add_btn_primary"> <a href="add_category.php?add=yes">Add Category</a> </div>
          </div>
        </div>
      </div>
      <div class="clearfix"></div>
        <div class="col-md-12 mrg-top">
          <div class="row">
            <?php 
            $i=0;
            while($row=mysqli_fetch_array($result))
            {         
              ?>
              <div class="col-lg-3 col-sm-6 col-xs-12">
                <div class="block_wallpaper">           
                  <div class="wall_image_title">
                    <h2>
                      <a href="javascript:void(0)" title="<?= htmlspecialchars(stripslashes($row['category_name'] ?? ''), ENT_QUOTES, 'UTF-8') ?>">
                        <?php 
                          // Both branches used to echo raw: a category named
                          // <img src=x onerror=...> fired in the admin's
                          // browser. Escape the final string, whichever
                          // branch produced it.
                          $jb_t = stripslashes($row['category_name'] ?? '');
                          if (mb_strlen($jb_t) > 18) { $jb_t = mb_substr($jb_t, 0, 17) . '...'; }
                          echo htmlspecialchars($jb_t, ENT_QUOTES, 'UTF-8');
                        ?><span>(<?php echo get_total_songs($row['cid']);?>)</span></a>
                    </h2>
                    <ul>                
                      <li><a href="add_category.php?cat_id=<?php echo $row['cid'];?>&redirect=<?=$redirectUrl?>" data-toggle="tooltip" data-tooltip="Edit"><i class="fa fa-edit"></i></a></li>               
                      <li>
                        <a href="javascript:void(0)" class="btn_delete_a" data-id="<?php echo $row['cid'];?>"  data-toggle="tooltip" data-tooltip="Delete"><i class="fa fa-trash"></i></a>
                      </li>
                      
                      <?php if($row['status']!="0"){?>
                        <li><div class="row toggle_btn"><a href="javascript:void(0)" data-id="<?php echo $row['cid'];?>" data-action="deactive" data-column="status" data-toggle="tooltip" data-tooltip="ENABLE"><img src="assets/images/btn_enabled.png" alt="" /></a></div></li>

                      <?php }else{?>
                        <li><div class="row toggle_btn"><a href="javascript:void(0)" data-id="<?php echo $row['cid'];?>" data-action="active" data-column="status" data-toggle="tooltip" data-tooltip="DISABLE"><img src="assets/images/btn_disabled.png" alt="" /></a></div></li>
                      <?php }?>

                    </ul>
                  </div>
                  <span><img src="images/<?php echo htmlspecialchars($row['category_image'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" /></span>
                </div>
              </div>
              <?php

              $i++;
            }
            ?>     

          </div>
        </div>
        <div class="col-md-12 col-xs-12">
          <div class="pagination_item_block">
            <nav>
              <?php include("pagination.php"); ?>
            </nav>
          </div>
        </div>
        <div class="clearfix"></div>
      </div>
    </div>
  </div>

  <?php include("includes/footer.php");?>

  <script type="text/javascript">
    $(".toggle_btn a").on("click",function(e){
      e.preventDefault();

      var _for=$(this).data("action");
      var _id=$(this).data("id");
      var _column=$(this).data("column");
      var _table='tbl_category';

      $.ajax({
        type:'post',
        url:'processData.php',
        dataType:'json',
        data:{id:_id,for_action:_for,column:_column,table:_table,'action':'toggle_status','tbl_id':'cid'},
        success:function(res){
          console.log(res);
          if(res.status=='1'){
            location.reload();
          }
        }
      });

    });

    $(".btn_delete_a").click(function(e){

        e.preventDefault();

        var _ids=$(this).data("id");
        var _table='tbl_category';

        swal({
            title: "Are you sure?",
            text : "All songs will be deleted which belong to this!",
            type: "warning",
            showCancelButton: true,
            cancelButtonClass: "btn-warning",
            confirmButtonClass: "btn-danger",
            confirmButtonText: "Yes",
            cancelButtonText: "No",
            closeOnConfirm: false,
            closeOnCancel: false,
            showLoaderOnConfirm: true
          },
          function(isConfirm) {
            if (isConfirm) {

              $.ajax({
                type:'post',
                url:'processData.php',
                dataType:'json',
                data:{id:_ids,'action':'multi_delete','tbl_nm':_table},
                success:function(res){
                  console.log(res);
                  if(res.status=='1'){
                    swal({
                        title: "Successfully", 
                        text: "Category is deleted", 
                        type: "success"
                    },function() {
                        location.reload();
                    });
                  }
                  else if(res.status=='-2'){
                    swal(res.message);
                  }
                }
              });
            }
            else{
              swal.close();
            }
        });
    });

  </script>       
