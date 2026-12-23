//! Interactive elements nested in each other, and press handlers with no
//! keyboard equivalent.

use hozo_ir::{AccessibilityRole, Child, Diagnostic, DiagnosticCode, Node, Primitive, Severity};

/// What this element is, for the purpose of "can it be pressed".
///
/// `Button` and `Link` are interactive by being what they are; a
/// `Pressable` is interactive once it has a handler or a role saying so.
/// A plain `View` with an `onClick` counts too -- that is the case
/// proposal §10.2 is written about.
pub(super) fn interactive_role(node: &Node) -> Option<&'static str> {
    match node.primitive {
        Primitive::Button => return Some("button"),
        Primitive::Link => return Some("link"),
        Primitive::TextInput => return Some("textbox"),
        _ => {}
    }
    match &node.props.accessibility_role {
        Some(AccessibilityRole::Button) => return Some("button"),
        Some(AccessibilityRole::Link) => return Some("link"),
        _ => {}
    }
    // A row press stays a list item: see `is_row_press`.
    if node.props.on_press.is_some() && !is_row_press(node) {
        return Some("button");
    }
    if node
        .props
        .passthrough
        .iter()
        .any(|prop| prop.name.as_deref() == Some("onClick"))
    {
        return Some("button");
    }
    None
}

/// Keep the boolean syntax: a passthrough literal alone cannot distinguish
/// `accessible={false}` from the string `accessible="false"`.
#[derive(Default)]
pub(crate) struct NativeGrouping {
    ungrouped: std::collections::HashSet<u32>,
}

impl NativeGrouping {
    pub fn record(&mut self, element: &oxc_ast::ast::JSXElement<'_>) {
        use oxc_ast::ast::{JSXAttributeItem, JSXAttributeName, JSXAttributeValue, JSXExpression};

        // Only the last write can prove the opt-out. A later spread may
        // supply a different value, so preserve the warning in that case.
        for item in element.opening_element.attributes.iter().rev() {
            let JSXAttributeItem::Attribute(attr) = item else {
                break;
            };
            if !matches!(&attr.name, JSXAttributeName::Identifier(id) if id.name == "accessible") {
                continue;
            }
            if let Some(JSXAttributeValue::ExpressionContainer(value)) = &attr.value {
                if matches!(&value.expression, JSXExpression::BooleanLiteral(b) if !b.value) {
                    self.ungrouped.insert(element.span.start);
                }
            }
            break;
        }
    }

    pub(super) fn opts_out(&self, node: &Node) -> bool {
        self.ungrouped.contains(&node.span.start)
    }
}

/// Nesting is a structural risk on Web. On Native, independent focus
/// depends on the platform and the accessibility grouping of the parent.
pub(super) fn check_interactive_nesting(
    node: &Node,
    outer: Option<&str>,
    native: bool,
    diagnostics: &mut Vec<Diagnostic>,
) {
    let (Some(outer), Some(inner)) = (outer, interactive_role(node)) else {
        return;
    };
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::A11yInteractiveNesting,
        severity: Severity::Warning,
        message: if native {
            format!(
                "This `{inner}` is inside a `{outer}`. VoiceOver or TalkBack may focus the \
                 enclosing control instead. Check that each action can be reached independently, \
                 or place the controls side by side."
            )
        } else {
            format!(
                "This is a `{inner}` inside a `{outer}`, which the DOM does not allow: a browser \
                 meeting one moves the inner element out, so what renders is not what is written \
                 here. Before that it is ambiguous to everyone -- a screen reader announces two \
                 controls in one place, and a press goes to whichever handler is closer. Put them \
                 side by side, or make the outer one a plain container."
            )
        },
        span: node.span,
    });
}

