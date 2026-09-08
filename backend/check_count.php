<?php
include("includes/connection.php");
$query = "SELECT COUNT(*) as num FROM tbl_mp3";
$res = mysqli_query($mysqli, $query);
$row = mysqli_fetch_assoc($res);
echo "Total Songs in DB: " . $row['num'];
?>
