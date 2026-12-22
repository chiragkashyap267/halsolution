<?php
declare(strict_types=1);

function requestStore(callable $callback, bool $write = false): mixed {
    $lock = fopen(contentDirectory().'/requests.lock','c');
    if (!$lock || !flock($lock,LOCK_EX)) throw new RuntimeException('Request storage busy.');
    try {
        $file = contentDirectory().'/requests.json';
        $requests = is_file($file) ? json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR) : [];
        $result = $callback($requests);
        if ($write) privateWrite($file,$requests);
        return $result;
    } finally {flock($lock,LOCK_UN);fclose($lock);}
}
function saveGuestRequest(array $data): array {
    $pickup = validatePickup($data);
    $phone = normalizePhone(textField($data,'phone',30,true));
    // Admin edits to display names and prices must not change a customer's retry.
    $submitted = $pickup;
    $submitted['items'] = array_map(fn($item) => [$item['productId'], $item['category'], $item['quantity']], $pickup['items']);
    $fingerprint = hash('sha256',json_encode([$submitted,$phone]));
    $key = hash('sha256',session_id().':'.$pickup['request_key']);
    return requestStore(function(&$requests) use ($pickup,$phone,$fingerprint,$key){
        foreach ($requests as $existing) if ($existing['key']===$key) {
            if ($existing['fingerprint']!==$fingerprint) respond(['error'=>'This request changed. Refresh the page before submitting a new request.'],409);
            return ['reference'=>$existing['reference']];
        }
        $ipHash = hash('sha256',$_SERVER['REMOTE_ADDR'] ?? 'unknown');
        if (count(array_filter($requests,fn($r)=>$r['ipHash']===$ipHash && strtotime($r['created_at'])>time()-3600))>=10) respond(['error'=>'Too many requests. Please contact us or try again later.'],429);
        if (count($requests)>=10000) throw new RuntimeException('Request archive needs attention.');
        $reference = 'HAL-'.(new DateTimeImmutable('now',new DateTimeZone('Asia/Kolkata')))->format('ymd').'-'.strtoupper(bin2hex(random_bytes(4)));
        unset($pickup['request_key']);
        $requests[] = array_merge($pickup,['reference'=>$reference,'phone'=>$phone,'phoneVerified'=>false,'source'=>'website','status'=>'new','adminNotes'=>'','version'=>1,'created_at'=>gmdate('c'),'updated_at'=>gmdate('c'),'key'=>$key,'fingerprint'=>$fingerprint,'ipHash'=>$ipHash]);
        return ['reference'=>$reference];
    },true);
}
function adminRequests(): array {
    $requests = requestStore(fn($requests)=>$requests);
    $databaseError = false;
    if (accountConfigured()) {
        try {
            $db=database();pickupSchema($db);
            foreach($db->query('SELECT * FROM hal_pickups ORDER BY id DESC LIMIT 10000')->fetchAll() as $row) {
                $requests[] = array_merge(pickupResult($db,$row),['source'=>'verified-account','phoneVerified'=>true,'version'=>$row['status'],'adminNotes'=>'']);
            }
        } catch(Throwable $error){$databaseError=true;error_log('HAL admin pickup database unavailable.');}
    }
    usort($requests,fn($a,$b)=>strtotime($b['created_at'])<=>strtotime($a['created_at']));
    $query=strtolower(trim((string)($_GET['q']??'')));$status=(string)($_GET['status']??'');
    $counts=['total'=>count($requests),'new'=>0];
    foreach($requests as $r) if(in_array($r['status'],['new','pending'],true))$counts['new']++;
    $requests=array_values(array_filter($requests,fn($r)=>(!$status||$r['status']===$status)&&(!$query||str_contains(strtolower($r['reference'].' '.$r['name'].' '.$r['phone'].' '.$r['address'].' '.$r['city']),$query))));
    $page=max(1,(int)($_GET['page']??1));$total=count($requests);
    $requests=array_slice($requests,($page-1)*25,25);
    foreach($requests as &$r){unset($r['key'],$r['fingerprint'],$r['ipHash']);}unset($r);
    return ['requests'=>$requests,'total'=>$total,'page'=>$page,'pages'=>max(1,(int)ceil($total/25)),'counts'=>$counts,'databaseUnavailable'=>$databaseError];
}
function updateAdminRequest(array $data): void {
    $reference=textField($data,'reference',30,true);$status=textField($data,'status',20,true);
    if(!in_array($status,['new','confirmed','scheduled','completed','cancelled'],true))respond(['error'=>'Choose a valid request status.'],422);
    $found=requestStore(function(&$requests)use($reference,$status,$data){
        foreach($requests as &$r)if($r['reference']===$reference){
            if(($data['version']??null)!==$r['version'])respond(['error'=>'This request was updated elsewhere. Refresh the list.'],409);
            $r['status']=$status;$r['adminNotes']=textField($data,'adminNotes',1000);$r['version']++;$r['updated_at']=gmdate('c');return true;
        }unset($r);return false;
    },true);
    if(!$found && accountConfigured()){
        if(!is_string($data['version']??null))respond(['error'=>'Refresh this request.'],409);
        $db=database();pickupSchema($db);$q=$db->prepare('UPDATE hal_pickups SET status=? WHERE reference=? AND status=?');$q->execute([$status,$reference,$data['version']]);
        if(!$q->rowCount())respond(['error'=>'Request changed or not found. Refresh the list.'],409);
        $found=true;
    }
    if(!$found)respond(['error'=>'Request not found.'],404);
}
