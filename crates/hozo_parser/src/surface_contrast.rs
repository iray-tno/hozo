//! Cross-component surface/text contrast facts derived from source and checked
//! against dependency manifests (#2531).
//!
//! A package's manifest records two strictly conservative facts per exported
//! component:
//! - **Self-painted surfaces** (`default_background` + `background_prop`):
//!   components like `Dialog` and `Card` whose root paints an opaque background
//!   token (e.g. `hozo-surface`), overridden when a caller passes `bg-*` in
//!   `className`.
//! - **Transparent-surface themed text** (`text_token` + `override_props`):
//!   components like `Switch`, `Checkbox`, and `Field` whose root paints no
//!   background of its own and renders themed text (`text-hozo-text`) directly
//!   against the enclosing surface.
//!
//! At a caller's compile site, the audit walks static opaque backgrounds
//! through safe container boxes and manifest surface components, warning when a
//! transparent-surface component's themed text (or a Hozo text primitive inside
//! a manifest surface) drops below WCAG's 3:1 floor in light or dark mode.

use std::collections::{HashMap, HashSet};

use hozo_ir::contrast::{
    diagnose_scheme_contrast, is_safe_contrast_property, resolve_color_pair, resolve_scheme_color,
    ContrastTarget, SchemeColors,
};
use hozo_ir::{split_color_alpha, Color, Condition, Diagnostic, SourceSpan, StyleProperty, Theme};
use oxc_allocator::Allocator;
use oxc_ast::ast::{
    ArrowFunctionBody, BindingPattern, Declaration, Expression, FunctionBody, JSXAttributeItem,
    JSXAttributeName, JSXAttributeValue, JSXChild, JSXElement, JSXElementName, JSXExpression,
    Program, Statement, VariableDeclaration, VariableDeclarationKind,
};
use oxc_ast_visit::Visit;
use oxc_parser::Parser;
use oxc_span::{GetSpan, SourceType};
use oxc_syntax::module_record::ImportImportName;

use crate::jsx::is_primitive_name;
use crate::tailwind::expand_class;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ComponentSurfaceContrast {
    pub name: String,
    pub default_background: Option<String>,
    pub background_prop: Option<String>,
    pub text_token: Option<String>,
    pub text_override_props: Vec<String>,
    pub required_prop: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SurfaceContrastEntry {
    pub default_background: Option<String>,
    pub background_prop: Option<String>,
    pub text_token: Option<String>,
    pub text_override_props: Vec<String>,
    pub required_prop: Option<String>,
}

#[derive(Debug, Default, Clone)]
pub struct SurfaceContrastTable {
    entries: HashMap<(String, String), SurfaceContrastEntry>,
}

impl SurfaceContrastTable {
    pub fn insert(&mut self, module: &str, name: &str, entry: SurfaceContrastEntry) {
        self.entries
            .insert((module.to_string(), name.to_string()), entry);
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    pub fn get(&self, module: &str, name: &str) -> Option<&SurfaceContrastEntry> {
        self.entries.get(&(module.to_string(), name.to_string()))
    }
}

/// Derives conservative surface/text contrast facts for each top-level
/// component declared in `source`.
pub fn summarize_surface_contrast(source: &str) -> Vec<ComponentSurfaceContrast> {
    let allocator = Allocator::default();
    let ret = Parser::new(&allocator, source, SourceType::tsx()).parse();
    if !ret.diagnostics.is_empty() {
        return Vec::new();
    }
    let const_strings = collect_module_string_consts(&ret.program);
    let mut by_local: HashMap<String, ComponentSurfaceContrast> = HashMap::new();
    let mut export_aliases: Vec<(String, String)> = Vec::new();
    let mut direct_exports: HashSet<String> = HashSet::new();

    for stmt in &ret.program.body {
        match stmt {
            Statement::FunctionDeclaration(func) => {
                if let Some(id) = &func.id {
                    if let Some(body) = &func.body {
                        if let Some(entry) =
                            summarize_function(id.name.as_str(), body, &const_strings)
                        {
                            by_local.insert(entry.name.clone(), entry);
                        }
                    }
                }
            }
            Statement::VariableDeclaration(decl) => {
                for entry in collect_var_components(decl, &const_strings) {
                    by_local.insert(entry.name.clone(), entry);
                }
            }
            Statement::ExportDeclaration(export) => match &export.declaration {
                Declaration::FunctionDeclaration(func) => {
                    if let Some(id) = &func.id {
                        if let Some(body) = &func.body {
                            if let Some(entry) =
                                summarize_function(id.name.as_str(), body, &const_strings)
                            {
                                direct_exports.insert(entry.name.clone());
                                by_local.insert(entry.name.clone(), entry);
                            }
                        }
                    }
                }
                Declaration::VariableDeclaration(decl) => {
                    for entry in collect_var_components(decl, &const_strings) {
                        direct_exports.insert(entry.name.clone());
                        by_local.insert(entry.name.clone(), entry);
                    }
                }
                _ => {}
            },
            Statement::ExportNamedDeclaration(export) => {
                for spec in &export.specifiers {
                    if spec.export_kind.is_value() {
                        export_aliases.push((
                            spec.local.name().to_string(),
                            spec.exported.name().to_string(),
                        ));
                    }
                }
            }
            Statement::ExportDefaultDeclaration(export) => {
                if let oxc_ast::ast::ExportDefaultDeclarationKind::FunctionDeclaration(func) =
                    &export.declaration
                {
                    let name = func
                        .id
                        .as_ref()
                        .map(|id| id.name.as_str())
                        .unwrap_or("default");
                    if let Some(body) = &func.body {
                        if let Some(entry) = summarize_function(name, body, &const_strings) {
                            direct_exports.insert("default".to_string());
                            let mut def = entry.clone();
                            def.name = "default".to_string();
                            by_local.insert(entry.name.clone(), entry);
                            by_local.insert("default".to_string(), def);
                        }
                    }
                }
            }
            _ => {}
        }
    }

    let mut out_map: HashMap<String, ComponentSurfaceContrast> = HashMap::new();
    for (local, entry) in &by_local {
        if direct_exports.contains(local) {
            out_map.insert(local.clone(), entry.clone());
        }
    }
    for (local, exported) in export_aliases {
        if let Some(entry) = by_local.get(&local) {
            let mut aliased = entry.clone();
            aliased.name = exported.clone();
            out_map.insert(exported, aliased);
        }
    }
    // Keep non-exported declarations when a file has no exports (unit tests / local helpers).
    if out_map.is_empty() {
        out_map = by_local;
    }

    let mut out: Vec<ComponentSurfaceContrast> = out_map.into_values().collect();
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

fn collect_var_components(
    decl: &VariableDeclaration<'_>,
    const_strings: &HashMap<String, String>,
) -> Vec<ComponentSurfaceContrast> {
    let mut out = Vec::new();
    for declarator in &decl.declarations {
        let (BindingPattern::BindingIdentifier(id), Some(init)) =
            (&declarator.id, &declarator.init)
        else {
            continue;
        };
        let root_jsx = match init.get_inner_expression() {
            Expression::ArrowFunctionExpression(arrow) => match &arrow.body {
                ArrowFunctionBody::FunctionBody(body) => single_returned_jsx(body),
                concise => concise.as_expression().and_then(expr_jsx_element),
            },
            Expression::FunctionExpression(func) => {
                func.body.as_deref().and_then(single_returned_jsx)
            }
            _ => None,
        };
        if let Some(el) = root_jsx {
            if let Some(entry) = summarize_root_jsx(id.name.as_str(), el, const_strings) {
                out.push(entry);
            }
        }
    }
    out
}

fn summarize_function<'a>(
    name: &str,
    body: &'a FunctionBody<'a>,
    const_strings: &HashMap<String, String>,
) -> Option<ComponentSurfaceContrast> {
    let el = single_returned_jsx(body)?;
    summarize_root_jsx(name, el, const_strings)
}

struct ReturnCounter {
    count: usize,
}

impl<'a> Visit<'a> for ReturnCounter {
    fn visit_return_statement(&mut self, stmt: &oxc_ast::ast::ReturnStatement<'a>) {
        self.count += 1;
        oxc_ast_visit::walk::walk_return_statement(self, stmt);
    }

    // Do not count returns inside nested arrow/function callbacks (e.g. event handlers).
    fn visit_function(
        &mut self,
        _it: &oxc_ast::ast::Function<'a>,
        _flags: oxc_syntax::scope::ScopeFlags,
    ) {
    }

    fn visit_arrow_function_expression(&mut self, _it: &oxc_ast::ast::ArrowFunctionExpression<'a>) {
    }
}

fn single_returned_jsx<'a>(body: &'a FunctionBody<'a>) -> Option<&'a JSXElement<'a>> {
    let mut counter = ReturnCounter { count: 0 };
    counter.visit_function_body(body);
    if counter.count != 1 {
        return None;
    }
    // The sole return must be a direct top-level return statement (not guarded by an `if`).
    let mut returned = None;
    for stmt in &body.statements {
        if let Statement::ReturnStatement(ret) = stmt {
            returned = ret.argument.as_ref().and_then(expr_jsx_element);
        }
    }
    returned
}

fn expr_jsx_element<'a>(expr: &'a Expression<'a>) -> Option<&'a JSXElement<'a>> {
    match expr.get_inner_expression() {
        Expression::JSXElement(el) => Some(el),
        _ => None,
    }
}

