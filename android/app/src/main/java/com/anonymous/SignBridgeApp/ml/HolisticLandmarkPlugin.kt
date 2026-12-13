package com.anonymous.SignBridgeApp.ml

import android.graphics.Bitmap
import android.graphics.ImageFormat
import android.media.Image
import android.util.Log
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.ImageProcessingOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.mrousavy.camera.core.types.Orientation
import com.mrousavy.camera.frameprocessors.Frame
import com.mrousavy.camera.frameprocessors.FrameProcessorPlugin
import com.mrousavy.camera.frameprocessors.SharedArray
import com.mrousavy.camera.frameprocessors.VisionCameraProxy
import java.nio.ByteOrder
import kotlin.math.max
import kotlin.math.min

/**
 * VisionCamera Frame Processor plugin running MediaPipe HandLandmarker + FaceLandmarker
 * directly on device (PoseLandmarker omitted because WINNER_POSE_REQUIRED = false).
 *
 * Optimizations & Coordinate Guarantees:
 * - Downsamples YUV_420_888 cleanly (~240px short edge) and rotates directly into an upright
 *   ARGB_8888 Bitmap using imageProxy.imageInfo.rotationDegrees, then passes rotationDegrees=0
 *   to MediaPipe so returned (x, y) coordinates match upright portrait/landscape screen space.
 * - Enables MediaPipe Delegate.GPU with automatic fallback to Delegate.CPU.
 * - Runs FaceLandmarker on alternating frames while caching the 76 Face Mesh (x, y) coords.
 * - Initializes the full 1629-float buffer with Float.NaN (never 0.0f) per Phase 1 parity gate.
 */
