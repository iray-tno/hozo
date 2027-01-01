//! An opt-in collect/prepare/emit boundary. Retain owned IR, never an AST
//! allocator or a token into a global compiler cache. Emit consumes it once.
use super::*;
use napi::bindgen_prelude::Either;

#[napi]
pub struct PreparedTailwindContext {
    pub(super) context: Box<hozo_ir::TailwindOrderContext>,
    // An immutable output capability, never a mutable compiler default.
    pub(super) ordered: bool,
    /// Keep authored order: a negative control for tests, never a project
    /// policy. Every other context without `ordered` uses the built-in order.
    pub(super) authored: bool,
}

pub(super) fn final_fingerprint(fingerprint: &str) -> String {
    format!("{}:{fingerprint}", hozo_ir::TAILWIND_SCALAR_ORDER_POLICY)
}

#[napi(object)]
pub struct TailwindRuleOrderEntry {
    pub candidate_id: u32,
    pub rule_id: u32,
}

#[napi(object)]
pub struct TailwindRuleOrder {
    pub fingerprint: String,
    pub rules: Vec<TailwindRuleOrderEntry>,
}

#[napi(object)]
pub struct TailwindRulePriorityEntry {
    pub candidate_id: u32,
    pub rule_id: u32,
    pub rank: Option<u32>,
    pub important: Option<bool>,
    pub specificity: Option<Vec<u32>>,
    pub reason: Option<String>,
}

#[napi(object)]
pub struct TailwindRulePriorities {
    pub fingerprint: String,
    pub rules: Vec<TailwindRulePriorityEntry>,
}

#[napi(catch_unwind)]
pub fn prepare_tailwind_context(snapshot: String) -> napi::Result<PreparedTailwindContext> {
    Ok(PreparedTailwindContext {
        context: tailwind_order::prepare(&snapshot)?,
        ordered: false,
        authored: false,
    })
}

/// The finite publisher creates this only after collecting all its inputs.
/// Ordinary per-file sessions retain their pass-through output policy.
#[napi(catch_unwind)]
pub fn prepare_final_tailwind_context(snapshot: String) -> napi::Result<PreparedTailwindContext> {
    Ok(PreparedTailwindContext {
        context: tailwind_order::prepare(&snapshot)?,
        ordered: true,
        authored: false,
    })
}

/// A context that keeps every input in its authored order, as compiles did
/// before Tailwind's order became the default. Tests use it as a negative
/// control -- the output a vanished final context would fall back to -- and
/// nothing else should.
#[napi(catch_unwind)]
pub fn prepare_authored_tailwind_context(
    snapshot: String,
) -> napi::Result<PreparedTailwindContext> {
    Ok(PreparedTailwindContext {
        context: tailwind_order::prepare(&snapshot)?,
        ordered: false,
        authored: true,
    })
}

/// An ordered context for a compile with no project CSS: every class's
/// descriptor is built from the Tailwind facts compiled into Hozo
/// (`hozo_ir::builtin_tailwind_snapshot`), choosing between a root's bodies
/// by the writes Hozo parses for the class. A class it cannot describe keeps
/// its input in authored order, as an ungenerated class does in a project.
#[napi(catch_unwind)]
pub fn prepare_builtin_tailwind_context(
    candidates: Vec<String>,
) -> napi::Result<PreparedTailwindContext> {
    Ok(PreparedTailwindContext {
        context: Box::new(
            hozo_parser::builtin_tailwind_context(candidates.iter().map(String::as_str))
                .map_err(napi::Error::from_reason)?,
        ),
        ordered: true,
        authored: false,
    })
}