fn collect_module_string_consts(program: &Program<'_>) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for stmt in &program.body {
        let decl = match stmt {
            Statement::VariableDeclaration(d) => Some(&**d),
            Statement::ExportDeclaration(e) => match &e.declaration {
                Declaration::VariableDeclaration(d) => Some(&**d),
                _ => None,
            },
            _ => None,
        };
        let Some(decl) = decl else { continue };
        if decl.kind != VariableDeclarationKind::Const {
            continue;
        }
        for declarator in &decl.declarations {
            let (BindingPattern::BindingIdentifier(id), Some(init)) =
                (&declarator.id, &declarator.init)
            else {
                continue;
            };
            if let Some(value) = static_string_expr(init, &map) {
                map.insert(id.name.to_string(), value);
            }
        }
    }
    map
}

fn static_string_expr(expr: &Expression<'_>, consts: &HashMap<String, String>) -> Option<String> {
    match expr.get_inner_expression() {
        Expression::StringLiteral(s) => Some(s.value.to_string()),
        Expression::TemplateLiteral(t) if t.expressions.is_empty() => {
            t.quasis[0].value.cooked.as_ref().map(|c| c.to_string())
        }
        Expression::Identifier(id) => consts.get(id.name.as_str()).cloned(),
        _ => None,
    }
}

struct ClassPropSummary {
    /// Static classes present on every branch (intersection of bg/text tokens).
    bg_token: Option<String>,
    has_any_bg: bool,
    text_token: Option<String>,
    caller_prop: Option<String>,
}

fn analyze_class_prop_value(
    value: &JSXAttributeValue<'_>,
    consts: &HashMap<String, String>,
) -> Option<ClassPropSummary> {
    let (branches, caller_prop) = match value {
        JSXAttributeValue::StringLiteral(s) => (vec![s.value.to_string()], None),
        JSXAttributeValue::ExpressionContainer(c) => {
            let expr = c.expression.as_expression()?;
            extract_class_branches(expr, consts)?
        }
        _ => return None,
    };
    if branches.is_empty() {
        return None;
    }

    let mut common_bg: Option<Option<String>> = None;
    let mut has_any_bg = false;
    let mut common_text: Option<Option<String>> = None;

    for branch in &branches {
        let (bg, any_bg, text) = extract_tokens_from_classes(branch);
        has_any_bg |= any_bg;
        common_bg = Some(match common_bg {
            None => bg,
            Some(prev) if prev == bg => prev,
            Some(_) => None,
        });
        common_text = Some(match common_text {
            None => text,
            Some(prev) if prev == text => prev,
            Some(_) => None,
        });
    }

    Some(ClassPropSummary {
        bg_token: common_bg.flatten(),
        has_any_bg,
        text_token: common_text.flatten(),
        caller_prop,
    })
}

