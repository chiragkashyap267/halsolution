"""Import editorial content from a supplied HTML ZIP into the site's shared shell.

Usage: python scripts/import-blog-package.py PATH_TO_ZIP
Only article copy and referenced images are imported; ZIP scripts and site chrome
are never executed or copied. Existing articles remain published.
"""
import copy
import datetime
import html
import json
from pathlib import Path, PurePosixPath
import re
import sys
import zipfile
from bs4 import BeautifulSoup, Comment

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.halsolution.com/'
TODAY = '2026-12-04'

def parse(value):
    return BeautifulSoup(value, 'html.parser')

def fragment(value):
    return parse(value)

def text(node):
    return re.sub(r'\s+', ' ', node.get_text(' ', strip=True)).strip()

def esc(value):
    return html.escape(value, quote=True)

def save(path, doc):
    path.write_text('\n'.join(line.rstrip() for line in str(doc).splitlines())+'\n', encoding='utf-8')

with zipfile.ZipFile(sys.argv[1]) as package:
    listing_name = next(n for n in package.namelist() if PurePosixPath(n).name == 'blog.html')
    prefix = listing_name.removesuffix('blog.html')
    listing = parse(package.read(listing_name).decode('utf-8'))
    cards = listing.select('.article-card')
    assert len(cards) == 8, 'Expected eight unique editorial articles'
    records = []
    for card in cards:
        href = card.select_one('h3 a')['href']
        assert re.fullmatch(r'blog-[a-z0-9-]+\.html', href)
        source = parse(package.read(prefix + href).decode('utf-8'))
        article = source.find('article')
        body = copy.deepcopy(article.select_one('.article-content'))
        title = text(article.h1)
        description = source.select_one('meta[name="description"]')['content']
        published = next((json.loads(s.string or s.get_text()).get('datePublished')
                          for s in source.find_all('script', type='application/ld+json')
                          if json.loads(s.string or s.get_text()).get('@type') in ('Article', 'BlogPosting')), None)
        if not published:
            date_label = text(card.select_one('.fa-calendar').parent)
            published = datetime.datetime.strptime(date_label, '%b %d, %Y').date().isoformat()
        category = text(card.select_one('.p-6 > span'))
        tag = card['data-tag']
        image = article.select_one('img')
        image_src = image['src']
        assert prefix + image_src in package.namelist()
        corrected_images = {
            'blog-brass-copper-cash.html': ('images/blog-import/copper-brass.svg', 'Illustration of copper wire coils and brass metal tubes'),
            'blog-aluminium-scrap-rate.html': ('images/blog-import/aluminium-profiles.svg', 'Illustration of recyclable aluminium profiles and metal sheets'),
            'blog-raddi-paper-worth.html': ('images/paper_scrap_replacement.jpg', 'Newspapers stacked together for paper collection'),
            'blog-scrap-old-vehicle.html': ('images/unsplash_1558981403-c5f9899a28bc.jpg', 'A motorcycle parked beside a wall'),
        }
        if href in corrected_images:
            image_path, corrected_alt = corrected_images[href]
            assert (ROOT / image_path).is_file()
        else:
            image_path = 'images/blog-import/' + PurePosixPath(image_src).name
            destination = ROOT / image_path
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(package.read(prefix + image_src))
            corrected_alt = image.get('alt', title)
        caption = text(image.parent.find('p')) if image.parent.find('p') else ''
        # The supplied inline promotion references an old 38-material catalogue.
        # Preserve editorial copy while replacing that reusable CTA with current links.
        for promo in body.select('div.bg-gradient-to-r'):
            promo.decompose()
        for unsafe in body.select('script,style,iframe,form,button'):
            unsafe.decompose()
        for comment in body.find_all(string=lambda n: isinstance(n, Comment)):
            comment.extract()
        for node in body.find_all(True):
            for attribute in list(node.attrs):
                if attribute not in ('href', 'colspan', 'rowspan', 'scope'):
                    del node[attribute]
            if node.name == 'i':
                node.decompose()
            elif node.name == 'a':
                href_value = node.get('href', '')
                assert not href_value.lower().startswith(('javascript:', 'data:'))
        body['class'] = ['article-content', 'journal-copy']
        for table in body.find_all('table'):
            wrapper = parse('<div class="journal-table" role="region" aria-label="Article comparison table" tabindex="0"></div>').div
            table.wrap(wrapper)
            for th in table.select('thead th'):
                th['scope'] = 'col'
        words = len(text(body).split())
        records.append(dict(href=href,title=title,description=description,published=published,
                            category=category,tag=tag,image=image_path,alt=corrected_alt,
                            caption=caption,body=str(body),minutes=max(2,round(words/200))))

