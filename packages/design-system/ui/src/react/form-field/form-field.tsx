/**
 * Stackra file contract:
 * Purpose: the web `FormField`: binds one design-system field to a react-hook-form form (ADR 0055). It wraps
 *          react-hook-form's `Controller` and calls `render` with the field's binding (name, value, change and blur
 *          handlers, invalid state and message, required and disabled), which the caller spreads onto a TextField,
 *          TextArea, Select, ComboBox, Checkbox, RadioGroup or Switch, then labels.
 * Boundary: no markup and no styling of its own: the field it renders draws everything. The web `Form` validates
 *           through ARIA by default (`validationBehavior="aria"`), so a React Aria field announces that it is
 *           required without the browser's own validation blocking react-hook-form's submit. The resolver (Zod) is not
 *           added here; it stays in `@stackra/validation`. The field's DOM node is not handed to react-hook-form, so a
 *           failed submit does not move focus to the first invalid field yet.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0055 (forms: react-hook-form over the field
 *          contract); ADR 0165 (UI contract); WCAG 2.2 SC 3.3.1.
 */
import type { ReactElement } from "react";
import { Controller, type FieldPath, type FieldPathValue, type FieldValues } from "react-hook-form";

import { bindFormField } from "#core/functions/bind-form-field.function";
import type { FormFieldProps } from "#react/form-field/form-field.props";

/**
 * A form field bound to react-hook-form. Give it the form's `control` (or sit it inside `FormProvider`), the field's
 * `name` and a `render` that spreads the binding first: `render={(binding) => <TextField {...binding} label="Email" />}`.
 * Give the form `defaultValues`, so the field is controlled from its first render.
 */
export function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ render, ...options }: FormFieldProps<TFieldValues, TName>): ReactElement {
  const required = options.rules?.required;
  return (
    <Controller
      {...options}
      render={({ field, fieldState }) =>
        render(bindFormField<FieldPathValue<TFieldValues, TName>>(field, fieldState, required))
      }
    />
  );
}
