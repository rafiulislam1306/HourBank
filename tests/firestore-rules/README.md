# Firestore rules tests

Emulator-based tests for `firestore.rules`, covering the "Dirty Dozen"
attack payloads in `security_spec.md` plus positive controls. These run
**only against the local Firestore emulator** — never a real project.

## Requirements

- Java (JDK 11+) — the Firestore emulator is a Java program.
- Node or Bun.
- Dev-only packages (kept out of the client bundle):

```sh
bun add -d @firebase/rules-unit-testing firebase-tools
```

## Run

```sh
bunx firebase emulators:exec --only firestore --project hourbank-rules-test \
  "node --test tests/firestore-rules/rules.test.mjs"
```

`firebase.json` at the repo root pins the emulator to `127.0.0.1:8080`
and points it at `firestore.rules`.

## CI

Once the GitHub App has the **workflows** permission (or the workflow file
is applied manually), add a job that installs a JDK, runs the command
above, and gates deploy on it. Suggested step:

```yaml
- uses: actions/setup-java@v4
  with: { distribution: temurin, java-version: '17' }
- run: bun add -d @firebase/rules-unit-testing firebase-tools
- run: bunx firebase emulators:exec --only firestore --project hourbank-rules-test "node --test tests/firestore-rules/rules.test.mjs"
```
