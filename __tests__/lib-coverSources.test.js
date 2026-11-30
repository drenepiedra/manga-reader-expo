import {
  coverFromDocx,
  coverFromEpub,
  coverFromZip,
} from '../src/lib/coverSources';
import {
  JPEG_BYTES,
  PNG_BYTES,
  buildDocx,
  buildEpub,
  buildZip,
  COMIC_INFO_XML,
} from './helpers/fixtures';

describe('lib/coverSources', () => {
  describe('coverFromZip', () => {
    it('prefiere archivos llamados cover/portada/front', async () => {
      const buffer = await buildZip({
        'aaa.png': PNG_BYTES,
        'portada.jpg': JPEG_BYTES,
        'zzz.png': PNG_BYTES,
      });
      const cover = await coverFromZip(buffer);
      expect(cover.name).toBe('portada.jpg');
      expect(cover.mime).toBe('image/jpeg');
      expect(Array.from(cover.bytes)).toEqual(Array.from(JPEG_BYTES));
    });

    it('si no hay portada explícita usa la primera imagen ordenada', async () => {
      const buffer = await buildZip({
        'page10.png': PNG_BYTES,
        'page2.png': PNG_BYTES,
        'page1.png': PNG_BYTES,
      });
      const cover = await coverFromZip(buffer);
      expect(cover.name).toBe('page1.png');
    });

    it('ignora metadatos y archivos de macOS', async () => {
      const buffer = await buildZip({
        '__MACOSX/cover.png': PNG_BYTES,
        '._cover.png': PNG_BYTES,
        'ComicInfo.xml': COMIC_INFO_XML,
        'real.png': PNG_BYTES,
      });
      const cover = await coverFromZip(buffer);
      expect(cover.name).toBe('real.png');
    });

    it('devuelve null si no hay imágenes', async () => {
      const buffer = await buildZip({ 'leeme.txt': 'hola' });
      await expect(coverFromZip(buffer)).resolves.toBeNull();
    });
  });

  describe('coverFromEpub', () => {
    it('usa el item con properties="cover-image"', async () => {
      const buffer = await buildEpub();
      const cover = await coverFromEpub(buffer);
      expect(cover.name).toBe('OEBPS/images/cover.png');
      expect(cover.mime).toBe('image/png');
    });

    it('usa <meta name="cover"> como respaldo', async () => {
      const buffer = await buildZip({
        'META-INF/container.xml':
          '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>',
        'OEBPS/content.opf': `
          <package>
            <metadata><meta name="cover" content="coverid"/></metadata>
            <manifest>
              <item id="coverid" href="images/c.jpg" media-type="image/jpeg"/>
            </manifest>
          </package>`,
        'OEBPS/images/c.jpg': JPEG_BYTES,
      });
      const cover = await coverFromEpub(buffer);
      expect(cover.name).toBe('OEBPS/images/c.jpg');
      expect(cover.mime).toBe('image/jpeg');
    });

    it('cae en el primer item de imagen', async () => {
      const buffer = await buildZip({
        'META-INF/container.xml':
          '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
        'content.opf': `
          <package><manifest>
            <item id="img" href="a.png" media-type="image/png"/>
          </manifest></package>`,
        'a.png': PNG_BYTES,
      });
      const cover = await coverFromEpub(buffer);
      expect(cover.name).toBe('a.png');
    });

    it('si no hay OPF usa la primera imagen del ZIP', async () => {
      const buffer = await buildZip({ 'cover.png': PNG_BYTES });
      const cover = await coverFromEpub(buffer);
      expect(cover.name).toBe('cover.png');
    });
  });

  describe('coverFromDocx', () => {
    it('usa la primera imagen enlazada desde document.xml', async () => {
      const buffer = await buildDocx({ withImage: true });
      const cover = await coverFromDocx(buffer);
      expect(cover.name).toBe('word/media/image1.png');
      expect(cover.mime).toBe('image/png');
    });

    it('cae en cualquier imagen de word/media', async () => {
      const buffer = await buildZip({
        'word/document.xml': '<w:document><w:body/></w:document>',
        'word/_rels/document.xml.rels': '<Relationships></Relationships>',
        'word/media/foto.jpg': JPEG_BYTES,
      });
      const cover = await coverFromDocx(buffer);
      expect(cover.name).toBe('word/media/foto.jpg');
      expect(cover.mime).toBe('image/jpeg');
    });

    it('devuelve null si no hay imágenes', async () => {
      const buffer = await buildDocx();
      await expect(coverFromDocx(buffer)).resolves.toBeNull();
    });
  });
});
