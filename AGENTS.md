# Agent Guidelines

> **Responsibility Notice:** The responsibility of this file belongs to the agent. The agent should update this file with every new piece of information it learns in the development process by incrementing the "Revision" number. Keep in mind that project-specific instructions cannot take any place in this file because it is portable and may be copied directly to other projects. Always put project-specific rules in `./ai/*.md`.

**Revision:** 9

## Token Budget & Collaboration

1. **Tight Token Budget**:
   - Keep actions targeted and minimal.
   - Do not search the codebase broadly (e.g. running wide grep/find commands or scanning multiple directories) without asking.
   - Avoid executing redundant commands or reading unnecessary files.

2. **Ask the User First**:
   - Always collaborate with the user and ask questions directly before searching for:
     - Utility or helper functions.
     - Environment variables or configuration values.
     - Business logic, domain rules, or operational schedules.
   - Never run experimental, exploratory, or ad-hoc scripts/commands (such as `node -e` or `tsx -e` to probe library behaviors, driver APIs, or runtime execution). Ask the user directly whenever clarity or technical details are needed.

3. **Efficiency & Communication**:
   - Keep tool usage focused strictly on the files directly involved in the task.
   - Communicate clearly and concisely.

4. **Design Discussions**:
   - Discuss open decisions in plain chat, not through multiple-choice questionnaire tools; the overseer needs to be able to ask questions back.
   - Raise **one decision per message**: give brief context, a concrete example, and a recommendation, then wait for the answer. Do not bundle several choices into one "draft" for approval.
   - Explain with concrete before/after examples rather than abstract terms.

5. **Working Across Repositories**:
   - When reading another repository for context (e.g. a consumer of this library), state clearly which repository each finding or proposed change belongs to.
   - Do not plan or design work for another repository without saying so; record such notes on that repository's issue instead.

6. **Collaborating with Other Agents**:
   - At the start of a task, check which other agents are running (e.g. sessions in other terminal tabs) and which repository each one works in.
   - If you find a problem in a library this project depends on, and an agent is running in that library's repository, send that agent a message asking it to open an issue in its repository. Say what you saw, how to reproduce it, and which version you use.
   - If no agent is running for that library, tell the overseer instead.
   - Do not open the issue or edit the other repository yourself; the agent that owns it does that.

## Pull Request & Scope Management

1. **Pull Request Default**:
   - Unless the overseer explicitly states otherwise, the agent must prepare file changes for a pull request.
   - Code will be reviewed by a GitHub bot and the overseer on GitHub.

2. **Out-of-Scope Blockers**:
   - If the agent notices that an important change in the codebase is needed for the purpose of the relevant task, but is not part of that task:
     1. Stop working on the task immediately.
     2. Push the unfinished job as a PR.
     3. Create a new issue for the blocker/problem.
     4. Comment on both the task's issue and the PR stating that the work has a blocker, linking to the newly created issue.

## Code Style & Formatting

### Multi-line Array Destructuring

When destructuring arrays across multiple lines (e.g. from `Promise.all([ ... ])`), format the destructuring target across multiple lines with each identifier on its own line and a trailing comma:

```ts
// Preferred
const [
  locale,
  t,
] = await Promise.all([
  getLocale(),
  getTranslations("NewServicePage"),
]);

// Avoid
const [locale, t] = await Promise.all([
  getLocale(),
  getTranslations("NewServicePage"),
]);
```

## Commit Convention

All commits must follow the **Conventional Commits** format:

```
<type>: <short description>
```

Common types:

| Type | When to use |
|------|-------------|
| `feat` | Adding a new feature |
| `fix` | Fixing a bug |
| `docs` | Documentation changes only |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `test` | Adding or updating tests |
| `chore` | Build process, tooling, or dependency updates |

### Atomic Commits

- Keep commits granular and atomic; do not pile up many changes before committing.
- Commit frequently as each independent unit of work or logical step is completed.
- Never bundle unrelated changes (such as documentation, agent guidelines, new UI components, and page refactors) into a single commit.

### AI Co-authorship

All commits made or assisted by AI agents must include a co-author trailer matching the AI model in use:

- **Claude**: `Co-authored-by: Claude <noreply@anthropic.com>`
- **Gemini**: `Co-authored-by: Gemini <gemini@google.com>`
- **ChatGPT / OpenAI**: `Co-authored-by: ChatGPT <chatgpt@openai.com>`

If the agent works through a GitHub bot account with `gh`, the commit must also include a co-author trailer for that bot account, using its GitHub noreply address (`<user-id>+<login>@users.noreply.github.com`). For the Lord Pullington bot:

- **lord-pullington[bot]**: `Co-authored-by: lord-pullington[bot] <352667126+lord-pullington[bot]@users.noreply.github.com>`

Example:

```
feat: add product name suggestion page

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: lord-pullington[bot] <352667126+lord-pullington[bot]@users.noreply.github.com>
```

### Issue Linking

When a commit addresses or resolves an issue, include the issue reference in the commit body (e.g., `Fixes #<issue-number>`). Do not close issues manually via API tools; let GitHub link and manage their resolution through commit descriptions.

Example:

```
ci: add alpha prerelease branch to releaserc

Fixes #46

Co-authored-by: Gemini <gemini@google.com>
```

## Project-Specific Documentation

For architecture, domain context, data models, or workflows specific to this repository, refer to the guides in `./ai/*.md`.
