package com.anonymous.SignBridgeApp.ml

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.mrousavy.camera.frameprocessors.FrameProcessorPluginRegistry

class HolisticLandmarkPluginPackage : ReactPackage {
  companion object {
    @Volatile
    private var registered = false

    fun ensureRegistered() {
      if (registered) return
      synchronized(this) {
        if (!registered) {
          FrameProcessorPluginRegistry.addFrameProcessorPlugin("holisticLandmarks") { proxy, options ->
            HolisticLandmarkPlugin(proxy, options)
          }
          registered = true
        }
      }
    }
  }

  init {
    ensureRegistered()
  }

  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = emptyList()

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