/// For each class, the first reason React Native refuses one of the writes
/// Hozo parses for it, or nothing when every write lowers (or none parses).
/// Measurement only (`scripts/tailwind-order-inventory.mjs`): it separates a
/// barrier Native could not express anyway from one that holds back a value
/// it can.
#[napi(catch_unwind)]
pub fn tailwind_classes_native_refusal(candidates: Vec<String>) -> Vec<Option<String>> {
    candidates
        .iter()
        .map(|name| {
            hozo_parser::resolve_class_name(name).and_then(|utility| {
                utility
                    .groups
                    .iter()
                    .flat_map(|(_, properties)| properties)
                    .find_map(|write| {
                        write
                            .unsupported_on_native()
                            .or_else(|| write.not_wired_on_native())
                    })
            })
        })
        .collect()
}

/// Whether every write Hozo parses for each class is in the ranked domain.
/// Measurement only: any other write is a barrier regardless of the descriptor.
#[napi(catch_unwind)]
pub fn tailwind_classes_rankable(candidates: Vec<String>) -> Vec<bool> {
    candidates
        .iter()
        .map(|name| {
            hozo_parser::resolve_class_name(name).is_some_and(|utility| {
                let mut writes = utility.groups.iter().flat_map(|(_, properties)| properties);
                let mut any = false;
                writes.all(|write| {
                    any = true;
                    hozo_ir::scalar_tailwind_property(write)
                }) && any
            })
        })
        .collect()
}

#[napi]
impl PreparedTailwindContext {
    #[napi(getter, catch_unwind)]
    pub fn fingerprint(&self) -> String {
        if self.ordered {
            final_fingerprint(&self.context.snapshot().fingerprint)
        } else {
            self.context.snapshot().fingerprint.clone()
        }
    }

    /// Build-time namespace data, not a device sort or an assessment of which
    /// rules Hozo can lower. The native index is reused; JS receives a copy.
    #[napi(catch_unwind)]
    pub fn rule_order(&self) -> TailwindRuleOrder {
        TailwindRuleOrder {
            fingerprint: self.fingerprint(),
            rules: self
                .context
                .rules_in_emission_order()
                .map(|(candidate, rule)| TailwindRuleOrderEntry {
                    candidate_id: candidate.id,
                    rule_id: rule.id,
                })
                .collect(),
        }
    }

    /// The same assessed priorities the actual module plan consumes. Unknown
    /// shapes stay explicit; these IDs/ranks cannot cross context namespaces.
    #[napi(catch_unwind)]
    pub fn rule_priorities(&self) -> TailwindRulePriorities {
        TailwindRulePriorities {
            fingerprint: self.fingerprint(),
            rules: self
                .context
                .rules_in_emission_order()
                .map(|(candidate, rule)| {
                    let mut entry = TailwindRulePriorityEntry {
                        candidate_id: candidate.id,
                        rule_id: rule.id,
                        rank: None,
                        important: None,
                        specificity: None,
                        reason: None,
                    };
                    match self.context.rule_priority(candidate, rule.id) {
                        Some(Ok(priority)) => {
                            entry.rank = Some(priority.rank as u32);
                            entry.important = Some(priority.important);
                            entry.specificity = Some(priority.specificity.to_vec());
                        }
                        Some(Err(reason)) => entry.reason = Some(reason.reason().into()),
                        None => entry.reason = Some("uncollected-rule-priority".into()),
                    }
                    entry
                })
                .collect(),
        }
    }

    /// Completeness is checked once before any module is consumed. A
    /// not-generated entry is collected; a missing one is not rank zero.
    #[napi(catch_unwind)]
    pub fn require_candidates(&self, candidates: Vec<String>) -> napi::Result<()> {
        for name in candidates {
            if self.context.lookup(&name).is_none() {
                return Err(napi::Error::from_reason(format!(
                    "Tailwind ordering context did not collect {name}"
                )));
            }
        }
        Ok(())
    }
}

struct ParsedModule {
    source: String,
    parsed: hozo_parser::ParseOutput,
    theme: Arc<Theme>,
}

fn candidates(state: &Option<ParsedModule>) -> napi::Result<Vec<String>> {
    let state = state.as_ref().ok_or_else(consumed)?;
    Ok(parsed_candidates(&state.parsed)
        .map(str::to_owned)
        .collect())
}

