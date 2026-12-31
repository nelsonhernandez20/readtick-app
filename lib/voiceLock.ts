/**
 * Chrome tiene una sola cola de voz para todas las pestañas: si varias leen a la vez, se cancelan entre sí.
 * Este turno hace que solo hable una, la última pestaña de Inicio que se usó.
 * Arena consulta el mismo bloqueo (arena/client/src/arenaTts.js) y calla mientras Inicio lo tenga.
 */
const LOCK_NAME = 'readtik-voice';

export class VoiceLock {
  private owns = false;
  private wanted = false;
  private pending = false;
  private release: () => void = () => {};

  constructor(private onLost: () => void) {}

  /** Sin soporte de bloqueos en el navegador, se habla siempre (como antes). */
  public canSpeak(): boolean {
    return this.owns || typeof navigator === 'undefined' || !navigator.locks;
  }

  public start(): void {
    this.wanted = true;
    window.addEventListener('pointerdown', this.claim, true);
    window.addEventListener('keydown', this.claim, true);
    this.claim();
  }

  public stop(): void {
    this.wanted = false;
    this.owns = false;
    window.removeEventListener('pointerdown', this.claim, true);
    window.removeEventListener('keydown', this.claim, true);
    this.release();
  }

  private claim = (): void => {
    if (!this.wanted || this.owns || this.pending || !navigator.locks) return;
    // Sin un clic previo el navegador no deja hablar: no quitarle el turno a otra pestaña
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    this.pending = true;
    navigator.locks
      .request(LOCK_NAME, document.hidden ? { ifAvailable: true } : { steal: true }, (lock) => {
        this.pending = false;
        if (!lock || !this.wanted) return;
        this.owns = true;
        return new Promise<void>((resolve) => {
          this.release = resolve;
        });
      })
      .catch(() => {
        // Otra pestaña tomó el turno
        this.pending = false;
        if (!this.owns) return;
        this.owns = false;
        this.onLost();
      });
  };
}
