package com.hozonativedemo

import android.os.Bundle
import android.util.Log
import android.view.KeyEvent
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  // Only report the probe's down arrow and numeric row. Never consume it:
  // Android's own focus search may run even when JS sees the same event.
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (intent?.getBooleanExtra("hozoSortableKeys", false) == true &&
        event.action == KeyEvent.ACTION_DOWN && event.keyCode == KeyEvent.KEYCODE_DPAD_DOWN) {
      val row = Regex("Move Row ([0-9]+)").matchEntire(currentFocus?.contentDescription?.toString().orEmpty())
      Log.i("HozoKey", "down alt=${event.isAltPressed} row=${row?.groupValues?.get(1)}")
    }
    return super.dispatchKeyEvent(event)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Only the emulator layout probe passes this extra, on a cold launch.
    // I18nUtil reads this test switch without writing persistent RTL prefs
    // or changing the emulator locale or RN's default left/right swap.
    if (intent?.getBooleanExtra("hozoForceRtlForProbe", false) == true) {
      System.setProperty("FORCE_RTL_FOR_TESTING", "true")
    }
    super.onCreate(savedInstanceState)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "HozoNativeDemo"

  /**
   * Returns the instance of the [ReactActivityDelegate].
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}
