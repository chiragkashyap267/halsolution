<?php
declare(strict_types=1);

function blogCategories(): array {
    return ['ewaste'=>'Electronics & e-waste','selling-scrap'=>'Selling scrap','scrap-rates'=>'Scrap rates','recycling'=>'Recycling'];
}
// Only editorial markup survives. Pasted scripts, attributes, embeds and CSS cannot execute.
function cleanBlogHtml(string $html): string {
    $doc = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="utf-8" ?><div>' . $html . '</div>', LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors(); libxml_use_internal_errors($previous);
    $render = function(DOMNode $node) use (&$render): string {
        if ($node instanceof DOMText) return htmlspecialchars($node->nodeValue, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        if (!($node instanceof DOMElement)) return '';
        $tag = strtolower($node->tagName);
        if (in_array($tag, ['script','style','iframe','object','embed','form','input','button','svg','math','link','meta'], true)) return '';
        $inside = ''; foreach ($node->childNodes as $child) $inside .= $render($child);
        if (!in_array($tag, ['p','h2','h3','ul','ol','li','strong','b','em','i','blockquote','a','br','table','thead','tbody','tr','th','td'], true)) return $inside;
        if ($tag === 'br') return '<br>';
        $attributes = '';
        if ($tag === 'a') {
            $url = trim($node->getAttribute('href'));
            $safe = preg_match('~^(?:[a-zA-Z0-9_./?#&=%+-]+)$~D', $url) && !str_starts_with($url, '//') && !str_contains($url, '..');
            if (!$safe && !(filter_var($url, FILTER_VALIDATE_URL) && str_starts_with($url, 'https://') && !parse_url($url, PHP_URL_USER))) return $inside;
            $attributes = ' href="'.htmlspecialchars($url, ENT_QUOTES, 'UTF-8').'" rel="noopener noreferrer"';
        }
        if ($tag === 'th') $attributes = ' scope="col"';
        $result = '<'.$tag.$attributes.'>'.$inside.'</'.$tag.'>';
        return $tag === 'table' ? '<div class="journal-table" role="region" aria-label="Article table" tabindex="0">'.$result.'</div>' : $result;
    };
    return trim($render($doc->documentElement));
}
function validateBlog(array $item): array {
    $blog = [];
    foreach (['id'=>100,'title'=>180,'description'=>500,'tag'=>30,'image'=>1500,'published'=>10,'body'=>80000] as $key=>$limit) $blog[$key] = textField($item,$key,$limit,$key!=='id');
    if (!isset(blogCategories()[$blog['tag']]) || !contentImage($blog['image'])) respond(['error'=>'Check the article category and cover image.'],422);
    $date = DateTimeImmutable::createFromFormat('!Y-m-d',$blog['published']);
    if (!$date || $date->format('Y-m-d')!==$blog['published'] || $blog['published'] > (new DateTimeImmutable('now',new DateTimeZone('Asia/Kolkata')))->format('Y-m-d')) respond(['error'=>'Choose a valid publication date up to today.'],422);
    $blog['body'] = cleanBlogHtml($blog['body']);
    if (trim(html_entity_decode(strip_tags($blog['body'])))==='') respond(['error'=>'Add some article content.'],422);
    $blog['active'] = ($item['active'] ?? false) === true;
    $blog['category'] = blogCategories()[$blog['tag']];
    $blog['updatedAt'] = gmdate('c');
    return $blog;
}
