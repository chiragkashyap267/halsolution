"""Upload the curated public archive using explicit FTPS (TLS on port 21).

Never deletes remote files: uploaded images, private config and stored content survive.
Use a dedicated FTP account scoped to this site's public_html directory.
"""
from ftplib import FTP_TLS, error_perm
from io import BytesIO
from pathlib import Path, PurePosixPath
import os
import ssl
import zipfile


def archive_files(path):
    with zipfile.ZipFile(path) as archive:
        # Activate new routes only after PHP dependencies, seeds and templates exist.
        for name in sorted(archive.namelist(), key=lambda n: (2 if n == '.htaccess' else 1 if n.endswith('.html') else 0, n)):
            relative = PurePosixPath(name)
            if relative.is_absolute() or '..' in relative.parts:
                raise ValueError('Unsafe archive path')
            if not name.endswith('/'):
                yield name, archive.read(name)


def deploy():
    keys = ['GODADDY_FTP_HOST', 'GODADDY_FTP_USER', 'GODADDY_FTP_PASSWORD', 'GODADDY_FTP_DIR']
    if any(not os.environ.get(key, '').strip() for key in keys):
        raise SystemExit('Add all four GODADDY_FTP_* repository secrets before deployment.')
    host, user, password, destination = (os.environ[key] for key in keys)
    if '://' in host or '/' in host or any(c in host for c in '\r\n'):
        raise SystemExit('FTP host must be a hostname only, without a URL or path.')
    if '..' in PurePosixPath(destination).parts or any(c in destination for c in '\r\n'):
        raise SystemExit('Invalid FTP destination directory.')
    files = list(archive_files(Path(__file__).resolve().parents[1] / 'godaddy-client-fixes.zip'))
    with FTP_TLS(context=ssl.create_default_context(), timeout=60) as ftp:
        ftp.connect(host, 21)
        ftp.login(user, password)
        ftp.prot_p()  # Encrypt file contents as well as authentication.
        ftp.cwd(destination)  # Must already exist; a typo cannot create another deployment root.
        root = ftp.pwd()
        directories = {'.'}
        for name, data in files:
            parent = PurePosixPath(name).parent
            ftp.cwd(root)
            path = PurePosixPath('.')
            for part in parent.parts:
                path /= part
                if str(path) not in directories:
                    try:
                        ftp.mkd(part)
                    except error_perm:
                        # Only treat an existing, accessible directory as a successful mkdir.
                        ftp.cwd(part)
                        ftp.cwd('..')
                    directories.add(str(path))
                ftp.cwd(part)
            ftp.storbinary('STOR ' + PurePosixPath(name).name, BytesIO(data))
        print(f'Deployed {len(files)} public files over FTPS. No remote files were deleted.')


if __name__ == '__main__':
    deploy()
