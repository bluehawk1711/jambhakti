<?php 
    
    $page_title=(!isset($_GET['user_id'])) ? 'Add User' : 'Edit User';

    include('includes/header.php');
	require_once __DIR__ . '/includes/admin_guard.php';
	// CSRF: every POST below mutates admin data.
	if ($_SERVER['REQUEST_METHOD'] === 'POST') { admin_csrf_check(); }

    include_once('includes/function.php');
    include('language/language.php');

    if(isset($_POST['submit']) and isset($_GET['add']))
    {

        $email_new = cleanInput($_POST['email']); $stmt = $mysqli->prepare("SELECT id FROM tbl_users WHERE email = ? LIMIT 1"); $stmt->bind_param("s", $email_new); $stmt->execute();
        $res = $stmt->get_result();

        if(mysqli_num_rows($res) == 0){

            $data = array(
                'user_type'=>'Normal',  
                'name'  =>  cleanInput($_POST['name']),
                'email'  =>  cleanInput($_POST['email']),
                // Was md5(): new admin-created accounts were stored with an
                // unsalted hash that bcrypt.php then had to treat as legacy.
                'password'  =>  hash_password(trim($_POST['password'])),
                'phone'  =>  cleanInput($_POST['phone']),
                'registered_on'  =>  strtotime(date('d-m-Y h:i:s A')),
            );

            $qry = Insert('tbl_users',$data);

            $_SESSION['class']="success";
            $_SESSION['msg']="10";
        }
        else{
            $_SESSION['class']="warn";
            $_SESSION['msg']="email_exist";
        }

        header("location:manage_users.php");	 
        exit;
    }

    if(isset($_GET['user_id']))
    {
        $edit_user_id = intval($_GET['user_id'] ?? 0);
        $stmt = $mysqli->prepare("SELECT * FROM tbl_users WHERE id = ? LIMIT 1"); $stmt->bind_param("i", $edit_user_id); $stmt->execute(); $user_result = $stmt->get_result();
        $user_row = $user_result ? $user_result->fetch_assoc() : null; if (isset($stmt) && $stmt) { $stmt->close(); }
    }

    if(isset($_POST['submit']) and isset($_POST['user_id']))
    {

        if(!filter_var($_POST['email'], FILTER_VALIDATE_EMAIL)) 
        {
            $_SESSION['class']="warn";
            $_SESSION['msg']="invalid_email_format";
            header("Location:add_user.php?user_id=".intval($_POST['user_id']));
            exit;
        }
        else{

            $email=cleanInput($_POST['email']);

            $edit_user_id = intval($_POST['user_id'] ?? $_GET['user_id'] ?? 0); $stmt = $mysqli->prepare("SELECT id FROM tbl_users WHERE email = ? AND id <> ? LIMIT 1"); $stmt->bind_param("si", $email, $edit_user_id); $stmt->execute();

            $res = $stmt->get_result();

            if(mysqli_num_rows($res) == 0){
                $data = array(
                    'name'  =>  cleanInput($_POST['name']),
                    'email'  =>  cleanInput($_POST['email']),
                    'phone'  =>  cleanInput($_POST['phone']),
                );

                if(isset($_POST['password']) && $_POST['password']!="")
                {

                    // Was md5() — editing a user downgraded their bcrypt hash.
                    $password=hash_password(trim($_POST['password']));

                    $data = array_merge($data, array("password"=>$password));

                    require_once __DIR__ . '/includes/user_auth.php';
                    user_auth_revoke_all($mysqli, intval($_POST['user_id']));
                }

                // Update() interpolates the WHERE clause verbatim, so raw
                // $_POST here was SQL injection. Cast it.
                $user_edit=Update('tbl_users', $data, "WHERE id = '".intval($_POST['user_id'])."'");

                $_SESSION['class']="success";

                $_SESSION['msg']="11";
            }
            else{
                $_SESSION['class']="warn";
                $_SESSION['msg']="email_exist";
                
                header("Location:add_user.php?user_id=".intval($_POST['user_id']));
                exit;
            }
        }

        if(isset($_GET['redirect'])){
          header("Location:" . safe_admin_redirect($_GET["redirect"] ?? ""));
        }
        else{
          header("Location:add_user.php?user_id=".intval($_POST['user_id']));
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
        <form action="" method="post" class="form form-horizontal" enctype="multipart/form-data" >
<?php echo admin_csrf_field(); ?>
          <input  type="hidden" name="user_id" value="<?php echo htmlspecialchars($_GET['user_id'] ?? '', ENT_QUOTES, 'UTF-8'); ?>" />
          <div class="section">
            <div class="section-body">
              <div class="form-group">
                <label class="col-md-3 control-label">Name :-</label>
                <div class="col-md-6">
                  <input type="text" name="name" id="name" value="<?php if(isset($_GET['user_id'])){echo htmlspecialchars($user_row['name'] ?? '', ENT_QUOTES, 'UTF-8');}?>" class="form-control" required>
                </div>
              </div>
              <div class="form-group">
                <label class="col-md-3 control-label">Email :-</label>
                <div class="col-md-6">
                  <input type="email" name="email" id="email" value="<?php if(isset($_GET['user_id'])){echo htmlspecialchars($user_row['email'] ?? '', ENT_QUOTES, 'UTF-8');}?>" class="form-control" <?=(isset($_GET['user_id']) AND $user_row['user_type']!='Normal') ? 'readonly' : ''?>>
                </div>
              </div>
              <?php 
                if(!isset($_GET['user_id']) OR $user_row['user_type']=='Normal')
                {
              ?>
              <div class="form-group">
                <label class="col-md-3 control-label">Password :-</label>
                <div class="col-md-6">
                  <input type="password" name="password" id="password" value="" class="form-control" <?php if(!isset($_GET['user_id'])){?>required<?php }?>>
                </div>
              </div>
              <?php } ?>
              <div class="form-group">
                <label class="col-md-3 control-label">Phone :-</label>
                <div class="col-md-6">
                  <input type="text" name="phone" id="phone" value="<?php if(isset($_GET['user_id'])){echo htmlspecialchars($user_row['phone'] ?? '', ENT_QUOTES, 'UTF-8');}?>" class="form-control">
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
   

<?php include('includes/footer.php');?>
