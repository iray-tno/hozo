package cover;

import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import android.os.SystemClock;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.maplibre.android.MapLibre;
import org.maplibre.android.maps.MapLibreMapOptions;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;

/**
 * Makes a new plain MapView `n` times and prints, for each, how many frames it drew after its style
 * loaded and whether its screen still shows the foreground.
 *
 * early: the style is set as soon as the map is ready. late: one second after that.
 * flash=1: also reads the screen as fast as it can while the map loads, and prints the colours seen.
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
        print("ROW " + mount(activity, i, i % 2 == 1, i / 2 % 2 == 1));
      } catch (Exception e) {
        print("ROW " + i + " error " + e);
      }
    }
    finish(0, new Bundle());
  }

  private String mount(CoverActivity activity, int i, boolean late, boolean texture) throws Exception {
    CountDownLatch loaded = new CountDownLatch(1);
    MapView[] view = new MapView[1];
    int[] frames = new int[1];
    int[] uncoveredAt = new int[1];
    int[] idles = new int[1];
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
          if (uncoveredAt[0] == 0 && map.getForeground() == null) uncoveredAt[0] = frames[0];
        });
        map.addOnDidFinishLoadingMapListener(loaded::countDown);
        map.addOnDidBecomeIdleListener(() -> idles[0]++);
        map.postDelayed(() -> m.setStyle(new Style.Builder().fromJson(STYLE)), late ? 1000 : 0);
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
    if (now != GREEN) {
      SystemClock.sleep(5000);
      later = pixel();
    }
    boolean[] foreground = new boolean[1];
    runOnMainSync(() -> {
      foreground[0] = view[0].getForeground() != null;
      view[0].onPause();
      view[0].onStop();
      view[0].onDestroy();
      activity.setContentView(new android.view.View(activity));
    });
    return i + " " + (texture ? "texture" : "surface") + " " + (late ? "late" : "early") + " loaded=" + didLoad
      + " frames=" + frames[0] + " uncoveredAt=" + uncoveredAt[0] + " idles=" + idles[0]
      + " foreground=" + foreground[0] + " colour=" + name(now) + " later=" + name(later)
      + (flash ? " seen=" + String.join(">", seen) : "");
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

  private static String name(int c) {
    if (c == GREEN) return "map";
    if (c == 0xFFF0E9E1) return "cover";
    if (c == 0) return "noshot";
    return Color.red(c) + "," + Color.green(c) + "," + Color.blue(c);
  }

  private void print(String line) {
    Bundle b = new Bundle();
    b.putString(REPORT_KEY_STREAMRESULT, line + "\n");
    sendStatus(0, b);
  }
}