/// A press handler on something nobody can press with a keyboard.
///
/// Two shapes, and they fail differently. `onClick` on a `View` is the
/// case proposal §10.2 is written about: it works with a mouse, it is not
/// in the tab order, it announces as nothing, and it is invisible to
/// whoever built it because they have a pointer. `onPress` on a `View` is
/// worse and quieter -- neither platform has such a prop on a plain view,
/// so it is carried to the output and does nothing at all, on Web *and* on
/// device.
///
/// `Pressable` is exempt: it is Hozo's interactive primitive, it gets a
/// `tabIndex` from the Web backend, and the role it is missing is already
/// reported as `A11yInteractiveWithoutRole`.
pub(super) fn check_press_without_keyboard(node: &Node, diagnostics: &mut Vec<Diagnostic>) {
    if is_row_press(node) {
        check_row_press_has_control(node, diagnostics);
        return;
    }
    if !matches!(node.primitive, Primitive::View | Primitive::Text) {
        return;
    }
    // Native Text implements onPress. Only the Web renderer knows when
    // that handler becomes a click on a span without keyboard activation.
    if node.primitive == Primitive::Text && node.props.on_press.is_some() {
        return;
    }
    // `onPress` is modelled rather than carried, so it is on the props
    // and not in the passthrough list -- looking only at the latter found
    // `onClick` and missed the worse of the two.
    let handler = if node.props.on_press.is_some() {
        Some("onPress")
    } else {
        node.props
            .passthrough
            .iter()
            .filter_map(|prop| prop.name.as_deref())
            .find(|name| *name == "onPress" || *name == "onClick")
    };
    let Some(handler) = handler else { return };

    let message = if handler == "onPress" {
        "`onPress` is not a prop a plain View has, on either platform: React Native puts it on \
         `Pressable` and the DOM has no such event at all. It is carried into the output and \
         does nothing there -- not a missing keyboard path but a missing press. Use `Pressable`."
            .to_string()
    } else {
        "This View has an `onClick` and nothing that makes it a control: it is not in the tab \
         order, it announces as a group rather than as a button, and Enter and Space do \
         nothing. It works with a pointer, which is why this is easy to ship. Use `Pressable` \
         with an `accessibilityRole`, which gives all three."
            .to_string()
    };
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::A11yPressWithoutKeyboard,
        severity: Severity::Warning,
        message,
        span: node.span,
    });
}

/// `onPress` on a `ListItem` or a `TableRow`: the whole row as a pointer and
/// touch target.
///
/// A list whose rows each hold a control -- the row's name as a button, a
/// delete button beside it -- often selects the row on a press anywhere in
/// it. That press is a convenience for a pointer and a finger: the keyboard
/// and screen reader path is the control inside, which is why the row
/// stays a `listitem` (or a table `row`, #2681), is not put in the tab
/// order, and is not a control that its own controls would be nested in
/// (#2500). A `Pressable` filling the row would be all three.
pub(super) fn is_row_press(node: &Node) -> bool {
    matches!(node.primitive, Primitive::ListItem | Primitive::TableRow)
        && node.props.on_press.is_some()
}

/// The convenience needs the path it is a convenience for.
///
/// Only a row whose whole content the compiler can read is judged: a
/// component it does not model, or an expression, may well be the control,
/// and nothing is claimed about what is only carried.
fn check_row_press_has_control(node: &Node, diagnostics: &mut Vec<Diagnostic>) {
    fn readable_without_control(node: &Node) -> bool {
        node.children.iter().all(|child| match child {
            Child::Text(_) => true,
            Child::Verbatim { .. } => false,
            Child::Node(child) => {
                interactive_role(child).is_none() && readable_without_control(child)
            }
        })
    }
    if !readable_without_control(node) {
        return;
    }
    let (name, announced) = if node.primitive == Primitive::TableRow {
        ("TableRow", "a table row")
    } else {
        ("ListItem", "a list item")
    };
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::A11yPressWithoutKeyboard,
        severity: Severity::Warning,
        message: format!(
            "This {name}'s `onPress` answers a pointer or a touch only: the row is not in the \
             tab order and announces as {announced}, so a keyboard or screen reader cannot \
             press it. That is right when a control in the row does the same -- this row has \
             none. Put one in the row, or make the row's content a `Button`."
        ),
        span: node.span,
    });
}
