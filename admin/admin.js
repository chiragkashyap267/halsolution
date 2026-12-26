(() => {
    'use strict';
    const $=id=>document.getElementById(id);
    let csrf='',content,uploading=false, savingProduct=false;
    const money=value=>Number(value).toLocaleString('en-IN',{maximumFractionDigits:2});
    function message(id,text='',kind=''){$(id).textContent=text;$(id).dataset.kind=kind;}
    async function api(action,data){
        const upload=data instanceof FormData;
        const response=await fetch('/api/admin.php?action='+action,{credentials:'same-origin',cache:'no-store',method:data===undefined?'GET':'POST',headers:data===undefined?{}:{'X-CSRF-Token':csrf,...(upload?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:upload?data:JSON.stringify(data)});
        if(upload && response.status===413)throw new Error('Image exceeds the server upload limit. Choose a smaller image.');
        const result=await response.json().catch(()=>{
            throw new Error(upload?'The server did not confirm the upload. Try again.':'The server did not confirm the request. Please refresh.');
        });
        if(!response.ok){if(response.status===401&&action!=='login')showLogin();throw new Error(result.error||'Could not complete this action.');}
        if(result.csrfToken)csrf=result.csrfToken;return result;
    }
    function showLogin(){$('workspace').hidden=$('logout').hidden=true;$('login-panel').hidden=false;$('product-editor').close();$('blog-editor').close();}
    function imageUrl(value){return value.startsWith('https://')?value:'/'+value.replace(/^\//,'');}
    function previewImage(){$('image-preview').src=imageUrl($('product-form').elements.img.value||'images/scrap-placeholder.svg');}
    $('image-preview').addEventListener('error',()=>{if(!$('image-preview').src.endsWith('scrap-placeholder.svg'))$('image-preview').src='/images/scrap-placeholder.svg';});
    function renderProducts(){
        const categories=content.categories;
        const query=$('product-search').value.trim().toLowerCase(),category=$('category-filter').value;
        const products=content.products.filter(p=>(!category||p.category===category)&&(p.name+' '+categories[p.category]).toLowerCase().includes(query));
        $('product-count').textContent=`(${products.length})`;$('empty-results').hidden=products.length!==0;
        const list=$('product-list');
        list.replaceChildren();
        for(const [id,name] of Object.entries(categories)){
            const group=products.filter(p=>p.category===id);
            if(!group.length) continue;
            const header=document.createElement('div'),heading=document.createElement('h3'),add=document.createElement('button');
            header.className='catalog-heading';
            heading.textContent=name+' ('+group.length+')';
            add.className='quiet';add.type='button';add.textContent='+ Add product';
            add.setAttribute('aria-label','Add product to '+name);
            add.onclick=()=>editProduct(undefined,id);
            header.append(heading,add);
            list.append(header,...group.map(productRow));
        }
        function productRow(product){
            const row=document.createElement('article');row.className='admin-product';
            const img=document.createElement('img');img.src=imageUrl(product.img);img.alt='';img.loading='lazy';img.addEventListener('error',()=>{img.src='/images/scrap-placeholder.svg';},{once:true});
            const copy=document.createElement('div'),title=document.createElement('h3'),meta=document.createElement('p'),price=document.createElement('strong'),unit=document.createElement('small');
            title.textContent=product.name;meta.textContent=categories[product.category]+(product.active?'':' · Hidden');price.textContent='₹'+money(product.price);unit.textContent='/ '+product.unit;copy.append(title,meta,price,unit);
            const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent='Edit';button.setAttribute('aria-label','Edit '+product.name);button.addEventListener('click',()=>editProduct(product));row.append(img,copy,button);return row;
        }
    }
    function editProduct(product,category=$('category-filter').value){
        product ??= {id:'',name:'',price:'',unit:'kg',category,description:'',badge:'',img:category?'images/products/'+category+'.svg':'images/scrap-placeholder.svg',active:true};
        const form=$('product-form');form.reset();for(const key of ['id','name','price','unit','category','description','badge','img'])form.elements.namedItem(key).value=product[key];
        form.elements.active.checked=product.active;$('editor-heading').textContent=product.id?'Edit product':'Add product';message('editor-status');previewImage();$('product-editor').showModal();form.elements.name.focus();
    }
    const settingFields=[['companyName','Company name'],['email','Contact email','email'],['phone','Phone / WhatsApp number','tel'],['supportHours','Support hours'],['address','Office address','textarea'],['ownerName','Contact person'],['ownerRole','Contact person role'],['heroTitle','Homepage banner heading'],['heroSubtitle','Homepage banner subtitle'],['footerTitle','Footer banner heading'],['footerButton','Footer button label'],['footerDescription','Footer company description','textarea'],['footerNote','Footer copyright text'],['aboutTitle','About: introduction heading'],['aboutText','About: company introduction','textarea'],['aboutMission','About: mission','textarea']];
    function renderSettings(){
        $('settings-fields').replaceChildren(...settingFields.map(([key,caption,type='text'])=>{
            const label=document.createElement('label');label.textContent=caption;const field=document.createElement(type==='textarea'?'textarea':'input');field.name=key;field.required=true;field.value=content.settings[key]||'';if(type!=='textarea')field.type=type;
            if(['address','heroTitle','heroSubtitle','footerTitle','footerNote'].includes(key))label.className='full';if(key==='phone')field.placeholder='+918851644415';
            field.maxLength={companyName:150,email:254,phone:20,address:500,ownerName:100,ownerRole:100,supportHours:120,heroTitle:120,heroSubtitle:200,footerTitle:200,footerButton:50,footerNote:250,footerDescription:350,aboutTitle:180,aboutText:3000,aboutMission:1500}[key];if(type==='textarea'){field.rows=key==='aboutText'?6:3;label.className='full';}label.append(field);return label;
        }));
    }
    async function openWorkspace(){
        content=await api('content');
        for(const [id,label] of [['product-category','Choose a category'],['category-filter','All categories']]){
            $(id).replaceChildren(new Option(label,''),...Object.entries(content.categories).map(([key,name])=>new Option(name,key)));
        }
        renderProducts();renderSettings();renderBlogs();$('login-panel').hidden=true;$('workspace').hidden=$('logout').hidden=false;$('login-form').reset();await loadRequests();
    }
    async function saving(form,statusId,callback){const button=form.querySelector('[type=submit]');button.disabled=true;message(statusId,'Saving…');try{await callback();}catch(error){message(statusId,error.message,'error');}finally{button.disabled=false;}}
    $('product-category').onchange=()=>{
        const image=$('product-form').elements.img;
        if(!image.value || image.value==='images/scrap-placeholder.svg' || Object.keys(content.categories).some(id=>image.value==='images/products/'+id+'.svg')){
            image.value=$('product-category').value?'images/products/'+$('product-category').value+'.svg':'images/scrap-placeholder.svg';
            previewImage();
        }
    };
    $('login-form').addEventListener('submit',async event=>{event.preventDefault();await saving(event.currentTarget,'login-status',async()=>{await api('login',{password:$('admin-password').value});await openWorkspace();message('login-status');});});
    $('logout').addEventListener('click',async()=>{try{await api('logout',{});showLogin();const session=await api('session');csrf=session.csrfToken;}catch(error){message('admin-status',error.message,'error');}});
    document.querySelectorAll('[data-section]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-section]').forEach(item=>item.removeAttribute('aria-current'));button.setAttribute('aria-current','page');for(const section of ['requests','products','blogs','settings','security'])$(section+'-panel').hidden=section!==button.dataset.section;message('admin-status');if(button.dataset.section==='requests')loadRequests();}));
    $('product-search').addEventListener('input',renderProducts);$('category-filter').addEventListener('change',renderProducts);$('add-product').addEventListener('click',()=>editProduct());
    for(const id of ['close-editor','cancel-editor'])$(id).addEventListener('click',()=>{if(!uploading&&!savingProduct)$('product-editor').close();});
    $('product-editor').addEventListener('cancel',event=>{if(uploading||savingProduct)event.preventDefault();});
    $('product-form').elements.img.addEventListener('change',previewImage);
    async function uploadImage(input,field,status,preview,success){
        const file=input.files[0];
        if(!file)return;
        const save=input.form.querySelector('[type=submit]');
        input.disabled=save.disabled=true;
        field.readOnly=true;
        message(status,'Uploading image…');
        try{
            if(file.size>3*1024*1024)throw new Error('Choose an image up to 3 MB.');
            const data=new FormData();
            data.append('image',file);
            const result=await api('upload',data);
            field.value=result.url;
            preview();
            message(status,success,'success');
        }catch(error){
            input.value='';
            message(status,error.message+' The current image was kept.','error');
        }finally{
            input.disabled=save.disabled=field.readOnly=false;
        }
    }
    $('image-upload').addEventListener('change',async event=>{
        if(savingProduct||uploading)return;
        uploading=true;
        try{await uploadImage(event.target,$('product-form').elements.img,'editor-status',previewImage,'Image uploaded. Save the product to publish it.');}
        finally{uploading=false;}
    });
    $('product-form').addEventListener('submit',async event=>{event.preventDefault();if(uploading||savingProduct)return;const form=event.currentTarget;savingProduct=true;try{await saving(form,'editor-status',async()=>{const product=Object.fromEntries(new FormData(form));product.price=Number(product.price);product.active=form.elements.active.checked;content=await api('product',{revision:content.revision,product});renderProducts();$('product-editor').close();message('admin-status','Product saved. The website now uses the updated details.','success');});}finally{savingProduct=false;}});
    $('settings-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;await saving(form,'admin-status',async()=>{content=await api('settings',{revision:content.revision,settings:Object.fromEntries(new FormData(form))});message('admin-status','Contact details and banners saved.','success');});});
    $('password-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;await saving(form,'admin-status',async()=>{if(form.elements.newPassword.value!==form.elements.confirmPassword.value)throw new Error('New passwords do not match.');await api('password',Object.fromEntries(new FormData(form)));form.reset();message('admin-status','Password changed. Use your new password next time.','success');});});
    const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    let requestPage=1,requestPages=1,requestLoad=0,blogUploading=false,blogSaving=false;
    const statusLabels={new:'New',pending:'Pending',confirmed:'Confirmed',scheduled:'Scheduled',completed:'Completed',cancelled:'Cancelled'};
    const dateText=value=>value?new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}):'—';
    async function loadRequests(){
        const ticket=++requestLoad;message('request-warning','Loading requests…');
        try{
            const result=await api('requests&page='+requestPage+'&q='+encodeURIComponent($('request-search').value.trim())+'&status='+encodeURIComponent($('request-filter').value));
            if(ticket!==requestLoad)return;
            requestPages=result.pages;$('request-total').textContent=result.counts.total;$('request-new').textContent=result.counts.new;
            $('request-list').replaceChildren(...result.requests.map(renderRequest));
            if(!result.requests.length)$('request-list').append(node('p','empty-state','No pickup requests found. New website submissions will appear here.'));
            $('request-page').textContent='Page '+result.page+' of '+result.pages+' · '+result.total+' requests';
            $('request-prev').disabled=requestPage<=1;$('request-next').disabled=requestPage>=requestPages;
            message('request-warning',result.databaseUnavailable?'Website requests are available. Account requests could not be loaded; refresh or check the account service.':'',result.databaseUnavailable?'error':'');
        }catch(error){if(ticket===requestLoad)message('request-warning',error.message,'error');}
    }
    function renderRequest(request){
        const card=node('details','request-card'),summary=node('summary');
        const title=node('span','request-title'),state=node('span','status-badge',statusLabels[request.status]||request.status);state.dataset.status=request.status;
        title.append(node('strong','',request.name),node('small','',request.reference+' · '+dateText(request.created_at)));summary.append(title,state);
        const detail=node('div','request-detail'),grid=node('div','request-info');
        const line=(label,value)=>{const n=node('div');n.append(node('small','',label),node('p','',value||'—'));grid.append(n);};
        line('Mobile',request.phone+(request.phoneVerified?' · Verified account':' · Customer entered (not SMS verified)'));
        line('Items',request.items.map(i=>[i.categoryName,i.name,i.price!=null?'₹'+money(i.price)+'/'+i.unit:'',i.quantity?i.quantity+' '+i.unit:''].filter(Boolean).join(' · ')).join('\n'));
        line('Address',[request.address,request.city,request.pincode].filter(Boolean).join(', '));
        line('Preferred pickup',(request.date||'Next available')+' · '+({flexible:'Flexible',morning:'Morning',afternoon:'Afternoon'}[request.slot]||request.slot));
        line('Customer notes',request.notes||'No notes');
        const actions=node('div','request-actions');
        const call=node('a','quiet','Call customer');call.href='tel:'+request.phone;actions.append(call);
        const whatsapp=node('a','quiet','WhatsApp');whatsapp.href='https://wa.me/'+request.phone.replace(/\D/g,'')+'?text='+encodeURIComponent('Hello '+request.name+', regarding your HAL Solution pickup request '+request.reference+'.');whatsapp.target='_blank';whatsapp.rel='noopener noreferrer';actions.append(whatsapp);
        if(request.latitude!=null&&request.longitude!=null){const map=node('a','quiet','Open location pin');map.href='https://www.google.com/maps?q='+encodeURIComponent(request.latitude+','+request.longitude);map.target='_blank';map.rel='noopener noreferrer';actions.append(map);}
        const form=node('form','request-update'),label=node('label','','Status'),select=node('select');
        for(const [key,value]of Object.entries(statusLabels)){if(key==='pending'&&request.status!=='pending')continue;const option=node('option','',value);option.value=key;select.append(option);}select.value=request.status;label.append(select);
        const noteLabel=node('label','','Internal notes'),notes=node('textarea');notes.maxLength=1000;notes.rows=2;notes.value=request.adminNotes||'';noteLabel.append(notes);
        if(request.source==='verified-account')noteLabel.hidden=true;
        const button=node('button','primary','Save update');button.type='submit';const status=node('p');status.setAttribute('role','status');
        form.append(label,noteLabel,button,status);
        form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;status.textContent='Saving…';try{await api('request',{reference:request.reference,version:request.version,status:select.value==='pending'?'new':select.value,adminNotes:notes.value});await loadRequests();message('admin-status','Request '+request.reference+' updated.','success');}catch(error){status.textContent=error.message;status.dataset.kind='error';button.disabled=false;}});
        detail.append(grid,actions,form);card.append(summary,detail);return card;
    }
    $('refresh-requests').addEventListener('click',()=>loadRequests());
    $('request-filter').addEventListener('change',()=>{requestPage=1;loadRequests();});
    let searchTimer;$('request-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{requestPage=1;loadRequests();},300);});
    $('request-prev').addEventListener('click',()=>{requestPage--;loadRequests();});$('request-next').addEventListener('click',()=>{requestPage++;loadRequests();});
    function renderBlogs(){
        const query=$('blog-search').value.trim().toLowerCase(),blogs=content.blogs.filter(b=>(b.title+' '+b.category).toLowerCase().includes(query));
        $('blog-count').textContent='('+blogs.length+')';$('blog-empty').hidden=blogs.length!==0;
        $('blog-list').replaceChildren(...blogs.map(blog=>{
            const card=node('button','admin-blog');card.type='button';card.setAttribute('aria-label','Edit '+blog.title);
            const image=node('img');image.src=imageUrl(blog.image);image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.src='/images/scrap-placeholder.svg';},{once:true});
            const copy=node('span','blog-card-copy');copy.append(node('small','',blog.category+' · '+(blog.active?'Published':'Hidden')),node('strong','',blog.title),node('span','blog-card-description',blog.description),node('span','blog-card-edit','Edit full article →'));
            card.append(image,copy);card.addEventListener('click',()=>editBlog(blog));return card;
        }));
    }
    function previewBlogImage(){$('blog-image-preview').src=imageUrl($('blog-form').elements.image.value||'images/scrap-placeholder.svg');}
    function editBlog(blog={id:'',title:'',tag:'ewaste',description:'',image:'images/scrap-placeholder.svg',body:'<p>Write your article here.</p>',published:new Date(Date.now()+19800000).toISOString().slice(0,10),active:false}){
        const form=$('blog-form');form.reset();for(const key of ['id','title','tag','description','image','published'])form.elements[key].value=blog[key];form.elements.active.checked=blog.active;form.elements.published.max=new Date(Date.now()+19800000).toISOString().slice(0,10);
        $('blog-body').innerHTML=blog.body;$('blog-editor-heading').textContent=blog.id?'Edit article':'Add article';previewBlogImage();message('blog-editor-status');$('blog-editor').showModal();form.elements.title.focus();
    }
    $('add-blog').addEventListener('click',()=>editBlog());$('blog-search').addEventListener('input',renderBlogs);
    $('blog-form').elements.image.addEventListener('change',previewBlogImage);
    $('blog-image-preview').addEventListener('error',()=>{if(!$('blog-image-preview').src.endsWith('scrap-placeholder.svg'))$('blog-image-preview').src='/images/scrap-placeholder.svg';});
    for(const id of ['close-blog','cancel-blog'])$(id).addEventListener('click',()=>{if(!blogSaving&&!blogUploading)$('blog-editor').close();});
    $('blog-editor').addEventListener('cancel',e=>{if(blogSaving||blogUploading)e.preventDefault();});
    document.querySelectorAll('[data-format]').forEach(button=>{button.addEventListener('mousedown',e=>e.preventDefault());button.addEventListener('click',()=>{const command=button.dataset.format;$('blog-body').focus();document.execCommand(['p','h2','h3'].includes(command)?'formatBlock':command,false,['p','h2','h3'].includes(command)?command:null);});});
    $('blog-image-upload').addEventListener('change',async event=>{
        if(blogSaving||blogUploading)return;
        blogUploading=true;
        try{await uploadImage(event.target,$('blog-form').elements.image,'blog-editor-status',previewBlogImage,'Cover uploaded. Save the article to publish the change.');}
        finally{blogUploading=false;}
    });
    $('blog-form').addEventListener('submit',async event=>{
        event.preventDefault();if(blogUploading||blogSaving)return;const form=event.currentTarget;blogSaving=true;
        try{await saving(form,'blog-editor-status',async()=>{const blog=Object.fromEntries(new FormData(form));blog.active=form.elements.active.checked;blog.body=$('blog-body').innerHTML;content=await api('blog',{revision:content.revision,blog});renderBlogs();$('blog-editor').close();message('admin-status','Article saved. Published changes are now available on the website.','success');});}finally{blogSaving=false;}
    });
    $('login-form').querySelector('button').disabled=true;api('session').then(async session=>{if(session.authenticated)await openWorkspace();}).catch(error=>message('login-status',error.message,'error')).finally(()=>{$('login-form').querySelector('button').disabled=false;});
})();
