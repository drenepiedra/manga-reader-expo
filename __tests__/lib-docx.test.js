import { parseDocx } from '../src/lib/docx';
import { PNG_BYTES, buildDocx, buildZip } from './helpers/fixtures';

describe('lib/docx', () => {
  it('extrae párrafos, texto y título', async () => {
    const buffer = await buildDocx({
      title: 'Mi DOCX',
      paragraphs: ['<w:p><w:r><w:t>Hola mundo</w:t></w:r></w:p>'],
    });
    const result = await parseDocx(buffer, 'respaldo');

    expect(result.title).toBe('Mi DOCX');
    expect(result.text).toBe('Hola mundo');
    expect(result.html).toContain('<p>Hola mundo</p>');
    expect(result.html).toContain('<title>Mi DOCX</title>');
  });

  it('usa el título de respaldo si no hay core.xml', async () => {
    const buffer = await buildDocx({ title: '' });
    const result = await parseDocx(buffer, 'Respaldo');
    expect(result.title).toBe('Respaldo');
  });

  it('interpreta encabezados', async () => {
    const buffer = await buildDocx({
      paragraphs: [
        '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Título</w:t></w:r></w:p>',
        '<w:p><w:pPr><w:pStyle w:val="Título 2"/></w:pPr><w:r><w:t>Subtítulo</w:t></w:r></w:p>',
      ],
    });
    const result = await parseDocx(buffer);
    expect(result.html).toContain('<h1>Título</h1>');
    expect(result.html).toContain('<h2>Subtítulo</h2>');
  });

  it('convierte tabulaciones, saltos y entidades', async () => {
    const buffer = await buildDocx({
      paragraphs: [
        '<w:p><w:r><w:t>Hola</w:t><w:tab/><w:t>mundo</w:t><w:br/><w:t>A &amp; B</w:t></w:r></w:p>',
      ],
    });
    const result = await parseDocx(buffer);
    expect(result.text).toBe('Hola mundo\nA & B');
    expect(result.html).toContain('&nbsp;');
    expect(result.html).toContain('<br />');
    expect(result.html).toContain('A &amp; B');
  });

  it('incrusta imágenes enlazadas', async () => {
    const buffer = await buildDocx({ withImage: true });
    const result = await parseDocx(buffer);
    expect(result.html).toContain('data:image/png;base64,');
    expect(result.html).toContain('class="doc-image"');
    expect(result.text).toContain('[imagen]');
  });

  it('incluye párrafos vacíos como espacio', async () => {
    const buffer = await buildDocx({
      paragraphs: ['<w:p></w:p>', '<w:p><w:r><w:t>Después</w:t></w:r></w:p>'],
    });
    const result = await parseDocx(buffer);
    expect(result.html).toContain('<p class="empty">&nbsp;</p>');
    expect(result.text).toBe('Después');
  });

  it('falla si falta word/document.xml', async () => {
    const buffer = await buildZip({ 'word/otro.xml': '<x/>' });
    await expect(parseDocx(buffer)).rejects.toThrow(/word\/document\.xml/);
  });

  it('falla si el documento no tiene párrafos', async () => {
    const buffer = await buildDocx({
      documentXml: '<w:document><w:body></w:body></w:document>',
    });
    await expect(parseDocx(buffer)).rejects.toThrow(/vacío/);
  });

  it('tolera imágenes sin relación válida', async () => {
    const buffer = await buildZip({
      'word/document.xml':
        '<w:document><w:body><w:p><w:r><w:drawing><a:blip r:embed="rId404"/></w:drawing></w:r></w:p></w:body></w:document>',
      'word/_rels/document.xml.rels': '<Relationships></Relationships>',
      'word/media/x.png': PNG_BYTES,
    });
    const result = await parseDocx(buffer);
    expect(result.text).toBe('[imagen]');
    expect(result.html).not.toContain('data:image');
  });
});
