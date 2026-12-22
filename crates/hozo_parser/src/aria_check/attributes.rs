//! Direct aria-* props on Hozo nodes. The role check is separate because
//! even a control whose role is chosen at runtime can have a misspelled prop.

use hozo_ir::{Diagnostic, DiagnosticCode, Node, Severity, SourceSpan};

use crate::aria::{attribute_type, AttributeType};

pub(super) fn check(node: &Node, diagnostics: &mut Vec<Diagnostic>) {
    let props = &node.props.passthrough;
    let mut range = Range::default();
    for (index, prop) in props.iter().enumerate() {
        let Some(name) = prop.name.as_deref() else {
            continue;
        };
        if !name.starts_with("aria-") {
            continue;
        }
        let Some(kind) = attribute_type(name) else {
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::AriaUnknownAttribute,
                severity: Severity::Warning,
                message: format!("Unknown ARIA attribute `{name}`. Check the spelling."),
                span: prop.span.0,
            });
            continue;
        };
        let Some(value) = prop.literal.as_deref() else {
            continue;
        };
        // JSX is last-write-wins. A later spread can replace a literal,
        // whereas an earlier one cannot change the value written here.
        if props[index + 1..]
            .iter()
            .any(|later| later.is_spread || later.name.as_deref() == Some(name))
        {
            continue;
        }
        if let Some(expected) = mismatch(kind, value.trim()) {
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::AriaInvalidValue,
                severity: Severity::Warning,
                message: format!("Invalid value `{value}` for `{name}`. Expected {expected}."),
                span: prop.span.0,
            });
        } else {
            range.record(name, value.trim(), prop.span.0);
        }
    }
    // The RN value object can also supply these properties. Do not
    // assume which spelling reaches the platform when both are used.
    if node.props.accessibility_value.is_none() {
        range.check(diagnostics);
    }
}

type Reading = (f64, SourceSpan);

#[derive(Default)]
struct Range {
    min: Option<Reading>,
    max: Option<Reading>,
    now: Option<Reading>,
}

impl Range {
    fn record(&mut self, name: &str, value: &str, span: SourceSpan) {
        let slot = match name {
            "aria-valuemin" => &mut self.min,
            "aria-valuemax" => &mut self.max,
            "aria-valuenow" => &mut self.now,
            _ => return,
        };
        *slot = value.parse().ok().map(|number| (number, span));
    }

    fn check(self, diagnostics: &mut Vec<Diagnostic>) {
        // Compare only explicit bounds. Role defaults vary, and a reversed
        // interval is one mistake, not a second mistake in the current value.
        let (span, message) = match (self.min, self.max, self.now) {
            (Some((min, _)), Some((max, span)), _) if max < min => (
                span,
                format!("`aria-valuemax` ({max}) is below `aria-valuemin` ({min})."),
            ),
            (Some((min, _)), _, Some((now, span))) if now < min => (
                span,
                format!("`aria-valuenow` ({now}) is below `aria-valuemin` ({min})."),
            ),
            (_, Some((max, _)), Some((now, span))) if now > max => (
                span,
                format!("`aria-valuenow` ({now}) exceeds `aria-valuemax` ({max})."),
            ),
            _ => return,
        };
        diagnostics.push(Diagnostic {
            code: DiagnosticCode::AriaInvalidValue,
            severity: Severity::Warning,
            message,
            span,
        });
    }
}

