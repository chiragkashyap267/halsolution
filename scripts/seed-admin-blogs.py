"""Build initial editable records from the current public articles (no runtime data overwritten)."""
import json,re
from pathlib import Path
from bs4 import BeautifulSoup
root=Path(__file__).resolve().parents[1]
load=lambda p:BeautifulSoup((root/p).read_text(encoding='utf-8'),'html.parser')
listing=load('blog.html');blogs=[]
for card in listing.select('.article-card'):
    url=card.select_one('h3 a')['href'];doc=load(url)
    schema=next(json.loads(s.string) for s in doc.select('script[type="application/ld+json"]') if json.loads(s.string).get('@type')=='BlogPosting')
    image=doc.select_one('.journal-cover img') or doc.select_one('article > div[data-aos="zoom-in"] img')
    blogs.append(dict(id=url.removesuffix('.html'),url=url,title=doc.h1.get_text(' ',strip=True),description=doc.select_one('meta[name="description"]')['content'],tag=card['data-tag'],category=card.select_one('.journal-category, [data-ui-badge]').get_text(' ',strip=True),image=image['src'],published=schema['datePublished'],body=''.join(str(n) for n in doc.select_one('.article-content').contents),active=True,updatedAt=schema.get('dateModified',schema['datePublished'])))
(root/'blog-defaults.json').write_text(json.dumps(blogs,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
shell=load('blog-selling-scrap-online.html');shell.head.clear();shell.head.append('{{HEAD}}');shell.select_one('main').replace_with('{{MAIN}}')
(root/'templates/article.html').write_text(str(shell),encoding='utf-8')
defaults=json.loads((root/'content-defaults.json').read_text(encoding='utf-8'))
about=load('about.html')
defaults['settings'].update(footerTitle='Give your old electronics a new beginning.',footerButton='Request a pickup',footerDescription='Electronics and e-waste collection for homes and businesses in Greater Noida and Delhi NCR.',aboutTitle=about.select_one('.about-story h2').get_text(' ',strip=True),aboutText='\n\n'.join(p.get_text(' ',strip=True) for p in about.select('.about-story > p:not(.section-kicker)')),aboutMission=about.select_one('.about-principles .editorial-card > p:not(.section-kicker)').get_text(' ',strip=True))
(root/'content-defaults.json').write_text(json.dumps(defaults,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Seeded',len(blogs),'editable articles and shared article template.')
