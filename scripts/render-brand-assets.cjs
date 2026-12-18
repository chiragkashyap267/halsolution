// Render the site's icons and social preview.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});const page=await browser.newPage();
 // The infinity symbol occupies the top-left 248 x 132 of the 780 x 238 wordmark.
 // Center it with equal scaling on both axes and room for a round search result mask.
 const wordmark=fs.readFileSync('images/logo.png').toString('base64');
 const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -70 272 272" width="100%" height="100%">
   <clipPath id="symbol"><rect width="248" height="132"/></clipPath>
   <image href="data:image/png;base64,${wordmark}" width="780" height="238" clip-path="url(#symbol)"/>
 </svg>`;
 await page.setContent('<style>body{margin:0;background:white}svg{display:block}</style>'+icon);
 for(const [size,file] of [[96,'favicon.png'],[180,'apple-touch-icon.png']]){
   await page.setViewportSize({width:size,height:size});
   await page.screenshot({path:'images/'+file});
 }
 if(process.argv.includes('--icons-only')){await browser.close();return;}
 await page.setViewportSize({width:1200,height:630});
 const logo=fs.readFileSync('images/footer-wordmark.svg').toString('base64');
 await page.setContent('<style>body{margin:0;background:#073b66;color:white;font:32px Arial;box-sizing:border-box;padding:65px}h1{font-size:66px;line-height:1.15;max-width:950px;margin:50px 0 25px}p{color:#a5f3fc}img{width:440px}</style><img alt="HAL Solution Private Limited" src="data:image/svg+xml;base64,'+logo+'"><h1>Electronics &amp; E-Waste Collection</h1><p>Greater Noida &amp; NCR · Request a pickup</p><p>www.halsolution.com</p>');
 await page.screenshot({path:'images/social-preview.png'});await browser.close();
})();
