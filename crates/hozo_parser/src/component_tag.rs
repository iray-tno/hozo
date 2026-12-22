//! Which import a component's tag comes from: `<Button>`, `<UI.Button>`.
//!
//! Shared by what a package's manifest says of its components (#950, #2852),
//! so every fact is found under the same tags.

use oxc_ast::ast::{JSXElementName, JSXMemberExpressionObject};

/// The component a tag names, as a dotted path from the binding: `Field`,
/// or `Form.Field` for a namespace import or a compound component's
/// static. A lowercase tag is a host element, and `this.X` no import.
pub(crate) fn component_path(name: &JSXElementName<'_>) -> Option<String> {
    match name {
        JSXElementName::IdentifierReference(tag) => Some(tag.name.to_string()),
        JSXElementName::MemberExpression(member) => {
            let mut path = vec![member.property.name.as_str()];
            let mut object = &member.object;
            loop {
                match object {
                    JSXMemberExpressionObject::IdentifierReference(root) => {
                        path.push(root.name.as_str());
                        break;
                    }
                    JSXMemberExpressionObject::MemberExpression(inner) => {
                        path.push(inner.property.name.as_str());
                        object = &inner.object;
                    }
                    JSXMemberExpressionObject::ThisExpression(_) => return None,
                }
            }
            path.reverse();
            Some(path.join("."))
        }
        _ => None,
    }
}

/// The module a tag's component comes from and the name a manifest lists it
/// under.
///
/// The path's first segment is the import; the rest is a member of a
/// namespace (`import * as Form`, so `Form.Field` is the package's `Field`)
/// or of what was imported, a component or a namespace the package exports,
/// which the manifest lists under the dotted name.
pub(crate) fn imported_component(
    path: &str,
    imports: &[crate::ImportBinding],
) -> Option<(String, String)> {
    let (local, member) = match path.split_once('.') {
        Some((local, member)) => (local, Some(member)),
        None => (path, None),
    };
    let import = imports.iter().find(|import| import.local == local)?;
    let name = match (import.imported.as_str(), member) {
        ("*", None) => return None,
        ("*", Some(member)) => member.to_string(),
        (imported, None) => imported.to_string(),
        (imported, Some(member)) => format!("{imported}.{member}"),
    };
    Some((import.source.clone(), name))
}
