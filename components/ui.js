'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, DEMO } from '@/lib/data';
import { STATUS, EXPENSE_TYPES, EXPENSE_STATUS, EXPENSE_RULE, eur, pieceNumbers, timing, partnerPortion } from '@/lib/calc';

export function isCapture() {
  if (typeof window === 'undefined') return false;
  try { if (location.search.includes('capture')) sessionStorage.setItem('cap', '1'); return sessionStorage.getItem('cap') === '1'; } catch { return false; }
}

export function DemoBanner() {
  if (!DEMO || isCapture()) return null;
  return (
    <div className="demo-banner">
      Mode démo — données fictives stockées dans ce navigateur.{' '}
      <button onClick={async () => { await api.reset(); location.href = '/login'; }}>Réinitialiser</button>
    </div>
  );
}

export function TopBar({ me, admin }) {
  const r = useRouter();
  return (
    <>
      <DemoBanner />
      <div className="top">
        <div className="in">
          <img src="/logo.png" alt="morgzconservery." />
          <span className="pill">{me?.role === 'client' ? 'CLIENT' : 'PARTNER'}</span>
          <span className="sp" />
          {admin && <span className="badge dark">Admin</span>}
          <span className="who">{admin ? 'Morgz' : me?.full_name || me?.email}</span>
          <button className="btn ghost sm" onClick={async () => { await api.signOut(); r.replace('/login'); }}>Déconnexion</button>
        </div>
      </div>
    </>
  );
}

export function Stat({ k, v, h, dark }) {
  return (
    <div className={'stat' + (dark ? ' dark' : '')}>
      <div className="k">{k}</div>
      <div className="v">{v}</div>
      {h && <div className="h">{h}</div>}
    </div>
  );
}

export function Badge({ status }) {
  const s = STATUS[status] || STATUS.sourcing;
  return <span className={'badge ' + s.tone}>{s.label}</span>;
}

export function PieceCard({ p, share, onClick, owner, mine, nb: nbo, partnerOnly }) {
  const nb = nbo || pieceNumbers(p, share);
  const tm = timing(p);
  return (
    <button className="card" onClick={onClick}>
      <div className="ph">
        <span className="badge-wrap" style={{ position: 'absolute', top: 12, left: 12 }}><Badge status={p.status} /></span>
        {p.photos?.[0] ? <img src={p.photos[0]} alt="" /> : <span className="m">Photo à venir</span>}
      </div>
      <div className="bd">
        <div className="t">{p.brand ? p.brand + ' — ' : ''}{p.title}</div>
        <div className="m">{[p.size && 'Taille ' + p.size, p.condition, owner].filter(Boolean).join(' · ')}</div>
        {partnerOnly ? (
        <div className="row" style={{ marginTop: 12 }}>
          <div><div className="m">Investi</div><div style={{ fontWeight: 700 }}>{eur(nb.mise)}</div></div>
          <div><div className="m">{nb.sold ? 'Ta marge' : 'Marge visée'}</div><div style={{ fontWeight: 700 }} className={nb.investorPart >= 0 ? 'pos' : 'neg'}>{eur(nb.investorPart, true)}</div></div>
          <div style={{ textAlign: 'right' }}>
            <div className="m">{nb.sold ? 'Tu touches' : 'Tu toucheras'}</div>
            <div className="big pos">{eur(nb.sold ? nb.retour : nb.retourTarget)}</div>
          </div>
        </div>
        ) : (
        <div className="row" style={{ marginTop: 12 }}>
          <div>
            <div className="m">{nb.coFi && !mine ? (owner ? 'Mise part.' : 'Ta mise') : 'Achat'}</div>
            <div style={{ fontWeight: 700 }}>{eur(nb.coFi && !mine ? nb.mise : nb.cost)}</div>
          </div>
          <div>
            <div className="m">{nb.sold ? 'Vendue' : 'Prix visé'}</div>
            <div style={{ fontWeight: 700 }}>{eur(nb.sold ? p.sale_price : p.target_price)}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="m">{mine ? 'Ta part' : owner ? (nbo?.parts ? 'Parts partenaires' : 'Part partenaire') : 'Ta part'}</div>
            <div className={'big ' + ((mine ? nb.morgzPart : nb.investorPart) >= 0 ? 'pos' : 'neg')}>{eur(mine ? nb.morgzPart : nb.investorPart, true)}</div>
          </div>
        </div>
        )}
        {tm && (
          <>
            <div className={'bar' + (tm.late ? ' late' : '')}><i style={{ width: tm.pct + '%' }} /></div>
            <div className="m" style={{ marginTop: 6 }}>
              {nb.sold ? `Vendue en ${tm.days} j` : `J+${tm.days} sur ${tm.target} j visés${tm.late ? ' · en retard' : ''}`}
            </div>
          </>
        )}
      </div>
    </button>
  );
}

