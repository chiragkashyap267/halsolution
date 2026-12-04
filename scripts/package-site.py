"""Build a cPanel upload archive with public runtime files only (never credentials/tests)."""
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
archive = root / 'godaddy-client-fixes.zip'
files = [p for p in root.iterdir() if p.is_file() and (
    p.suffix in {'.html', '.css', '.js'} or p.name in {
        '.htaccess', 'business-config.json', 'content-defaults.json', 'blog-defaults.json', 'article.php', 'robots.txt', 'sitemap.xml', 'logo.png'
    })]
for folder in ('api', 'admin', 'images', 'templates'):
    for p in (root / folder).rglob('*'):
        if not p.is_file(): continue
        relative = p.relative_to(root).as_posix()
        if p.name.startswith('config.'): continue
        if relative.startswith('images/uploads/') and p.name != '.htaccess': continue
        files.append(p)
files.append(root / 'assets/styles.min.css')
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(files):
        info = zipfile.ZipInfo(p.relative_to(root).as_posix())
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, p.read_bytes())
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert 'index.html' in z.namelist() and 'assets/styles.min.css' in z.namelist()
    assert not any(n.endswith(('config.local.php', '.sql')) or n.startswith(('.git/', 'tests/', '.local-tests/', 'node_modules/')) for n in z.namelist())
print(f'{archive}: {len(files)} files, {archive.stat().st_size / 1048576:.2f} MB; integrity and exclusions passed')
