package com.drivesentry.ocr

import android.content.ContentResolver
import android.annotation.TargetApi
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.net.Uri
import kotlin.math.roundToInt

@TargetApi(28)
internal object PumpDisplayImage {
  // Suppress gradual changes in LCD illumination while retaining the dark segments.
  fun enhance(resolver: ContentResolver, uri: Uri, center: Boolean): Bitmap {
    val bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, info, _ ->
      val size = info.size
      require(size.width > 0 && size.height > 0 && size.width.toLong() * size.height <= 32_000_000)
      val scale = minOf(1.0, (if (center) 2500.0 else 1500.0) / maxOf(size.width, size.height))
      val width = (size.width * scale).roundToInt().coerceAtLeast(1)
      val height = (size.height * scale).roundToInt().coerceAtLeast(1)
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      decoder.isMutableRequired = true
      decoder.setTargetSize(width, height)
      // Keep a second pass focused on the central display of a wider dispenser photo.
      if (center && width >= 600 && height >= 600) {
        decoder.crop = Rect(width * 22 / 100, height * 20 / 100, width * 78 / 100, height * 77 / 100)
      }
    }
    try {
      val width = bitmap.width
      val height = bitmap.height
      val pixels = IntArray(width * height)
      bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
      val stride = width + 1
      val sums = IntArray(stride * (height + 1))
      for (y in 0 until height) {
        var row = 0
        for (x in 0 until width) {
          val pixel = pixels[y * width + x]
          val gray = ((pixel shr 16 and 255) * 77 + (pixel shr 8 and 255) * 150 + (pixel and 255) * 29) shr 8
          pixels[y * width + x] = gray
          row += gray
          sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row
        }
      }
      val radius = (maxOf(width, height) / 34).coerceIn(12, 48)
      for (y in 0 until height) {
        val top = maxOf(0, y - radius)
        val bottom = minOf(height, y + radius + 1)
        for (x in 0 until width) {
          val left = maxOf(0, x - radius)
          val right = minOf(width, x + radius + 1)
          val local = sums[bottom * stride + right] - sums[top * stride + right] -
            sums[bottom * stride + left] + sums[top * stride + left]
          val mean = local / ((right - left) * (bottom - top))
          val index = y * width + x
          val level = (144 + 3 * (pixels[index] - mean)).coerceIn(0, 255)
          pixels[index] = (255 shl 24) or (level shl 16) or (level shl 8) or level
        }
      }
      bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
      return bitmap
    } catch (error: Exception) {
      bitmap.recycle()
      throw error
    }
  }
}