export function Modal({ onClose, children }) {
  return (
    <div className="ov" onClick={onClose}>
      <div className="md" onClick={(e) => e.stopPropagation()}>
        <button className="btn ghost sm x" onClick={onClose}>Fermer</button>
        {children}
      </div>
    </div>
  );
}

export function PieceDetail({ p, share, onClose, actions, mine, owner, nb: nbo, partners, partnerOnly }) {
  const nb = nbo || pieceNumbers(p, share);
  const tm = timing(p);
  const sh = Number(share) || 60;
  return (
    <Modal onClose={onClose}>
      <Badge status={p.status} />
      <h2 style={{ marginTop: 12 }}>{p.brand ? p.brand + ' — ' : ''}{p.title}</h2>
      <div className="m" style={{ color: 'var(--muted)', marginTop: -8 }}>{[p.size && 'Taille ' + p.size, p.condition].filter(Boolean).join(' · ')}</div>
      {p.photos?.length > 0 && <div className="gal" style={{ marginTop: 18 }}>{p.photos.map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" /></a>)}</div>}
      {partnerOnly ? (
      <div className="kv">
        <div><div className="k">Tu as investi</div><div className="v">{eur(nb.mise)}</div></div>
        <div><div className="k">{nb.sold ? 'Ta marge' : 'Ta marge visée'}</div><div className={'v ' + (nb.investorPart >= 0 ? 'pos' : 'neg')}>{eur(nb.investorPart, true)}</div></div>
        <div><div className="k">{nb.sold ? 'Tu touches' : 'Tu toucheras (visé)'}</div><div className="v pos">{eur(nb.sold ? nb.retour : nb.retourTarget)}</div></div>
      </div>
      ) : <>
      <div className="kv">
        <div><div className="k">Prix d'achat</div><div className="v">{eur(p.purchase_price)}</div></div>
        <div><div className="k">Frais</div><div className="v">{eur(Number(p.fees || 0) + Number(p.extra_fees || 0))}</div></div>
        <div><div className="k">{nb.sold ? 'Prix de vente' : 'Prix visé'}</div><div className="v">{eur(nb.sold ? p.sale_price : p.target_price)}</div></div>
        <div><div className="k">{nb.sold ? 'Marge réelle' : 'Marge visée'}</div><div className="v">{eur(nb.sold ? nb.marginReal : nb.marginTarget)}</div></div>
        {partners ? <>
          {partners.map((x, i) => <div key={i}><div className="k">{x.name} · mise {eur(x.nb.mise)} · {x.share} %</div><div className={'v ' + (x.nb.investorPart >= 0 ? 'pos' : 'neg')}>{eur(x.nb.investorPart, true)}</div><div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>récupère {eur(nb.sold ? x.nb.retour : x.nb.retourTarget)}{nb.sold ? '' : ' (visé)'}</div></div>)}
          <div><div className="k">Ta part Morgz</div><div className={'v ' + (nb.morgzPart >= 0 ? 'pos' : 'neg')}>{eur(nb.morgzPart, true)}</div><div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>ta mise {eur(nb.morgzMise)}</div></div>
        </> : mine
          ? <div><div className="k">Ta part (100 %)</div><div className={'v ' + (nb.morgzPart >= 0 ? 'pos' : 'neg')}>{eur(nb.morgzPart, true)}</div></div>
          : <div><div className="k">{owner ? `Part de ${owner} (${nb.forced ? 'fixée' : sh + ' %'})` : `Ta part (${nb.forced ? 'fixée' : sh + ' %'})`}</div><div className={'v ' + (nb.investorPart >= 0 ? 'pos' : 'neg')}>{eur(nb.investorPart, true)}</div></div>}
        {nb.coFi && !mine && !partners ? <>
          <div><div className="k">{owner ? `Mise de ${owner}` : 'Ta mise'}</div><div className="v">{eur(nb.mise)} <span className="m" style={{ fontSize: 12, color: 'var(--muted)' }}>sur {eur(nb.cost)}</span></div></div>
          <div><div className="k">{owner ? 'Il récupère' : 'Tu récupères'}{nb.sold ? '' : ' (visé)'}</div><div className="v pos">{eur(nb.sold ? nb.retour : nb.retourTarget)}</div></div>
        </> : null}
        {!partners && <div><div className="k">Rendement</div><div className="v">{(mine ? (nb.cost > 0 ? nb.morgzPart / nb.cost * 100 : 0) : nb.roiPct).toFixed(0)} %</div></div>}
      </div>
      {partners ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 10 }}>Pièce achetée à 2 partenaires · chacun touche sa part au prorata de sa mise</div> : p.co_partner_id ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 10 }}>Pièce partagée avec un autre partenaire · ta part est calculée sur ta mise</div> : null}
      {partners ? null : mine ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 10 }}>Pièce pour Morgz · 100 % de la marge pour toi</div> : <>
        <div className="split"><i style={{ width: sh + '%' }} /><u style={{ width: 100 - sh + '%' }} /></div>
        <div className="row m" style={{ color: 'var(--muted)', fontSize: 12.5 }}><span>{owner || 'Toi'} · {sh} %</span><span>Morgz · {100 - sh} %</span></div>
      </>}
      </>}
      {tm && (
        <div style={{ marginTop: 18 }}>
          <div className="row"><b>Délai</b><span className="m" style={{ color: 'var(--muted)' }}>Acheté le {new Date(p.purchased_at).toLocaleDateString('fr-FR')}{p.sold_at ? ' · vendu le ' + new Date(p.sold_at).toLocaleDateString('fr-FR') : ' · objectif ' + tm.due.toLocaleDateString('fr-FR')}</span></div>
          <div className={'bar' + (tm.late ? ' late' : '')}><i style={{ width: tm.pct + '%' }} /></div>
        </div>
      )}
      {p.linked_expenses?.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <b>Frais rattachés</b>
          <ExpenseList items={p.linked_expenses} compact />
        </div>
      )}
      {p.notes && <p style={{ marginTop: 18, color: 'var(--ink-2)' }}>{p.notes}</p>}
      {p.proofs?.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <b>Preuves d'authenticité</b>
          <div className="chips" style={{ marginTop: 8 }}>{p.proofs.map((f, i) => <a key={i} className="badge" href={f.url} target="_blank" rel="noreferrer">{f.name}</a>)}</div>
        </div>
      )}
      {!nb.sold && <p className="m" style={{ color: 'var(--muted)', fontSize: 12, marginTop: 18 }}>Montants visés : estimation, non garantie.</p>}
      {actions && <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>{actions}</div>}
    </Modal>
  );
}

