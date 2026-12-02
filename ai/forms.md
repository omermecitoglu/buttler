# Form Validation Errors

How a form action's result reaches the screen, and what to put in a form's `messages` map. Getting this wrong shows raw codes like `too_small` to the user (#180).

## What the action returns

`defineFormAction` from `@omer-x/next-form-actions` (v2) resolves to a `FormActionState<Data>`:

| Result | When |
|--------|------|
| `{ status: "success", data }` | The action returned normally. `data` is what it returned, e.g. `"saved"` or `"recreated"` |
| `{ status: "failure", fieldErrors, message? }` | The schema failed (`fieldErrors`), or the action called `displayMessage(type, text)` (`message`) |

`fieldErrors` are keyed by the full path of the field (`"links.0.alias"`), and each field has a **list** of errors, `{ code, params? }`. The codes are written as they are, never upper-cased:

| Zod issue | Code |
|-----------|------|
| `custom` (`refine`, `ctx.addIssue`) | The issue's message: `refine(..., "service_name_required")` → `service_name_required` |
| `too_small` / `too_big` | `too_small` / `too_big`. The message given to `.min(1, "...")` or `.max(...)` is dropped |
| `invalid_format` | `invalid_<format>`, e.g. `invalid_email`, `invalid_url` |
| `invalid_type` with an undefined value (a missing field) | `required` |
| Anything else, e.g. `invalid_value` from `z.enum` | The Zod code, e.g. `invalid_value` |

`displayMessage` only takes `"error"` and `"warning"`. Success is signaled by returning, so there is no success message.

## How `Form` shows them

`Form` (`src/components/ui/form.tsx`) wraps `BaseForm` from `@omer-x/tailwind-ui-kit/form`.

- The app doesn't use `BaseFormField`, so no field is registered and every field error is shown as a message box at the top of the form, like `message`. Its text is `messages[code]`, or the raw code.
- `successMessage(data)` is shown in a green box after a successful submission, until the next one. The forms that save or recreate use `data => messages[data]`.
- Use `onResult` for anything else on the result, e.g. `result.status === "success"` to close a modal.

A missing key in `messages` is never an error, the user just sees the raw code. Nothing warns about it.

## Conventions

- Use `refine` for field-specific messages, not `.min(1, "...")`. `requiredString` in `src/actions/service.ts` is the example.
- In `messages`, map the codes as written: schema errors (`service_name_required`, `too_small`) and `displayMessage` texts (`setup_failed`).
- A `jsonField` (`src/utils/jsonField.ts`) turns any error inside its JSON into one `custom` issue, so the field gets its single message, e.g. `invalid_ports`.
- Check the exact results in the action tests (`src/actions/*.test.ts`) with the helpers of `src/utils/formResults.ts`, e.g. `success("saved")` or `failure("create_failed")`, and map those codes in the form.
- A component that takes any action is generic over its data (`action: FormAction<Data>`), because a `FormAction<undefined>` doesn't accept an action that returns `never` or `"saved"`.
