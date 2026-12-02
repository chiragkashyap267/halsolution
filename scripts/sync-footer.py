"""Apply the shared public footer without touching page content or inline scripts."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
footer = (root / 'templates/footer.html').read_text(encoding='utf-8').strip()
excluded = {'admin.html', 'dashboard.html', 'enterprise.html', 'executive.html'}
count = 0
for page in root.glob('*.html'):
    if page.name in excluded:
        continue
    original = page.read_text(encoding='utf-8')
    updated, matches = re.subn(r'<footer\b[^>]*>.*?</footer>', lambda _: footer, original, flags=re.S)
    if matches != 1:
        raise ValueError(f'Expected one footer in {page.name}, found {matches}')
    page.write_text(updated, encoding='utf-8')
    count += 1
print(f'Shared footer applied to {count} public pages')
