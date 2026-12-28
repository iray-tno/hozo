package com.hozo.nativemodule

import android.view.KeyEvent
import android.view.View
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.UIManagerHelper
import java.lang.ref.WeakReference
import java.util.WeakHashMap

/** Synchronously consume only the chord the focused Hozo host owns. */
@ReactModule(name = HozoArrowsModule.NAME)
class HozoArrowsModule(context: ReactApplicationContext) : NativeHozoArrowsSpec(context) {
    override fun getName() = NAME

    private val owners = WeakHashMap<View, Double>()
    private val hosts = mutableMapOf<Double, WeakReference<View>>()

    override fun bind(tag: Double, token: Double, alt: Boolean) {
        UiThreadUtil.runOnUiThread {
            val view = try {
                UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag.toInt())
                    ?.resolveView(tag.toInt())
            } catch (_: Exception) {
                null // The owner may already have unmounted.
            } ?: return@runOnUiThread
            owners[view] = token
            hosts[token] = WeakReference(view)
            val modifiers = if (alt) KeyEvent.META_ALT_ON else 0
            view.setOnKeyListener { target, code, event ->
                if (!target.isFocused || !target.isEnabled || !event.hasModifiers(modifiers) ||
                    (code != KeyEvent.KEYCODE_DPAD_UP && code != KeyEvent.KEYCODE_DPAD_DOWN)) {
                    return@setOnKeyListener false
                }
                if (event.action == KeyEvent.ACTION_DOWN) {
                    emitOnArrow(Arguments.createMap().apply {
                        putDouble("token", token)
                        putBoolean("up", code == KeyEvent.KEYCODE_DPAD_UP)
                    })
                }
                true
            }
        }
    }

    // Fabric may detach and reinsert the keyed row during a reorder. An
    // accessibility event does not restore the keyboard's input target.
    override fun restoreInputFocus(token: Double) {
        UiThreadUtil.runOnUiThread {
            val view = hosts[token]?.get() ?: return@runOnUiThread
            if (owners[view] == token && view.isAttachedToWindow && view.hasWindowFocus() &&
                view.isEnabled && view.isShown && !view.isFocused) {
                view.requestFocus()
            }
        }
    }

    override fun unbind(token: Double) {
        UiThreadUtil.runOnUiThread {
            val view = hosts.remove(token)?.get() ?: return@runOnUiThread
            if (owners[view] != token) return@runOnUiThread
            owners.remove(view)
            view.setOnKeyListener(null)
        }
    }

    override fun invalidate() {
        UiThreadUtil.runOnUiThread {
            owners.keys.forEach { it.setOnKeyListener(null) }
            owners.clear()
            hosts.clear()
        }
        super.invalidate()
    }

    companion object { const val NAME = "HozoArrows" }
}