class HolisticLandmarkPlugin(
  proxy: VisionCameraProxy,
  @Suppress("UNUSED_PARAMETER") options: Map<String, Any>?
) : FrameProcessorPlugin() {

  companion object {
    private const val TAG = "HolisticLandmarkPlugin"
    private const val TOTAL_LANDMARKS = 543
    private const val COORDS_PER_LANDMARK = 3
    private const val FLOATS_PER_FRAME = TOTAL_LANDMARKS * COORDS_PER_LANDMARK // 1629
    private const val LEFT_HAND_START = 468
    private const val RIGHT_HAND_START = 522
    private const val HAND_LANDMARKS = 21
    private const val TARGET_SHORT_EDGE = 240

    // Exact 76 Face Mesh indices read by the 1st-place (hoyso48) checkpoint.
    private val USED_FACE_INDICES = intArrayOf(
      0, 1, 2, 7, 13, 14, 17, 33, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88, 91,
      95, 98, 133, 144, 145, 146, 153, 154, 155, 157, 158, 159, 160, 161, 163, 173,
      178, 181, 185, 191, 246, 249, 263, 267, 269, 270, 291, 308, 310, 311, 312, 314,
      317, 318, 321, 324, 327, 362, 373, 374, 375, 380, 381, 382, 384, 385, 386, 387,
      388, 390, 398, 402, 405, 409, 415, 466
    )
  }

  private val appContext = proxy.context.applicationContext
  private var handLandmarker: HandLandmarker
  private var faceLandmarker: FaceLandmarker
  private var handUsingGpu = false
  private var faceUsingGpu = false

  private val uprightZeroOptions: ImageProcessingOptions =
    ImageProcessingOptions.builder().setRotationDegrees(0).build()

  private var reusablePixels = IntArray(0)
  private var reusableBitmap: Bitmap? = null

  private var frameCounter = 0L
  private var cachedHasFace = false
  private val cachedFaceX = FloatArray(USED_FACE_INDICES.size) { Float.NaN }
  private val cachedFaceY = FloatArray(USED_FACE_INDICES.size) { Float.NaN }

  private data class UprightBitmapResult(
    val bitmap: Bitmap,
    val width: Int,
    val height: Int,
    val luma: Double
  )

  init {
    handLandmarker = createHandLandmarker(preferGpu = true)
    faceLandmarker = createFaceLandmarker(preferGpu = true)
  }

  private fun createHandLandmarker(preferGpu: Boolean): HandLandmarker {
    if (preferGpu) {
      try {
        val base = BaseOptions.builder()
          .setModelAssetPath("hand_landmarker.task")
          .setDelegate(Delegate.GPU)
          .build()
        val opts = HandLandmarker.HandLandmarkerOptions.builder()
          .setBaseOptions(base)
          .setRunningMode(RunningMode.IMAGE)
          .setNumHands(2)
          .setMinHandDetectionConfidence(0.45f)
          .setMinHandPresenceConfidence(0.45f)
          .setMinTrackingConfidence(0.45f)
          .build()
        handUsingGpu = true
        Log.i(TAG, "HandLandmarker initialized with GPU delegate")
        return HandLandmarker.createFromOptions(appContext, opts)
      } catch (t: Throwable) {
        Log.w(TAG, "HandLandmarker GPU delegate unavailable, falling back to CPU", t)
      }
    }

    val base = BaseOptions.builder()
      .setModelAssetPath("hand_landmarker.task")
      .setDelegate(Delegate.CPU)
      .build()
    val opts = HandLandmarker.HandLandmarkerOptions.builder()
      .setBaseOptions(base)
      .setRunningMode(RunningMode.IMAGE)
      .setNumHands(2)
      .setMinHandDetectionConfidence(0.45f)
      .setMinHandPresenceConfidence(0.45f)
      .setMinTrackingConfidence(0.45f)
      .build()
    handUsingGpu = false
    Log.i(TAG, "HandLandmarker initialized with CPU delegate")
    return HandLandmarker.createFromOptions(appContext, opts)
  }

  private fun createFaceLandmarker(preferGpu: Boolean): FaceLandmarker {
    if (preferGpu) {
      try {
        val base = BaseOptions.builder()
          .setModelAssetPath("face_landmarker.task")
          .setDelegate(Delegate.GPU)
          .build()
        val opts = FaceLandmarker.FaceLandmarkerOptions.builder()
          .setBaseOptions(base)
          .setRunningMode(RunningMode.IMAGE)
          .setNumFaces(1)
          .setMinFaceDetectionConfidence(0.45f)
          .setMinFacePresenceConfidence(0.45f)
          .setMinTrackingConfidence(0.45f)
          .build()
        faceUsingGpu = true
        Log.i(TAG, "FaceLandmarker initialized with GPU delegate")
        return FaceLandmarker.createFromOptions(appContext, opts)
      } catch (t: Throwable) {
        Log.w(TAG, "FaceLandmarker GPU delegate unavailable, falling back to CPU", t)
      }
    }

    val base = BaseOptions.builder()
      .setModelAssetPath("face_landmarker.task")
      .setDelegate(Delegate.CPU)
      .build()
    val opts = FaceLandmarker.FaceLandmarkerOptions.builder()
      .setBaseOptions(base)
      .setRunningMode(RunningMode.IMAGE)
      .setNumFaces(1)
      .setMinFaceDetectionConfidence(0.45f)
      .setMinFacePresenceConfidence(0.45f)
      .setMinTrackingConfidence(0.45f)
      .build()
    faceUsingGpu = false
    Log.i(TAG, "FaceLandmarker initialized with CPU delegate")
    return FaceLandmarker.createFromOptions(appContext, opts)
  }

  override fun callback(frame: Frame, params: Map<String, Any>?): Any? {
    val startNs = System.nanoTime()
    val mediaImage = frame.image
    // Invert Frame.getOrientation() back to exact CameraX imageInfo.rotationDegrees (CW to upright)
    val rotationDegrees = when (frame.orientation) {
      Orientation.PORTRAIT -> 0
      Orientation.LANDSCAPE_RIGHT -> 90
      Orientation.PORTRAIT_UPSIDE_DOWN -> 180
      Orientation.LANDSCAPE_LEFT -> 270
    }
    val isMirrored = frame.isMirrored

    val upright = imageToUprightBitmapAndLuma(mediaImage, rotationDegrees) ?: return null
    val mpImage = BitmapImageBuilder(upright.bitmap).build()

    val handResult = try {
      handLandmarker.detect(mpImage, uprightZeroOptions)
    } catch (t: Throwable) {
      if (handUsingGpu) {
        Log.w(TAG, "HandLandmarker GPU inference failed at runtime; recreating on CPU", t)
        handLandmarker.close()
        handLandmarker = createHandLandmarker(preferGpu = false)
        handLandmarker.detect(mpImage, uprightZeroOptions)
      } else {
        throw t
      }
    }

    val runFaceThisFrame = (frameCounter and 1L) == 0L
    frameCounter += 1L

    if (runFaceThisFrame) {
      val faceResult = try {
        faceLandmarker.detect(mpImage, uprightZeroOptions)
      } catch (t: Throwable) {
        if (faceUsingGpu) {
          Log.w(TAG, "FaceLandmarker GPU inference failed at runtime; recreating on CPU", t)
          faceLandmarker.close()
          faceLandmarker = createFaceLandmarker(preferGpu = false)
          faceLandmarker.detect(mpImage, uprightZeroOptions)
        } else {
          throw t
        }
      }

      val faceList = faceResult.faceLandmarks()
      if (faceList.isNotEmpty() && faceList[0].size >= 468) {
        val landmarks = faceList[0]
        cachedHasFace = true
        for (i in USED_FACE_INDICES.indices) {
          val lm = landmarks[USED_FACE_INDICES[i]]
          cachedFaceX[i] = if (isMirrored) 1.0f - lm.x() else lm.x()
          cachedFaceY[i] = lm.y()
        }
      } else {
        cachedHasFace = false
      }
    }

    val shared = params?.get("buffer") as? SharedArray
    val floatBuffer = shared?.byteBuffer
      ?.order(ByteOrder.nativeOrder())
      ?.asFloatBuffer()

    if (floatBuffer != null && floatBuffer.capacity() >= FLOATS_PER_FRAME) {
      for (i in 0 until FLOATS_PER_FRAME) {
        floatBuffer.put(i, Float.NaN)
      }
    }

    if (cachedHasFace && floatBuffer != null && floatBuffer.capacity() >= FLOATS_PER_FRAME) {
      for (i in USED_FACE_INDICES.indices) {
        val base = USED_FACE_INDICES[i] * COORDS_PER_LANDMARK
        floatBuffer.put(base, cachedFaceX[i])
        floatBuffer.put(base + 1, cachedFaceY[i])
        // Leave z (base + 2) as Float.NaN — unused by winner.tflite
      }
    }

    var hasLeftHand = false
    var hasRightHand = false
    val leftHandPoints = ArrayList<Double>(HAND_LANDMARKS * 2)
    val rightHandPoints = ArrayList<Double>(HAND_LANDMARKS * 2)

    val hands = handResult.landmarks()
    val handednesses = handResult.handednesses()
    for (h in hands.indices) {
      val handLandmarks = hands[h]
      if (handLandmarks.size < HAND_LANDMARKS) continue

      val rawCategory = handednesses.getOrNull(h)?.firstOrNull()?.categoryName() ?: "Right"
      // HandLandmarker assumes camera perspective unless sensor buffer itself is mirrored
      val isLeft = if (isMirrored) rawCategory == "Right" else rawCategory == "Left"
      val startOffset = if (isLeft) LEFT_HAND_START else RIGHT_HAND_START

      if (isLeft) {
        hasLeftHand = true
        leftHandPoints.clear()
      } else {
        hasRightHand = true
        rightHandPoints.clear()
      }

      for (k in 0 until HAND_LANDMARKS) {
        val lm = handLandmarks[k]
        val x = if (isMirrored) 1.0f - lm.x() else lm.x()
        val y = lm.y()
        val z = lm.z()

        if (floatBuffer != null && floatBuffer.capacity() >= FLOATS_PER_FRAME) {
          val base = (startOffset + k) * COORDS_PER_LANDMARK
          floatBuffer.put(base, x)
          floatBuffer.put(base + 1, y)
          floatBuffer.put(base + 2, z)
        }

        if (isLeft) {
          leftHandPoints.add(x.toDouble())
          leftHandPoints.add(y.toDouble())
        } else {
          rightHandPoints.add(x.toDouble())
          rightHandPoints.add(y.toDouble())
        }
      }
    }

    if (frameCounter % 60L == 1L) {
      val elapsedMs = (System.nanoTime() - startNs) / 1_000_000.0
      Log.d(
        TAG,
        "src=${mediaImage.width}x${mediaImage.height} rot=$rotationDegrees upright=${upright.width}x${upright.height} " +
          "mirrored=$isMirrored gpu(hand=$handUsingGpu,face=$faceUsingGpu) ms=${"%.1f".format(elapsedMs)}"
      )
    }

    return hashMapOf<String, Any>(
      "hasLeftHand" to hasLeftHand,
      "hasRightHand" to hasRightHand,
      "hasFace" to cachedHasFace,
      "luma" to upright.luma,
      "rotationDegrees" to rotationDegrees,
      "isMirrored" to isMirrored,
      "frameWidth" to upright.width,
      "frameHeight" to upright.height,
      "leftHandPoints" to leftHandPoints,
      "rightHandPoints" to rightHandPoints
    )
  }

  private fun imageToUprightBitmapAndLuma(
    image: Image,
    rotationDegrees: Int
  ): UprightBitmapResult? {
    if (image.format != ImageFormat.YUV_420_888 || image.planes.size < 3) {
      return null
    }
    val srcW = image.width
    val srcH = image.height
    val step = max(1, min(srcW, srcH) / TARGET_SHORT_EDGE)
    val sampledW = max(1, srcW / step)
    val sampledH = max(1, srcH / step)

    val swapDims = rotationDegrees == 90 || rotationDegrees == 270
    val dstW = if (swapDims) sampledH else sampledW
    val dstH = if (swapDims) sampledW else sampledH
    val pixelCount = dstW * dstH

    if (reusablePixels.size != pixelCount) {
      reusablePixels = IntArray(pixelCount)
    }
    var bmp = reusableBitmap
    if (bmp == null || bmp.width != dstW || bmp.height != dstH) {
      bmp = Bitmap.createBitmap(dstW, dstH, Bitmap.Config.ARGB_8888)
      reusableBitmap = bmp
    }

    val yPlane = image.planes[0]
    val uPlane = image.planes[1]
    val vPlane = image.planes[2]

    val yBuf = yPlane.buffer
    val uBuf = uPlane.buffer
    val vBuf = vPlane.buffer

    val yRowStride = yPlane.rowStride
    val yPixelStride = yPlane.pixelStride
    val uRowStride = uPlane.rowStride
    val uPixelStride = uPlane.pixelStride
    val vRowStride = vPlane.rowStride
    val vPixelStride = vPlane.pixelStride

    var lumaSum = 0L

    for (syIdx in 0 until sampledH) {
      val sy = syIdx * step
      val yRowOffset = sy * yRowStride
      val uvRow = sy shr 1
      val uRowOffset = uvRow * uRowStride
      val vRowOffset = uvRow * vRowStride

      for (sxIdx in 0 until sampledW) {
        val sx = sxIdx * step
        val yVal = yBuf.get(yRowOffset + sx * yPixelStride).toInt() and 0xFF
        lumaSum += yVal

        val uvCol = sx shr 1
        val uVal = (uBuf.get(uRowOffset + uvCol * uPixelStride).toInt() and 0xFF) - 128
        val vVal = (vBuf.get(vRowOffset + uvCol * vPixelStride).toInt() and 0xFF) - 128

        val r = (yVal + ((1404 * vVal) shr 10)).coerceIn(0, 255)
        val g = (yVal - ((346 * uVal + 715 * vVal) shr 10)).coerceIn(0, 255)
        val b = (yVal + ((1774 * uVal) shr 10)).coerceIn(0, 255)

        val dx: Int
        val dy: Int
        when (rotationDegrees) {
          90 -> {
            dx = sampledH - 1 - syIdx
            dy = sxIdx
          }
          180 -> {
            dx = sampledW - 1 - sxIdx
            dy = sampledH - 1 - syIdx
          }
          270 -> {
            dx = syIdx
            dy = sampledW - 1 - sxIdx
          }
          else -> {
            dx = sxIdx
            dy = syIdx
          }
        }

        reusablePixels[dy * dstW + dx] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
      }
    }

    bmp.setPixels(reusablePixels, 0, dstW, 0, 0, dstW, dstH)
    val meanLuma = lumaSum.toDouble() / pixelCount.toDouble()
    return UprightBitmapResult(bmp, dstW, dstH, meanLuma)
  }
}
