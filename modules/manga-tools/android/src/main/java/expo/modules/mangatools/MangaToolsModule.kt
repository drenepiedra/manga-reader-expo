package expo.modules.mangatools

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.util.Xml
import com.github.junrar.Archive
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.xmlpull.v1.XmlPullParser
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.StringReader
import java.util.zip.ZipInputStream
import kotlin.math.max
import kotlin.math.min

class MangaToolsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MangaTools")

    AsyncFunction("extractRar") { filePath: String, outputDir: String, mode: String ->
      try {
        extractRar(filePath, outputDir, mode)
      } catch (error: Throwable) {
        throw Exception(error.message ?: "No se pudo extraer el CBR.")
      }
    }

    AsyncFunction("docxText") { filePath: String ->
      try {
        val xml = readZipEntry(File(localPath(filePath)), "word/document.xml")
          ?: throw Exception("El DOCX no contiene word/document.xml.")
        extractDocxText(xml)
      } catch (error: Throwable) {
        throw Exception(error.message ?: "No se pudo leer el DOCX.")
      }
    }

    AsyncFunction("docxCover") { filePath: String, outputDir: String ->
      try {
        val input = File(localPath(filePath))
        val outDir = File(localPath(outputDir))
        if (!outDir.exists() && !outDir.mkdirs()) {
          throw Exception("No se pudo crear la carpeta temporal del DOCX.")
        }

        var result: Map<String, Any>? = null
        ZipInputStream(BufferedInputStream(FileInputStream(input))).use { zip ->
          while (true) {
            val entry = zip.nextEntry ?: break
            if (entry.isDirectory) continue
            val lower = entry.name.lowercase()
            val extension = lower.substringAfterLast('.', "").filter { it.isLetterOrDigit() }
            if (!lower.startsWith("word/media/") || !isImageExtension(extension)) continue

            val output = File(outDir, "docx_cover.$extension")
            FileOutputStream(output).use { stream -> zip.copyTo(stream) }
            result = mapOf("name" to entry.name, "path" to output.absolutePath, "size" to output.length())
            break
          }
        }

        result ?: throw Exception("El DOCX no contiene imágenes de portada.")
      } catch (error: Throwable) {
        throw Exception(error.message ?: "No se pudo extraer la portada del DOCX.")
      }
    }

    AsyncFunction("pdfThumbnail") { filePath: String, outputPath: String, maxWidth: Int ->
      try {
        renderPdfThumbnail(filePath, outputPath, maxWidth)
      } catch (error: Throwable) {
        throw Exception(error.message ?: "No se pudo generar la portada del PDF.")
      }
    }
  }

  private fun localPath(path: String): String = path.removePrefix("file://")

  private fun extractRar(filePath: String, outputDir: String, mode: String): List<Map<String, Any>> {
    val input = File(localPath(filePath))
    if (!input.exists()) throw Exception("El CBR no está disponible.")

    val outDir = File(localPath(outputDir))
    if (!outDir.exists() && !outDir.mkdirs()) {
      throw Exception("No se pudo crear la carpeta temporal del CBR.")
    }

    val results = mutableListOf<Map<String, Any>>()
    val archive = Archive(input)
    var index = 0

    try {
      while (true) {
        val header = archive.nextFileHeader() ?: break
        if (header.isDirectory) continue

        val name = header.getFileName() ?: "archivo_$index"
        val lower = name.lowercase()

        if (mode == "comicInfo") {
          if (!lower.endsWith("comicinfo.xml")) continue
        } else {
          val extension = lower.substringAfterLast('.', "")
          if (extension.isNotEmpty() && !isImageExtension(extension)) continue
        }

        val extension = name.substringAfterLast('.', "").lowercase().filter { it.isLetterOrDigit() }
        val suffix = if (extension.isNotEmpty()) ".$extension" else ".bin"
        val output = File(outDir, "item_${index}$suffix")
        index++

        // Una entrada dañada no debe impedir leer el resto del cómic.
        val extracted = try {
          FileOutputStream(output).use { stream ->
            archive.extractFile(header, stream)
          }
          true
        } catch (error: Throwable) {
          output.delete()
          false
        }
        if (!extracted) continue

        if (mode == "comicInfo") {
          results.add(mapOf("name" to name, "path" to output.absolutePath, "size" to output.length()))
          break
        }

        if (!isImageExtension(extension) && !looksLikeImage(output)) {
          output.delete()
          continue
        }

        results.add(mapOf("name" to name, "path" to output.absolutePath, "size" to output.length()))
        if (mode == "first") break
      }
    } finally {
      archive.close()
    }

    return results
  }

  private fun isImageExtension(extension: String): Boolean {
    return extension in setOf("jpg", "jpeg", "jpe", "jfif", "png", "webp", "gif", "avif", "bmp", "svg")
  }

  private fun looksLikeImage(file: File): Boolean {
    val bytes = ByteArray(12)
    val read = FileInputStream(file).use { it.read(bytes) }
    if (read < 2) return false

    if (bytes[0] == 0xFF.toByte() && bytes[1] == 0xD8.toByte()) return true
    if (read >= 8 && bytes[0] == 0x89.toByte() && bytes[1] == 0x50.toByte() &&
      bytes[2] == 0x4E.toByte() && bytes[3] == 0x47.toByte()) return true
    if (bytes[0] == 0x47.toByte() && bytes[1] == 0x49.toByte() && bytes[2] == 0x46.toByte()) return true
    if (read >= 12 && bytes[0] == 0x52.toByte() && bytes[1] == 0x49.toByte() &&
      bytes[2] == 0x46.toByte() && bytes[3] == 0x46.toByte() &&
      bytes[8] == 0x57.toByte() && bytes[9] == 0x45.toByte() &&
      bytes[10] == 0x42.toByte() && bytes[11] == 0x50.toByte()) return true
    if (bytes[0] == 0x42.toByte() && bytes[1] == 0x4D.toByte()) return true
    if (read >= 8 && bytes[4] == 0x66.toByte() && bytes[5] == 0x74.toByte() &&
      bytes[6] == 0x79.toByte() && bytes[7] == 0x70.toByte()) return true
    return false
  }

  private fun readZipEntry(file: File, target: String): String? {
    ZipInputStream(BufferedInputStream(FileInputStream(file))).use { zip ->
      while (true) {
        val entry = zip.nextEntry ?: break
        if (entry.isDirectory) continue
        if (entry.name.equals(target, ignoreCase = true)) {
          return zip.readBytes().toString(Charsets.UTF_8)
        }
      }
    }
    return null
  }

  private fun extractDocxText(xml: String): String {
    val parser = Xml.newPullParser()
    parser.setInput(StringReader(xml))
    val text = StringBuilder()
    var event = parser.eventType

    while (event != XmlPullParser.END_DOCUMENT) {
      when (event) {
        XmlPullParser.START_TAG -> {
          when (parser.name.substringAfter(':')) {
            "t" -> text.append(parser.nextText())
            "tab" -> text.append('\t')
            "br" -> text.append('\n')
          }
        }
        XmlPullParser.END_TAG -> {
          if (parser.name.substringAfter(':') == "p") text.append("\n\n")
        }
      }
      event = parser.next()
    }

    return text.toString()
      .replace(Regex("[ \\t]+"), " ")
      .replace(Regex("\\n{3,}"), "\n\n")
      .trim()
  }

  private fun renderPdfThumbnail(filePath: String, outputPath: String, maxWidth: Int): String {
    val input = File(localPath(filePath))
    if (!input.exists()) throw Exception("El PDF no está disponible.")

    val output = File(localPath(outputPath))
    output.parentFile?.mkdirs()

    var descriptor: ParcelFileDescriptor? = null
    var renderer: PdfRenderer? = null

    try {
      descriptor = ParcelFileDescriptor.open(input, ParcelFileDescriptor.MODE_READ_ONLY)
      renderer = PdfRenderer(descriptor)
      if (renderer.pageCount <= 0) throw Exception("El PDF no tiene páginas.")

      renderer.openPage(0).use { page ->
        val targetWidth = if (maxWidth in 80..2000) maxWidth else 480
        val scale = min(1f, targetWidth.toFloat() / page.width.toFloat())
        val width = max(1, (page.width * scale).toInt())
        val height = max(1, (page.height * scale).toInt())
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)

        try {
          Canvas(bitmap).drawColor(Color.WHITE)
          page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          FileOutputStream(output).use { stream ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 85, stream)
          }
        } finally {
          bitmap.recycle()
        }
      }

      return output.absolutePath
    } finally {
      try {
        renderer?.close()
      } catch (_: Exception) {
      }
      try {
        descriptor?.close()
      } catch (_: Exception) {
      }
    }
  }
}
