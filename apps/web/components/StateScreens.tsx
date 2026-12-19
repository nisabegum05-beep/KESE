import { KilimBand } from "./icons";
import { Logo } from "./Logo";

/** First load: nothing read from the chain yet. */
export function LoadingScreen() {
  return (
    <main className="screen">
      <KilimBand />
      <div className="screen-body">
        <Logo size={64} />
        <p className="screen-title">Zincirden okunuyor…</p>
        <p className="muted">Monad testnet durumu ve işlem kayıtları alınıyor.</p>
      </div>
      <KilimBand />
    </main>
  );
}

/** RPC error before any successful read. */
export function ErrorScreen({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <main className="screen">
      <KilimBand />
      <div className="screen-body">
        <Logo size={64} />
        <p className="screen-title">Zincire bağlanılamadı</p>
        <p className="muted mono">{error}</p>
        <button className="btn primary" onClick={onRetry}>
          Yeniden dene
        </button>
      </div>
      <KilimBand />
    </main>
  );
}
