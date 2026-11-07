<?php
		
	$page_title=(isset($_GET['album_id'])) ? 'Edit Album' : 'Add Album';

	include("includes/header.php");
	require_once __DIR__ . '/includes/admin_guard.php';
	// CSRF: every POST below mutates admin data.
	if ($_SERVER['REQUEST_METHOD'] === 'POST') { admin_csrf_check(); }
	require_once("includes/function.php");
	require("language/language.php");

	require_once("thumbnail_images.class.php");

	$art_qry="SELECT * FROM tbl_artist ORDER BY artist_name";
	$art_result=mysqli_query($mysqli,$art_qry);
	 
	if(isset($_POST['submit']) and isset($_GET['add']))
	{

		try {

			// Extension/MIME validated and the stored name derived server-side.
			// See legacy_store_image() in includes/function.php.
			$album_image = legacy_store_image($_FILES["album_image"], "album");
			$tpath1 = "images/" . $album_image;

	        //Thumb Image 
	        $thumbpath='images/thumbs/'.$album_image;   
	        $thumb_pic1=create_thumb_image($tpath1,$thumbpath,'300','300'); 


	        $data = array( 
	            'album_name'  =>  cleanInput($_POST['album_name']),
	            'album_image'  =>  $album_image,
	            'artist_ids'  => implode(',', $_POST['artist_ids'])
	        );    

	        $qry = Insert('tbl_album',$data);
			
		} catch (Exception $e) {
			print_r($e);
		}

		$_SESSION['msg']="10";
        $_SESSION['class']='success';
        header( "Location:manage_album.php");
        exit;
	}
	
	if(isset($_GET['album_id']))
	{
			 
		$album_id = intval($_GET['album_id'] ?? 0);
		$stmt = $mysqli->prepare("SELECT * FROM tbl_album WHERE aid = ? LIMIT 1"); $stmt->bind_param("i", $album_id); $stmt->execute(); $result = $stmt->get_result();
		$row = $result ? $result->fetch_assoc() : null; if (isset($stmt) && $stmt) { $stmt->close(); }

	}
	if(isset($_POST['submit']) and isset($_POST['album_id']))
	{
		 
		if($_FILES['album_image']['name']!="")
        {
            if($row['album_image']!="")
            {
                unlink('images/thumbs/'.$row['album_image']);
                unlink('images/'.$row['album_image']);
            }

            // Extension/MIME validated and the stored name derived server-side.
            // See legacy_store_image() in includes/function.php.
            $album_image = legacy_store_image($_FILES["album_image"], "album");
            $tpath1 = "images/" . $album_image;

            //Thumb Image 
            $thumbpath='images/thumbs/'.$album_image;   
            $thumb_pic1=create_thumb_image($tpath1,$thumbpath,'300','300');

        }
        else{
            $album_image=$row['album_image'];
        }
          
        $data = array( 
            'album_name'  =>  cleanInput($_POST['album_name']),
            'album_image'  =>  $album_image,
            'artist_ids'  => implode(',', $_POST['artist_ids'])
        );

        $edit=Update('tbl_album', $data, "WHERE aid = '" . intval($_POST['album_id']) . "'");
        echo mysqli_error($mysqli);

        $_SESSION['msg']="11";
        $_SESSION['class']='success'; 
        
        if(isset($_GET['redirect'])){
          header("Location:" . safe_admin_redirect($_GET["redirect"] ?? ""));
        }
        else{
          header( "Location:add_album.php?album_id=".intval($_POST['album_id']));
        }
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
				<form action="" method="post" class="form form-horizontal" enctype="multipart/form-data">
<?php echo admin_csrf_field(); ?>
					<input  type="hidden" name="album_id" value="<?php echo htmlspecialchars($_GET['album_id'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" />

					<div class="section">
						<div class="section-body">
					 
							<div class="form-group">
								<label class="col-md-3 control-label">Album Name :-</label>
								<div class="col-md-6">
									<input type="text" name="album_name" id="album_name" value="<?php if(isset($_GET['album_id'])){echo htmlspecialchars($row['album_name'] ?? '', ENT_QUOTES, 'UTF-8');}?>" class="form-control" required>
								</div>
							</div>
							<div class="form-group">
								<label class="col-md-3 control-label">Artist :-</label>
								<div class="col-md-6">
									<select name="artist_ids[]" id="artist_ids" class="select2 form-control" required multiple="multiple">
										<?php
											while($art_row=mysqli_fetch_array($art_result))
											{
										?>                       
										<option value="<?php echo $art_row['id'];?>" <?php if(in_array($art_row['id'], explode(",",$row['artist_ids']))){?>selected<?php }?>><?php echo $art_row['artist_name'];?></option>                           
										<?php
											}
										?>
									</select>
								</div>
							</div>
							<div class="form-group">
								<label class="col-md-3 control-label">Album Image :-
									<p class="control-label-help">(Recommended resolution: 300x300,400x400 or Square Image)</p>
								</label>
								<div class="col-md-6">
				                  <div class="fileupload_block">
				                    <input type="file" name="album_image" value="fileupload" accept=".png, .jpg, .JPG .PNG" onchange="fileValidation()" id="fileupload">
				                    <?php if(isset($_GET['album_id'])) {?>
				                      <div class="fileupload_img" id="uploadPreview"><img type="image" src="images/<?php echo htmlspecialchars($row['album_image'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" alt="image" style="width: 120px;height: 120px;"/></div>
				                    <?php }else{?>
				                      <div class="fileupload_img" id="uploadPreview"><img type="image" src="assets/images/square.jpg" alt="image" style="width: 120px;height: 120px" /></div>
				                      <?php } ?>
				                       
				                  </div>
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
		</div>
	</div>
</div>
				
<?php include("includes/footer.php");?>

<script type="text/javascript">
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
                document.getElementById('uploadPreview').innerHTML = '<img src="'+e.target.result+'" style="width:120px;height:120px"/>';
            };
            reader.readAsDataURL(fileInput.files[0]);
        }
    }
  }
</script>         

