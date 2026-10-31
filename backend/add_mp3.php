<?php

    $page_title="Add Mp3";

    include("includes/header.php");
	require_once __DIR__ . '/includes/admin_guard.php';
	// CSRF: every POST below mutates admin data.
	if ($_SERVER['REQUEST_METHOD'] === 'POST') { admin_csrf_check(); }

    require_once("includes/function.php");
    require("language/language.php");

    $cat_qry="SELECT * FROM tbl_category ORDER BY category_name";
    $cat_result=mysqli_query($mysqli,$cat_qry); 

    $album_qry="SELECT * FROM tbl_album ORDER BY album_name";
    $album_result=mysqli_query($mysqli,$album_qry); 

    $art_qry="SELECT * FROM tbl_artist ORDER BY artist_name";
    $art_result=mysqli_query($mysqli,$art_qry); 

    if(isset($_POST['submit']))
    {

      $mp3_type=trim($_POST['mp3_type']);

      if($mp3_type=='server_url'){
          $mp3_url=htmlentities(trim($_POST['mp3_url']));
      }
      else{
          $path = "uploads/";
          $allowed_audio_exts = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
          $allowed_audio_mimes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/flac'];
          
          $original_name = $_FILES['mp3_local']['name'];
          $ext = strtolower(pathinfo($original_name, PATHINFO_EXTENSION));
          
          if (!in_array($ext, $allowed_audio_exts)) {
              echo "Invalid file type. Allowed: mp3, wav, ogg, m4a, aac, flac";
              exit;
          }
          
          $finfo = new finfo(FILEINFO_MIME_TYPE);
          $real_mime = $finfo->file($_FILES['mp3_local']['tmp_name']);
          if (!in_array($real_mime, $allowed_audio_mimes)) {
              echo "Invalid file content. File does not match expected audio format.";
              exit;
          }
          
          $mp3_local = rand(0,99999) . "_" . sanitize_filename($original_name);
          $tmp = $_FILES['mp3_local']['tmp_name'];
          
          if (!move_uploaded_file($tmp, $path . $mp3_local)) {
              echo "Error in uploading mp3 file !!";
              exit;
          }
          $mp3_url = $mp3_local;
      }

      if($_FILES['mp3_thumbnail']['name']!="")
      {
          $allowed_img_exts = ['png', 'jpg', 'jpeg'];
          $allowed_img_mimes = ['image/png', 'image/jpeg'];
          
          $thumb_ext = strtolower(pathinfo($_FILES['mp3_thumbnail']['name'], PATHINFO_EXTENSION));
          
          if (!in_array($thumb_ext, $allowed_img_exts)) {
              echo "Invalid image type. Allowed: png, jpg, jpeg";
              exit;
          }
          
          $finfo = new finfo(FILEINFO_MIME_TYPE);
          $real_mime = $finfo->file($_FILES['mp3_thumbnail']['tmp_name']);
          if (!in_array($real_mime, $allowed_img_mimes)) {
              echo "Invalid image content. File does not match expected image format.";
              exit;
          }
          
          $mp3_thumbnail = rand(0,99999)."_mp3_thumb.".$thumb_ext;
          $tpath1 = 'images/'.$mp3_thumbnail;
          
          if($thumb_ext != 'png') {
            $pic1 = compress_image($_FILES["mp3_thumbnail"]["tmp_name"], $tpath1, 80);
          } else {
            $tmp = $_FILES['mp3_thumbnail']['tmp_name'];
            move_uploaded_file($tmp, $tpath1);
          }

          //Thumb Image 
          $thumbpath='images/thumbs/'.$mp3_thumbnail;   
          $thumb_pic1=create_thumb_image($tpath1,$thumbpath,'200','200'); 
      }
      else{
          $mp3_thumbnail='';
      }


      $data = array( 
          'cat_id'  =>  trim($_POST['cat_id']),
          'album_id'  =>  trim($_POST['album_id']),
          'mp3_title'  =>  htmlentities(trim($_POST['mp3_title'])),
          'mp3_type'  =>  $mp3_type,
          'mp3_url'  =>  $mp3_url,
          'mp3_thumbnail'  =>  $mp3_thumbnail,
          'mp3_duration'  =>  '-',
          'mp3_artist'  => implode(',', $_POST['mp3_artist']),
          'mp3_description'  =>  addslashes(trim($_POST['mp3_description']))
      );    

      $qry = Insert('tbl_mp3',$data); 

      $_SESSION['msg']="10";
      $_SESSION['class']="success";
      header( "Location:manage_mp3.php");
      exit;
    }

?>

