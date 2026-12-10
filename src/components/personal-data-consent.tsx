import { Link } from "@tanstack/react-router";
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
          <p className="mt-2">
            <Link to="/offer" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
              Ознакомиться с публичной офертой
            </Link>
          </p>
        </div>
      </div>
      {error && <p className="mk-consent-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