fn parsed_candidates(parsed: &hozo_parser::ParseOutput) -> impl Iterator<Item = &str> {
    parsed
        .roots
        .iter()
        .find_map(|root| root.tailwind_units.as_deref())
        .into_iter()
        .flat_map(|units| units.iter())
        .map(|(_, name)| name)
}

fn finish_web_attempt(
    mut prepared: PreparedWebModule,
    context: &PreparedTailwindContext,
) -> napi::Result<Either<Vec<CompiledComponent>, PreparedWebModule>> {
    let state = prepared.state.as_ref().ok_or_else(consumed)?;
    // Inspect the real parse, not the lexical universe supplied by an adapter.
    // A miss returns this very IR; emitting an incomplete context or parsing
    // again would respectively lose correctness or the intended fast path.
    if complete_in_context(state, context) {
        Ok(Either::A(prepared.emit(context)?))
    } else {
        Ok(Either::B(prepared))
    }
}

fn complete_in_context(state: &ParsedModule, context: &PreparedTailwindContext) -> bool {
    parsed_candidates(&state.parsed).all(|name| context.context.lookup(name).is_some())
}

fn finish_native_attempt(
    mut prepared: PreparedNativeModule,
    context: &PreparedTailwindContext,
) -> napi::Result<Either<CompiledNativeModule, PreparedNativeModule>> {
    let state = prepared.state.as_ref().ok_or_else(consumed)?;
    if complete_in_context(state, context) {
        Ok(Either::A(prepared.emit(context)?))
    } else {
        Ok(Either::B(prepared))
    }
}

fn consumed() -> napi::Error {
    napi::Error::from_reason("Prepared module has already been emitted or disposed")
}

#[napi]
pub struct PreparedWebModule {
    state: Option<ParsedModule>,
    evidence: bool,
    capture: bool,
    owner_class: bool,
    state_slot: bool,
}

#[napi]
impl PreparedWebModule {
    #[napi(getter, catch_unwind)]
    pub fn candidates(&self) -> napi::Result<Vec<String>> {
        candidates(&self.state)
    }

    /// Bundlers must discover imports before their graph is complete. Borrow
    /// the owned parse for the existing output; keep the final emit one-shot.
    /// No allocator/AST clone or second source parse is retained here.
    #[napi(catch_unwind)]
    pub fn preview(&mut self) -> napi::Result<Vec<CompiledComponent>> {
        let state = self.state.as_mut().ok_or_else(consumed)?;
        let _widths = hozo_parser::enter_project_widths(&state.theme);
        Ok(emit_web(
            &state.source,
            &state.theme,
            &mut state.parsed,
            WebModuleOptions {
                compat: hozo_parser::ReactNativeCompat::OnlyFromOwner,
                evidence: self.evidence,
                owner_class: self.owner_class,
                state_slot: self.state_slot,
                tailwind: TailwindPlanOptions::default(),
                // Applied when the module was parsed.
                control_names: None,
                surface_contrast: None,
            },
        ))
    }

    #[napi(catch_unwind)]
    pub fn emit(
        &mut self,
        context: &PreparedTailwindContext,
    ) -> napi::Result<Vec<CompiledComponent>> {
        let mut state = self.state.take().ok_or_else(consumed)?;
        let _widths = hozo_parser::enter_project_widths(&state.theme);
        Ok(emit_web(
            &state.source,
            &state.theme,
            &mut state.parsed,
            WebModuleOptions {
                // Only a parsing choice; the already-owned parse is emitted.
                compat: hozo_parser::ReactNativeCompat::OnlyFromOwner,
                evidence: self.evidence,
                owner_class: self.owner_class,
                state_slot: self.state_slot,
                tailwind: TailwindPlanOptions {
                    context: Some(&context.context),
                    capture: self.capture,
                    ordered: context.ordered,
                    authored: context.authored,
                },
                control_names: None,
                surface_contrast: None,
            },
        ))
    }