// Reference targets can live outside the file.
fn mismatch(kind: AttributeType, value: &str) -> Option<String> {
    fn accepts(tokens: &[&str], word: &str) -> bool {
        tokens.iter().any(|s| s.eq_ignore_ascii_case(word))
    }
    match kind {
        AttributeType::Token(tokens) if !accepts(tokens, value) => {
            Some(format!("one of {}", tokens.join(", ")))
        }
        AttributeType::TokenList(tokens) => {
            let mut words = value.split_ascii_whitespace();
            let valid = !value.is_empty() && words.all(|s| accepts(tokens, s));
            (!valid).then(|| format!("space-separated tokens from {}", tokens.join(", ")))
        }
        AttributeType::Integer => {
            let digits = value.strip_prefix(['+', '-']).unwrap_or(value);
            (digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()))
                .then(|| "an integer".to_owned())
        }
        AttributeType::Number if !value.parse::<f64>().is_ok_and(f64::is_finite) => {
            Some("a finite number".to_owned())
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn warnings(props: &str) -> Vec<Diagnostic> {
        let source = format!("import {{ View }} from '@hozo/core'; const el = <View {props} />");
        crate::parse_tsx(&source)
            .diagnostics
            .into_iter()
            .filter(|d| {
                matches!(
                    d.code,
                    DiagnosticCode::AriaUnknownAttribute | DiagnosticCode::AriaInvalidValue
                )
            })
            .collect()
    }

    #[test]
    fn spelling_has_its_own_span_even_with_a_dynamic_role() {
        let source = r#"import { View } from '@hozo/core'
            const el = <View role={kind} aria-lable={label} />"#;
        let parsed = crate::parse_tsx(source);
        let warning = parsed
            .diagnostics
            .iter()
            .find(|d| d.code == DiagnosticCode::AriaUnknownAttribute)
            .unwrap();
        let span = warning.span;
        let attribute = &source[span.start as usize..span.end as usize];
        assert_eq!(attribute, "aria-lable={label}");
        assert!(warning.message.contains("aria-lable"));
    }

    #[test]
    fn invalid_literals_explain_the_expected_type() {
        for (props, expected) in [
            (r#"aria-expanded="yes""#, "false, true, undefined"),
            (r#"aria-busy="undefined""#, "false, true"),
            (r#"aria-checked="sometimes""#, "mixed"),
            (r#"aria-live="loud""#, "polite"),
            (r#"aria-relevant="text unknown""#, "additions"),
            (r#"aria-relevant="""#, "space-separated"),
            ("aria-level={1.5}", "integer"),
            (r#"aria-valuenow="NaN""#, "finite number"),
            (r#"aria-valuemin="10px""#, "finite number"),
        ] {
            let found = warnings(props);
            assert_eq!(found.len(), 1, "{props}: {found:?}");
            assert_eq!(found[0].code, DiagnosticCode::AriaInvalidValue);
            assert!(found[0].message.contains(expected), "{props}: {found:?}");
        }
    }

    #[test]
    fn compares_only_effective_bounds_and_reports_one_error_per_bad_range() {
        for (props, expected) in [
            ("aria-valuenow={120} aria-valuemax={100}", "exceeds"),
            (r#"aria-valuemin="-1" aria-valuenow={-1.5}"#, "below"),
            (
                "aria-valuemin={8} aria-valuemax={3} aria-valuenow={5}",
                "`aria-valuemax` (3) is below",
            ),
            (r#"aria-valuemax="no" aria-valuenow={120}"#, "finite number"),
            ("{...props} aria-valuenow={1} aria-valuemin={2}", "below"),
        ] {
            let found = warnings(props);
            assert_eq!(found.len(), 1, "{props}: {found:?}");
            assert!(found[0].message.contains(expected), "{props}: {found:?}");
        }
        for props in [
            "aria-valuemin={1} aria-valuemax={1} aria-valuenow={1}",
            "aria-valuenow={120}",
            "aria-valuenow={120} aria-valuemax={max}",
            "aria-valuenow={120} {...props} aria-valuemax={100}",
            "aria-valuemax={100} aria-valuenow={120} aria-valuenow={80}",
            "aria-valuemax={100} aria-valuenow={120} accessibilityValue={value}",
        ] {
            assert!(warnings(props).is_empty(), "{props}");
        }
    }

    #[test]
    fn valid_literals_and_unresolved_values_stay_quiet() {
        for props in [
            r#"aria-expanded="undefined" aria-hidden={false} aria-busy"#,
            r#"aria-checked="mixed" aria-pressed="undefined" aria-selected="FALSE""#,
            r#"aria-relevant="text  additions" aria-live="polite" aria-haspopup="true""#,
            r#"aria-rowcount="-1" aria-valuenow={1.5} aria-valuemax="1e3""#,
            r#"aria-rowindextext="First" aria-colindextext="Next" aria-describedby="a b""#,
            r#"data-aria-test="yes" aria-valuetext="anything" aria-expanded={open}"#,
            r#"aria-busy="yes" {...rest}"#,
            r#"aria-busy="yes" aria-busy="false""#,
        ] {
            assert!(warnings(props).is_empty(), "{props}");
        }
        assert_eq!(warnings(r#"{...rest} aria-busy="yes""#).len(), 1);
    }
}
