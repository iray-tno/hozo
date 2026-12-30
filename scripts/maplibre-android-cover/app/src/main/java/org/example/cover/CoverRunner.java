package org.example.cover;

import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.view.PixelCopy;
import android.view.SurfaceView;
import android.view.TextureView;
import android.view.View;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.maplibre.android.MapLibre;
import org.maplibre.android.maps.MapLibreMapOptions;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;
import org.maplibre.android.style.layers.TransitionOptions;

/**
 * Makes a new plain MapView `n` times and prints, for each, how many frames it drew after its style
 * loaded and whether its screen still shows the foreground.
 *
 * default: a style with one background layer. nofade: the same with label fading off, because the map keeps
 * drawing while labels may fade, even when it has none.
 * early: the style is set as soon as the map is ready. late: one second after that.
 * flash=1: also reads the screen as fast as it can while the map loads, and prints the colours seen, and
 * what the map's surface holds under the foreground when each of the first frames is reported finished.
 */
public class CoverRunner extends Instrumentation {
  private static final String STYLE = "{\"version\":8,\"sources\":{},\"layers\":[{\"id\":\"bg\","
    + "\"type\":\"background\",\"paint\":{\"background-color\":\"#00ff00\"}}]}";
  private static final int GREEN = 0xFF00FF00;

  private int n;
  private boolean flash;

  @Override
  public void onCreate(Bundle args) {
    super.onCreate(args);
    n = Integer.parseInt(args.getString("n", "20"));
    flash = "1".equals(args.getString("flash"));
    start();
  }

  @Override
  public void onStart() {
    super.onStart();
    runOnMainSync(() -> MapLibre.getInstance(getTargetContext()));
    Intent intent = new Intent(getTargetContext(), CoverActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    CoverActivity activity = (CoverActivity) startActivitySync(intent);
    for (int i = 0; i < n; i++) {
      try {
        print("ROW " + mount(activity, i, i % 2 == 1, i / 2 % 2 == 1, i / 4 % 2 == 1));
      } catch (Exception e) {
        print("ROW " + i + " error " + e);
      }
    }
    finish(0, new Bundle());
  }

  private String mount(CoverActivity activity, int i, boolean late, boolean texture, boolean still) throws Exception {
    CountDownLatch loaded = new CountDownLatch(1);
    MapView[] view = new MapView[1];
    int[] frames = new int[1];
    int[] uncoveredAt = new int[1];
    int[] idles = new int[1];
    List<String> surface = new ArrayList<>();
    runOnMainSync(() -> {
      MapView map = new MapView(activity,
        MapLibreMapOptions.createFromAttributes(activity).textureMode(texture));
      view[0] = map;
      map.onCreate(null);
      map.onStart();
      map.onResume();
      map.getMapAsync(m -> {
        // Counts as InitialRenderCallback does. It was added first, so it has already seen this frame.
        map.addOnDidFinishRenderingFrameListener((fully, stats) -> {
          if (m.getStyle() == null || !m.getStyle().isFullyLoaded()) return;
          frames[0]++;
          if (flash && frames[0] <= 4) surface.add(frames[0] + ":" + name(surfacePixel(map.getRenderView())));
          if (uncoveredAt[0] == 0 && map.getForeground() == null) uncoveredAt[0] = frames[0];
        });
        map.addOnDidFinishLoadingMapListener(loaded::countDown);
        map.addOnDidBecomeIdleListener(() -> idles[0]++);
        map.postDelayed(() -> {
          Style.Builder style = new Style.Builder().fromJson(STYLE);
          if (still) style.withTransition(new TransitionOptions(0, 0, false));
          m.setStyle(style);
        }, late ? 1000 : 0);
      });
      activity.setContentView(map);
    });
    List<String> seen = new ArrayList<>();
    if (flash) {
      long until = SystemClock.uptimeMillis() + (late ? 3000 : 2000);
      while (SystemClock.uptimeMillis() < until) {
        String c = name(pixel());
        if (seen.isEmpty() || !seen.get(seen.size() - 1).equals(c)) seen.add(c);
      }
    }
    boolean didLoad = loaded.await(20, TimeUnit.SECONDS);
    SystemClock.sleep(flash ? 0 : 2000);
    int now = pixel();
    int later = now;
    if (!near(now, GREEN)) {
      SystemClock.sleep(5000);
      later = pixel();
    }
    boolean[] foreground = new boolean[1];
    runOnMainSync(() -> {
      foreground[0] = view[0].getForeground() != null;
      view[0].onPause();
      view[0].onStop();
      view[0].onDestroy();
      activity.setContentView(new View(activity));
    });
    return i + " " + (texture ? "texture" : "surface") + " " + (late ? "late" : "early")
      + " " + (still ? "nofade" : "default") + " loaded=" + didLoad
      + " frames=" + frames[0] + " uncoveredAt=" + uncoveredAt[0] + " idles=" + idles[0]
      + " foreground=" + foreground[0] + " colour=" + name(now) + " later=" + name(later)
      + (flash ? " seen=" + String.join(">", seen) + " surface=" + String.join(",", surface) : "");
  }

  private int pixel() {
    Bitmap shot = getUiAutomation().takeScreenshot();
    if (shot == null) return 0;
    Bitmap soft = shot.copy(Bitmap.Config.ARGB_8888, false);
    int c = soft.getPixel(soft.getWidth() / 2, soft.getHeight() / 2);
    shot.recycle();
    soft.recycle();
    return c;
  }

  /** What the map's own surface holds now, whatever covers it. */
  private static int surfacePixel(View view) {
    if (view instanceof TextureView) {
      Bitmap b = ((TextureView) view).getBitmap(8, 8);
      return b == null ? 0 : b.getPixel(4, 4);
    }
    Bitmap b = Bitmap.createBitmap(8, 8, Bitmap.Config.ARGB_8888);
    HandlerThread thread = new HandlerThread("copy");
    thread.start();
    CountDownLatch done = new CountDownLatch(1);
    int[] result = {-1};
    try {
      PixelCopy.request((SurfaceView) view, b, r -> {
        result[0] = r;
        done.countDown();
      }, new Handler(thread.getLooper()));
      done.await(5, TimeUnit.SECONDS);
    } catch (Exception e) {
      return 0;
    } finally {
      thread.quit();
    }
    return result[0] == PixelCopy.SUCCESS ? b.getPixel(4, 4) : 0;
  }

  /** The same colour, or up to a tenth darker, as when the device dims the screen. */
  private static boolean near(int c, int target) {
    for (float dim = 1f; dim > 0.9f; dim -= 0.005f) {
      if (Math.abs(Color.red(c) - Color.red(target) * dim) <= 1.5f
        && Math.abs(Color.green(c) - Color.green(target) * dim) <= 1.5f
        && Math.abs(Color.blue(c) - Color.blue(target) * dim) <= 1.5f) return true;
    }
    return false;
  }

  private static String name(int c) {
    if (c == 0) return "noshot";
    if (near(c, GREEN)) return "map";
    if (near(c, 0xFFF0E9E1)) return "cover";
    return Color.red(c) + "," + Color.green(c) + "," + Color.blue(c);
  }

  private void print(String line) {
    Bundle b = new Bundle();
    b.putString(REPORT_KEY_STREAMRESULT, line + "\n");
    sendStatus(0, b);
  }
}
