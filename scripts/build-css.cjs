const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
execFileSync(process.execPath, [require.resolve('tailwindcss/lib/cli.js'), '-c','tailwind.config.cjs','-i','assets/tailwind.css','-o','assets/tailwind.min.css','--minify'], {stdio:'inherit'});
const CleanCSS = require('clean-css');
const files = ['assets/tailwind.min.css','responsive.css','account.css','pickup.css','catalog.css','mobile.css','client-fixes.css','premium.css','sections.css','journal.css'];
const result = new CleanCSS({level:1}).minify(files.map(p=>fs.readFileSync(p,'utf8')).join('\n'));
if(result.errors.length) throw new Error(result.errors.join('\n'));
fs.writeFileSync('assets/styles.min.css',result.styles+'\n');
