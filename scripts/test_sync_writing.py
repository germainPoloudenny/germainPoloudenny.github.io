import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import sync_writing as sync

class PublicationTests(unittest.TestCase):
    def test_identity_survives_work_and_saga_rename(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            work=root/'Saga'/'Ancien titre'; work.mkdir(parents=True)
            (work/'.ecritoire-name.json').write_text(json.dumps({'publicationId':sync.PUBLICATION_ID}),encoding='utf-8')
            self.assertEqual(sync.resolve_work(root),work)
            destination=work.with_name('Nouveau titre'); work.rename(destination)
            self.assertEqual(sync.resolve_work(root),destination)
            (root/'Saga').rename(root/'Saga renommée')
            self.assertEqual(sync.resolve_work(root),root/'Saga renommée'/'Nouveau titre')
    def test_missing_or_ambiguous_publication_is_an_error(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            with self.assertRaises(ValueError): sync.resolve_work(root)
            for title in ['Un','Deux']:
                work=root/'Saga'/title; work.mkdir(parents=True)
                (work/'.ecritoire-name.json').write_text(json.dumps({'publicationId':sync.PUBLICATION_ID}),encoding='utf-8')
            with self.assertRaises(ValueError): sync.resolve_work(root)
    def test_automatic_publication_preserves_unstaged_edits_outside_writing_assets(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(sync, 'SITE', Path(folder)):
            sync.git('init', '-b', 'main')
            page = sync.SITE / sync.PAGE
            instructions = sync.SITE / 'AGENTS.md'
            for path in (page, instructions):
                path.write_text('initial\n', encoding='utf-8')
            sync.git('add', '--', sync.PAGE, 'AGENTS.md')
            sync.git('-c', 'user.name=Test', '-c', 'user.email=test@example.com',
                     'commit', '-m', 'Initial')

            instructions.write_text('modification locale\n', encoding='utf-8')
            page.write_text('page générée\n', encoding='utf-8')
            state = {'generatedFiles': {sync.PAGE: sync.sha(page)}}
            sync.check_git_state(state)

            page.write_text('modification manuelle\n', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'préserver.*ecrits.html'):
                sync.check_git_state(state)

    def test_staged_changes_block_automatic_publication(self):
        with patch.object(sync,'git',side_effect=lambda *args: 'main' if args[0]=='branch' else 'user-file.txt'):
            with self.assertRaisesRegex(ValueError,'indexés'): sync.check_git_state({})
    def test_future_publication_never_indexes_private_work(self):
        self.assertEqual(set(sync.ARTIFACTS), {'ecrits.html', 'data/les-esclaves-astre-noir.js', 'img/les-esclaves-astre-noir.png'})

    def test_publication_requires_no_manuscript_and_ignores_private_edits(self):
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'Saga' / 'Tome'
            inputs = work / 'text/input'
            inputs.mkdir(parents=True)
            (work / 'img').mkdir()
            (work / 'img/couverture.png').write_bytes(b'\x89PNG\r\n\x1a\n')
            (work.parent / 'metadata.yml').write_text('genres:\n  - Fantasy\n', encoding='utf-8')
            (inputs / '4eme_de_couverture.txt').write_text('Résumé', encoding='utf-8')
            data = sync.source_data(work)
            (inputs / 'input_roman.txt').write_text('Texte privé', encoding='utf-8')
            self.assertEqual(sync.source_data(work), data)
            (inputs / '4eme_de_couverture.txt').write_text('Nouveau résumé', encoding='utf-8')
            self.assertNotEqual(sync.source_data(work)['signature'], data['signature'])

    def test_publication_rejects_residual_edition_or_download_link(self):
        original = sync.SITE
        with tempfile.TemporaryDirectory() as folder, patch.object(sync, 'SITE', Path(folder)):
            for name in (sync.PAGE, sync.READER):
                (sync.SITE / name).write_bytes((original / name).read_bytes())
            sync.check_public_access()
            (sync.SITE / 'pdf').mkdir()
            for name in ('pdf/les-esclaves-t1-astre-noir.pdf', 'nul-n-ecrira-ma-fin.epub'):
                path = sync.SITE / name
                path.write_bytes(b'private')
                with self.assertRaisesRegex(ValueError, 'privée'):
                    sync.check_public_access()
                path.unlink()
            page = sync.SITE / sync.PAGE
            page.write_bytes(page.read_bytes() + b'<a href="other.pdf?v=1">PDF</a>')
            with self.assertRaisesRegex(ValueError, 'prélecture'):
                sync.check_public_access()

if __name__=='__main__': unittest.main()
