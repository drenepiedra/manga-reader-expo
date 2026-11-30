import { parseEpub } from '../src/lib/epub';
import { PNG_BYTES, buildEpub, buildZip } from './helpers/fixtures';

describe('lib/epub', () => {
  it('lee título, capítulos, estilos e imágenes', async () => {
    const buffer = await buildEpub({ title: 'Mi EPUB', creator: 'Autora' });
    const result = await parseEpub(buffer);

    expect(result.title).toBe('Mi EPUB');
    expect(result.pages).toBe(1);
    expect(result.html).toContain('<h1>Capítulo 1</h1>');
    expect(result.html).toContain('Hola');
    expect(result.html).toContain('data:image/png;base64,');
    expect(result.html).toContain('<style>');
    expect(result.text).toContain('Hola');
    expect(result.text).toContain('mundo');
    expect(result.text).toContain('Texto');
  });

  it('incrusta el CSS y sus imágenes', async () => {
    const buffer = await buildEpub();
    const result = await parseEpub(buffer);
    expect(result.html).toContain('url(data:image/png;base64,');
    expect(result.html).not.toContain('url("images/cover.png")');
    expect(result.html).not.toContain('href="style.css"');
  });

  it('elimina scripts y manejadores inline', async () => {
    const buffer = await buildEpub();
    const result = await parseEpub(buffer);
    expect(result.html).not.toContain('<script');
    expect(result.html).not.toContain('window.__evil');
    expect(result.html).not.toContain('onclick');
  });

  it('usa el creador si no hay título', async () => {
    const buffer = await buildEpub({ title: '', creator: 'Autora' });
    const result = await parseEpub(buffer);
    expect(result.title).toBe('Autora');
  });

  it('encuentra el OPF aunque no haya container.xml', async () => {
    const buffer = await buildZip({
      'OEBPS/content.opf': `
        <package>
          <metadata><dc:title>Sin container</dc:title></metadata>
          <manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest>
          <spine><itemref idref="c1"/></spine>
        </package>`,
      'OEBPS/ch1.xhtml': '<html><body><p>Hola</p></body></html>',
    });
    const result = await parseEpub(buffer);
    expect(result.title).toBe('Sin container');
    expect(result.text).toBe('Hola');
  });

  it('usa los XHTML del manifiesto si no hay spine', async () => {
    const buffer = await buildZip({
      'META-INF/container.xml':
        '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
      'content.opf': `
        <package>
          <metadata><dc:title>Sin spine</dc:title></metadata>
          <manifest>
            <item id="c1" href="a.xhtml" media-type="application/xhtml+xml"/>
            <item id="c2" href="b.html" media-type="text/html"/>
          </manifest>
        </package>`,
      'a.xhtml': '<html><body><p>Uno</p></body></html>',
      'b.html': '<html><body><p>Dos</p></body></html>',
    });
    const result = await parseEpub(buffer);
    expect(result.pages).toBe(2);
    expect(result.text).toContain('Uno');
    expect(result.text).toContain('Dos');
  });

  it('incluye una imagen del spine como sección', async () => {
    const buffer = await buildZip({
      'META-INF/container.xml':
        '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
      'content.opf': `
        <package>
          <metadata><dc:title>Imagen</dc:title></metadata>
          <manifest>
            <item id="img" href="imagen.png" media-type="image/png"/>
          </manifest>
          <spine><itemref idref="img"/></spine>
        </package>`,
      'imagen.png': PNG_BYTES,
    });
    const result = await parseEpub(buffer);
    expect(result.html).toContain('data:image/png;base64,');
    expect(result.text).toBe('(Sin texto)');
  });

  it('falla si no hay OPF', async () => {
    const buffer = await buildZip({ 'mimetype': 'application/epub+zip' });
    await expect(parseEpub(buffer)).rejects.toThrow(/OPF válido/);
  });

  it('falla si no hay capítulos legibles', async () => {
    const buffer = await buildEpub({ includeChapter: false });
    await expect(parseEpub(buffer)).rejects.toThrow(/capítulos legibles/);
  });
});
