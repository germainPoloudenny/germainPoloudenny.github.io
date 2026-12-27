"""Public novel assets from Écrire. --publish pushes only these assets; --check is read-only."""
from __future__ import annotations
import argparse
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

SITE = Path(__file__).resolve().parents[1]
WRITING = SITE.parent / 'Ecrire'
sys.path.insert(0, str(WRITING))
from ecritoire.server import publication_metadata, read_text, cover_path

PUBLICATION_ID = 'les-esclaves-tome-1'
DATA = 'data/les-esclaves-astre-noir.js'
COVER = 'img/les-esclaves-astre-noir.png'
PAGE = 'ecrits.html'
READER = 'nul-n-ecrira-ma-fin.html'
ARTIFACTS = [DATA, COVER, PAGE]
STATE = SITE / '.publication-state.json'

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def atomic_json(path, value):
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(temporary, path)

def resolve_work(root=WRITING / 'ouvrages'):
    matches = [p.parent for p in root.glob('*/*/.ecritoire-name.json')
               if json.loads(read_text(p)).get('publicationId') == PUBLICATION_ID]
    if len(matches) != 1:
        raise ValueError(f'Publication {PUBLICATION_ID} : un ouvrage unique est requis, trouvé {len(matches)}.')
    return matches[0]

def read_genre(path):
    match = re.search(r'^genres\s*:\s*\n\s*-\s*(.+)$', read_text(path), re.MULTILINE)
    if not match:
        raise ValueError(f'Genre manquant : {path}')
    return match.group(1).strip().strip('"\'')

def source_data(work):
    meta = publication_metadata(work)
    blurb = work / 'text/input/4eme_de_couverture.txt'
    cover = cover_path(work)
    summary = read_text(blurb).strip()
    if not cover or not summary:
        raise ValueError('Quatrième de couverture et couverture requises pour publier.')
    image = cover.read_bytes()
    if not image.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('La couverture publique doit être au format PNG.')
    genre = read_genre(work.parent / 'metadata.yml')
    title = ' - '.join(v for v in [meta['saga_title'], meta['volume_title']] if v) + ' : ' + meta['book_title']
    # Only public fields influence publication. Never open the manuscript or run a book exporter.
    signature = hashlib.sha256(json.dumps([title, genre, summary, hashlib.sha256(image).hexdigest()]).encode()).hexdigest()
    inputs = [blurb, cover, work / '.ecritoire-name.json', work.parent / '.ecritoire-name.json', work.parent / 'metadata.yml']
    return dict(summary=summary, image=image, title=title, genre=genre, signature=signature,
                modified=max(path.stat().st_mtime for path in inputs if path.is_file()))

def load_data():
    match = re.fullmatch(r'window\.portfolioWritingData = Object\.freeze\((.*)\);\s*', read_text(SITE / DATA), re.DOTALL)
    if not match:
        raise ValueError('Format des données publiques non reconnu.')
    return json.loads(match.group(1))

def check_public_access():
    page = read_text(SITE / PAGE)
    reader = read_text(SITE / READER)
    sections = re.findall(r'<section id="([^"]+)">', reader)
    invitation = reader.partition('<section id="suite">')[2].partition('</section>')[0]
    if (re.search(r'\.(?:pdf|epub)\b', page + reader, re.I)
            or any(f'href="{READER}#{anchor}"' not in page for anchor in ('prologue', 'suite'))
            or sections != ['prologue', 'partie', 'chapitre-1', 'chapitre-2', 'suite']
            or 'href="mailto:' not in invitation):
        raise ValueError('Extrait et demande de prélecture à vérifier.')
    for pattern in ('les-esclaves-*', 'nul-n-ecrira-ma-fin*'):
        for path in SITE.rglob(pattern):
            if path.suffix.lower() in {'.pdf', '.epub'}:
                raise ValueError(f'Édition privée à retirer du portfolio avant publication ({path.name}).')

def verify_generated(data):
    check_public_access()
    if load_data().get('sourceVersion') != data['signature']:
        raise ValueError('Le site ne correspond pas aux sources actuelles : synchronisation nécessaire.')
    state = json.loads(read_text(STATE)) if STATE.exists() else {}
    for name in ARTIFACTS:
        if not (SITE / name).is_file() or state.get('generatedFiles', {}).get(name) != sha(SITE / name):
            raise ValueError(f'Fichier public non vérifié : {name}')
    return state