/// Extracts static base class branches and the caller prop name merged into
/// them (supporting `base`, `cx(base, prop)`, `` `${base} ${prop}` ``,
/// `prop ? `${base} ${prop}` : base`, and conditional base selection such as
/// `variant === 'level' ? level : raised`).
fn extract_class_branches(
    expr: &Expression<'_>,
    consts: &HashMap<String, String>,
) -> Option<(Vec<String>, Option<String>)> {
    match expr.get_inner_expression() {
        Expression::StringLiteral(s) => Some((vec![s.value.to_string()], None)),
        Expression::Identifier(id) => {
            if let Some(val) = consts.get(id.name.as_str()) {
                Some((vec![val.clone()], None))
            } else {
                None
            }
        }
        Expression::TemplateLiteral(tpl) => {
            // Pattern: `${base} ${callerProp}` (or `${base} ...`)
            let mut static_parts = Vec::new();
            let mut caller_prop = None;
            for quasi in &tpl.quasis {
                if let Some(cooked) = &quasi.value.cooked {
                    if !cooked.trim().is_empty() {
                        static_parts.push(cooked.to_string());
                    }
                }
            }
            for e in &tpl.expressions {
                if let Some(s) = static_string_expr(e, consts) {
                    static_parts.push(s);
                } else if let Expression::Identifier(id) = e.get_inner_expression() {
                    if caller_prop.is_none() {
                        caller_prop = Some(id.name.to_string());
                    }
                } else {
                    return None;
                }
            }
            if static_parts.is_empty() {
                None
            } else {
                Some((vec![static_parts.join(" ")], caller_prop))
            }
        }
        Expression::ConditionalExpression(cond) => {
            // Pattern A: `className ? `${base} ${className}` : base`
            // Pattern B: `variant === 'level' ? level : raised`
            let (mut left, left_prop) = extract_class_branches(&cond.consequent, consts)?;
            let (right, right_prop) = extract_class_branches(&cond.alternate, consts)?;
            left.extend(right);
            let prop = left_prop.or(right_prop);
            Some((left, prop))
        }
        Expression::CallExpression(call) => {
            // Pattern: `cx(panel, className)` or `cn(base, className)`
            let callee = match call.callee.get_inner_expression() {
                Expression::Identifier(id) => id.name.as_str(),
                _ => return None,
            };
            if !matches!(callee, "cx" | "cn" | "clsx") {
                return None;
            }
            let mut branch_sets: Vec<Vec<String>> = vec![vec![String::new()]];
            let mut caller_prop = None;
            for arg in &call.arguments {
                let Some(arg_expr) = arg.as_expression() else {
                    return None;
                };
                if let Some((arg_branches, arg_prop)) = extract_class_branches(arg_expr, consts) {
                    if arg_prop.is_some() && caller_prop.is_none() {
                        caller_prop = arg_prop;
                    }
                    let mut next = Vec::new();
                    for existing in &branch_sets {
                        for b in &arg_branches {
                            let mut combined = existing.clone();
                            combined.push(b.clone());
                            next.push(combined);
                        }
                    }
                    branch_sets = next;
                } else if let Expression::Identifier(id) = arg_expr.get_inner_expression() {
                    if caller_prop.is_none() {
                        caller_prop = Some(id.name.to_string());
                    }
                } else {
                    return None;
                }
            }
            let branches: Vec<String> = branch_sets
                .into_iter()
                .map(|parts| {
                    parts
                        .into_iter()
                        .filter(|p| !p.trim().is_empty())
                        .collect::<Vec<_>>()
                        .join(" ")
                })
                .filter(|s| !s.is_empty())
                .collect();
            if branches.is_empty() {
                None
            } else {
                Some((branches, caller_prop))
            }
        }
        _ => None,
    }
}

