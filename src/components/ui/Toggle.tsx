import styles from './ui.module.css'

type Props = {
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}

export function Toggle({ label, description, checked, onChange, disabled }: Props) {
  return (
    <label className={styles.row} data-disabled={disabled || undefined}>
      <span className={styles.rowText}>
        <span>{label}</span>
        {description && <span className={styles.rowDesc}>{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}
