<?php
// Import PHPMailer classes into the global namespace
// These must be at the top of your script, not inside a function
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

//Load Composer's autoloader
require 'vendor/autoload.php';

$sql_smtp="SELECT * FROM tbl_smtp_settings where id='1'";
$smtp_res=mysqli_query($mysqli,$sql_smtp);
$smtp_row=mysqli_fetch_assoc($smtp_res);

if($smtp_row['smtp_type']=='server'){
    define("SMTP_HOST",$smtp_row['smtp_host']);
    define("SMTP_EMAIL",$smtp_row['smtp_email']);
    define("SMTP_PASSWORD",$smtp_row['smtp_password']);
    define("SMTP_SECURE",$smtp_row['smtp_secure']);
    define("PORT_NO",$smtp_row['port_no']);
}
else if($smtp_row['smtp_type']=='gmail'){
    define("SMTP_HOST",$smtp_row['smtp_ghost']);
    define("SMTP_EMAIL",$smtp_row['smtp_gemail']);
    define("SMTP_PASSWORD",$smtp_row['smtp_gpassword']);
    define("SMTP_SECURE",$smtp_row['smtp_gsecure']);
    define("PORT_NO",$smtp_row['gport_no']);
}
else{
    define("SMTP_HOST",$smtp_row['smtp_host']);
    define("SMTP_EMAIL",$smtp_row['smtp_email']);
    define("SMTP_PASSWORD",$smtp_row['smtp_password']);
    define("SMTP_SECURE",$smtp_row['smtp_secure']);
    define("PORT_NO",$smtp_row['port_no']);
}

// SMTP_PASSWORD in .env wins over the copy stored in tbl_smtp_settings, so
// the mailbox password can live with the other secrets. Only the password:
// host/port/email still come from the admin panel, because .env.example
// ships Gmail defaults for SMTP_HOST/PORT that would silently override a
// working Hostinger setup. If SMTP_USER is set it must name the same mailbox.
function smtp_effective_password(): string
{
    if (function_exists('app_env')) {
        $envPass = app_env('SMTP_PASSWORD');
        $envUser = trim(app_env('SMTP_USER'));
        if ($envPass !== ''
            && ($envUser === '' || strcasecmp($envUser, trim((string)SMTP_EMAIL)) === 0)) {
            return $envPass;
        }
    }
    return (string)SMTP_PASSWORD;
}

function send_email($recipient_email,$recipient_name,$subject,$message)
{
	// Unconfigured SMTP used to reach PHPMailer with an empty host, fail
	// silently, and let the caller report success anyway. Fail loudly here.
	if (!defined('SMTP_HOST') || trim((string)SMTP_HOST) === ''
		|| !defined('SMTP_EMAIL') || trim((string)SMTP_EMAIL) === '') {
		error_log('[jambhakti] mail skipped: SMTP host/email is not configured');
		return false;
	}

    $mail = new PHPMailer(false);                              // Passing `true` enables exceptions
 
    //Server settings
    //$mail->SMTPDebug = 2;                                 // Enable verbose debug output
    $mail->isSMTP();                                      // Set mailer to use SMTP
    $mail->Host = SMTP_HOST;  // Specify main and backup SMTP servers
    $mail->SMTPAuth = true;                               // Enable SMTP authentication
    $mail->Username = SMTP_EMAIL;                 // SMTP username
    $mail->Password = smtp_effective_password();                        // SMTP password
    $mail->SMTPSecure = SMTP_SECURE;                            // Enable TLS encryption, `ssl` also accepted
    $mail->Port = PORT_NO;                                      // TCP port to connect to


    $mail->AddReplyTo(SMTP_EMAIL, APP_NAME);
    //Recipients
    $mail->setFrom(SMTP_EMAIL, APP_NAME);
    $mail->addAddress($recipient_email, $recipient_name);     // Add a recipient
     
    //Content
    $mail->isHTML(true);                                  // Set email format to HTML
    $mail->Subject = $subject;
    $mail->Body    = $message;
    //$mail->AltBody = 'This is the body in plain text for non-HTML mail clients';

    // PHPMailer is built with exceptions disabled, so send() returns false
    // instead of throwing. Callers MUST check the return value: a reset flow
    // that ignores it can change a password whose email never left the box.
    $sent = $mail->send();
    if (!$sent) {
        error_log('[jambhakti] mail to ' . $recipient_email . ' failed: ' . $mail->ErrorInfo);
    }
    return (bool)$sent;
}