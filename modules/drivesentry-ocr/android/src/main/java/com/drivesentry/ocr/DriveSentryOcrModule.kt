package com.drivesentry.ocr

import android.net.Uri
import android.graphics.BitmapFactory
import android.graphics.Bitmap
import android.graphics.Rect
import android.graphics.pdf.PdfRenderer
import android.os.Build
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class DriveSentryOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DriveSentryOcr")
    AsyncFunction("recognizePumpDisplay") { value: String, promise: Promise ->
      val context = appContext.reactContext
      val uri = Uri.parse(value)
      if (context == null || Build.VERSION.SDK_INT < 28 || (uri.scheme != "file" && uri.scheme != "content")) {
        promise.resolve(emptyList<String>())
        return@AsyncFunction
      }
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      val results = ArrayList<String>()
      fun scan(pass: Int) {
        if (pass == 2) {
          recognizer.close()
          promise.resolve(results)
          return
        }
        val bitmap = try {
          PumpDisplayImage.enhance(context.contentResolver, uri, center = pass == 1)
        } catch (_: Exception) {
          scan(pass + 1)
          return
        }
        // Use a worker executor so the next enhancement does not run on the UI thread.
        recognizer.process(InputImage.fromBitmap(bitmap, 0)).addOnCompleteListener(pumpExecutor) { task ->
          bitmap.recycle()
          if (task.isSuccessful) results.add(task.result.text)
          scan(pass + 1)
        }
      }
      pumpExecutor.execute { scan(0) }
    }
    AsyncFunction("recognize") { value: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("OCR_UNAVAILABLE", "The recognition engine is unavailable.", null)
        return@AsyncFunction
      }
      val uri = Uri.parse(value)
      if (uri.scheme != "file" && uri.scheme != "content") {
        promise.reject("OCR_IMAGE", "Choose an image from this device.", null)
        return@AsyncFunction
      }
      val isPdf = context.contentResolver.getType(uri) == "application/pdf" || value.substringBefore('?').endsWith(".pdf", ignoreCase = true)
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      if (isPdf) {
        val temp = File.createTempFile("drivesentry-document-", ".pdf", context.cacheDir)
        var descriptor: android.os.ParcelFileDescriptor? = null
        var renderer: PdfRenderer? = null
        var closed = false
        fun closePdf() {
          if (closed) return
          closed = true
          try { renderer?.close() } catch (_: Exception) { }
          try { descriptor?.close() } catch (_: Exception) { }
          temp.delete()
          recognizer.close()
        }
        try {
          context.contentResolver.openInputStream(uri)?.use { input -> temp.outputStream().use { output -> input.copyTo(output) } }
            ?: throw IllegalArgumentException("Could not open the selected PDF.")
          descriptor = android.os.ParcelFileDescriptor.open(temp, android.os.ParcelFileDescriptor.MODE_READ_ONLY)
          renderer = PdfRenderer(descriptor!!)
          if (renderer!!.pageCount > 12) throw IllegalArgumentException("Choose a PDF with 12 pages or fewer for date scanning.")
          val pageCount = renderer!!.pageCount
          val results = ArrayList<String>()
          fun readPage(index: Int) {
            if (index >= pageCount) {
              closePdf()
              val text = results.joinToString("\n").trim()
              if (text.isEmpty()) promise.reject("OCR_EMPTY", "No readable text was found. Check the PDF or enter dates manually.", null)
              else promise.resolve(text)
              return
            }
            val page = renderer!!.openPage(index)
            val scale = minOf(2.0, 2400.0 / maxOf(page.width, page.height))
            val bitmap = Bitmap.createBitmap((page.width * scale).toInt(), (page.height * scale).toInt(), Bitmap.Config.ARGB_8888)
            try {
              bitmap.eraseColor(android.graphics.Color.WHITE)
              page.render(bitmap, Rect(0, 0, bitmap.width, bitmap.height), null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            } finally { page.close() }
            recognizer.process(InputImage.fromBitmap(bitmap, 0)).addOnCompleteListener { task ->
              bitmap.recycle()
              if (!task.isSuccessful) {
                closePdf()
                promise.reject("OCR_FAILED", "Text recognition failed on this PDF. Try a clearer scan.", task.exception)
              } else {
                results.add(task.result.text)
                readPage(index + 1)
              }
            }
          }
          readPage(0)
        } catch (error: Exception) {
          closePdf()
          promise.reject("OCR_PDF", error.message ?: "The PDF could not be scanned.", error)
        }
        return@AsyncFunction
      }
      val image = try {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        require(bounds.outWidth > 0 && bounds.outHeight > 0 &&
          bounds.outWidth.toLong() * bounds.outHeight <= 32_000_000)
        InputImage.fromFilePath(context, uri)
      } catch (_: Exception) {
        promise.reject("OCR_IMAGE", "The image could not be opened or exceeds 32 megapixels.", null)
        return@AsyncFunction
      }
      recognizer.process(image).addOnCompleteListener { task ->
        try {
          if (task.isSuccessful) promise.resolve(task.result.text)
          else promise.reject("OCR_FAILED", "Text recognition failed on this image. Try a clearer photo.", null)
        } finally {
          recognizer.close()
        }
      }
    }
  }

  private companion object {
    val pumpExecutor = java.util.concurrent.Executors.newSingleThreadExecutor()
  }
}
