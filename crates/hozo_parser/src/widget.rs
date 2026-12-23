//! Purely declarative widget contract analyzer (#2529 Track B).
//!
//! WidgetKit (iOS SwiftUI) and Jetpack Glance (Android App Widgets) run without
//! a JavaScript runtime. A TSX component targeting either surface must stay
//! within a strict declarative subset:
//! - Typed data props (`interface`, `type`, or inline object type) that lower
//!   to Swift `struct` / Kotlin `data class` definitions.
//! - Pure declarative expressions (prop paths, literals, template literals,
//!   comparisons, logical/ternary expressions, and `.map(...)` loops over typed
//!   arrays).
//! - Zero React hooks (`useState`, `useEffect`, ...), zero imperative
//!   statements (`let`/`var`, loops, `try`, side-effect calls), and zero
//!   arbitrary JS helper invocations.
//!
//! Anything outside this subset is diagnosed explicitly rather than silently
//! dropped or emitted as invalid Swift/Kotlin syntax.

use std::collections::{BTreeMap, BTreeSet};

use hozo_ir::{Diagnostic, DiagnosticCode, Severity, SourceSpan};
use oxc_allocator::Allocator;
use oxc_ast::ast::{
    ArrowFunctionBody, ArrowFunctionExpression, BinaryOperator, BindingPattern, CallExpression,
    Declaration, ExportDefaultDeclarationKind, Expression, FormalParameter, Function, FunctionBody,
    JSXChild, JSXElement, JSXExpression, LogicalOperator, MemberExpression, PropertyKey, Statement,
    TSInterfaceDeclaration, TSPropertySignature, TSSignature, TSType, TSTypeName, UnaryOperator,
    VariableDeclarationKind,
};
use oxc_ast_visit::{walk, Visit};
use oxc_parser::Parser;
use oxc_span::{GetSpan, SourceType, Span};

/// Resolved static type for a widget prop field or nested data record.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WidgetType {
    String,
    Double,
    Bool,
    Optional(Box<WidgetType>),
    Array(Box<WidgetType>),
    Record {
        name: String,
        fields: Vec<WidgetField>,
    },
}

/// One typed field on a generated Swift `struct` / Kotlin `data class`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WidgetField {
    pub name: String,
    pub ty: WidgetType,
    pub optional: bool,
}

/// How the TSX component function binds its single props parameter.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WidgetParamBinding {
    /// Zero parameters (`function Badge() { ... }`).
    None,
    /// Single identifier (`function Card(props: CardProps)` -> `"props"`).
    Whole(String),
    /// Destructured object pattern (`function Card({ title, gate: g }: CardProps)` -> `[("title", "title"), ("g", "gate")]`).
    Destructured(Vec<(String, String)>),
}