    #[napi(catch_unwind)]
    pub fn dispose(&mut self) {
        self.state = None;
    }
}

#[napi]
pub struct PreparedNativeModule {
    state: Option<ParsedModule>,
    options: NativeCompileOptions,
}

#[napi]
impl PreparedNativeModule {
    #[napi(getter, catch_unwind)]
    pub fn candidates(&self) -> napi::Result<Vec<String>> {
        candidates(&self.state)
    }

    #[napi(catch_unwind)]
    pub fn emit(
        &mut self,
        context: &PreparedTailwindContext,
    ) -> napi::Result<CompiledNativeModule> {
        let mut state = self.state.take().ok_or_else(consumed)?;
        let _widths = hozo_parser::enter_project_widths(&state.theme);
        Ok(emit_native_module(
            &state.source,
            &state.theme,
            &mut state.parsed,
            NativeModuleOptions {
                source_evidence: self.options.source_evidence.unwrap_or(false),
                owner_style: self.options.owner_style.unwrap_or(false),
                owner_facts: self.options.owner_facts()?,
                owner_events: self.options.owner_events()?,
                owner_split_text: self.options.owner_text.is_some(),
                text_reference: self.options.text_reference.unwrap_or(false),
                text_unified: self.options.text_unified.unwrap_or(false),
                tailwind: TailwindPlanOptions {
                    context: Some(&context.context),
                    capture: self.options.tailwind_plan.unwrap_or(false),
                    ordered: context.ordered,
                    authored: context.authored,
                },
                ..Default::default()
            },
        ))
    }

    #[napi(catch_unwind)]
    pub fn dispose(&mut self) {
        self.state = None;
    }
}

#[napi(object)]
#[derive(Default)]
pub struct PreparedWebOptions {
    pub owner_class: Option<bool>,
    pub state_slot: Option<bool>,
    pub rehome_react_native: Option<bool>,
    pub tag_evidence: Option<bool>,
    pub tailwind_plan: Option<bool>,
}

#[napi]
impl Compiler {
    #[napi(catch_unwind)]
    pub fn compile_native_or_prepare(
        &self,
        source: String,
        context: &PreparedTailwindContext,
        bindings: Option<Vec<StylexExternalBinding>>,
        source_file: Option<String>,
        options: Option<NativeCompileOptions>,
    ) -> napi::Result<Either<CompiledNativeModule, PreparedNativeModule>> {
        finish_native_attempt(
            self.prepare_native_module(source, bindings, source_file, options)?,
            context,
        )
    }

    #[napi(catch_unwind)]
    pub fn compile_web_or_prepare(
        &self,
        source: String,
        context: &PreparedTailwindContext,
        bindings: Option<Vec<StylexExternalBinding>>,
        options: Option<PreparedWebOptions>,
    ) -> napi::Result<Either<Vec<CompiledComponent>, PreparedWebModule>> {
        // A local Rust owner is cheap; only a completeness miss crosses NAPI
        // as a retained handle with candidate marshalling and later emission.
        finish_web_attempt(self.prepare_web_module(source, bindings, options), context)
    }

    #[napi(catch_unwind)]
    pub fn prepare_web_module(
        &self,
        source: String,
        bindings: Option<Vec<StylexExternalBinding>>,
        options: Option<PreparedWebOptions>,
    ) -> PreparedWebModule {
        let _widths = hozo_parser::enter_project_widths(&self.theme);
        let options = options.unwrap_or_default();
        let bindings = external_bindings(bindings);
        let compat = if options.rehome_react_native.unwrap_or(false) {
            hozo_parser::ReactNativeCompat::Lower
        } else {
            hozo_parser::ReactNativeCompat::OnlyFromOwner
        };
        let parsed = parse_web(
            &source,
            self.sources.as_deref(),
            Some((&self.stylex, &bindings)),
            compat,
            Some(&self.control_names),
            Some((&self.surface_contrast, &self.theme)),
            &self.class_helpers,
        );
        PreparedWebModule {
            state: Some(ParsedModule {
                source,
                parsed,
                theme: self.theme.clone(),
            }),
            evidence: options.tag_evidence.unwrap_or(false),
            capture: options.tailwind_plan.unwrap_or(false),
            owner_class: options.owner_class.unwrap_or(false),
            state_slot: options.state_slot.unwrap_or(false),
        }
    }

