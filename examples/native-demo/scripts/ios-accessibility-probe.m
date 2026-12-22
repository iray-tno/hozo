// Loaded into the app on a simulator by `ios-sortable-actions.mjs`, to do
// what VoiceOver would and note what VoiceOver would be told (#2729).
//
// VoiceOver does not run in the Simulator, but everything between it and an
// app does: it reads a view's `accessibilityCustomActions`, performs one, and
// is told what to say and where to go through `UIAccessibilityPostNotification`.
// XCUITest reaches none of these. This library does the first two on the main
// thread and stands in for the third, so the app itself is the one that ships.
//
// Performs each action of HOZO_PROBE_ACTIONS (one per line) on the element
// labelled HOZO_PROBE_TARGET, and appends one line of JSON per step to
// HOZO_PROBE_OUT, a path on the Mac: the simulator shares its file system.

#import <UIKit/UIKit.h>

#include <objc/message.h>

static NSMutableArray<NSDictionary *> *posted;
/// Where a screen reader would be: on the view whose action it performed, until
/// a notification names another. Weak: a view that was thrown away is nowhere.
static __weak UIView *focused;

static NSString *TextOf(id argument)
{
  if ([argument isKindOfClass:[NSAttributedString class]]) {
    return [argument string];
  }
  return [argument isKindOfClass:[NSString class]] ? argument : nil;
}

static void RecordNotification(UIAccessibilityNotifications kind, id argument)
{
  @synchronized(posted) {
    if (kind == UIAccessibilityAnnouncementNotification) {
      [posted addObject:@{@"kind" : @"announcement", @"text" : TextOf(argument) ?: @""}];
    } else if ([argument isKindOfClass:[UIView class]]) {
      focused = argument;
      [posted addObject:@{@"kind" : @"focus", @"text" : [argument accessibilityLabel] ?: @""}];
    }
  }
  // Not replaced in here, so this is UIKit's own.
  UIAccessibilityPostNotification(kind, argument);
}

__attribute__((used, section("__DATA,__interpose"))) static struct {
  const void *replacement;
  const void *replacee;
} interpose = {(const void *)RecordNotification, (const void *)UIAccessibilityPostNotification};

/// Whether VoiceOver could land on the view: shown, and inside no element
/// that would be read in its place.
static BOOL IsReachable(UIView *view)
{
  if (!view.window || !view.isAccessibilityElement) {
    return NO;
  }
  for (UIView *at = view; at; at = at.superview) {
    if (at.hidden || at.accessibilityElementsHidden || (at != view && at.isAccessibilityElement)) {
      return NO;
    }
  }
  return YES;
}

static NSDictionary *Describe(UIView *view)
{
  NSMutableArray *actions = [NSMutableArray array];
  for (UIAccessibilityCustomAction *action in view.accessibilityCustomActions) {
    [actions addObject:action.name];
  }
  return @{
    @"label" : view.accessibilityLabel ?: @"",
    @"y" : @([view convertRect:view.bounds toView:nil].origin.y),
    // Cast, or C's comparison is an int and JSON gets 1.
    @"enabled" : @((BOOL)((view.accessibilityTraits & UIAccessibilityTraitNotEnabled) == 0)),
    @"reachable" : @(IsReachable(view)),
    @"actions" : actions,
  };
}

static void Walk(UIView *view, void (^visit)(UIView *))
{
  visit(view);
  for (UIView *child in view.subviews) {
    Walk(child, visit);
  }
}

static void WalkApp(void (^visit)(UIView *))
{
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if ([scene isKindOfClass:[UIWindowScene class]]) {
      for (UIWindow *window in ((UIWindowScene *)scene).windows) {
        Walk(window, visit);
      }
    }
  }
}

static UIView *Find(NSString *label)
{
  __block UIView *found = nil;
  WalkApp(^(UIView *view) {
    if (!found && view.isAccessibilityElement && [view.accessibilityLabel isEqualToString:label]) {
      found = view;
    }
  });
  return found;
}

static BOOL Perform(UIView *view, NSString *name)
{
  for (UIAccessibilityCustomAction *action in view.accessibilityCustomActions) {
    if (![action.name isEqualToString:name]) {
      continue;
    }
    if (action.actionHandler) {
      return action.actionHandler(action);
    }
    return ((BOOL(*)(id, SEL, id))objc_msgSend)(action.target, action.selector, action);
  }
  return NO;
}

static NSString *Setting(const char *name)
{
  const char *value = getenv(name);
  return value ? @(value) : nil;
}

static void Write(NSDictionary *record)
{
  NSMutableData *line = [[NSJSONSerialization dataWithJSONObject:record options:0 error:nil] mutableCopy];
  [line appendBytes:"\n" length:1];
  FILE *file = fopen(getenv("HOZO_PROBE_OUT"), "a");
  if (file) {
    fwrite(line.bytes, 1, line.length, file);
    fclose(file);
  }
}

static void Report(NSString *step, BOOL performed)
{
  // Handles, and the text around them: a list's title says where it starts.
  NSMutableArray *elements = [NSMutableArray array];
  WalkApp(^(UIView *view) {
    BOOL text = [NSStringFromClass(view.class) hasPrefix:@"RCTParagraph"];
    if (view.window && (text || view.isAccessibilityElement)) {
      [elements addObject:Describe(view)];
    }
  });
  UIView *at = focused;
  @synchronized(posted) {
    Write(@{
      @"step" : step,
      @"performed" : @(performed),
      @"posted" : [posted copy],
      @"focus" : at && IsReachable(at) ? Describe(at) : [NSNull null],
      @"elements" : elements,
    });
    [posted removeAllObjects];
  }
}

static void After(double seconds, dispatch_block_t block)
{
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(seconds * NSEC_PER_SEC)), dispatch_get_main_queue(), block);
}

static void RunStep(NSArray<NSString *> *actions, NSUInteger index)
{
  if (index == actions.count) {
    Write(@{@"done" : @YES});
    return;
  }
  UIView *target = Find(Setting("HOZO_PROBE_TARGET"));
  focused = target;
  BOOL performed = Perform(target, actions[index]);
  // Long enough for the row to slide and for anything posted late.
  After(3, ^{
    Report(actions[index], performed);
    RunStep(actions, index + 1);
  });
}

static void WaitForTarget(int attempts)
{
  if (Find(Setting("HOZO_PROBE_TARGET"))) {
    After(2, ^{
      Report(@"start", YES);
      RunStep([Setting("HOZO_PROBE_ACTIONS") componentsSeparatedByString:@"\n"], 0);
    });
  } else if (attempts > 0) {
    After(1, ^{
      WaitForTarget(attempts - 1);
    });
  } else {
    Report(@"never drawn", NO);
    Write(@{@"done" : @YES});
  }
}

__attribute__((constructor)) static void Start(void)
{
  posted = [NSMutableArray array];
  if (Setting("HOZO_PROBE_OUT")) {
    After(1, ^{
      WaitForTarget(60);
    });
  }
}