/** Traduit les erreurs de base de données en message compréhensible. */
function friendly(m) {
  if (/movements_type_check/.test(m)) return "La base n'accepte pas encore les ajustements de gains : lance le petit code SQL « ajustements » dans Supabase (je te l'ai envoyé), puis réessaie.";
  if (/does not exist|schema cache/.test(m)) return "Il manque une table ou une colonne dans la base : lance le dernier code SQL dans Supabase, puis réessaie. (" + m + ")";
  return m;
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(friendly(e.message || String(e))); } finally { setBusy(false); } };
  return { busy, err, run, setErr };
}

export function Footer({ client }) {
  if (client) return <div className="foot">morgzconservery. · Paris — Worldwide · Dates et avancement indicatifs.</div>;
  return <div className="foot">morgzconservery. partner · Paris — Worldwide · Montants visés indicatifs, capital et gains non garantis.</div>;
}

/** Liste des frais, côté partenaire comme côté admin. */
export function ExpenseList({ items, pieceName, owner, actions, compact, share, partLabel = 'Part partenaire' }) {
  const shOf = (e) => (typeof share === 'function' ? share(e.investor_id) : share);
  if (!items.length) return <div className="empty" style={compact ? { padding: 20 } : null}>Aucun frais.</div>;
  return (
    <div className="scroll" style={compact ? { marginTop: 8 } : null}><table className="tbl" style={compact ? { boxShadow: 'none', border: '1px solid var(--line)' } : null}>
      <thead><tr><th>Date</th><th>Frais</th>{!compact && <th>Rattaché à</th>}<th>Statut</th><th className="r">Montant</th>{actions && <th></th>}</tr></thead>
      <tbody>{items.map((e) => (
        <tr key={e.id}>
          <td>{new Date(e.date).toLocaleDateString('fr-FR')}</td>
          <td><b>{EXPENSE_TYPES[e.type] || 'Frais'}</b>{e.label ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12.5 }}>{e.label}</div> : null}
            {e.note ? <div className="m" style={{ color: 'var(--ink-2)', fontSize: 12.5, marginTop: 3, whiteSpace: 'pre-line' }}>📝 {e.note}</div> : null}
            {e.proof?.url ? <div><a className="m" href={e.proof.url} target="_blank" rel="noreferrer" style={{ fontSize: 12.5 }}>📎 {e.proof.name || 'Justificatif'}</a></div> : null}</td>
          {!compact && <td className="m" style={{ color: 'var(--muted)' }}>{[owner?.(e), e.piece_id ? (pieceName?.(e.piece_id) || 'Pièce') : 'Général'].filter(Boolean).join(' · ')}</td>}
          <td><span className={'badge ' + (e.status === 'regle' ? 'dark' : 'muted')}>{EXPENSE_STATUS[e.status] || 'Prévu'}</span></td>
          <td className="r"><b>−{eur(e.amount)}</b>{share !== undefined && e.investor_id ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>{partLabel} : {eur(partnerPortion(e, shOf(e)))}</div> : share !== undefined ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>Perso</div> : null}</td>
          {actions && <td className="r" style={{ whiteSpace: 'nowrap' }}>{actions(e)}</td>}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export function ExpenseRule({ share }) {
  const sh = Number(share) || 60;
  return (
    <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>
      {EXPENSE_RULE} Par défaut, les frais sont déduits de la marge avant le partage {sh}/{100 - sh}, sauf répartition indiquée sur la ligne.
    </p>
  );
}

/** Carte « wallet » d'un partenaire : ce qu'il a déposé, ce qui est utilisé, ce qu'il reste. */
export function WalletCard({ name, s, onClick }) {
  const dep = s.capital;
  const used = Math.max(0, dep - s.disponible);
  const pct = dep > 0 ? Math.min(100, (used / dep) * 100) : 0;
  return (
    <div className="wallet" onClick={onClick} style={onClick ? { cursor: 'pointer' } : null}>
      <div className="w-top"><span className="w-brand">morgzconservery.</span><span className="w-tag">WALLET</span></div>
      <div className="w-name">{name}</div>
      <div className="w-k">Disponible</div>
      <div className="w-big">{eur(s.disponible)}</div>
      <div className="w-bar"><i style={{ width: pct + '%' }} /></div>
      <div className="w-row">
        <div><div className="w-k">Déposé</div><div className="w-v">{eur(dep)}</div></div>
        <div><div className="w-k">Utilisé</div><div className="w-v">{eur(used)}</div></div>
        <div><div className="w-k">Gains à verser</div><div className="w-v">{eur(s.gainsADispo, true)}</div></div>
      </div>
    </div>
  );
}