/// Declarative widget contract extracted from one top-level TSX component.
#[derive(Debug, Clone)]
pub struct WidgetComponentInfo {
    pub name: String,
    pub data_type_name: String,
    pub param_binding: WidgetParamBinding,
    pub fields: Vec<WidgetField>,
    /// Named nested record types referenced by `fields`, ordered dependencies-first.
    pub auxiliary_records: Vec<(String, Vec<WidgetField>)>,
    /// Pure local `const` bindings (`const label = delayed ? "Delayed" : "On Time"`).
    pub local_consts: BTreeMap<String, WidgetExpr>,
    /// Span of the root JSX element returned by this component, if any.
    pub root_span: Option<SourceSpan>,
    /// Diagnostics for any non-declarative feature (hooks, statements, untyped props, etc.).
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WidgetBinOp {
    Eq,
    Neq,
    Lt,
    Lte,
    Gt,
    Gte,
    Add,
    Sub,
    Mul,
    Div,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WidgetLogicalOp {
    And,
    Or,
    NullishCoalesce,
}

/// Strict declarative expression AST shared by SwiftUI and Glance emitters.
#[derive(Debug, Clone, PartialEq)]
pub enum WidgetExpr {
    StringLit(String),
    NumberLit(f64),
    BoolLit(bool),
    NullLit,
    Path(Vec<String>),
    Template {
        quasis: Vec<String>,
        exprs: Vec<WidgetExpr>,
    },
    UnaryNot(Box<WidgetExpr>),
    UnaryNeg(Box<WidgetExpr>),
    Binary {
        op: WidgetBinOp,
        left: Box<WidgetExpr>,
        right: Box<WidgetExpr>,
    },
    Logical {
        op: WidgetLogicalOp,
        left: Box<WidgetExpr>,
        right: Box<WidgetExpr>,
    },
    Conditional {
        test: Box<WidgetExpr>,
        consequent: Box<WidgetExpr>,
        alternate: Box<WidgetExpr>,
    },
    JsxNode(SourceSpan),
    MapLoop {
        collection: Box<WidgetExpr>,
        item_binding: String,
        index_binding: Option<String>,
        body_span: SourceSpan,
        key_field: Option<String>,
    },
}

fn to_span(span: Span) -> SourceSpan {
    SourceSpan {
        start: span.start,
        end: span.end,
    }
}

fn widget_error(span: SourceSpan, message: impl Into<String>) -> Diagnostic {
    Diagnostic {
        code: DiagnosticCode::NotWiredOnNative,
        severity: Severity::Error,
        message: message.into(),
        span,
    }
}

struct TypeEnv {
    records: BTreeMap<String, Vec<WidgetField>>,
    aliases: BTreeMap<String, WidgetType>,
}

impl TypeEnv {
    fn new() -> Self {
        Self {
            records: BTreeMap::new(),
            aliases: BTreeMap::new(),
        }
    }

    fn collect_program(&mut self, body: &[Statement<'_>]) {
        // First pass: collect interface and type alias declarations so nested
        // references resolve regardless of declaration order.
        let mut raw_interfaces: Vec<&TSInterfaceDeclaration<'_>> = Vec::new();
        let mut raw_aliases: Vec<(&str, &TSType<'_>)> = Vec::new();
        for stmt in body {
            match stmt {
                Statement::TSInterfaceDeclaration(iface) => raw_interfaces.push(iface),
                Statement::TSTypeAliasDeclaration(alias) => {
                    raw_aliases.push((alias.id.name.as_str(), &alias.type_annotation));
                }
                Statement::ExportDeclaration(export) => match &export.declaration {
                    Declaration::TSInterfaceDeclaration(iface) => raw_interfaces.push(iface),
                    Declaration::TSTypeAliasDeclaration(alias) => {
                        raw_aliases.push((alias.id.name.as_str(), &alias.type_annotation));
                    }
                    _ => {}
                },
                _ => {}
            }
        }
        // Two resolution rounds handle forward references between interfaces/aliases.
        for _ in 0..3 {
            for (name, ts_ty) in &raw_aliases {
                let mut diags = Vec::new();
                if let Some(resolved) = self.resolve_ts_type(ts_ty, name, &mut diags) {
                    if let WidgetType::Record { fields, .. } = &resolved {
                        self.records.insert((*name).to_string(), fields.clone());
                    }
                    self.aliases.insert((*name).to_string(), resolved);
                }
            }
            for iface in &raw_interfaces {
                let name = iface.id.name.as_str();
                let mut diags = Vec::new();
                let fields = self.extract_signatures(&iface.body.body, name, &mut diags);
                self.records.insert(name.to_string(), fields);
            }
        }
    }

    fn extract_signatures(
        &self,
        sigs: &[TSSignature<'_>],
        owner_name: &str,
        diags: &mut Vec<Diagnostic>,
    ) -> Vec<WidgetField> {
        let mut fields = Vec::new();
        for sig in sigs {
            match sig {
                TSSignature::TSPropertySignature(prop) => {
                    if let Some(field) = self.extract_property(prop, owner_name, diags) {
                        fields.push(field);
                    }
                }
                other => {
                    diags.push(widget_error(
                        to_span(other.span()),
                        format!(
                            "Widget type `{owner_name}` contains a non-data member; only plain data properties can be lowered to SwiftUI/Glance structs."
                        ),
                    ));
                }
            }
        }
        fields
    }

    fn extract_property(
        &self,
        prop: &TSPropertySignature<'_>,
        owner_name: &str,
        diags: &mut Vec<Diagnostic>,
    ) -> Option<WidgetField> {
        let name = property_key_name(&prop.key)?;
        let Some(ann) = &prop.type_annotation else {
            diags.push(widget_error(
                to_span(prop.span),
                format!("Widget prop `{owner_name}.{name}` requires an explicit TypeScript type."),
            ));
            return None;
        };
        let hint_name = format!("{}{}", pascal_case(owner_name), pascal_case(&name));
        let ty = self.resolve_ts_type(&ann.type_annotation, &hint_name, diags)?;
        let (inner_ty, is_opt) = match ty {
            WidgetType::Optional(inner) => (*inner, true),
            other => (other, prop.optional),
        };
        Some(WidgetField {
            name,
            ty: if is_opt {
                WidgetType::Optional(Box::new(inner_ty))
            } else {
                inner_ty
            },
            optional: is_opt,
        })
    }

    fn resolve_ts_type(
        &self,
        ts_ty: &TSType<'_>,
        hint_name: &str,
        diags: &mut Vec<Diagnostic>,
    ) -> Option<WidgetType> {
        match ts_ty {
            TSType::TSStringKeyword(_) => Some(WidgetType::String),
            TSType::TSNumberKeyword(_) => Some(WidgetType::Double),
            TSType::TSBooleanKeyword(_) => Some(WidgetType::Bool),
            TSType::TSParenthesizedType(paren) => {
                self.resolve_ts_type(&paren.type_annotation, hint_name, diags)
            }
            TSType::TSLiteralType(lit) => match &lit.literal {
                oxc_ast::ast::TSLiteral::StringLiteral(_) => Some(WidgetType::String),
                oxc_ast::ast::TSLiteral::NumericLiteral(_) => Some(WidgetType::Double),
                oxc_ast::ast::TSLiteral::BooleanLiteral(_) => Some(WidgetType::Bool),
                _ => {
                    diags.push(widget_error(
                        to_span(ts_ty.span()),
                        "Unsupported literal type in declarative widget props.",
                    ));
                    None
                }
            },
            TSType::TSArrayType(arr) => {
                let elem_hint = format!("{hint_name}Item");
                let elem = self.resolve_ts_type(&arr.element_type, &elem_hint, diags)?;
                Some(WidgetType::Array(Box::new(elem)))
            }
            TSType::TSTypeLiteral(lit) => {
                let fields = self.extract_signatures(&lit.members, hint_name, diags);
                Some(WidgetType::Record {
                    name: pascal_case(hint_name),
                    fields,
                })
            }
            TSType::TSUnionType(union) => {
                let mut non_null: Vec<&TSType<'_>> = Vec::new();
                let mut nullable = false;
                for member in &union.types {
                    match member {
                        TSType::TSNullKeyword(_) | TSType::TSUndefinedKeyword(_) => {
                            nullable = true;
                        }
                        other => non_null.push(other),
                    }
                }
                if non_null.is_empty() {
                    diags.push(widget_error(
                        to_span(ts_ty.span()),
                        "Widget prop cannot have only `null`/`undefined` as its type.",
                    ));
                    return None;
                }
                let mut resolved: Vec<WidgetType> = Vec::new();
                for member in non_null {
                    resolved.push(self.resolve_ts_type(member, hint_name, diags)?);
                }
                let first = resolved[0].clone();
                if !resolved.iter().all(|t| t == &first) {
                    diags.push(widget_error(
                        to_span(ts_ty.span()),
                        "Heterogeneous TypeScript union types cannot lower to a single Swift/Kotlin widget field; use a string literal union or nullable single type.",
                    ));
                    return None;
                }
                if nullable {
                    Some(WidgetType::Optional(Box::new(first)))
                } else {
                    Some(first)
                }
            }
            TSType::TSTypeReference(ref_ty) => {
                let name = ts_type_name(&ref_ty.type_name)?;
                if name == "Array" || name == "ReadonlyArray" {
                    if let Some(args) = &ref_ty.type_arguments {
                        if let Some(first) = args.params.first() {
                            let elem_hint = format!("{hint_name}Item");
                            let elem = self.resolve_ts_type(first, &elem_hint, diags)?;
                            return Some(WidgetType::Array(Box::new(elem)));
                        }
                    }
                }
                if let Some(fields) = self.records.get(&name) {
                    return Some(WidgetType::Record {
                        name: name.clone(),
                        fields: fields.clone(),
                    });
                }
                if let Some(alias) = self.aliases.get(&name) {
                    return Some(alias.clone());
                }
                diags.push(widget_error(
                    to_span(ts_ty.span()),
                    format!(
                        "Unknown widget prop type `{name}`; declare the interface/type locally or use primitive types (`string`, `number`, `boolean`, arrays, plain objects)."
                    ),
                ));
                None
            }
            TSType::TSFunctionType(_) => {
                diags.push(widget_error(
                    to_span(ts_ty.span()),
                    "Function/callback props cannot be lowered to WidgetKit/Glance (no JS runtime); use `<Link href={...}>` for deep links.",
                ));
                None
            }
            _ => {
                diags.push(widget_error(
                    to_span(ts_ty.span()),
                    "Unsupported TypeScript prop type for declarative SwiftUI/Glance widget codegen.",
                ));
                None
            }
        }
    }
}

fn property_key_name(key: &PropertyKey<'_>) -> Option<String> {
    match key {
        PropertyKey::StaticIdentifier(id) => Some(id.name.to_string()),
        PropertyKey::StringLiteral(s) => Some(s.value.to_string()),
        _ => None,
    }
}

fn ts_type_name(name: &TSTypeName<'_>) -> Option<String> {
    match name {
        TSTypeName::IdentifierReference(id) => Some(id.name.to_string()),
        _ => None,
    }
}

fn pascal_case(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut cap_next = true;
    for ch in input.chars() {
        if ch.is_ascii_alphanumeric() {
            if cap_next {
                out.push(ch.to_ascii_uppercase());
                cap_next = false;
            } else {
                out.push(ch);
            }
        } else {
            cap_next = true;
        }
    }
    if out.is_empty() {
        "WidgetData".to_string()
    } else {
        out
    }
}

fn collect_auxiliary_records(
    fields: &[WidgetField],
    seen: &mut BTreeSet<String>,
    out: &mut Vec<(String, Vec<WidgetField>)>,
) {
    for field in fields {
        collect_auxiliary_from_type(&field.ty, seen, out);
    }
}

fn collect_auxiliary_from_type(
    ty: &WidgetType,
    seen: &mut BTreeSet<String>,
    out: &mut Vec<(String, Vec<WidgetField>)>,
) {
    match ty {
        WidgetType::Optional(inner) | WidgetType::Array(inner) => {
            collect_auxiliary_from_type(inner, seen, out);
        }
        WidgetType::Record { name, fields } => {
            collect_auxiliary_records(fields, seen, out);
            if seen.insert(name.clone()) {
                out.push((name.clone(), fields.clone()));
            }
        }
        WidgetType::String | WidgetType::Double | WidgetType::Bool => {}
    }
}

/// Inspects a TSX file and extracts the declarative widget contract for every
/// top-level / exported component function.
pub fn analyze_widget_components(source_text: &str) -> Vec<WidgetComponentInfo> {
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let ret = Parser::new(&allocator, source_text, source_type).parse();

    let mut env = TypeEnv::new();
    env.collect_program(&ret.program.body);

    let mut components = Vec::new();
    for stmt in &ret.program.body {
        match stmt {
            Statement::FunctionDeclaration(func) => {
                if let Some(info) = analyze_function_decl(func, &env) {
                    components.push(info);
                }
            }
            Statement::ExportDeclaration(export) => match &export.declaration {
                Declaration::FunctionDeclaration(func) => {
                    if let Some(info) = analyze_function_decl(func, &env) {
                        components.push(info);
                    }
                }
                Declaration::VariableDeclaration(vars) => {
                    for decl in &vars.declarations {
                        if let Some(info) = analyze_var_component(decl, &env) {
                            components.push(info);
                        }
                    }
                }
                _ => {}
            },
            Statement::ExportDefaultDeclaration(export) => match &export.declaration {
                ExportDefaultDeclarationKind::FunctionDeclaration(func) => {
                    if let Some(info) = analyze_function_decl(func, &env) {
                        components.push(info);
                    }
                }
                ExportDefaultDeclarationKind::ArrowFunctionExpression(arrow) => {
                    components.push(analyze_arrow("DefaultWidget".to_string(), arrow, &env));
                }
                _ => {}
            },
            Statement::VariableDeclaration(vars) => {
                for decl in &vars.declarations {
                    if let Some(info) = analyze_var_component(decl, &env) {
                        components.push(info);
                    }
                }
            }
            _ => {}
        }
    }
    components
}

fn analyze_var_component(
    decl: &oxc_ast::ast::VariableDeclarator<'_>,
    env: &TypeEnv,
) -> Option<WidgetComponentInfo> {
    let BindingPattern::BindingIdentifier(id) = &decl.id else {
        return None;
    };
    let init = decl.init.as_ref()?;
    match init {
        Expression::ArrowFunctionExpression(arrow) => {
            Some(analyze_arrow(id.name.to_string(), arrow, env))
        }
        Expression::FunctionExpression(func) => Some(analyze_function_parts(
            id.name.to_string(),
            &func.params.items,
            func.body.as_deref(),
            func.span,
            env,
        )),
        _ => None,
    }
}

fn analyze_function_decl(func: &Function<'_>, env: &TypeEnv) -> Option<WidgetComponentInfo> {
    let name = func
        .id
        .as_ref()
        .map(|id| id.name.to_string())
        .unwrap_or_else(|| "Widget".to_string());
    Some(analyze_function_parts(
        name,
        &func.params.items,
        func.body.as_deref(),
        func.span,
        env,
    ))
}

fn analyze_arrow(
    name: String,
    arrow: &ArrowFunctionExpression<'_>,
    env: &TypeEnv,
) -> WidgetComponentInfo {
    let mut diagnostics = Vec::new();
    let (param_binding, data_type_name, fields) =
        extract_params(&name, &arrow.params.items, env, &mut diagnostics);
    let mut auxiliary_records = Vec::new();
    let mut seen = BTreeSet::new();
    collect_auxiliary_records(&fields, &mut seen, &mut auxiliary_records);

    let mut local_consts = BTreeMap::new();
    let root_span = match &arrow.body {
        ArrowFunctionBody::FunctionBody(body) => {
            analyze_body(body, &mut local_consts, &mut diagnostics)
        }
        other => other.as_expression().and_then(|expr| {
            scan_forbidden_hooks_in_expr(expr, &mut diagnostics);
            jsx_span_of_expr(expr)
        }),
    };

    WidgetComponentInfo {
        name,
        data_type_name,
        param_binding,
        fields,
        auxiliary_records,
        local_consts,
        root_span,
        diagnostics,
    }
}

fn analyze_function_parts(
    name: String,
    params: &[FormalParameter<'_>],
    body: Option<&FunctionBody<'_>>,
    _span: Span,
    env: &TypeEnv,
) -> WidgetComponentInfo {
    let mut diagnostics = Vec::new();
    let (param_binding, data_type_name, fields) =
        extract_params(&name, params, env, &mut diagnostics);
    let mut auxiliary_records = Vec::new();
    let mut seen = BTreeSet::new();
    collect_auxiliary_records(&fields, &mut seen, &mut auxiliary_records);

    let mut local_consts = BTreeMap::new();
    let root_span = body.and_then(|b| analyze_body(b, &mut local_consts, &mut diagnostics));

    WidgetComponentInfo {
        name,
        data_type_name,
        param_binding,
        fields,
        auxiliary_records,
        local_consts,
        root_span,
        diagnostics,
    }
}

fn extract_params(
    component_name: &str,
    params: &[FormalParameter<'_>],
    env: &TypeEnv,
    diags: &mut Vec<Diagnostic>,
) -> (WidgetParamBinding, String, Vec<WidgetField>) {
    let default_data_name = format!("{}Data", pascal_case(component_name));
    if params.is_empty() {
        return (WidgetParamBinding::None, default_data_name, Vec::new());
    }
    if params.len() > 1 {
        diags.push(widget_error(
            to_span(params[1].span),
            "Declarative widget components accept at most one props parameter.",
        ));
    }
    let param = &params[0];
    let binding = match &param.pattern {
        BindingPattern::BindingIdentifier(id) => WidgetParamBinding::Whole(id.name.to_string()),
        BindingPattern::ObjectPattern(obj) => {
            if let Some(rest) = &obj.rest {
                diags.push(widget_error(
                    to_span(rest.span),
                    "Rest prop spreads (`...rest`) are not supported in declarative SwiftUI/Glance widgets.",
                ));
            }
            let mut pairs = Vec::new();
            for prop in &obj.properties {
                let Some(key_name) = property_key_name(&prop.key) else {
                    diags.push(widget_error(
                        to_span(prop.span),
                        "Computed prop destructuring is not supported in declarative widgets.",
                    ));
                    continue;
                };
                match &prop.value {
                    BindingPattern::BindingIdentifier(local) => {
                        pairs.push((local.name.to_string(), key_name));
                    }
                    BindingPattern::AssignmentPattern(assign) => {
                        if let BindingPattern::BindingIdentifier(local) = &assign.left {
                            pairs.push((local.name.to_string(), key_name));
                        } else {
                            diags.push(widget_error(
                                to_span(prop.span),
                                "Nested destructuring in widget props is not supported.",
                            ));
                        }
                    }
                    _ => {
                        diags.push(widget_error(
                            to_span(prop.span),
                            "Nested destructuring in widget props is not supported.",
                        ));
                    }
                }
            }
            WidgetParamBinding::Destructured(pairs)
        }
        _ => {
            diags.push(widget_error(
                to_span(param.span),
                "Unsupported widget parameter pattern; use `(props: Props)` or `({ field }: Props)`.",
            ));
            WidgetParamBinding::None
        }
    };

    let Some(ann) = &param.type_annotation else {
        diags.push(widget_error(
            to_span(param.span),
            format!(
                "Widget `{component_name}` props require an explicit TypeScript type annotation so SwiftUI/Glance data structs can be generated."
            ),
        ));
        return (binding, default_data_name, Vec::new());
    };

    let resolved = env.resolve_ts_type(&ann.type_annotation, &default_data_name, diags);
    match resolved {
        Some(WidgetType::Record { name, fields }) => {
            let data_name = if name.ends_with("Props") {
                format!("{}Data", name.trim_end_matches("Props"))
            } else {
                name
            };
            (binding, data_name, fields)
        }
        Some(_) => {
            diags.push(widget_error(
                to_span(ann.span),
                "Widget props annotation must be an object/interface type.",
            ));
            (binding, default_data_name, Vec::new())
        }
        None => (binding, default_data_name, Vec::new()),
    }
}

fn analyze_body(
    body: &FunctionBody<'_>,
    local_consts: &mut BTreeMap<String, WidgetExpr>,
    diags: &mut Vec<Diagnostic>,
) -> Option<SourceSpan> {
    let mut root_span = None;
    for stmt in &body.statements {
        match stmt {
            Statement::ReturnStatement(ret) => {
                if let Some(arg) = &ret.argument {
                    scan_forbidden_hooks_in_expr(arg, diags);
                    if root_span.is_none() {
                        root_span = jsx_span_of_expr(arg);
                    }
                }
            }
            Statement::VariableDeclaration(var_decl) => {
                if var_decl.kind != VariableDeclarationKind::Const {
                    diags.push(widget_error(
                        to_span(var_decl.span),
                        "Mutable `let`/`var` bindings are not supported in purely declarative SwiftUI/Glance widgets.",
                    ));
                    continue;
                }
                for decl in &var_decl.declarations {
                    let Some(init) = &decl.init else {
                        continue;
                    };
                    let before = diags.len();
                    scan_forbidden_hooks_in_expr(init, diags);
                    if diags.len() > before {
                        continue;
                    }
                    if let BindingPattern::BindingIdentifier(id) = &decl.id {
                        match lower_oxc_expr(init, 0) {
                            Ok(expr) => {
                                local_consts.insert(id.name.to_string(), expr);
                            }
                            Err(msg) => {
                                diags.push(widget_error(
                                    to_span(decl.span),
                                    format!(
                                        "Local binding `{}` uses a non-declarative expression ({msg}) that cannot lower to SwiftUI/Glance.",
                                        id.name
                                    ),
                                ));
                            }
                        }
                    } else {
                        diags.push(widget_error(
                            to_span(decl.span),
                            "Destructured local declarations in widget bodies are not supported.",
                        ));
                    }
                }
            }
            other => {
                let mut hook_visitor = HookFinder { diags };
                hook_visitor.visit_statement(other);
                diags.push(widget_error(
                    to_span(other.span()),
                    "Imperative statements (effects, loops, conditionals outside JSX, or side effects) are not supported in purely declarative SwiftUI/Glance widgets.",
                ));
            }
        }
    }
    root_span
}

fn jsx_span_of_expr(expr: &Expression<'_>) -> Option<SourceSpan> {
    match expr {
        Expression::JSXElement(el) => Some(to_span(el.span)),
        Expression::ParenthesizedExpression(paren) => jsx_span_of_expr(&paren.expression),
        _ => None,
    }
}

struct HookFinder<'a> {
    diags: &'a mut Vec<Diagnostic>,
}

impl<'a, 'b> Visit<'b> for HookFinder<'a> {
    fn visit_call_expression(&mut self, call: &CallExpression<'b>) {
        if let Some(hook_name) = hook_call_name(call) {
            self.diags.push(widget_error(
                to_span(call.span),
                format!(
                    "React hook `{hook_name}()` cannot run in standalone WidgetKit SwiftUI or Android Glance widgets (no JS runtime)."
                ),
            ));
        }
        walk::walk_call_expression(self, call);
    }
}

fn scan_forbidden_hooks_in_expr(expr: &Expression<'_>, diags: &mut Vec<Diagnostic>) {
    let mut finder = HookFinder { diags };
    finder.visit_expression(expr);
}

fn hook_call_name(call: &CallExpression<'_>) -> Option<String> {
    match &call.callee {
        Expression::Identifier(id) if is_hook_name(id.name.as_str()) => Some(id.name.to_string()),
        Expression::StaticMemberExpression(member)
            if is_hook_name(member.property.name.as_str()) =>
        {
            Some(member.property.name.to_string())
        }
        _ => None,
    }
}

fn is_hook_name(name: &str) -> bool {
    let Some(rest) = name.strip_prefix("use") else {
        return false;
    };
    rest.chars().next().is_some_and(|c| c.is_ascii_uppercase())
}

/// Parses a single JSX expression snippet (either `{expr}` or bare `expr`) into
/// a strict `WidgetExpr` AST.
///
/// `base_offset` is the byte offset of `raw` inside the full module source so
/// any nested `JSXElement` spans match `hozo_ir::NestedNode.span`.
pub fn parse_widget_expression(
    raw: &str,
    base_offset: u32,
    span: SourceSpan,
) -> Result<WidgetExpr, Diagnostic> {
    let trimmed = raw.trim();
    let trim_lead = raw.len() - raw.trim_start().len();
    if trimmed.starts_with('<') && !trimmed.starts_with("<>") {
        let tag_end = trimmed[1..]
            .find(|c: char| c.is_whitespace() || c == '>' || c == '/')
            .map(|idx| idx + 1)
            .unwrap_or(trimmed.len());
        let tag = &trimmed[1..tag_end];
        return Err(widget_error(
            span,
            format!(
                "Foreign JSX component `<{tag}>` cannot be lowered to standalone SwiftUI/Glance code; use Hozo primitives only."
            ),
        ));
    }

    let (inner, inner_offset) = if trimmed.starts_with('{') && trimmed.ends_with('}') {
        (
            &trimmed[1..trimmed.len() - 1],
            base_offset + trim_lead as u32 + 1,
        )
    } else {
        (trimmed, base_offset + trim_lead as u32)
    };

    // Wrap in parentheses so object literals/arrow bodies parse as an expression.
    let wrapped = format!("({inner})");
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let ret = Parser::new(&allocator, &wrapped, source_type).parse();
    if !ret.diagnostics.is_empty() {
        return Err(widget_error(
            span,
            format!(
                "Expression `{trimmed}` could not be parsed as a declarative widget expression."
            ),
        ));
    }
    let Some(Statement::ExpressionStatement(expr_stmt)) = ret.program.body.first() else {
        return Err(widget_error(
            span,
            format!("Expression `{trimmed}` is not a declarative widget expression."),
        ));
    };

    // Subtract 1 for the leading `(` we added around `inner`.
    let shift = inner_offset as i64 - 1;
    let inner_expr = match &expr_stmt.expression {
        Expression::ParenthesizedExpression(p) => &p.expression,
        other => other,
    };
    lower_oxc_expr(inner_expr, shift).map_err(|reason| {
        widget_error(
            span,
            format!("Expression `{trimmed}` is outside the declarative widget subset: {reason}."),
        )
    })
}

fn shift_span(span: Span, shift: i64) -> SourceSpan {
    SourceSpan {
        start: (span.start as i64 + shift).max(0) as u32,
        end: (span.end as i64 + shift).max(0) as u32,
    }
}

fn lower_oxc_expr(expr: &Expression<'_>, shift: i64) -> Result<WidgetExpr, String> {
    match expr {
        Expression::ParenthesizedExpression(p) => lower_oxc_expr(&p.expression, shift),
        Expression::TSAsExpression(as_expr) => lower_oxc_expr(&as_expr.expression, shift),
        Expression::TSSatisfiesExpression(sat) => lower_oxc_expr(&sat.expression, shift),
        Expression::TSNonNullExpression(nn) => lower_oxc_expr(&nn.expression, shift),
        Expression::StringLiteral(s) => Ok(WidgetExpr::StringLit(s.value.to_string())),
        Expression::NumericLiteral(n) => Ok(WidgetExpr::NumberLit(n.value)),
        Expression::BooleanLiteral(b) => Ok(WidgetExpr::BoolLit(b.value)),
        Expression::NullLiteral(_) => Ok(WidgetExpr::NullLit),
        Expression::Identifier(id) => {
            if id.name == "undefined" {
                Ok(WidgetExpr::NullLit)
            } else {
                Ok(WidgetExpr::Path(vec![id.name.to_string()]))
            }
        }
        Expression::StaticMemberExpression(member) => {
            let mut path = extract_member_path(&member.object)?;
            path.push(member.property.name.to_string());
            Ok(WidgetExpr::Path(path))
        }
        Expression::ChainExpression(chain) => match &chain.expression {
            oxc_ast::ast::ChainElement::StaticMemberExpression(member) => {
                let mut path = extract_member_path(&member.object)?;
                path.push(member.property.name.to_string());
                Ok(WidgetExpr::Path(path))
            }
            _ => Err("unsupported optional chaining form".to_string()),
        },
        Expression::TemplateLiteral(tpl) => {
            let quasis = tpl
                .quasis
                .iter()
                .map(|q| {
                    q.value
                        .cooked
                        .as_ref()
                        .map(|c| c.to_string())
                        .unwrap_or_else(|| q.value.raw.to_string())
                })
                .collect();
            let mut exprs = Vec::with_capacity(tpl.expressions.len());
            for sub in &tpl.expressions {
                exprs.push(lower_oxc_expr(sub, shift)?);
            }
            Ok(WidgetExpr::Template { quasis, exprs })
        }
        Expression::UnaryExpression(unary) => match unary.operator {
            UnaryOperator::LogicalNot => Ok(WidgetExpr::UnaryNot(Box::new(lower_oxc_expr(
                &unary.argument,
                shift,
            )?))),
            UnaryOperator::UnaryNegation => Ok(WidgetExpr::UnaryNeg(Box::new(lower_oxc_expr(
                &unary.argument,
                shift,
            )?))),
            other => Err(format!("unsupported unary operator `{other:?}`")),
        },
        Expression::BinaryExpression(bin) => {
            let op = match bin.operator {
                BinaryOperator::StrictEquality | BinaryOperator::Equality => WidgetBinOp::Eq,
                BinaryOperator::StrictInequality | BinaryOperator::Inequality => WidgetBinOp::Neq,
                BinaryOperator::LessThan => WidgetBinOp::Lt,
                BinaryOperator::LessEqualThan => WidgetBinOp::Lte,
                BinaryOperator::GreaterThan => WidgetBinOp::Gt,
                BinaryOperator::GreaterEqualThan => WidgetBinOp::Gte,
                BinaryOperator::Addition => WidgetBinOp::Add,
                BinaryOperator::Subtraction => WidgetBinOp::Sub,
                BinaryOperator::Multiplication => WidgetBinOp::Mul,
                BinaryOperator::Division => WidgetBinOp::Div,
                other => return Err(format!("unsupported binary operator `{other:?}`")),
            };
            Ok(WidgetExpr::Binary {
                op,
                left: Box::new(lower_oxc_expr(&bin.left, shift)?),
                right: Box::new(lower_oxc_expr(&bin.right, shift)?),
            })
        }
        Expression::LogicalExpression(log) => {
            let op = match log.operator {
                LogicalOperator::And => WidgetLogicalOp::And,
                LogicalOperator::Or => WidgetLogicalOp::Or,
                LogicalOperator::Coalesce => WidgetLogicalOp::NullishCoalesce,
            };
            Ok(WidgetExpr::Logical {
                op,
                left: Box::new(lower_oxc_expr(&log.left, shift)?),
                right: Box::new(lower_oxc_expr(&log.right, shift)?),
            })
        }
        Expression::ConditionalExpression(cond) => Ok(WidgetExpr::Conditional {
            test: Box::new(lower_oxc_expr(&cond.test, shift)?),
            consequent: Box::new(lower_oxc_expr(&cond.consequent, shift)?),
            alternate: Box::new(lower_oxc_expr(&cond.alternate, shift)?),
        }),
        Expression::JSXElement(el) => Ok(WidgetExpr::JsxNode(shift_span(el.span, shift))),
        Expression::CallExpression(call) => lower_map_call(call, shift),
        other => Err(format!(
            "unsupported JS expression kind `{}`",
            expr_kind_label(other)
        )),
    }
}

fn lower_map_call(call: &CallExpression<'_>, shift: i64) -> Result<WidgetExpr, String> {
    let Expression::StaticMemberExpression(member) = &call.callee else {
        return Err("arbitrary JS function calls cannot execute in WidgetKit/Glance".to_string());
    };
    if member.property.name != "map" {
        return Err(format!(
            "method call `.{}()` cannot execute in WidgetKit/Glance (only `.map(...)` over typed arrays is supported)",
            member.property.name
        ));
    }
    let collection = lower_oxc_expr(&member.object, shift)?;
    let Some(first_arg) = call.arguments.first() else {
        return Err("`.map()` requires a callback".to_string());
    };
    let Some(callback_expr) = first_arg.as_expression() else {
        return Err("`.map()` spread arguments are not supported".to_string());
    };
    let Expression::ArrowFunctionExpression(arrow) = callback_expr else {
        return Err("`.map()` callback must be a concise arrow function returning JSX".to_string());
    };
    let item_binding = match arrow.params.items.first().map(|p| &p.pattern) {
        Some(BindingPattern::BindingIdentifier(id)) => id.name.to_string(),
        _ => return Err("`.map()` item parameter must be a simple identifier".to_string()),
    };
    let index_binding = match arrow.params.items.get(1).map(|p| &p.pattern) {
        Some(BindingPattern::BindingIdentifier(id)) => Some(id.name.to_string()),
        None => None,
        _ => return Err("`.map()` index parameter must be a simple identifier".to_string()),
    };
    let body_el = extract_arrow_jsx(arrow)
        .ok_or_else(|| "`.map()` callback must directly return a Hozo JSX element".to_string())?;
    let key_field = extract_key_field(body_el, &item_binding);
    Ok(WidgetExpr::MapLoop {
        collection: Box::new(collection),
        item_binding,
        index_binding,
        body_span: shift_span(body_el.span, shift),
        key_field,
    })
}

fn extract_arrow_jsx<'a>(arrow: &'a ArrowFunctionExpression<'a>) -> Option<&'a JSXElement<'a>> {
    match &arrow.body {
        ArrowFunctionBody::FunctionBody(body) => {
            if body.statements.len() == 1 {
                if let Statement::ReturnStatement(ret) = &body.statements[0] {
                    return ret.argument.as_ref().and_then(unwrap_jsx_element);
                }
            }
            None
        }
        other => other.as_expression().and_then(unwrap_jsx_element),
    }
}

fn unwrap_jsx_element<'a>(expr: &'a Expression<'a>) -> Option<&'a JSXElement<'a>> {
    match expr {
        Expression::JSXElement(el) => Some(el),
        Expression::ParenthesizedExpression(p) => unwrap_jsx_element(&p.expression),
        _ => None,
    }
}

fn extract_key_field(el: &JSXElement<'_>, item_binding: &str) -> Option<String> {
    for attr in &el.opening_element.attributes {
        let oxc_ast::ast::JSXAttributeItem::Attribute(a) = attr else {
            continue;
        };
        let oxc_ast::ast::JSXAttributeName::Identifier(name) = &a.name else {
            continue;
        };
        if name.name != "key" {
            continue;
        }
        let Some(oxc_ast::ast::JSXAttributeValue::ExpressionContainer(container)) = &a.value else {
            continue;
        };
        if let JSXExpression::StaticMemberExpression(member) = &container.expression {
            if let Expression::Identifier(obj) = &member.object {
                if obj.name == item_binding {
                    return Some(member.property.name.to_string());
                }
            }
        }
    }
    None
}

fn extract_member_path(expr: &Expression<'_>) -> Result<Vec<String>, String> {
    match expr {
        Expression::Identifier(id) => Ok(vec![id.name.to_string()]),
        Expression::StaticMemberExpression(member) => {
            let mut path = extract_member_path(&member.object)?;
            path.push(member.property.name.to_string());
            Ok(path)
        }
        Expression::ParenthesizedExpression(p) => extract_member_path(&p.expression),
        _ => Err("complex member access target is not supported".to_string()),
    }
}

fn expr_kind_label(expr: &Expression<'_>) -> &'static str {
    match expr {
        Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_) => "closure",
        Expression::ObjectExpression(_) => "object literal",
        Expression::ArrayExpression(_) => "array literal",
        Expression::NewExpression(_) => "`new` expression",
        Expression::AwaitExpression(_) => "`await` expression",
        Expression::AssignmentExpression(_) => "assignment",
        Expression::UpdateExpression(_) => "mutation (`++`/`--`)",
        Expression::ComputedMemberExpression(_) => "computed index access",
        Expression::JSXFragment(_) => "JSX fragment",
        _ => "expression",
    }
}

// Keep `MemberExpression` and `JSXChild` unused warnings away if not needed directly.
#[allow(dead_code)]
fn _assert_ast_imports(_: Option<&MemberExpression<'_>>, _: Option<&JSXChild<'_>>) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_typed_props_and_nested_records() {
        let src = r#"
import { View, Text } from '@hozo/core'

interface LegItem {
  id: string
  code: string
  minutes: number
}

interface FlightProps {
  flight: string
  gate?: string
  delayed: boolean
  legs: LegItem[]
}

export function FlightCard({ flight, gate, delayed, legs }: FlightProps) {
  const status = delayed ? 'Delayed' : 'On time'
  return <View><Text>{flight} {status} {gate}</Text></View>
}
"#;
        let components = analyze_widget_components(src);
        assert_eq!(components.len(), 1);
        let comp = &components[0];
        assert!(comp.diagnostics.is_empty(), "{:?}", comp.diagnostics);
        assert_eq!(comp.name, "FlightCard");
        assert_eq!(comp.data_type_name, "FlightData");
        assert_eq!(comp.fields.len(), 4);
        assert_eq!(comp.auxiliary_records.len(), 1);
        assert_eq!(comp.auxiliary_records[0].0, "LegItem");
        assert!(comp.local_consts.contains_key("status"));
        assert!(comp.root_span.is_some());
    }

    #[test]
    fn diagnoses_react_hooks_and_imperative_statements() {
        let src = r#"
import { useState, useEffect } from 'react'
import { View, Text } from '@hozo/core'

export function BadWidget({ count }: { count: number }) {
  const [n, setN] = useState(count)
  useEffect(() => {}, [])
  return <View><Text>{n}</Text></View>
}
"#;
        let components = analyze_widget_components(src);
        assert_eq!(components.len(), 1);
        let msgs: Vec<&str> = components[0]
            .diagnostics
            .iter()
            .map(|d| d.message.as_str())
            .collect();
        assert!(
            msgs.iter().any(|m| m.contains("useState")),
            "expected useState diagnostic: {msgs:?}"
        );
        assert!(
            msgs.iter().any(|m| m.contains("useEffect")),
            "expected useEffect diagnostic: {msgs:?}"
        );
    }

    #[test]
    fn parses_declarative_expressions_and_map_loop() {
        let raw = "{items.map((item) => <View key={item.id}><Text>{item.name}</Text></View>)}";
        let expr = parse_widget_expression(
            raw,
            100,
            SourceSpan {
                start: 100,
                end: 173,
            },
        )
        .unwrap();
        match expr {
            WidgetExpr::MapLoop {
                item_binding,
                key_field,
                ..
            } => {
                assert_eq!(item_binding, "item");
                assert_eq!(key_field.as_deref(), Some("id"));
            }
            other => panic!("expected MapLoop, got {other:?}"),
        }

        let err = parse_widget_expression("{formatDate(now)}", 0, SourceSpan { start: 0, end: 17 })
            .unwrap_err();
        assert!(err.message.contains("arbitrary JS function calls"));
    }
}
