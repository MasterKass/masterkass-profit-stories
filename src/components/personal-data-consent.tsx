import { PrivacyLink } from "@/components/privacy-dialog";

type Props = {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | undefined;
};

/** Явное согласие перед отправкой контактов; политика открывается без потери заполненной формы. */
export function PersonalDataConsent({ id, checked, onChange, error }: Props) {
  const errorId = `${id}-error`;
  return (
    <div className="mk-consent-wrap">
      <div className="mk-consent">
        <input
          id={id}
          name="personalDataConsent"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <div className="mk-consent-copy">
          <label htmlFor={id}>Я соглашаюсь на обработку персональных данных согласно</label>{" "}
          <PrivacyLink />
        </div>
      </div>
      {error && <p className="mk-consent-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
