---
title: "Bash & POSIX Shell Scripting Best Practices (Strict Mode, Quoting, Traps & ShellCheck)"
category: language
tags: [language, bash, shell, sh, zsh, cli, automation, devops, shellcheck]
summary: "Comprehensive Bash & POSIX shell scripting guide covering set -euo pipefail, double-quoted expansions & arrays, [[ ]] conditionals & local variables, trap EXIT cleanup with mktemp, null-delimited file loops, safe pipelines, getopts CLI design, and the >100-line migration stop-rule."
isCore: false
patterns:
  - patternName: "Strict Mode Header (#!/usr/bin/env bash + set -euo pipefail) & ShellCheck Gate"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "bash script continuing silently after failed command or typoed variable name",
        "missing set -euo pipefail masking failed pipe stage in CI script",
        "unlinted shell script shipping syntax or quoting bugs without ShellCheck",
      ]
    whenToUse: "Begin every Bash script with `#!/usr/bin/env bash` and `set -euo pipefail` (fail on error, unset variables, and pipe failures), and lint every `.sh` file with `shellcheck` in CI."
    stopRule: "When a specific command is intentionally allowed to fail under `set -e`, handle it explicitly (`if cmd; then ...; fi` or `cmd || true`) rather than turning off `set -e` globally."
  - patternName: 'Double-Quoted Expansions ("$var") & Bash Arrays ("${args[@]}") Over Word-Splitting'
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "unquoted bash variable causing word splitting or glob expansion on filenames with spaces",
        "storing CLI flags in a plain string instead of a Bash array",
        "dangerous eval on dynamic shell command string",
      ]
    whenToUse: 'Double-quote every parameter and command substitution (`"$file"`, `"$(dirname "$path")"`), store dynamic argument lists in Bash arrays (`args=(--flag "$val")` expanded as `"${args[@]}"`), and never use `eval` on external input.'
    stopRule: "Only leave a variable unquoted when intentional word splitting is explicitly documented—and even then, prefer an array."
  - patternName: "Modern [[ ... ]] Conditionals, (( ... )) Arithmetic & Explicit local Function Variables"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "single bracket [ $var = foo ] crashing when variable is empty",
        "bash function mutating global variables accidentally due to missing local",
        "legacy backticks instead of nestable $(...) command substitution",
      ]
    whenToUse: "In Bash, use `[[ ... ]]` for string/file/regex tests, `(( count += 1 ))` for integer arithmetic, `$(...)` instead of legacy backticks, and declare every function variable with `local` (splitting `local out; out=$(cmd)` so `local` does not mask exit codes)."
    stopRule: 'When targeting strict POSIX `/bin/sh` (e.g., Alpine without Bash), stick to POSIX `[ "$var" = "foo" ]` and verify with `shellcheck -s sh`.'
  - patternName: "Deterministic Cleanup via trap ... EXIT & Secure mktemp Temporary Paths"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "hardcoded /tmp/myscript.tmp predictable temp file symlink race vulnerability",
        "script leaving stale temporary directories or lockfiles behind on Ctrl+C or error",
      ]
    whenToUse: 'Allocate temporary files/directories strictly via `tmp_dir=$(mktemp -d)` and register `trap ''rm -rf "$tmp_dir"'' EXIT` immediately so cleanup runs on normal exit, errors, and interrupts.'
    stopRule: 'Never run `rm -rf "/$var"` without verifying the variable is non-empty (`rm -rf "${tmp_dir:?}"`).'
  - patternName: "Null-Delimited File Iteration (find -print0 + IFS= read -r -d '') Over ls Parsing"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "parsing ls output in bash for loop breaking on filenames with spaces or newlines",
        "unprotected read stripping backslashes or leading whitespace",
      ]
    whenToUse: "Iterate files safely with shell globs (`for f in ./*.log; do ...; done` with `shopt -s nullglob`) or `find ... -print0 | while IFS= read -r -d '' file; do ...; done`—never `for f in $(ls)`."
    stopRule: "Always pass `-r` and `IFS=` to `read` when reading lines or file paths."
  - patternName: "Safe Subprocess Pipelines, Command Existence Checks (command -v) & Bounded Timeouts"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "using non-portable which instead of POSIX command -v to check installed tools",
        "network curl or build command hanging CI indefinitely without timeout",
        "unchecked cd failing and running destructive commands in wrong directory",
      ]
    whenToUse: 'Check required tools upfront via `command -v jq >/dev/null 2>&1`, pass explicit timeouts (`curl --fail --show-error --silent --max-time 15`), and always guard `cd "$dir" || exit 1`.'
    stopRule: "Never pipe `curl ... | bash` without verifying cryptographic checksums or pinned release artifacts."
  - patternName: "Clear CLI Usage, getopts Flag Parsing, Meaningful Exit Codes & stderr Diagnostics"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "printing error messages to stdout corrupting piped JSON or text output",
        "undocumented positional $1 $2 arguments with no --help usage message",
      ]
    whenToUse: "Send diagnostic logs and errors to `stderr` (`printf 'error: %s\\n' \"$msg\" >&2`), parse flags cleanly via `getopts` (or a `case` loop for long flags), support `-h`/`--help`, and return non-zero exit codes on failure."
    stopRule: "Never swallow stderr blindly with `2>/dev/null` when diagnosing failing build or deployment steps."
  - patternName: "Shell Script Complexity Stop-Rule: Migrate >100-Line Data/API Logic to TypeScript/Python/Go"
    classification: Bash / Shell Idiom
    problemSignals:
      [
        "500-line bash script parsing complex JSON APIs and nested state machines",
        "fragile sed awk string surgery replacing structured JSON or YAML parsing",
      ]
    whenToUse: "Keep Bash focused on thin process orchestration and glue (`<= 100` lines); once a script needs complex data structures, JSON/HTTP logic, retries, or unit tests, rewrite it in TypeScript, Python, or Go."
    stopRule: "Never build mission-critical business logic or multi-service orchestrators in raw Bash."
