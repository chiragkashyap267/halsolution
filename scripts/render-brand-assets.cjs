// Render code-native brand layouts to raster sizes required by social previews and iOS.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});const page=await browser.newPage();
 const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="36" fill="#073b66"/><path d="m60 38-30 52 30 52h60l30-52-30-52Z" fill="none" stroke="#22d3ee" stroke-width="10"/><path d="m58 91 23 22 43-47" fill="none" stroke="#facc15" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 for(const size of [32,180]){await page.setViewportSize({width:size,height:size});await page.setContent('<style>html,body{margin:0;width:100%;height:100%}svg{display:block;width:100%;height:100%}</style>'+icon);await page.screenshot({path:'images/'+(size===32?'favicon.png':'apple-touch-icon.png')});}
 await page.setViewportSize({width:1200,height:630});
 const logo=fs.readFileSync('images/footer-wordmark.svg').toString('base64');
 await page.setContent('<style>body{margin:0;background:#073b66;color:white;font:32px Arial;box-sizing:border-box;padding:65px}h1{font-size:66px;line-height:1.15;max-width:950px;margin:50px 0 25px}p{color:#a5f3fc}img{width:440px}</style><img alt="HAL Solution Private Limited" src="data:image/svg+xml;base64,'+logo+'"><h1>Electronics &amp; E-Waste Collection</h1><p>Greater Noida &amp; NCR · Request a pickup</p><p>www.halsolution.com</p>');
 await page.screenshot({path:'images/social-preview.png'});await browser.close();
})();
