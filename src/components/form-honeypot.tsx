/** Offscreen, unfocusable and excluded from the accessibility tree. */
export function FormHoneypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="mk-lead-hp" aria-hidden="true">
    <input type="text" name="company" tabIndex={-1} autoComplete="off" maxLength={200}
      data-testid="form-honeypot" value={value} onChange={(event) => onChange(event.target.value)} />
  </div>;
}