---

# Bash & POSIX Shell Scripting Best Practices

Grounded in the complete Bash / Shell scripting curriculum and `shellcheck` engineering standards. Safe shell scripts are **strict-mode, fully quoted, cleanup-trapped, and small**.

## 1. Strict Mode & `shellcheck`

```bash
#!/usr/bin/env bash
set -euo pipefail
```

Run `shellcheck` on every shell script in CI so quoting, unset-variable, and portability bugs fail before merge.

## 2. Always Double-Quote & Use Arrays

```bash
args=(--archive --verbose)
if [[ -n "${EXCLUDE_DIR:-}" ]]; then
  args+=(--exclude "$EXCLUDE_DIR")
fi
rsync "${args[@]}" "$src_dir/" "$dst_dir/"
```

## 3. `[[ ... ]]`, `(( ... ))` & `local` Variables

- Use `[[ $status == "ready" ]]` and `(( retries += 1 ))` in Bash.
- Declare `local output` on its own line before `output=$(my_command)` so `local` does not mask a non-zero exit code under `set -e`.

## 4. `mktemp` & `trap ... EXIT` Cleanup

```bash
tmp_dir=$(mktemp -d)
cleanup() {
  rm -rf "${tmp_dir:?}"
}
trap cleanup EXIT
```

## 5. Safe File Iteration (Never Parse `ls`)

```bash
while IFS= read -r -d '' file; do
  printf 'Processing %s\n' "$file"
done < <(find "$target_dir" -type f -name '*.json' -print0)
```

## 6. Tool Checks, Timeouts & Safe `cd`

- Check dependencies with `command -v jq >/dev/null 2>&1 || { printf 'jq required\n' >&2; exit 1; }`.
- Use `curl --fail --silent --show-error --max-time 15` and guard every `cd "$dir" || exit 1`.

## 7. `getopts`, `stderr` & Exit Codes

- Write all errors to `>&2` so `stdout` remains clean for downstream pipes, and exit non-zero on invalid flags or failed preconditions.

## 8. The 100-Line Stop-Rule

- Bash excels at short glue scripts. Once a script exceeds ~100 lines or requires structured JSON/HTTP/error handling, move it to **TypeScript, Python, or Go** with automated unit tests.