<div class="row">
  <div class="col-md-12">
    <div class="card">
      <div class="page_title_block">
        <div class="col-md-5 col-xs-12">
          <div class="page_title"><?=$page_title?></div>
        </div>
      </div>
      <div class="clearfix"></div>

         <div class="card-body mrg_bottom"> 
          <form action="" name="add_form" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>

            <div class="section">
              <div class="section-body">
               <div class="form-group">
                <label class="col-md-3 control-label">Title :-</label>
                <div class="col-md-6">
                  <input type="text" name="mp3_title" id="mp3_title" value="" class="form-control" required>
                </div>
              </div>
              <div class="form-group">
                <label class="col-md-3 control-label">Category :-</label>
                <div class="col-md-6">
                  <select name="cat_id" id="cat_id" class="select2" required>
                    <option value="">--Select Category--</option>
                    <?php
                    while($cat_row=mysqli_fetch_array($cat_result))
                    {
                     ?>          						 
                     <option value="<?php echo $cat_row['cid'];?>"><?php echo $cat_row['category_name'];?></option>	          							 
                     <?php
                   }
                   ?>
                 </select>
               </div>
             </div>
             <div class="form-group">
              <label class="col-md-3 control-label">Album :-</label>
              <div class="col-md-6">
                <select name="album_id" id="album_id" class="select2">
                  <option value="">--Select Album--</option>
                  <?php
                  while($album_row=mysqli_fetch_array($album_result))
                  {
                    ?>                       
                    <option value="<?php echo $album_row['aid'];?>"><?php echo $album_row['album_name'];?></option>                           
                    <?php
                  }
                  ?>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="col-md-3 control-label">Artist :-</label>
              <div class="col-md-6">
                <select name="mp3_artist[]" id="mp3_artist" class="select2 form-control" required multiple="multiple">
                  <option value="">--Select Artist--</option>
                  <?php
                  while($art_row=mysqli_fetch_array($art_result))
                  {
                    ?>                       
                    <option value="<?php echo $art_row['artist_name'];?>"><?php echo $art_row['artist_name'];?></option>                           
                    <?php
                  }
                  ?>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="col-md-3 control-label">Upload From :-</label>
              <div class="col-md-6">                       
                <select name="mp3_type" id="mp3_type" style="width:280px; height:25px;" class="select2" required>
                    <option value="server_url">From Server(URL)</option>
                    <option value="local">Browse From Device</option>
                </select>
              </div>
            </div>
            <div id="mp3_url_display" class="form-group">
              <label class="col-md-3 control-label">Song URL :-</label>
              <div class="col-md-6">
                <input type="text" name="mp3_url" id="mp3_url" value="" class="form-control">
              </div>
            </div>
            <div id="mp3_local_display" class="form-group" style="display:none;">
              <label class="col-md-3 control-label">Song Upload :-</label>
              <div class="col-md-6">
                <input type="file" name="mp3_local" id="mp3_local" value=""  accept=".mp3"  class="form-control">

                <div id="uploadPreview" style="display: none;background: rgba(0,0,0,0.5);text-align: center;margin-bottom: 15px;padding: 1em">
                  <audio id="audio" controls src=""></audio>  
                </div>
                
              </div>
              
            </div>
            <div id="thumbnail" class="form-group">
              <label class="col-md-3 control-label">Image:- 
                <p class="control-label-help">(Recommended resolution: 300x300,400x400 or Square Image)</p>
              </label>
              <div class="col-md-6">
                <div class="fileupload_block">
                  <input type="file" name="mp3_thumbnail" value="" id="fileupload" accept=".png, .jpg, .jpeg" onchange="fileValidation()">
                  <div class="fileupload_img" id="imagePreview"><img type="image" src="assets/images/add-image.png" alt="category image" /></div>
                </div>
              </div>
            </div>
            <div class="form-group">
              <label class="col-md-3 control-label">Song Description :-</label>
              <div class="col-md-6">                    

                <textarea name="mp3_description" id="mp3_description" class="form-control"></textarea>

                <script>
                  CKEDITOR.replace('mp3_description',{
                    filebrowserBrowseUrl : 'filemanager/dialog.php?type=2&editor=ckeditor&fldr=&akey=<?php echo rawurlencode(app_env('FILE_MANAGER_ACCESS_KEY', '')); ?>',
                    filebrowserUploadUrl : 'filemanager/dialog.php?type=2&editor=ckeditor&fldr=&akey=<?php echo rawurlencode(app_env('FILE_MANAGER_ACCESS_KEY', '')); ?>',
                    filebrowserImageBrowseUrl : 'filemanager/dialog.php?type=1&editor=ckeditor&fldr=&akey=<?php echo rawurlencode(app_env('FILE_MANAGER_ACCESS_KEY', '')); ?>'
                  });
                </script>

              </div>
            </div><br>
            <div class="form-group">
              <div class="col-md-9 col-md-offset-3">
                <button type="submit" name="submit" class="btn btn-primary">Save</button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  </div>
</div>
</div>

<?php include("includes/footer.php");?>

<script src="assets/js/moment.min.js"></script>

<script type="text/javascript">

  $(document).ready(function(e) {
    $("#mp3_type").change(function(){
      var type=$("#mp3_type").val();
      if(type=="server_url")
      {
          $("#mp3_url_display").show();
          $("#thumbnail").show();
          $("#mp3_local_display").hide();
          $("#mp3_local").val('');
          $("#audio").attr('src','');
      }
      else
      {
          $("#mp3_url_display").hide();               
          $("#mp3_local_display").show();
          $("#thumbnail").show();
      }
    });
  });

  var objectUrl;
  
  $("#mp3_local").change(function(e){
      var file = e.currentTarget.files[0];
     
      $("#filesize").text(file.size);
      
      objectUrl = URL.createObjectURL(file);
      $("#audio").prop("src", objectUrl);
      $("#uploadPreview").show();

  });

  function fileValidation(){
    var fileInput = document.getElementById('fileupload');
    var filePath = fileInput.value;
    var allowedExtensions = /(\.png|.jpg|.jpeg|.PNG|.JPG|.JPEG)$/i;
    if(!allowedExtensions.exec(filePath)){
        if(filePath!='')
          alert('Please upload file having extension .png, .jpg, .jpeg .PNG, .JPG, .JPEG only.');
        fileInput.value = '';
        return false;
    }else{
        //image preview
        if (fileInput.files && fileInput.files[0]) {

            var reader = new FileReader();
            reader.onload = function(e) {
                document.getElementById('imagePreview').innerHTML = '<img src="'+e.target.result+'" style="width:95px;height:95px;"/>';
            };
            reader.readAsDataURL(fileInput.files[0]);
            
        }
    }
  }
</script>       
