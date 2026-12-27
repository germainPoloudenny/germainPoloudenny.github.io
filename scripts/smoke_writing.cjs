const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-writing-test-')));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 1000,
    webPreferences: { nodeIntegration: false, sandbox: true, contextIsolation: true } });
  let failed = false;
  try {
    await win.loadFile(path.resolve(__dirname, '../ecrits.html'));
    const info = await win.webContents.executeJavaScript(`(() => {
      const cards=document.querySelectorAll('.writing-card');
      const card=cards[0];
      return {count:cards.length, title:card.querySelector('h3').textContent, blurb:card.querySelector('.writing-content p').textContent,
        expectedTitle:portfolioWritingData.title, expectedBlurb:portfolioWritingData.backCover,
        imageLoaded:card.querySelector('img').naturalWidth>0,
        links:Array.from(card.querySelectorAll('.writing-actions a'), a=>a.getAttribute('href'))};
    })()`);
    assert.equal(info.count, 1, 'Seul le tome publié par Écrire doit apparaître.');
    assert.equal(info.title, info.expectedTitle);
    assert.equal(info.blurb, info.expectedBlurb);
    assert.equal(info.imageLoaded, true);
    assert.deepEqual(info.links, ['nul-n-ecrira-ma-fin.html#prologue', 'nul-n-ecrira-ma-fin.html#suite']);
    assert.ok(!info.title.includes("L'Astre Noir"));
    const output = path.resolve(__dirname, '../../Montage/controles-interface/publication-roman/site.png');
    fs.mkdirSync(path.dirname(output), { recursive: true });
    await new Promise(resolve => setTimeout(resolve, 400));
    fs.writeFileSync(output, (await win.webContents.capturePage()).toPNG());
    process.stdout.write('Titre, résumé, couverture, extrait et demande de prélecture affichés correctement.\n');
  } catch (error) { failed = true; process.stderr.write(error.stack + '\n'); }
  finally { win.destroy(); app.exit(failed ? 1 : 0); }
});
