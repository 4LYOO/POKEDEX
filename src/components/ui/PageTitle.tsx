import styles from '../../pages/pages.module.css'

/** Titre d'écran façon module de l'appareil : code, voyant, puis le titre. */
export function PageTitle({ code, children }: { code: string; children: string }) {
  return (
    <div className={styles.pageHead}>
      <span className="readout">
        <span className="led" data-color="blue" aria-hidden />
        Module {code}
      </span>
      <h1 className={styles.title}>{children}</h1>
    </div>
  )
}
