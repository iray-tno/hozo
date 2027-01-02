package com.hozonativedemo

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.modules.network.CookieJarContainer
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl

/**
 * Ignores cookie jars attached by FrescoModule and NetworkingModule.
 *
 * This acceptance app loads a public remote image and never uses cookies or
 * WebView. Without this, Fresco's default ForwardingCookieHandler calls
 * android.webkit.CookieManager.getInstance() on an OkHttp thread, which starts
 * the emulator's Chromium WebView library and intermittently traps with
 * SIGTRAP during cold launch (#3301).
 */
private object NoOpCookieJarContainer : CookieJarContainer {
  override fun setCookieJar(cookieJar: CookieJar) = Unit

  override fun removeCookieJar() = Unit

  override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) = Unit

  override fun loadForRequest(url: HttpUrl): List<Cookie> = emptyList()
}

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    OkHttpClientProvider.setOkHttpClientFactory(
      OkHttpClientFactory {
        OkHttpClientProvider.createClientBuilder(applicationContext)
          .cookieJar(NoOpCookieJarContainer)
          .build()
      },
    )
    loadReactNative(this)
  }
}
