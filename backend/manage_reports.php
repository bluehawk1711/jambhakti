<?php 
    
    $page_title="Songs Reports";

    include("includes/header.php");
    require_once("includes/function.php");
    require("language/language.php");


    $sql_query="SELECT tbl_reports.*, tbl_users.`name`, tbl_users.`email`, tbl_mp3.`mp3_title` 
                FROM tbl_reports
                LEFT JOIN tbl_mp3 ON tbl_reports.`song_id`=tbl_mp3.`id`
                LEFT JOIN tbl_users ON tbl_reports.`user_id`=tbl_users.`id`
                ORDER BY tbl_reports.`id` DESC";

    $result=mysqli_query($mysqli,$sql_query);

?>
<div class="row">
  <div class="col-xs-12">
    <div class="card mrg_bottom">
      <div class="page_title_block">
        <div class="col-md-5 col-xs-12">
          <div class="page_title"><?=$page_title?></div>
        </div>
      </div>
      <div class="clearfix"></div>
         <div class="col-md-12 mrg-top">
          <table class="datatable table table-striped table-bordered table-hover">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email</th>
                <th>Song</th>
                <th>Report</th> 
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
             <?php
               $i=1;
               while($row=mysqli_fetch_array($result))
               {
              ?>
              <tr>
                <td width="50"><?=$i++?></td>
                <td style="word-wrap: break-all;"><?php echo htmlspecialchars($row['name'] ?? '', ENT_QUOTES, 'UTF-8'); ?></td>
                <td style="word-wrap: break-all;"><?php echo htmlspecialchars($row['email'] ?? '', ENT_QUOTES, 'UTF-8'); ?></td>
                <td style="word-wrap: break-all;"><?php echo htmlspecialchars($row['mp3_title'] ?? '', ENT_QUOTES, 'UTF-8'); ?></td>
                <td style="word-wrap: break-all;"><?php echo htmlspecialchars($row['report'] ?? '', ENT_QUOTES, 'UTF-8'); ?></td>                  
                <td nowrap="">
                  <a href="javascript:void(0)" data-id="<?php echo $row['id'];?>" data-toggle="tooltip" data-tooltip="Delete" class="btn btn-danger btn_delete btn_delete_a">
                    <i class="fa fa-trash"></i>
                  </a>
                </td>
              </tr>
              <?php
                }
            ?>
          </tbody>
        </table>
      </div>
     <div class="clearfix"></div>
   </div>
 </div>
</div>            


<?php include("includes/footer.php");?>  

<script type="text/javascript">

  $(".btn_delete_a").click(function(e){

      e.preventDefault();

      var _ids=$(this).data("id");
      var _table='tbl_reports';

      swal({
          title: "Are you sure to delete this?",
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
              data:{id:_ids,'action':'removeData','tbl_nm':_table,"tbl_id":"id"},
              success:function(res){
                console.log(res);
                if(res.status=='1'){
                  swal({
                      title: "Successfully", 
                      text: "Report is deleted.", 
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
