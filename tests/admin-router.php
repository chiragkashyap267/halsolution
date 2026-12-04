<?php
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
if(preg_match('~^/(blog-(?!post)[a-z0-9-]+)\.html$~D',$path,$match)){
    $_GET['slug']=$match[1];require dirname(__DIR__).'/article.php';return true;
}
return false;