template = (ROOT / 'blog-prepare-old-laptop.html').read_text(encoding='utf-8')
for index, record in enumerate(records):
    doc = parse(template)
    doc.body['class'] = list(doc.body.get('class', [])) + ['journal-article']
    doc.title.string = record['title'] + ' | HAL Solution'
    url = BASE + record['href']
    doc.select_one('link[rel="canonical"]')['href'] = url
    for selector in ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']:
        doc.select_one(selector)['content'] = record['description']
    for selector in ['meta[property="og:title"]','meta[name="twitter:title"]']:
        doc.select_one(selector)['content'] = str(doc.title.string)
    doc.select_one('meta[property="og:url"]')['content'] = url
    for selector in ['meta[property="og:image"]','meta[name="twitter:image"]']:
        doc.select_one(selector)['content'] = BASE + record['image']
    for script in doc.find_all('script', type='application/ld+json'):
        schema = json.loads(script.string or script.get_text())
        if schema.get('@type') == 'BlogPosting':
            schema.update(headline=record['title'], description=record['description'],
                          datePublished=record['published'],dateModified=TODAY,
                          mainEntityOfPage=url,image=BASE + record['image'])
        if '@graph' in schema:
            breadcrumb = next(n for n in schema['@graph'] if n['@type'] == 'BreadcrumbList')
            breadcrumb['itemListElement'] = [
                {'@type':'ListItem','position':1,'name':'Home','item':BASE},
                {'@type':'ListItem','position':2,'name':'Journal','item':BASE+'blog.html'},
                {'@type':'ListItem','position':3,'name':record['title'],'item':url}]
        script.string = json.dumps(schema, ensure_ascii=False)
    date_label = datetime.date.fromisoformat(record['published']).strftime('%d %B %Y')
    related = [records[(index+n) % len(records)] for n in (1,2,3)]
    related_markup = ''.join('<a class="journal-related-card" href="'+r['href']+'"><img src="'+r['image']+'" alt="'+esc(r['alt'])+'" loading="lazy" decoding="async"><span>'+esc(r['category'])+'</span><h3>'+esc(r['title'])+'</h3></a>' for r in related)
    markup = f'''<main id="main-content" class="journal-main" tabindex="-1"><article>
<nav class="journal-breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="blog.html">Journal</a><span aria-hidden="true">/</span><span>{esc(record['category'])}</span></nav>
<header class="journal-header"><a class="journal-category" href="blog.html?category={record['tag']}">{esc(record['category'])}</a><h1>{esc(record['title'])}</h1>
<div class="journal-meta"><div><span class="journal-byline">HAL Solution Editorial</span><span><time datetime="{record['published']}">{date_label}</time> · {record['minutes']} min read</span></div><button class="journal-share" type="button" data-share="" aria-label="Share this article"><i class="fas fa-share-alt" aria-hidden="true"></i> Share article</button></div></header>
<figure class="journal-cover"><img src="{record['image']}" alt="{esc(record['alt'])}" fetchpriority="high" decoding="async"><figcaption>{esc(record['caption'])}</figcaption></figure>
<aside class="journal-note">Rates and collection availability can change. Confirm current pricing, accepted materials and pickup options with our team before booking.</aside>
{record['body']}
<aside class="journal-cta"><div><h2>Ready to clear some space?</h2><p>Explore electronics rates or ask our team about other materials.</p></div><div><a href="rate-card.html">Electronics rates</a><a href="contact.html">Contact our team</a></div></aside>
<section class="journal-related" aria-labelledby="related-heading"><div class="journal-section-heading"><h2 id="related-heading">Keep reading</h2><a href="blog.html">All articles <span aria-hidden="true">→</span></a></div><div class="journal-related-grid">{related_markup}</div></section>
</article></main>'''
    doc.find('article').replace_with(fragment(markup))
    save(ROOT / record['href'], doc)

