"""Drive the dashboard with real touches and retain screenshots and UI trees."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path


PACKAGE = "com.hozonativedemo"
CHART = "Revenue by month, online and in store"
OUTPUT = Path("dashboard-android")


def adb(*args):
    return subprocess.check_output(["adb", *map(str, args)], timeout=45)


def bounds(node):
    return tuple(map(int, re.findall(r"\d+", node.get("bounds", ""))))


def find(tree, *labels):
    for node in tree.iter("node"):
        if node.get("package") == PACKAGE and any(
            node.get(key) in labels for key in ("text", "content-desc")
        ):
            if len(bounds(node)) == 4:
                return node
    return None


def snapshot(name, predicate, timeout=45):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            adb("shell", "rm", "-f", "/sdcard/hozo-dashboard.xml")
            result = adb("shell", "uiautomator", "dump", "/sdcard/hozo-dashboard.xml")
            print(result.decode(errors="replace").strip(), flush=True)
            data = adb("exec-out", "cat", "/sdcard/hozo-dashboard.xml")
            (OUTPUT / f"{name}.xml").write_bytes(data)
            tree = ET.fromstring(data)
        except (subprocess.SubprocessError, ET.ParseError):
            time.sleep(0.5)
            continue
        if predicate(tree):
            (OUTPUT / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))
            print(f"PASS: {name}", flush=True)
            return tree
    (OUTPUT / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))
    raise AssertionError(f"{name} not observed; inspect retained hierarchy and screenshot")


def tap(node):
    x1, y1, x2, y2 = bounds(node)
    adb("shell", "input", "tap", (x1 + x2) // 2, (y1 + y2) // 2)


def chart_range(tree, months, first_month):
    radio = find(tree, f"{months} months")
    if radio is None or radio.get("checked") != "true" or find(tree, CHART) is None:
        return False
    # The control's checked state alone does not prove the chart got new data.
    return any(
        node.get("package") == PACKAGE
        and node.get("text", "").startswith(f"{months} categories, {first_month} to Dec.")
        for node in tree.iter("node")
    )


def swipe(x, y, dest_x, dest_y):
    adb("shell", "input", "swipe", x, y, dest_x, dest_y, 450)


def exercise_sign_in():
    def password(tree):
        return next((n for n in tree.iter("node") if n.get("package") == PACKAGE
                     and n.get("password") == "true"), None)

    def submit(tree):
        return next((n for n in tree.iter("node") if n.get("package") == PACKAGE
                     and n.get("clickable") == "true"
                     and "Sign in" in (n.get("text"), n.get("content-desc"))), None)

    # A launcher ANR already open at boot survives hide_error_dialogs
    # (run 51928177869). Never dismiss an error from the app under test.
    dismissed = False

    def ready(tree):
        nonlocal dismissed
        title = tree.find(".//node[@package='android'][@resource-id='android:id/alertTitle']")
        if not dismissed and title is not None and title.get("text") == "Pixel Launcher isn't responding":
            close = tree.find(".//node[@package='android'][@resource-id='android:id/aerr_close']")
            if close is not None:
                dismissed = True
                print("Closing Pixel Launcher ANR before sign-in", flush=True)
                tap(close)
                return False
        return password(tree) is not None and submit(tree) is not None

    adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
    initial = snapshot("sign-in", ready)
    tap(password(initial))
    # The IME can be reported as shown after the tree was read but before
    # React Native has moved the button. The old coordinates type a key.
    previous = None

    def settled(tree):
        nonlocal previous
        field, button = password(tree), submit(tree)
        if (field is None or field.get("focused") != "true" or button is None
                or b"mInputShown=true" not in adb("shell", "dumpsys", "input_method")):
            previous = None
            return False
        current = bounds(button)
        stable = current == previous and current[3] < bounds(submit(initial))[3]
        previous = current
        return stable

    typing = snapshot("sign-in-keyboard", settled)
    tap(submit(typing))
    errors = snapshot(
        "sign-in-errors",
        lambda tree: all(find(tree, label) is not None for label in (
            "Enter a valid email address.", "Enter your password.", "Open settings"
        )),
    )
    tap(find(errors, "Open settings"))


def exercise_settings():
    def preferences(tree, email, weekly):
        return all(
            (node := find(tree, label)) is not None and node.get("checked") == checked
            for label, checked in (("Email notifications", email), ("Weekly summary", weekly))
        ) and find(tree, "Save changes") is not None

    start = snapshot("settings", lambda tree: preferences(tree, "true", "false"))
    tap(find(start, "Email notifications"))
    tap(find(start, "Weekly summary"))
    edited = snapshot("settings-edited", lambda tree: preferences(tree, "false", "true"))
    tap(find(edited, "Save changes"))
    failed = snapshot(
        "settings-failed",
        lambda tree: preferences(tree, "false", "true")
        and find(tree, "Could not save changes. Try again.") is not None,
    )
    tap(find(failed, "Save changes"))


def exercise_search():
    def filtered(tree):
        return (find(tree, "1 result") is not None and find(tree, "Library") is not None
                and find(tree, "Garden") is None
                and b"mInputShown=true" in adb("shell", "dumpsys", "input_method"))

    start = snapshot("search", lambda tree: find(tree, "Search items") is not None)
    tap(find(start, "Search items"))
    snapshot("search-focused", lambda tree: b"mInputShown=true" in adb("shell", "dumpsys", "input_method"))
    adb("shell", "input", "text", "lib")
    snapshot("search-filtered", filtered)
    adb("shell", "input", "text", "x")
    empty = snapshot(
        "search-empty",
        lambda tree: find(tree, "0 results. Try another search.") is not None
        and find(tree, "Clear Search items") is not None and find(tree, "Library") is None,
    )
    tap(find(empty, "Clear Search items"))
    snapshot("search-cleared", lambda tree: find(tree, "Garden") is not None and find(tree, "Library") is not None)
    adb("shell", "input", "text", "lib")
    tap(find(snapshot("search-restored", filtered), "Library"))


def main():
    OUTPUT.mkdir(exist_ok=True)
    adb("install", "-r", "examples/native-demo/android/app/build/outputs/apk/release/app-release.apk")
    # Another app's "isn't responding" dialog would be the window in front, and
    # so the tree that `snapshot` reads. android-smoke.sh has the whole reason.
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    print(adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity").decode(), flush=True)
    exercise_sign_in()
    exercise_settings()
    exercise_search()
    start = snapshot(
        "figures",
        lambda tree: all(
            find(tree, name) is not None
            for name in ("Sales overview", "Revenue", "Online share", "Orders this week")
        ) and chart_range(tree, 6, "Jul"),
    )
    _, _, width, height = bounds(next(start.iter("node")))
    # Start on the plot: releasing its transient value must not erase its name.
    left, top, right, bottom = bounds(find(start, CHART))
    x = (left + right) // 2
    y = top + (bottom - top) // 4
    swipe(x, y, x, height * 2 // 5)
    six = snapshot("six-months", lambda tree: chart_range(tree, 6, "Jul"))
    tap(find(six, "3 months"))
    three = snapshot("three-months", lambda tree: chart_range(tree, 3, "Oct"))
    tap(find(three, "6 months"))
    snapshot("restored-six-months", lambda tree: chart_range(tree, 6, "Jul"))

    # Start in the gutter, not inside the interactive plot.
    swipe(width // 30, height * 4 // 5, width // 30, height // 3)
    table = snapshot("orders-before-swipe", lambda tree: find(tree, "Order") is not None)
    x1, y1, _, y2 = bounds(find(table, "Order"))
    y = (y1 + y2) // 2
    swipe(width * 4 // 5, y, width // 5, y)
    snapshot(
        "orders-after-swipe",
        lambda tree: find(tree, "Status") is not None
        and (find(tree, "Order") is None or bounds(find(tree, "Order"))[0] < x1),
    )

    # A vertical swipe starting on the nested scroller must scroll the page.
    swipe(width // 2, y, width // 2, min(height * 9 // 10, y + height // 4))
    snapshot(
        "orders-after-vertical-swipe",
        lambda tree: find(tree, "Status") is None or bounds(find(tree, "Status"))[1] > y1,
    )
    for _ in range(3):
        swipe(width // 30, height // 4, width // 30, height * 4 // 5)
    snapshot("back-to-figures", lambda tree: find(tree, "Sales overview") is not None)


if __name__ == "__main__":
    try:
        main()
    finally:
        # UI dumps can generate enough log traffic to push the launch crash
        # out of the last lines of the main buffer.
        (OUTPUT / "crash.txt").write_bytes(adb("logcat", "-d", "-b", "crash"))
        (OUTPUT / "logcat.txt").write_bytes(adb("logcat", "-d", "-t", 2000))