fn extract_tokens_from_classes(classes: &str) -> (Option<String>, bool, Option<String>) {
    let mut bg_token: Option<String> = None;
    let mut has_any_bg = false;
    let mut bg_ambiguous = false;
    let mut text_token: Option<String> = None;
    let mut text_ambiguous = false;

    for raw in classes.split_whitespace() {
        let entries = expand_class(raw);
        for (condition, props) in entries {
            for prop in props {
                match prop {
                    StyleProperty::BackgroundColor(color) => {
                        if condition == Condition::Always {
                            match color {
                                Color::Token(tok) => {
                                    let (base, alpha) = split_color_alpha(&tok);
                                    if matches!(base, "transparent" | "current" | "inherit") {
                                        // Transparent root background does not paint a surface.
                                    } else {
                                        has_any_bg = true;
                                        if alpha.is_some_and(|a| a != 1.0) {
                                            bg_ambiguous = true;
                                        } else if bg_token.replace(base.to_string()).is_some() {
                                            bg_ambiguous = true;
                                        }
                                    }
                                }
                                Color::Keyword(_) => {}
                                _ => {
                                    has_any_bg = true;
                                    bg_ambiguous = true;
                                }
                            }
                        } else if condition == Condition::Dark {
                            has_any_bg = true;
                            bg_ambiguous = true;
                        }
                    }
                    StyleProperty::TextColor(color) => {
                        if condition == Condition::Always {
                            match color {
                                Color::Token(tok) => {
                                    let (base, alpha) = split_color_alpha(&tok);
                                    if matches!(base, "transparent" | "current" | "inherit") {
                                        text_ambiguous = true;
                                    } else if alpha.is_some_and(|a| a != 1.0) {
                                        text_ambiguous = true;
                                    } else if text_token.replace(base.to_string()).is_some() {
                                        text_ambiguous = true;
                                    }
                                }
                                _ => text_ambiguous = true,
                            }
                        } else if condition == Condition::Dark {
                            text_ambiguous = true;
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    (
        if bg_ambiguous { None } else { bg_token },
        has_any_bg,
        if text_ambiguous { None } else { text_token },
    )
}

fn summarize_root_jsx(
    name: &str,
    el: &JSXElement<'_>,
    consts: &HashMap<String, String>,
) -> Option<ComponentSurfaceContrast> {
    let mut root_class: Option<ClassPropSummary> = None;
    let mut label_class: Option<ClassPropSummary> = None;

    for item in &el.opening_element.attributes {
        let JSXAttributeItem::Attribute(attr) = item else {
            continue;
        };
        let JSXAttributeName::Identifier(attr_name) = &attr.name else {
            continue;
        };
        let Some(value) = &attr.value else {
            continue;
        };
        match attr_name.name.as_str() {
            "className" => {
                root_class = analyze_class_prop_value(value, consts);
            }
            "labelClassName" => {
                label_class = analyze_class_prop_value(value, consts);
            }
            _ => {}
        }
    }

    // Case 1: Self-painted opaque surface container (e.g. Dialog, Card, Accordion).
    if let Some(root) = &root_class {
        if let Some(bg) = &root.bg_token {
            return Some(ComponentSurfaceContrast {
                name: name.to_string(),
                default_background: Some(bg.clone()),
                background_prop: root.caller_prop.clone(),
                text_token: None,
                text_override_props: Vec::new(),
                required_prop: None,
            });
        }
        // If root sets a conditional or translucent background, stay conservative.
        if root.has_any_bg {
            return None;
        }
        // Case 2a: Transparent-surface themed text on root className (e.g. Switch, Checkbox).
        if let Some(text) = &root.text_token {
            let mut override_props = Vec::new();
            if let Some(prop) = &root.caller_prop {
                override_props.push(prop.clone());
            }
            return Some(ComponentSurfaceContrast {
                name: name.to_string(),
                default_background: None,
                background_prop: root.caller_prop.clone(),
                text_token: Some(text.clone()),
                text_override_props: override_props,
                required_prop: None,
            });
        }
    }

    // Case 2b: Transparent-surface label text (e.g. Field, CheckboxGroup).
    if let Some(label) = &label_class {
        if !label.has_any_bg {
            if let Some(text) = &label.text_token {
                let mut override_props = Vec::new();
                if let Some(prop) = root_class.as_ref().and_then(|r| r.caller_prop.as_ref()) {
                    override_props.push(prop.clone());
                }
                if let Some(prop) = &label.caller_prop {
                    if !override_props.contains(prop) {
                        override_props.push(prop.clone());
                    }
                }
                return Some(ComponentSurfaceContrast {
                    name: name.to_string(),
                    default_background: None,
                    background_prop: root_class.and_then(|r| r.caller_prop),
                    text_token: Some(text.clone()),
                    text_override_props: override_props,
                    required_prop: Some("label".to_string()),
                });
            }
        }
    }

    None
}

// ---------------------------------------------------------------------------
// Caller-side cross-component contrast audit
// ---------------------------------------------------------------------------

/// Audits cross-component surface/text contrast using dependency manifests.
/// Returns no diagnostics (and does no JSX walk) when `table` is empty or the
/// file imports no components listed in `table`.
pub fn audit_manifest_surface_contrast(
    source: &str,
    table: &SurfaceContrastTable,
    theme: &Theme,
    target: ContrastTarget,
) -> Vec<Diagnostic> {
    if table.is_empty() {
        return Vec::new();
    }
    let allocator = Allocator::default();
    let ret = Parser::new(&allocator, source, SourceType::tsx()).parse();
    if !ret.diagnostics.is_empty() {
        return Vec::new();
    }

    let mut imported_components: HashMap<String, &SurfaceContrastEntry> = HashMap::new();
    let mut view_box_locals: HashSet<String> = HashSet::new();
    let mut text_locals: HashSet<String> = HashSet::new();

    for entry in &ret.module_record.import_entries {
        let module = entry.module_request.name.as_str();
        let local = entry.local_name.name.as_str();
        let imported = match &entry.import_name {
            ImportImportName::Name(n) => n.name.as_str(),
            ImportImportName::Default(_) => "default",
            ImportImportName::NamespaceObject => continue,
        };
        if let Some(surface_entry) = table.get(module, imported) {
            imported_components.insert(local.to_string(), surface_entry);
        }
        if is_primitive_name(imported) {
            if is_safe_view_box_name(imported) {
                view_box_locals.insert(local.to_string());
            } else if matches!(imported, "Text" | "Paragraph" | "Heading") {
                text_locals.insert(local.to_string());
            }
        }
    }

    if imported_components.is_empty() {
        return Vec::new();
    }

    let mut walker = AuditWalker {
        imported_components,
        view_box_locals,
        text_locals,
        theme,
        target,
        diagnostics: Vec::new(),
    };
    walker.visit_program(&ret.program);
    walker.diagnostics
}

fn is_safe_view_box_name(name: &str) -> bool {
    matches!(
        name,
        "View"
            | "Section"
            | "Article"
            | "Nav"
            | "Main"
            | "Header"
            | "Footer"
            | "Aside"
            | "Search"
            | "Figure"
            | "Address"
            | "Fieldset"
            | "TermList"
            | "Description"
            | "List"
            | "ListItem"
    )
}

struct AuditWalker<'a> {
    imported_components: HashMap<String, &'a SurfaceContrastEntry>,
    view_box_locals: HashSet<String>,
    text_locals: HashSet<String>,
    theme: &'a Theme,
    target: ContrastTarget,
    diagnostics: Vec<Diagnostic>,
}

impl<'a> Visit<'a> for AuditWalker<'a> {
    fn visit_jsx_element(&mut self, el: &JSXElement<'a>) {
        self.walk_element(el, true, &SchemeColors::unknown(), false);
    }
}

enum StaticClassAnalysis {
    Unsafe,
    Safe {
        bg_always: Option<Color>,
        bg_dark: Option<Color>,
        fg_always: Option<Color>,
        fg_dark: Option<Color>,
    },
}

fn analyze_static_classes(classes: &str) -> StaticClassAnalysis {
    let mut bg_always: Option<Color> = None;
    let mut bg_dark: Option<Color> = None;
    let mut fg_always: Option<Color> = None;
    let mut fg_dark: Option<Color> = None;

    for raw in classes.split_whitespace() {
        let entries = expand_class(raw);
        if entries.is_empty() {
            return StaticClassAnalysis::Unsafe;
        }
        for (condition, props) in entries {
            for prop in props {
                if !is_safe_contrast_property(&condition, &prop) {
                    return StaticClassAnalysis::Unsafe;
                }
                match prop {
                    StyleProperty::BackgroundColor(color) => match condition {
                        Condition::Always => {
                            if bg_always.replace(color).is_some() {
                                return StaticClassAnalysis::Unsafe;
                            }
                        }
                        Condition::Dark => {
                            if bg_dark.replace(color).is_some() {
                                return StaticClassAnalysis::Unsafe;
                            }
                        }
                        _ => return StaticClassAnalysis::Unsafe,
                    },
                    StyleProperty::TextColor(color) => match condition {
                        Condition::Always => {
                            if fg_always.replace(color).is_some() {
                                return StaticClassAnalysis::Unsafe;
                            }
                        }
                        Condition::Dark => {
                            if fg_dark.replace(color).is_some() {
                                return StaticClassAnalysis::Unsafe;
                            }
                        }
                        _ => return StaticClassAnalysis::Unsafe,
                    },
                    _ => {}
                }
            }
        }
    }

    StaticClassAnalysis::Safe {
        bg_always,
        bg_dark,
        fg_always,
        fg_dark,
    }
}

fn static_attr_string<'a>(attr: &'a oxc_ast::ast::JSXAttribute<'a>) -> Option<&'a str> {
    match attr.value.as_ref()? {
        JSXAttributeValue::StringLiteral(s) => Some(s.value.as_str()),
        JSXAttributeValue::ExpressionContainer(c) => match &c.expression {
            JSXExpression::StringLiteral(s) => Some(s.value.as_str()),
            JSXExpression::TemplateLiteral(t) if t.expressions.is_empty() => {
                t.quasis[0].value.cooked.as_deref()
            }
            _ => None,
        },
        _ => None,
    }
}

fn apply_bg_override(
    base: &SchemeColors,
    bg_always: Option<&Color>,
    bg_dark: Option<&Color>,
    theme: &Theme,
    target: ContrastTarget,
) -> SchemeColors {
    if let Some(always) = bg_always {
        let light = resolve_scheme_color(always, theme, target, false);
        let dark = match bg_dark {
            Some(d) => resolve_scheme_color(d, theme, target, true),
            None => resolve_scheme_color(always, theme, target, true),
        };
        SchemeColors { light, dark }
    } else if let Some(d) = bg_dark {
        SchemeColors {
            light: base.light.clone(),
            dark: resolve_scheme_color(d, theme, target, true),
        }
    } else {
        base.clone()
    }
}

fn has_only_literal_ascii_jsx_text(el: &JSXElement<'_>) -> bool {
    let mut has_alnum = false;
    for child in &el.children {
        match child {
            JSXChild::Text(t) => {
                if !t.value.is_ascii() {
                    return false;
                }
                if t.value.bytes().any(|b| b.is_ascii_alphanumeric()) {
                    has_alnum = true;
                }
            }
            _ => return false,
        }
    }
    has_alnum
}

impl<'a> AuditWalker<'a> {
    fn walk_element(
        &mut self,
        el: &JSXElement<'a>,
        known_ancestors: bool,
        inherited_bg: &SchemeColors,
        inside_manifest_surface: bool,
    ) {
        let tag_name = match &el.opening_element.name {
            JSXElementName::Identifier(id) => Some(id.name.as_str()),
            JSXElementName::IdentifierReference(id) => Some(id.name.as_str()),
            _ => None,
        };
        let Some(tag_name) = tag_name else {
            self.walk_children(el, false, &SchemeColors::unknown(), false);
            return;
        };

        // 1. Imported manifest component (e.g. Dialog, Card, Switch, Field).
        if let Some(&entry) = self.imported_components.get(tag_name) {
            self.handle_manifest_component(el, tag_name, entry, known_ancestors, inherited_bg);
            return;
        }

        // 2. Safe Hozo container primitive (View, Main, Section, etc.).
        if self.view_box_locals.contains(tag_name) {
            let (local_ok, next_bg) = self.inspect_container_element(el, inherited_bg);
            let next_known = known_ancestors && local_ok;
            let bg = if next_known {
                next_bg
            } else {
                SchemeColors::unknown()
            };
            self.walk_children(el, next_known, &bg, inside_manifest_surface);
            return;
        }

        // 3. Hozo text primitive inside a manifest surface (e.g. <Heading> inside <Dialog className="bg-white">).
        if inside_manifest_surface && known_ancestors && self.text_locals.contains(tag_name) {
            self.check_text_primitive_in_surface(el, inherited_bg);
            return;
        }

        // 4. Unmodelled element: abstain on its subtree to avoid false positives.
        self.walk_children(el, false, &SchemeColors::unknown(), false);
    }

    fn inspect_container_element(
        &self,
        el: &JSXElement<'a>,
        inherited_bg: &SchemeColors,
    ) -> (bool, SchemeColors) {
        let mut class_value: Option<&str> = None;
        for item in &el.opening_element.attributes {
            let JSXAttributeItem::Attribute(attr) = item else {
                return (false, SchemeColors::unknown());
            };
            let JSXAttributeName::Identifier(attr_name) = &attr.name else {
                return (false, SchemeColors::unknown());
            };
            match attr_name.name.as_str() {
                "className" => {
                    let Some(s) = static_attr_string(attr) else {
                        return (false, SchemeColors::unknown());
                    };
                    class_value = Some(s);
                }
                // Safe non-visual metadata props allowed on containers.
                "key"
                | "id"
                | "nativeID"
                | "testID"
                | "role"
                | "accessibilityRole"
                | "accessibilityLabel"
                | "accessibilityLabelledBy"
                | "accessibilityLiveRegion"
                | "accessibilityHint"
                | "aria-label"
                | "aria-labelledby"
                | "aria-describedby"
                | "aria-live"
                | "aria-atomic" => {}
                // Any style, handler, disabled, accessibilityState, or unknown prop abstains.
                _ => return (false, SchemeColors::unknown()),
            }
        }
        let Some(classes) = class_value else {
            return (true, inherited_bg.clone());
        };
        match analyze_static_classes(classes) {
            StaticClassAnalysis::Unsafe => (false, SchemeColors::unknown()),
            StaticClassAnalysis::Safe {
                bg_always, bg_dark, ..
            } => (
                true,
                apply_bg_override(
                    inherited_bg,
                    bg_always.as_ref(),
                    bg_dark.as_ref(),
                    self.theme,
                    self.target,
                ),
            ),
        }
    }

    fn handle_manifest_component(
        &mut self,
        el: &JSXElement<'a>,
        tag_name: &str,
        entry: &SurfaceContrastEntry,
        known_ancestors: bool,
        inherited_bg: &SchemeColors,
    ) {
        let mut has_unsafe_attr = false;
        let mut has_required = entry.required_prop.is_none();
        let mut bg_prop_classes: Option<&str> = None;
        let mut text_overridden = false;

        for item in &el.opening_element.attributes {
            let JSXAttributeItem::Attribute(attr) = item else {
                has_unsafe_attr = true;
                break;
            };
            let JSXAttributeName::Identifier(attr_name) = &attr.name else {
                continue;
            };
            let prop_name = attr_name.name.as_str();
            if entry.required_prop.as_deref() == Some(prop_name) {
                has_required = true;
            }
            if matches!(prop_name, "style" | "disabled" | "aria-disabled") {
                has_unsafe_attr = true;
                break;
            }
            let is_bg_prop = entry.background_prop.as_deref() == Some(prop_name);
            let is_text_prop = entry.text_override_props.iter().any(|p| p == prop_name);
            if is_bg_prop || is_text_prop {
                let Some(s) = static_attr_string(attr) else {
                    has_unsafe_attr = true;
                    break;
                };
                match analyze_static_classes(s) {
                    StaticClassAnalysis::Unsafe => {
                        has_unsafe_attr = true;
                        break;
                    }
                    StaticClassAnalysis::Safe {
                        fg_always, fg_dark, ..
                    } => {
                        if is_bg_prop {
                            bg_prop_classes = Some(s);
                        }
                        if is_text_prop && (fg_always.is_some() || fg_dark.is_some()) {
                            text_overridden = true;
                        }
                    }
                }
            }
        }

        // Self-painted surface container (e.g. Dialog, Card).
        if let Some(default_bg) = &entry.default_background {
            if !known_ancestors || has_unsafe_attr {
                self.walk_children(el, false, &SchemeColors::unknown(), false);
                return;
            }
            let base =
                resolve_color_pair(&Color::Token(default_bg.clone()), self.theme, self.target);
            let child_bg = if let Some(classes) = bg_prop_classes {
                match analyze_static_classes(classes) {
                    StaticClassAnalysis::Safe {
                        bg_always, bg_dark, ..
                    } => apply_bg_override(
                        &base,
                        bg_always.as_ref(),
                        bg_dark.as_ref(),
                        self.theme,
                        self.target,
                    ),
                    StaticClassAnalysis::Unsafe => SchemeColors::unknown(),
                }
            } else {
                base
            };
            self.walk_children(el, true, &child_bg, true);
            return;
        }

        // Transparent-surface themed text component (e.g. Switch, Checkbox, Field).
        if let Some(text_token) = &entry.text_token {
            if known_ancestors && !has_unsafe_attr && has_required && !text_overridden {
                let effective_bg = if let Some(classes) = bg_prop_classes {
                    match analyze_static_classes(classes) {
                        StaticClassAnalysis::Safe {
                            bg_always, bg_dark, ..
                        } => apply_bg_override(
                            inherited_bg,
                            bg_always.as_ref(),
                            bg_dark.as_ref(),
                            self.theme,
                            self.target,
                        ),
                        StaticClassAnalysis::Unsafe => SchemeColors::unknown(),
                    }
                } else {
                    inherited_bg.clone()
                };
                let fg =
                    resolve_color_pair(&Color::Token(text_token.clone()), self.theme, self.target);
                let span = SourceSpan {
                    start: el.opening_element.name.span().start,
                    end: el.opening_element.name.span().end,
                };
                let subject = format!("<{tag_name}>");
                if let Some(diags) =
                    diagnose_scheme_contrast(span, Some(&subject), &fg, &effective_bg)
                {
                    self.diagnostics.extend(diags);
                }
            }
            self.walk_children(el, false, &SchemeColors::unknown(), false);
            return;
        }

        self.walk_children(el, false, &SchemeColors::unknown(), false);
    }

    fn check_text_primitive_in_surface(
        &mut self,
        el: &JSXElement<'a>,
        inherited_bg: &SchemeColors,
    ) {
        if !has_only_literal_ascii_jsx_text(el) {
            return;
        }
        let mut class_value: Option<&str> = None;
        for item in &el.opening_element.attributes {
            let JSXAttributeItem::Attribute(attr) = item else {
                return;
            };
            let JSXAttributeName::Identifier(attr_name) = &attr.name else {
                return;
            };
            match attr_name.name.as_str() {
                "className" => {
                    let Some(s) = static_attr_string(attr) else {
                        return;
                    };
                    class_value = Some(s);
                }
                "level" | "id" | "nativeID" | "role" | "accessibilityRole" | "numberOfLines" => {}
                _ => return,
            }
        }
        let Some(classes) = class_value else {
            return;
        };
        let StaticClassAnalysis::Safe {
            bg_always,
            bg_dark,
            fg_always,
            fg_dark,
        } = analyze_static_classes(classes)
        else {
            return;
        };
        let fg = if let Some(always) = fg_always.as_ref() {
            SchemeColors {
                light: resolve_scheme_color(always, self.theme, self.target, false),
                dark: match fg_dark.as_ref() {
                    Some(d) => resolve_scheme_color(d, self.theme, self.target, true),
                    None => resolve_scheme_color(always, self.theme, self.target, true),
                },
            }
        } else if let Some(d) = fg_dark.as_ref() {
            SchemeColors {
                light: None,
                dark: resolve_scheme_color(d, self.theme, self.target, true),
            }
        } else {
            return;
        };
        let effective_bg = apply_bg_override(
            inherited_bg,
            bg_always.as_ref(),
            bg_dark.as_ref(),
            self.theme,
            self.target,
        );
        let span = SourceSpan {
            start: el.opening_element.name.span().start,
            end: el.opening_element.name.span().end,
        };
        if let Some(diags) = diagnose_scheme_contrast(span, None, &fg, &effective_bg) {
            self.diagnostics.extend(diags);
        }
    }

    fn walk_children(
        &mut self,
        el: &JSXElement<'a>,
        known: bool,
        bg: &SchemeColors,
        inside_manifest_surface: bool,
    ) {
        for child in &el.children {
            match child {
                JSXChild::Element(child_el) => {
                    self.walk_element(child_el, known, bg, inside_manifest_surface);
                }
                JSXChild::Fragment(frag) => {
                    for frag_child in &frag.children {
                        if let JSXChild::Element(child_el) = frag_child {
                            self.walk_element(child_el, known, bg, inside_manifest_surface);
                        } else if let JSXChild::ExpressionContainer(c) = frag_child {
                            if let Some(expr) = c.expression.as_expression() {
                                self.walk_jsx_expr(expr, known, bg, inside_manifest_surface);
                            }
                        }
                    }
                }
                JSXChild::ExpressionContainer(c) => {
                    if let Some(expr) = c.expression.as_expression() {
                        self.walk_jsx_expr(expr, known, bg, inside_manifest_surface);
                    }
                }
                _ => {}
            }
        }
    }

    fn walk_jsx_expr(
        &mut self,
        expr: &Expression<'a>,
        known: bool,
        bg: &SchemeColors,
        inside_manifest_surface: bool,
    ) {
        match expr.get_inner_expression() {
            Expression::JSXElement(child_el) => {
                self.walk_element(child_el, known, bg, inside_manifest_surface);
            }
            Expression::JSXFragment(frag) => {
                for frag_child in &frag.children {
                    if let JSXChild::Element(child_el) = frag_child {
                        self.walk_element(child_el, known, bg, inside_manifest_surface);
                    } else if let JSXChild::ExpressionContainer(c) = frag_child {
                        if let Some(inner) = c.expression.as_expression() {
                            self.walk_jsx_expr(inner, known, bg, inside_manifest_surface);
                        }
                    }
                }
            }
            Expression::ConditionalExpression(cond) => {
                self.walk_jsx_expr(&cond.consequent, known, bg, inside_manifest_surface);
                self.walk_jsx_expr(&cond.alternate, known, bg, inside_manifest_surface);
            }
            Expression::LogicalExpression(logic) => {
                self.walk_jsx_expr(&logic.right, known, bg, inside_manifest_surface);
            }
            _ => {
                // Expressions such as `.map(...)` callbacks are not directly walked
                // with inherited_bg; visit nested JSX independently with unknown bg.
                self.visit_expression(expr);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use hozo_ir::ThemeColor;

    fn paired_theme() -> Theme {
        Theme::with_dark(
            HashMap::from([
                (
                    "hozo-surface".into(),
                    ThemeColor {
                        oklch: "#ffffff".into(),
                        hex: "#ffffff".into(),
                    },
                ),
                (
                    "hozo-text".into(),
                    ThemeColor {
                        oklch: "#0f172a".into(),
                        hex: "#0f172a".into(),
                    },
                ),
            ]),
            HashMap::from([
                (
                    "hozo-surface".into(),
                    ThemeColor {
                        oklch: "#0f172a".into(),
                        hex: "#0f172a".into(),
                    },
                ),
                (
                    "hozo-text".into(),
                    ThemeColor {
                        oklch: "#f8fafc".into(),
                        hex: "#f8fafc".into(),
                    },
                ),
            ]),
            None,
            true,
        )
    }

    #[test]
    fn summarizes_surface_containers_and_transparent_text_components() {
        let dialog_src = r#"
import { cx } from '@hozo/core'
import { Dialog as DialogPattern } from '@hozo/patterns'
const panel = 'm-auto rounded-xl bg-hozo-surface p-6 text-hozo-text'
export function StyledDialog({ className, ...rest }: any) {
  return <DialogPattern {...rest} className={cx(panel, className)} />
}
"#;
        let dialog = summarize_surface_contrast(dialog_src);
        assert_eq!(dialog.len(), 1);
        assert_eq!(
            dialog[0].default_background.as_deref(),
            Some("hozo-surface")
        );
        assert_eq!(dialog[0].background_prop.as_deref(), Some("className"));
        assert_eq!(dialog[0].text_token, None);

        let switch_src = r#"
import { Switch as SwitchPattern } from '@hozo/patterns'
const track = 'relative block text-sm text-hozo-text ps-11'
export function HozoSwitch({ className, ...rest }: any) {
  return <SwitchPattern {...rest} className={className ? `${track} ${className}` : track} />
}
"#;
        let sw = summarize_surface_contrast(switch_src);
        assert_eq!(sw.len(), 1);
        assert_eq!(sw[0].default_background, None);
        assert_eq!(sw[0].text_token.as_deref(), Some("hozo-text"));
        assert_eq!(sw[0].text_override_props, vec!["className"]);

        let field_src = r#"
import { Field as FieldPattern } from '@hozo/form'
const shell = 'flex flex-col gap-2'
const labelText = 'text-sm font-medium text-hozo-text'
export function HozoField({ className, labelClassName, ...rest }: any) {
  return (
    <FieldPattern
      {...rest}
      className={className ? `${shell} ${className}` : shell}
      labelClassName={labelClassName ? `${labelText} ${labelClassName}` : labelText}
    />
  )
}
"#;
        let field = summarize_surface_contrast(field_src);
        assert_eq!(field.len(), 1);
        assert_eq!(field[0].text_token.as_deref(), Some("hozo-text"));
        assert_eq!(
            field[0].text_override_props,
            vec!["className", "labelClassName"]
        );
        assert_eq!(field[0].required_prop.as_deref(), Some("label"));
    }

    #[test]
    fn catches_both_real_3044_dark_mode_cross_component_collisions_with_zero_false_positives() {
        let theme = paired_theme();
        let mut table = SurfaceContrastTable::default();
        table.insert(
            "@hozo/ui",
            "Switch",
            SurfaceContrastEntry {
                default_background: None,
                background_prop: Some("className".into()),
                text_token: Some("hozo-text".into()),
                text_override_props: vec!["className".into()],
                required_prop: None,
            },
        );
        table.insert(
            "@hozo/ui",
            "Dialog",
            SurfaceContrastEntry {
                default_background: Some("hozo-surface".into()),
                background_prop: Some("className".into()),
                text_token: None,
                text_override_props: vec![],
                required_prop: None,
            },
        );
        table.insert(
            "@hozo/ui",
            "Field",
            SurfaceContrastEntry {
                default_background: None,
                background_prop: Some("className".into()),
                text_token: Some("hozo-text".into()),
                text_override_props: vec!["className".into(), "labelClassName".into()],
                required_prop: Some("label".into()),
            },
        );

        // Case 1 (#3044 product-filter-list): hardcoded light View wrapping Switch.
        let case1 = r#"
import { View } from '@hozo/core'
import { Switch } from '@hozo/ui'
export function Screen() {
  return (
    <View className="min-h-screen bg-[#fcfbf8] text-[#191917]">
      <View className="my-6 flex flex-row flex-wrap items-center gap-4">
        <Switch checked={false} onCheckedChange={() => {}} className="text-sm font-medium">In stock only</Switch>
      </View>
    </View>
  )
}
"#;
        for target in [ContrastTarget::Web, ContrastTarget::Native] {
            let diags = audit_manifest_surface_contrast(case1, &table, &theme, target);
            assert_eq!(diags.len(), 1);
            assert!(diags[0].message.contains("In dark mode"));
            assert!(diags[0].message.contains("<Switch>"));
            assert!(diags[0].message.contains("bg-hozo-surface"));
        }

        // Case 2 (#3044 delete-account-confirm): Dialog overridden to bg-white wrapping Field.
        let case2 = r#"
import { View } from '@hozo/core'
import { Dialog, Field } from '@hozo/ui'
export function Screen() {
  return (
    <View className="min-h-screen bg-[#fafafb]">
      <Dialog open={true} onClose={() => {}} className="w-full max-w-[440px] gap-5 rounded-2xl bg-white p-6 text-zinc-900">
        <Field label="Type Acme Studio to confirm">{() => null}</Field>
      </Dialog>
    </View>
  )
}
"#;
        for target in [ContrastTarget::Web, ContrastTarget::Native] {
            let diags = audit_manifest_surface_contrast(case2, &table, &theme, target);
            assert_eq!(diags.len(), 1);
            assert!(diags[0].message.contains("In dark mode"));
            assert!(diags[0].message.contains("<Field>"));
        }

        // Safe cases: 0 warnings.
        for safe in [
            // Default paired Dialog surface resets ancestor light bg.
            r#"
import { View } from '@hozo/core'
import { Dialog, Field } from '@hozo/ui'
export function Ok() {
  return <View className="bg-white"><Dialog open={true}><Field label="Name">{() => null}</Field></Dialog></View>
}
"#,
            // Paired surface + Switch.
            r#"
import { View } from '@hozo/core'
import { Switch } from '@hozo/ui'
export function Ok() {
  return <View className="bg-hozo-surface"><Switch>In stock</Switch></View>
}
"#,
            // Caller overrides text color or dark:bg-*.
            r#"
import { View } from '@hozo/core'
import { Switch } from '@hozo/ui'
export function Ok() {
  return <View className="bg-white"><Switch className="text-zinc-900">In stock</Switch></View>
}
"#,
            // Disabled control abstains.
            r#"
import { View } from '@hozo/core'
import { Switch } from '@hozo/ui'
export function Ok() {
  return <View className="bg-white"><Switch disabled>In stock</Switch></View>
}
"#,
            // Dialog with dark:bg-* override passes.
            r#"
import { Dialog, Field } from '@hozo/ui'
export function Ok() {
  return <Dialog className="bg-white dark:bg-[#0f172a]"><Field label="Name">{() => null}</Field></Dialog>
}
"#,
        ] {
            for target in [ContrastTarget::Web, ContrastTarget::Native] {
                let diags = audit_manifest_surface_contrast(safe, &table, &theme, target);
                assert!(
                    diags.is_empty(),
                    "expected 0 warnings for:\n{safe}\ngot: {diags:?}"
                );
            }
        }
    }
}
