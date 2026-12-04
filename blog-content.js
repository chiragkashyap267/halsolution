window.HALContent.then(content=>{
 if(!Array.isArray(content.blogs))return;
 const grid=document.getElementById('articles-grid');if(!grid)return;
 const make=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value)n.textContent=value;return n;};
 grid.replaceChildren(...content.blogs.map(blog=>{
  const card=make('article','article-card journal-card');card.dataset.tag=blog.tag;
  const imageLink=make('a','journal-card-image');imageLink.href=blog.url;imageLink.tabIndex=-1;imageLink.setAttribute('aria-hidden','true');
  const img=make('img');img.src=blog.image;img.alt=blog.title;img.loading='lazy';img.addEventListener('error',()=>{img.src='images/scrap-placeholder.svg';},{once:true});imageLink.append(img);
  const copy=make('div','journal-card-copy'),badge=make('span','journal-category',blog.category),heading=make('h3'),link=make('a','',blog.title);link.href=blog.url;heading.append(link);
  const meta=make('div','journal-card-meta'),date=make('time','',new Date(blog.published+'T12:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}));date.dateTime=blog.published;meta.append(date);
  const more=make('a','journal-read-more','Read article →');more.href=blog.url;more.setAttribute('aria-label','Read '+blog.title);
  copy.append(badge,heading,meta,make('p','',blog.description),more);card.append(imageLink,copy);return card;
 }));
 const active=document.querySelector('#tag-filters .active')||document.querySelector('[data-filter="all"]');
 if(active&&typeof filterArticles==='function')filterArticles(active.dataset.filter,active);
}).catch(()=>{});
