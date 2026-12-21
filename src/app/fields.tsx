import type { ComponentChildren } from "preact";

export function TextField(props: {
  label: string;
  hint?: string;
  value: string;
  maxLength: number;
  required?: boolean;
  type?: "text" | "email";
  autoComplete?: string;
  placeholder?: string;
  error?: string;
  name: string;
  onInput: (value: string) => void;
  onBlur?: () => void;
}) {
  const hintId = `${props.name}-hint`;
  const errorId = `${props.name}-error`;
  const described = [props.hint ? hintId : "", props.error ? errorId : ""].filter(Boolean).join(" ");
  return (
    <label class="field">
      <span class="label">
        {props.label}
        {props.required ? " (required)" : ""}
      </span>
      {props.hint ? (
        <span class="hint" id={hintId}>
          {props.hint}
        </span>
      ) : null}
      <input
        type={props.type || "text"}
        name={props.name}
        value={props.value}
        maxLength={props.maxLength}
        autoComplete={props.autoComplete}
        placeholder={props.placeholder}
        aria-invalid={props.error ? "true" : undefined}
        aria-describedby={described || undefined}
        onInput={(event) => props.onInput((event.currentTarget as HTMLInputElement).value)}
        onBlur={props.onBlur}
      />
      {props.error ? (
        <span class="error" id={errorId}>
          {props.error}
        </span>
      ) : null}
    </label>
  );
}

export function ChoiceField<T extends string>(props: {
  legend: string;
  hint?: string;
  name: string;
  value: string;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="field">
      <legend>{props.legend}</legend>
      {props.hint ? <span class="hint">{props.hint}</span> : null}
      <div class="choices" role="radiogroup" aria-label={props.legend}>
        {props.options.map((option) => (
          <label class="choice" key={option.value}>
            <input
              type="radio"
              name={props.name}
              value={option.value}
              checked={props.value === option.value}
              onChange={() => props.onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SelectField(props: {
  label: string;
  name: string;
  value: string;
  required?: boolean;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label class="field">
      <span class="label">
        {props.label}
        {props.required ? " (required)" : ""}
      </span>
      <select
        name={props.name}
        value={props.value}
        onChange={(event) => props.onChange((event.currentTarget as HTMLSelectElement).value)}
      >
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AreaField(props: {
  label: string;
  hint?: string;
  name: string;
  value: string;
  maxLength: number;
  onInput: (value: string) => void;
}) {
  return (
    <label class="field">
      <span class="label">{props.label}</span>
      {props.hint ? <span class="hint">{props.hint}</span> : null}
      <textarea
        name={props.name}
        value={props.value}
        maxLength={props.maxLength}
        onInput={(event) => props.onInput((event.currentTarget as HTMLTextAreaElement).value)}
      />
    </label>
  );
}

export function CheckField(props: {
  name: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ComponentChildren;
}) {
  return (
    <label class="choice">
      <input
        type="checkbox"
        name={props.name}
        checked={props.checked}
        onChange={(event) => props.onChange((event.currentTarget as HTMLInputElement).checked)}
      />
      <span>{props.children}</span>
    </label>
  );
}
