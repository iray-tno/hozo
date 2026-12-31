package dev.hozo.speechlog;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.util.Log;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

/**
 * Drives one semantic action after the real TalkBack traversal has completed,
 * and any other a harness asks for by broadcast:
 *
 * <pre>
 * am broadcast -a dev.hozo.speechlog.DRIVE -p dev.hozo.speechlog --es focus 'Move Alpha'
 *                                                                --es act 'Move down'
 *                                                                --es report focus
 * </pre>
 *
 * {@code act} performs the named action of the node that has the focus, which is what choosing it
 * from TalkBack's menu does.
 */
public final class AccessibilityActionService extends AccessibilityService {
    private static final String TAG = "HozoA11yDriver";
    private static final String TARGET_LABEL = "January revenue";

    private static final String DRIVE = "dev.hozo.speechlog.DRIVE";

    private boolean activated;

    private final BroadcastReceiver driver =
            new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    drive(intent);
                }
            };

    @Override
    protected void onServiceConnected() {
        IntentFilter filter = new IntentFilter(DRIVE);
        // Exported so that adb can send to it. This APK is for emulators only.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(driver, filter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(driver, filter);
        }
        Log.i(TAG, "ready");
    }

    @Override
    public boolean onUnbind(Intent intent) {
        unregisterReceiver(driver);
        return super.onUnbind(intent);
    }

    private void drive(Intent intent) {
        String label = intent.getStringExtra("focus");
        if (label != null) {
            AccessibilityNodeInfo node = find(getRootInActiveWindow(), label);
            boolean moved =
                    node != null
                            && node.performAction(
                                    AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS);
            Log.i(TAG, "focus " + label + " returned " + moved);
            return;
        }
        AccessibilityNodeInfo focused = findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY);
        // Only click the requested entry in the Maps fixture, never a new focus
        // target (for example a system dialog that appeared between broadcasts).
        String entry = intent.getStringExtra("mapEntry");
        if (entry != null) {
            boolean clicked =
                    focused != null
                            && "dev.hozo.mapsnativeprobe".equals(focused.getPackageName())
                            && entry.equals(focused.getContentDescription())
                            && focused.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            Log.i(TAG, "mapEntry " + entry + " returned " + clicked);
            return;
        }
        String name = intent.getStringExtra("act");
        if (name != null) {
            Integer id = null;
            if (focused != null) {
                for (AccessibilityNodeInfo.AccessibilityAction action : focused.getActionList()) {
                    if (action.getLabel() != null && name.contentEquals(action.getLabel())) {
                        id = action.getId();
                    }
                }
            }
            boolean accepted = id != null && focused.performAction(id);
            Log.i(TAG, "act " + name + " returned " + accepted);
            return;
        }
        report(focused);
    }

    private static void report(AccessibilityNodeInfo node) {
        if (node == null) {
            Log.i(TAG, "focused nothing");
            return;
        }
        // Only the named ones: the rest, such as click and scroll, are
        // Android's own.
        StringBuilder actions = new StringBuilder();
        for (AccessibilityNodeInfo.AccessibilityAction action : node.getActionList()) {
            if (action.getLabel() == null) continue;
            if (actions.length() > 0) actions.append('|');
            actions.append(action.getLabel());
        }
        CharSequence label =
                node.getContentDescription() != null
                        ? node.getContentDescription()
                        : node.getText();
        Log.i(
                TAG,
                "focused label=\""
                        + label
                        + "\" enabled="
                        + node.isEnabled()
                        + " actions=["
                        + actions
                        + "]");
    }

    private static AccessibilityNodeInfo find(AccessibilityNodeInfo node, String label) {
        if (node == null) return null;
        CharSequence description = node.getContentDescription();
        if (description != null && label.contentEquals(description)) return node;
        for (int index = 0; index < node.getChildCount(); index++) {
            AccessibilityNodeInfo found = find(node.getChild(index), label);
            if (found != null) return found;
        }
        return null;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (activated || event.getEventType() != AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUSED)
            return;
        AccessibilityNodeInfo target = event.getSource();
        // A node read from its text (a chart's summary or table cell) has no
        // content description, and contentEquals(null) throws, killing the
        // service before TalkBack reaches the target.
        CharSequence description = target == null ? null : target.getContentDescription();
        if (description == null || !TARGET_LABEL.contentEquals(description)) return;
        Log.i(
                TAG,
                "target "
                        + TARGET_LABEL
                        + " clickable="
                        + target.isClickable()
                        + " actions="
                        + target.getActionList());
        boolean accepted = target.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        activated = accepted;
        Log.i(TAG, "activated " + TARGET_LABEL + " returned " + accepted);
    }

    @Override
    public void onInterrupt() {}

}
