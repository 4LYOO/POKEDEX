import { useEffect, useState, type ReactNode } from 'react'
import styles from './Sheet.module.css'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  /** Contenu fixe sous l'en-tête (non défilant) */
  header?: ReactNode
  /** Barre d'actions fixe en bas */
  footer?: ReactNode
  /** Incrémenter pour fermer avec l'animation (ex. après un choix) */
  closeSignal?: number
}

/** Panneau en verre qui monte du bas (centré sur grand écran). Fermeture : fond, Échap, bouton OK. */
export function Sheet({ title, onClose, children, header, footer, closeSignal }: Props) {
  const [closing, setClosing] = useState(false)
  const close = () => setClosing(true)

  useEffect(() => {
    if (closeSignal) setClosing(true)
  }, [closeSignal])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setClosing(true)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [])

  return (
    <div
      className={styles.backdrop}
      data-closing={closing || undefined}
      onClick={close}
      onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
    >
      <div className={`glass ${styles.sheet}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={styles.grabber} aria-hidden />
        <div className={styles.head}>
          <h2>{title}</h2>
          <button className={styles.done} onClick={close}>
            OK
          </button>
        </div>
        {header}
        <div className={styles.scroll}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  )
}

export { styles as sheetStyles }
