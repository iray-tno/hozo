package com.hozonativedemo

import android.os.Bundle
import android.util.Log
import android.view.KeyEvent
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  private var handledDown = false

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.keyCode != KeyEvent.KEYCODE_DPAD_DOWN ||
        intent?.getBooleanExtra("hozoSortableKeys", false) != true) {
      return super.dispatchKeyEvent(event)
    }
    if (event.action == KeyEvent.ACTION_UP && handledDown) {
      handledDown = false
      return true
    }
    if (event.action == KeyEvent.ACTION_DOWN) {
      val handle = currentFocus ?: return super.dispatchKeyEvent(event)
      val row = Regex("Move Row ([0-9]+)").matchEntire(handle.contentDescription?.toString().orEmpty())
      Log.i("HozoKey", "down alt=${event.isAltPressed} row=${row?.groupValues?.get(1)}")
      // Only the comparison arm intercepts Alt+Down. The fixed English
      // fixture lets us exercise the real handle without shipping a bridge
      // or depending on RN's private action IDs. Not a library lookup rule.
      if (row != null && event.hasModifiers(KeyEvent.META_ALT_ON) &&
          intent?.getBooleanExtra("hozoRouteMove", false) == true) {
        val action = handle.createAccessibilityNodeInfo().actionList
            .firstOrNull { it.label?.toString() == "Move down" }
        if (action != null && handle.performAccessibilityAction(action.id, null)) {
          handledDown = true
          return true
        }
      }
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