    #[napi(catch_unwind)]
    pub fn prepare_native_module(
        &self,
        source: String,
        bindings: Option<Vec<StylexExternalBinding>>,
        source_file: Option<String>,
        options: Option<NativeCompileOptions>,
    ) -> napi::Result<PreparedNativeModule> {
        let _widths = hozo_parser::enter_project_widths(&self.theme);
        let options = options.unwrap_or_default();
        options.validate_owner_style()?;

        let bindings = external_bindings(bindings);
        let parsed = parse_native_module(
            &source,
            self.sources.as_deref(),
            Some((&self.stylex, &bindings)),
            source_file.as_deref(),
            &self.text_forwarding,
            Some(&self.control_names),
            Some((&self.surface_contrast, &self.theme)),
            &self.class_helpers,
        );
        Ok(PreparedNativeModule {
            state: Some(ParsedModule {
                source,
                parsed,
                theme: self.theme.clone(),
            }),
            options,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn context() -> PreparedTailwindContext {
        PreparedTailwindContext {
            context: Box::new(
                hozo_ir::TailwindOrderContext::new(hozo_ir::portable_tailwind_snapshot()).unwrap(),
            ),
            ordered: false,
            // The authored-order control the ordered emission is compared to.
            authored: true,
        }
    }

    #[test]
    fn web_preview_borrows_the_same_ir_until_final_emit_or_disposal() {
        let compiler = Compiler::new(None, None);
        let source = "import {Pressable} from '@hozo/core';const A=()=> <Pressable className=\"p-4 p-2 focus:bg-blue-500\"/>";
        let mut module = compiler.prepare_web_module(source.into(), None, None);
        let before = module.state.as_ref().unwrap().parsed.roots[0]
            .node
            .style
            .as_ptr();
        let first = module.preview().unwrap();
        let second = module.preview().unwrap();
        assert_eq!(first[0].jsx, second[0].jsx);
        assert_eq!(first[0].css, second[0].css);
        assert_eq!(
            module.state.as_ref().unwrap().parsed.roots[0]
                .node
                .style
                .as_ptr(),
            before
        );
        let mut final_context = context();
        final_context.ordered = true;
        let output = module.emit(&final_context).unwrap();
        assert_eq!(first[0].jsx, output[0].jsx);
        // A preview has no project context and already uses the built-in
        // Tailwind order, which agrees with this final context.
        assert_eq!(first[0].css, output[0].css);
        assert!(module.preview().is_err());
        assert!(module.emit(&final_context).is_err());
        module.dispose();
        let mut discarded = compiler.prepare_web_module(source.into(), None, None);
        discarded.preview().unwrap();
        discarded.dispose();
        assert!(discarded.preview().is_err());
    }

    #[test]
    fn ready_web_context_emits_without_returning_a_retained_handle() {
        let compiler = Compiler::new(None, None);
        let result = compiler
            .compile_web_or_prepare(
                "const el=<View className=\"p-2\"/>".into(),
                &context(),
                None,
                None,
            )
            .unwrap();
        let Either::A(output) = result else {
            panic!("a complete context must return emitted components");
        };
        assert!(output[0].css.contains("8px"));
    }

    #[test]
    fn ready_native_context_returns_the_complete_module_and_validates_options() {
        let compiler = Compiler::new(None, None);
        let Either::A(output) = compiler
            .compile_native_or_prepare(
                "const el=<View className=\"p-2\"/>".into(),
                &context(),
                None,
                None,
                None,
            )
            .unwrap()
        else {
            panic!("a complete Native parse must not return a retained handle");
        };
        assert!(output.components[0].styles.contains("8"));
        assert!(compiler
            .compile_native_or_prepare(
                "".into(),
                &context(),
                None,
                None,
                Some(NativeCompileOptions {
                    text_reference: Some(true),
                    text_unified: Some(true),
                    ..Default::default()
                }),
            )
            .is_err());
    }

    #[test]
    fn ready_and_retained_web_paths_keep_the_explicit_class_carrier() {
        let compiler = Compiler::new(None, None);
        let options = || {
            Some(PreparedWebOptions {
                owner_class: Some(true),
                ..Default::default()
            })
        };
        let Either::A(output) = compiler
            .compile_web_or_prepare(
                "const el=<View className=\"p-2\"/>".into(),
                &context(),
                None,
                options(),
            )
            .unwrap()
        else {
            panic!("complete context must emit directly")
        };
        assert_eq!(output[0].owner_class.as_ref().unwrap().class_name, "hozo-0");
        let Either::B(mut retained) = compiler
            .compile_web_or_prepare(
                "const el=<View className=\"p-3\"/>".into(),
                &context(),
                None,
                options(),
            )
            .unwrap()
        else {
            panic!("missing context must retain the original parse")
        };
        assert_eq!(
            retained.preview().unwrap()[0]
                .owner_class
                .as_ref()
                .unwrap()
                .class_name,
            "hozo-0"
        );
        retained.dispose();
    }

    #[test]
    fn incomplete_native_context_retains_ir_and_text_options() {
        let compiler = Compiler::new(None, None);
        let mut prepared = compiler
            .prepare_native_module(
                "const el=<View className=\"p-3\"/>".into(),
                None,
                Some("Label.tsx".into()),
                Some(NativeCompileOptions {
                    text_unified: Some(true),
                    ..Default::default()
                }),
            )
            .unwrap();
        let state = prepared.state.as_mut().unwrap();
        let roots = state.parsed.roots.as_ptr();
        state.parsed.roots[0].node.style[0].property =
            StyleProperty::PaddingTop(hozo_ir::Dimension::Length(hozo_ir::Length::Px(123.0)));
        let Either::B(mut retained) = finish_native_attempt(prepared, &context()).unwrap() else {
            panic!("missing Native candidates must retain the original parse");
        };
        assert_eq!(
            retained.state.as_ref().unwrap().parsed.roots.as_ptr(),
            roots
        );
        assert!(matches!(
            retained.state.as_ref().unwrap().parsed.roots[0].node.style[0].property,
            StyleProperty::PaddingTop(hozo_ir::Dimension::Length(hozo_ir::Length::Px(123.0)))
        ));
        assert_eq!(retained.options.text_unified, Some(true));
        assert_eq!(retained.candidates().unwrap(), ["p-3"]);
        retained.dispose();
    }

    #[test]
    fn incomplete_ready_context_returns_the_exact_owned_parse() {
        let compiler = Compiler::new(None, None);
        let mut prepared =
            compiler.prepare_web_module("const el=<View className=\"p-3\"/>".into(), None, None);
        let state = prepared.state.as_mut().unwrap();
        let roots = state.parsed.roots.as_ptr();
        state.parsed.roots[0].node.style[0].property =
            StyleProperty::PaddingTop(hozo_ir::Dimension::Length(hozo_ir::Length::Px(123.0)));
        let Either::B(mut retained) = finish_web_attempt(prepared, &context()).unwrap() else {
            panic!("a missing candidate must preserve the parse, not emit or reparse");
        };
        assert_eq!(
            retained.state.as_ref().unwrap().parsed.roots.as_ptr(),
            roots
        );
        assert!(matches!(
            retained.state.as_ref().unwrap().parsed.roots[0].node.style[0].property,
            StyleProperty::PaddingTop(hozo_ir::Dimension::Length(hozo_ir::Length::Px(123.0)))
        ));
        assert_eq!(retained.candidates().unwrap(), ["p-3"]);
        retained.dispose();
    }

    #[test]
    fn emitted_web_uses_the_retained_ir_and_consumes_it_not_a_reparse() {
        let compiler = Compiler::new(None, None);
        let mut prepared =
            compiler.prepare_web_module("const el=<View className=\"p-2\"/>".into(), None, None);
        let state = prepared.state.as_mut().unwrap();
        assert!(Arc::ptr_eq(&compiler.theme, &state.theme));
        state.parsed.roots[0].node.style[0].property =
            StyleProperty::PaddingTop(hozo_ir::Dimension::Length(hozo_ir::Length::Px(123.0)));
        drop(compiler);
        let output = prepared.emit(&context()).unwrap();
        assert!(output[0].css.contains("123px"));
        assert!(prepared.state.is_none());
        assert!(prepared.emit(&context()).is_err());
        prepared.dispose();
        assert!(prepared.candidates().is_err());
    }

    #[test]
    fn native_disposal_is_idempotent_and_has_no_global_entry_to_leak() {
        let compiler = Compiler::new(None, None);
        let mut prepared = compiler
            .prepare_native_module(
                "const el=<View className=\"p-2\"/>".into(),
                None,
                None,
                None,
            )
            .unwrap();
        assert_eq!(prepared.candidates().unwrap(), ["p-2"]);
        prepared.dispose();
        prepared.dispose();
        assert!(prepared.state.is_none());
        assert!(prepared.emit(&context()).is_err());
        assert!(context().require_candidates(vec!["p-3".into()]).is_err());
        assert!(context()
            .require_candidates(vec!["notautility".into()])
            .is_ok());
    }

    #[test]
    fn common_scalar_ir_reaches_the_real_web_and_native_emitters_without_a_new_compile_flag() {
        let context = context();
        let compiler = Compiler::new(None, None);
        let outputs = |classes: &str, ordered: bool| {
            let source = format!("import {{Pressable}} from '@hozo/core'; const el=<Pressable className=\"{classes}\"/>;");
            let mut web = compiler.prepare_web_module(source.clone(), None, None);
            let mut native = compiler
                .prepare_native_module(source, None, None, None)
                .unwrap();
            if ordered {
                for parsed in [
                    &mut web.state.as_mut().unwrap().parsed,
                    &mut native.state.as_mut().unwrap().parsed,
                ] {
                    hozo_parser::order_module_tailwind(parsed, &context.context);
                    assert!(
                        parsed.roots[0].node.style.iter().any(|decl| matches!(
                            decl.source,
                            hozo_ir::StyleSource::TailwindOrdered { .. }
                        )),
                        "{:?}",
                        parsed.roots[0].node.style
                    );
                }
            }
            (web.emit(&context).unwrap(), native.emit(&context).unwrap())
        };
        let ascending = "p-2 p-4 focus:bg-blue-500 active:p-4";
        let reversed = "active:p-4 focus:bg-blue-500 p-4 p-2";
        let (expected_web, expected_native) = outputs(ascending, false);
        for classes in [ascending, reversed] {
            let (web, native) = outputs(classes, true);
            assert_eq!(web[0].css, expected_web[0].css, "{classes}");
            assert_eq!(
                native.components[0].styles, expected_native.components[0].styles,
                "{classes}"
            );
            assert!(web[0].diagnostics.is_empty());
            assert!(native.components[0].diagnostics.is_empty());
        }
        let (old_web, old_native) = outputs(reversed, false);
        assert_ne!(
            old_web[0].css, expected_web[0].css,
            "ordinary adapter output remains the control"
        );
        assert_ne!(
            old_native.components[0].styles,
            expected_native.components[0].styles
        );
    }
}
