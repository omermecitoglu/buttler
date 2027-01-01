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
- Use `onResult` for side effects of the result, e.g. `result.status === "success"` to close a modal or clear an input.

A missing key in `messages` is never an error, the user just sees the raw code. Nothing warns about it.

## While the form submits

Don't wrap the action to track a pending state. `useFormSubmission()` from `@omer-x/tailwind-ui-kit/form` gives `pending` and the latest `result` to any component **inside** the form:

- `SubmitButton` (`src/components/ui/submit-button.tsx`) shows `pendingChildren` instead of its children, e.g. "Saving…", and the spinner instead of its `icon`.
- `PendingFieldset` (`src/components/ui/pending-fieldset.tsx`) disables the native fields inside it. `Checkbox` disables itself.
- `RecreateSubmit` takes a `pendingLabel`.

A field that must not be part of the form's markup is sent with a hidden input (e.g. `zoneId`), not with `formData.set` in a wrapper. Forms are never reset after a submission, so controlled inputs need no workaround. To clear a form after success, use `resetOnSuccess`.

## Checkboxes

- A single `Checkbox` is always submitted, as `"true"` or `"false"`. Its field in the schema is `z.boolean()`, which converts both, or `z.boolean().optional()` when the form doesn't always show it.
- In a `CheckboxGroup`, the `value` of every checked box is submitted under the `name` of the group, and nothing for the others. Read them with `z.array(z.string())`, or with `getAll(name)`.

## Conventions

- Use `refine` for field-specific messages, not `.min(1, "...")`. `requiredString` in `src/actions/service.ts` is the example.
- In `messages`, map the codes as written: schema errors (`service_name_required`, `too_small`) and `displayMessage` texts (`setup_failed`).
- A `jsonField` (`src/utils/jsonField.ts`) turns any error inside its JSON into one `custom` issue, so the field gets its single message, e.g. `invalid_ports`.
- Check the exact results in the action tests (`src/actions/*.test.ts`) with the helpers of `src/utils/formResults.ts`, e.g. `success("saved")` or `failure("create_failed")`, and map those codes in the form.
- A component that takes an action and doesn't read its data types it as `action: FormAction<unknown>`, which accepts every action. Use the exact data type only when it's read, e.g. `FormAction<"saved" | "recreated">`.