def generate(data, work):
    check_public_access()
    genres = load_data()['genres']
    genres['lesEsclaves'] = data['genre']
    public = dict(backCover=data['summary'], assetVersion=data['signature'][:24], genres=genres,
                  title=data['title'], sourceVersion=data['signature'])
    page, count = re.subn(r'data/les-esclaves-astre-noir\.js(?:\?v=[a-f0-9]+)?',
        DATA + '?v=' + public['assetVersion'], read_text(SITE / PAGE))
    if count != 1:
        raise ValueError('La page doit référencer exactement une fois les données du roman.')
    if source_data(work)['signature'] != data['signature']:
        raise ValueError('La fiche a changé pendant son export. Publication reportée au prochain passage.')
    for name in ARTIFACTS:
        (SITE / name).parent.mkdir(parents=True, exist_ok=True)
    (SITE / COVER).write_bytes(data['image'])
    (SITE / DATA).write_text('window.portfolioWritingData = Object.freeze(' + json.dumps(public, ensure_ascii=False, separators=(',', ':')) + ');\n', encoding='utf-8', newline='\n')
    (SITE / PAGE).write_text(page, encoding='utf-8', newline='\n')
    return {name: sha(SITE / name) for name in ARTIFACTS}

def git(*args):
    result = subprocess.run(['git', *args], cwd=SITE, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=90)
    if result.returncode:
        raise RuntimeError('Git ' + args[0] + ' : ' + result.stderr.strip())
    return result.stdout.strip()

def check_git_state(state):
    if git('branch', '--show-current') != 'main':
        raise ValueError('Publication automatique suspendue : la branche du portfolio doit être main.')
    if git('diff', '--cached', '--name-only'):
        raise ValueError('Publication automatique suspendue : des fichiers sont déjà indexés par vous.')
    modified = git('diff', '--name-only', '--', *ARTIFACTS).splitlines()
    untracked = git('ls-files', '--others', '--exclude-standard', '--', *ARTIFACTS).splitlines()
    for name in modified + untracked:
        path = SITE / name
        if not path.is_file() or state.get('generatedFiles', {}).get(name) != sha(path):
            raise ValueError(f'Publication automatique suspendue : modification locale à préserver ({name}).')

def publish():
    # Never git add -A; never commit the private writing repository.
    git('add', '--', *ARTIFACTS)
    if git('diff', '--cached', '--name-only'):
        git('commit', '-m', 'Écrire : actualise la fiche du roman', '--', *ARTIFACTS)
    git('fetch', 'origin', 'main')
    if git('rev-list', '--count', 'HEAD..origin/main') != '0':
        raise ValueError('Le portfolio distant a changé : synchronisez votre branche avant de republier.')
    if any(name not in ARTIFACTS for name in git('diff', '--name-only', 'origin/main..HEAD').splitlines()):
        raise ValueError('Des commits non liés au roman attendent : publication automatique suspendue.')
    git('push', 'origin', 'HEAD:main')
    return git('rev-parse', 'HEAD')

@contextmanager
def publication_lock():
    with (SITE / '.publication.lock').open('a+b') as stream:
        if stream.tell() == 0:
            stream.write(b'0'); stream.flush()
        stream.seek(0)
        if os.name == 'nt':
            import msvcrt
            msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        try:
            yield
        finally:
            stream.seek(0)
            if os.name == 'nt':
                msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(stream, fcntl.LOCK_UN)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--settle-seconds', type=int, default=0)
    args = parser.parse_args()
    if args.check:
        verify_generated(source_data(resolve_work()))
        return
    with publication_lock():
        state = json.loads(read_text(STATE)) if STATE.exists() else {}
        try:
            work = resolve_work()
            data = source_data(work)
            if args.publish and state.get('publishedVersion') == data['signature']:
                return
            if time.time() - data['modified'] < args.settle_seconds:
                return
            if args.publish:
                if git('diff', '--name-only', 'origin/main', '--', 'scripts/sync_writing.py'):
                    raise ValueError('Publication automatique suspendue pendant la modification de la synchronisation.')
                check_git_state(state)
            if load_data().get('sourceVersion') != data['signature']:
                state['generatedFiles'] = generate(data, work)
                state['generatedVersion'] = data['signature']
                atomic_json(STATE, state)
            verify_generated(data)
            if args.publish:
                state.update(publishedVersion=data['signature'], publishedCommit=publish(), publishedAt=time.time())
            state.update(status='published' if args.publish else 'generated', error=None)
            atomic_json(STATE, state)
            print(json.dumps({'status':state['status'], 'title':data['title'], 'version':data['signature'][:12]}, ensure_ascii=False))
        except Exception as error:
            changed = state.get('error') != str(error)
            state.update(status='error', error=str(error))
            atomic_json(STATE, state)
            if changed:
                print('Publication du roman : ' + str(error), file=sys.stderr)
            raise SystemExit(1)

if __name__ == '__main__':
    main()
