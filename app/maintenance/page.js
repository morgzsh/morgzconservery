export const metadata = { title: 'Maintenance — morgzconservery. partner' };

export default function Maintenance() {
  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', textAlign: 'center', background: '#fff', color: '#111' }}>
      <div style={{ fontWeight: 700, fontSize: 28, letterSpacing: '-.055em' }}>morgzconservery.</div>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.4em', color: '#8a8a8f', marginTop: 6 }}>PARTNER</div>
      <div style={{ marginTop: 56, background: '#111', color: '#fff', fontSize: 12, fontWeight: 800, letterSpacing: '.2em', padding: '10px 20px', borderRadius: 999 }}>MAINTENANCE EN COURS</div>
      <h1 style={{ fontSize: 44, fontWeight: 800, letterSpacing: '-.05em', lineHeight: 1, margin: '24px 0 0' }}>La plateforme partner évolue.</h1>
      <p style={{ maxWidth: 440, color: '#6e6e73', fontSize: 16, lineHeight: 1.6, marginTop: 20 }}>
        Nous mettons à jour l'espace partenaire pour un meilleur suivi de vos pièces.<br /><br />
        <b style={{ color: '#111' }}>Accès momentanément indisponible.</b><br />
        Vos investissements et vos pièces ne sont pas impactés.
      </p>
      <div style={{ marginTop: 48, fontSize: 12, color: '#8a8a8f', letterSpacing: '.08em' }}>@morgzconservery</div>
    </main>
  );
}