doc = parse((ROOT / 'blog.html').read_text(encoding='utf-8'))
grid = doc.select_one('#articles-grid')
for old in list(grid.select('[data-imported-blog]')):
    old.decompose()
for record in reversed(records):
    label = datetime.date.fromisoformat(record['published']).strftime('%d %b %Y')
    markup = f'''<article class="article-card journal-card" data-imported-blog="" data-tag="{record['tag']}">
<a class="journal-card-image" href="{record['href']}" tabindex="-1" aria-hidden="true"><img src="{record['image']}" alt="{esc(record['alt'])}" loading="lazy" decoding="async"></a>
<div class="journal-card-copy"><span class="journal-category">{esc(record['category'])}</span><h3><a href="{record['href']}">{esc(record['title'])}</a></h3><div class="journal-card-meta"><time datetime="{record['published']}">{label}</time><span>{record['minutes']} min read</span></div><p>{esc(record['description'])}</p><a class="journal-read-more" href="{record['href']}" aria-label="Read {esc(record['title'])}">Read article <span aria-hidden="true">→</span></a></div></article>'''
    grid.insert(0, fragment(markup))
for old in grid.select('.article-card:not([data-imported-blog])'):
    badge = old.select_one('[data-ui-badge]')
    if badge: badge.string = 'Electronics & e-waste'
filters = doc.select_one('#tag-filters')
filters.clear()
for key,label in [('all','All articles'),('ewaste','Electronics & e-waste'),('selling-scrap','Selling scrap'),('scrap-rates','Scrap rates'),('recycling','Recycling')]:
    button = doc.new_tag('button',type='button')
    button['class'] = ['tag-pill'] + (['active'] if key=='all' else [])
    button['data-filter'] = key
    button['aria-pressed'] = 'true' if key=='all' else 'false'
    button['onclick'] = "filterArticles('"+key+"', this)"
    button.string = label
    filters.append(button)
intro = doc.select_one('#main-content p')
if intro: intro.string = 'Practical guides to scrap, electronics and a more circular everyday.'
doc.title.string = 'The HAL Solution Journal | Scrap & Recycling Guides'
description = 'Explore practical guides to selling scrap, recycling materials and preparing electronics for collection with HAL Solution.'
for selector in ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']:
    doc.select_one(selector)['content'] = description
for selector in ['meta[property="og:title"]','meta[name="twitter:title"]']:
    doc.select_one(selector)['content'] = str(doc.title.string)
for script in doc.find_all('script'):
    if script.string and 'function filterArticles' in script.string:
        script.string = """
window.AOS?.init({duration:600,once:true,offset:50});
function filterArticles(tag, btn) {
 document.querySelectorAll('.tag-pill').forEach(pill=>{
  const active=pill===btn;
  pill.classList.toggle('active',active);
  pill.setAttribute('aria-pressed',String(active));
 });
 let visibleCount=0;
 document.querySelectorAll('.article-card').forEach(card=>{
  const visible=tag==='all'||card.dataset.tag===tag;
  card.style.display=visible?'':'none';
  if(visible)visibleCount++;
 });
 document.getElementById('no-results').classList.toggle('hidden',visibleCount>0);
 window.AOS?.refresh();
}
const requestedCategory=new URLSearchParams(location.search).get('category');
const requestedFilter=[...document.querySelectorAll('[data-filter]')].find(b=>b.dataset.filter===requestedCategory);
if(requestedFilter)filterArticles(requestedCategory,requestedFilter);
"""
save(ROOT / 'blog.html', doc)
site_map = ROOT / 'sitemap.xml'
xml = site_map.read_text(encoding='utf-8')
for r in records:
    if BASE+r['href'] not in xml:
        xml = xml.replace('</urlset>', '<url><loc>'+BASE+r['href']+'</loc><lastmod>'+TODAY+'</lastmod></url>\n</urlset>')
site_map.write_text(xml,encoding='utf-8')
(ROOT / '.local-tests').mkdir(exist_ok=True)
(ROOT / '.local-tests/imported-blogs.json').write_text(json.dumps([{k:v for k,v in r.items() if k!='body'} for r in records],indent=2,ensure_ascii=False),encoding='utf-8')
print('Imported eight articles and images; existing articles retained; duplicate blog-post omitted.')
