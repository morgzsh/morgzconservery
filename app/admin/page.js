'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, DEMO } from '@/lib/data';
import { STATUS, EXPENSE_TYPES, EXPENSE_STATUS, eur, investorSummary, pieceNumbers, withExpenses, morgzSummary, partnerPortion, hasTwo, isPartnerOf, pieceFor, morgzNumbers, ORDER_STATUS, ORDER_STEPS, ORDER_OPEN, orderNumbers, payout, splitPayout } from '@/lib/calc';
import AccountChart from '@/components/AccountChart';
import { TopBar, Stat, PieceCard, PieceDetail, Modal, Footer, Badge, ExpenseList, ExpenseRule, useBusy, WalletCard } from '@/components/ui';

const MV = { apport: 'Apport', retrait: 'Retrait de capital', versement_gains: 'Gains versés', gain_plus: 'Gains ajoutés', gain_moins: 'Gains corrigés (−)' };
const PLUS = (t) => t === 'apport' || t === 'gain_plus';
const today = () => new Date().toISOString().slice(0, 10);

export default function Admin() {
  const r = useRouter();
  const [me, setMe] = useState(null);
  const [tab, setTab] = useState('pieces');
  const [profiles, setProfiles] = useState([]);
  const [pieces, setPieces] = useState([]);
  const [mvts, setMvts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [ownerF, setOwnerF] = useState('all');
  const [view, setView] = useState(null);
  const [edit, setEdit] = useState(null);
  const [newInv, setNewInv] = useState(false);
  const [orders, setOrders] = useState([]);
  const [wds, setWds] = useState([]);
  const [pay, setPay] = useState(null);
  const [editOrd, setEditOrd] = useState(null);
  const [newClient, setNewClient] = useState(false);
  const [editClient, setEditClient] = useState(null);
  const [editInv, setEditInv] = useState(null);
  const [newMv, setNewMv] = useState(false);
  const [editMv, setEditMv] = useState(null);
  const [exps, setExps] = useState([]);
  const [editEx, setEditEx] = useState(null);
  const [props, setProps] = useState([]);
  const [editProp, setEditProp] = useState(null);

  const load = useCallback(async () => {
    setProfiles(await api.profiles());
    const ex = await api.expenses();
    setExps(ex);
    setPieces(withExpenses(await api.pieces(), ex));
    setMvts(await api.movements());
    setProps(await api.proposals());
    setOrders(await api.orders());
    setWds(await api.withdrawals());
  }, []);

  useEffect(() => {
    (async () => {
      if (!(await api.session())) return r.replace('/login');
      const m = await api.me();
      if (!m) return r.replace('/login');
      if (m.role !== 'admin') return r.replace('/espace');
      setMe(m); await load();
    })();
  }, [r, load]);

  if (!me) return null;
  const investors = profiles.filter((p) => p.role === 'investor');
  const clients = profiles.filter((p) => p.role === 'client');
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const shareOf = (id) => byId[id]?.share_pct ?? 60;

  const capital = investors.reduce((a, i) => a + investorSummary([], mvts.filter((m) => m.investor_id === i.id)).capital, 0);
  const active = pieces.filter((p) => p.status === 'achetee' || p.status === 'en_vente');
  const activeInv = active.filter((p) => p.investor_id);
  const activeMine = active.filter((p) => !p.investor_id);
  const engage = activeInv.reduce((a, p) => a + morgzNumbers(p, shareOf).mise, 0);
  const engageMine = activeMine.reduce((a, p) => a + pieceNumbers(p, 0).cost, 0) + activeInv.reduce((a, p) => a + morgzNumbers(p, shareOf).morgzMise, 0);
  const myMv = mvts.filter((m) => !m.investor_id);
  const mySum = (t) => myMv.filter((m) => m.type === t).reduce((a, m) => a + Number(m.amount || 0), 0);
  const sold = pieces.filter((p) => p.status === 'vendue');
  const shareP = (p) => (p.investor_id ? shareOf(p.investor_id) : 0);
  const morgzReal = sold.reduce((a, p) => a + morgzNumbers(p, shareOf).morgzPart, 0);
  const generalPaid = exps.filter((e) => !e.piece_id && e.status === 'regle');
  const generalAll = exps.filter((e) => !e.piece_id && e.investor_id).reduce((a, e) => a + Number(e.amount || 0), 0);
  const shareE = (e) => (e.investor_id ? shareOf(e.investor_id) : 0);
  const invReal = sold.reduce((a, p) => a + morgzNumbers(p, shareOf).investorPart, 0)
    - generalPaid.reduce((a, e) => a + partnerPortion(e, shareE(e)), 0);
  const morgzNet0 = morgzReal - generalPaid.reduce((a, e) => a + Number(e.amount) - partnerPortion(e, shareE(e)), 0);
  const acc = morgzSummary(pieces, exps, shareOf, mvts, orders);
  const ajustInv = mvts.filter((m) => m.investor_id).reduce((a, m) => a + (m.type === 'gain_plus' ? Number(m.amount || 0) : m.type === 'gain_moins' ? -Number(m.amount || 0) : 0), 0);
  // Mon capital (fonds propres) = mes apports − mes retraits + mes gains nets réalisés.
  const myCapital = mySum('apport') - mySum('retrait') - mySum('versement_gains') + acc.solde;
  const pieceName = (id) => { const p = pieces.find((x) => x.id === id); return p ? (p.brand ? p.brand + ' — ' : '') + p.title : 'Pièce supprimée'; };
  const exOf = (id) => exps.filter((e) => e.investor_id === id);
  const piecesOf = (id) => pieces.filter((p) => isPartnerOf(p, id)).map((p) => pieceFor(p, id));
  const ownerLabel = (p) => (p.investor_id ? 'Pour ' + [p.investor_id, p.investor2_id].filter(Boolean).map((id) => (byId[id]?.full_name || 'partenaire').split(' ')[0]).join(' + ') : 'Pour Morgz');
  const shown = pieces.filter((p) => (filter === 'all' || p.status === filter)
    && (ownerF === 'all' || (ownerF === 'morgz' ? !p.investor_id : isPartnerOf(p, ownerF))));

  return (
    <>
      <TopBar me={me} admin />
      <main className="wrap">
        <section className="hero">
          <div className="eyebrow">Tableau de bord · admin</div>
          <h1>Salut Morgz.</h1>
          <p className="sub">{investors.length} partenaire{investors.length > 1 ? 's' : ''} · {active.length} pièce{active.length > 1 ? 's' : ''} en cours · {sold.length} vendue{sold.length > 1 ? 's' : ''}</p>
        </section>

        <div className="stats">
          <Stat dark k="Capital partenaires" v={eur(capital)} h={`${eur(engage)} engagés · ${eur(capital - engage - generalAll)} disponibles`} />
          <Stat k="Mon capital (fonds propres)" v={eur(myCapital)} h={`${eur(engageMine)} engagés · ${eur(myCapital - engageMine)} disponibles`} />
          <Stat k="Ta marge réalisée" v={eur(morgzNet0 - ajustInv, true)} h="Part Morgz sur pièces vendues, après frais" />
          <Stat k="Dû aux partenaires" v={eur(invReal + ajustInv, true)} h="Gains réalisés, avant versements" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="tabs">
            {[['pieces', 'Pièces'], ['props', 'Propositions' + (props.filter((x) => x.status === 'accepted').length ? ' · ' + props.filter((x) => x.status === 'accepted').length : '')], ['clients', 'Clients' + (orders.filter(ORDER_OPEN).length ? ' · ' + orders.filter(ORDER_OPEN).length : '')], ['wallets', 'Wallets'], ['investors', 'Partenaires'], ['soldes', 'Soldes & retraits' + (wds.filter((w) => w.status === 'pending').length ? ' · ' + wds.filter((w) => w.status === 'pending').length : '')], ['mvts', 'Mouvements'], ['frais', 'Frais'], ['compte', 'Mes comptes']].map(([k, l]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          <div style={{ marginBottom: 22 }}>
            {tab === 'pieces' && <button className="btn" onClick={() => setEdit({})}>+ Nouvelle pièce</button>}
            {tab === 'props' && <button className="btn" onClick={() => setEditProp({})}>+ Proposer une pièce</button>}
            {tab === 'clients' && <><button className="btn ghost" onClick={() => setNewClient(true)}>+ Client</button><button className="btn" onClick={() => setEditOrd({ client_id: clients[0]?.id || '', status: 'demande', progress: 0 })}>+ Commande client</button></>}
            {tab === 'soldes' && <button className="btn" onClick={() => setPay({ investor_id: investors[0]?.id || '' })}>+ Enregistrer un retrait</button>}
            {tab === 'investors' && <button className="btn" onClick={() => setNewInv(true)}>+ Nouveau partenaire</button>}
            {tab === 'frais' && <button className="btn" onClick={() => setEditEx({})}>+ Nouveau frais</button>}
            {tab === 'compte' && <button className="btn" onClick={() => setEditEx({ investor_id: '' })}>+ Frais perso</button>}
            {tab === 'mvts' && <button className="btn" onClick={() => setNewMv(true)}>+ Nouveau mouvement</button>}
          </div>
        </div>

        {tab === 'pieces' && (
          <>
            <div className="chips" style={{ marginBottom: 16, alignItems: 'center' }}>
              <select value={ownerF} onChange={(e) => setOwnerF(e.target.value)} style={{ width: 'auto', height: 34, padding: '0 12px', borderRadius: 999, fontWeight: 600, fontSize: 13 }}>
                <option value="all">Pour : tout le monde</option>
                <option value="morgz">Pour : Morgz (moi)</option>
                {investors.map((i) => <option key={i.id} value={i.id}>Pour : {i.full_name || i.email}</option>)}
              </select>
              {[['all', 'Toutes'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
                <button key={k} className={'btn sm ' + (filter === k ? '' : 'ghost')} onClick={() => setFilter(k)}>{l}</button>
              ))}
            </div>
            {shown.length === 0 ? <div className="empty">Aucune pièce. Ajoute ta première pièce.</div> : (
              <div className="grid">{shown.map((p) => (
                <PieceCard key={p.id} p={p} share={shareP(p)} nb={hasTwo(p) ? morgzNumbers(p, shareOf) : undefined} mine={!p.investor_id} owner={ownerLabel(p)} onClick={() => setView(p)} />
              ))}</div>
            )}
          </>
        )}

        {tab === 'props' && <Proposals items={props} byId={byId} shareOf={shareOf} pieces={pieces}
          onAssign={(x, pc) => {
            const base = { ...pc, _fromProp: x.id };
            delete base.linked_expenses; delete base.extra_fees;
            if (!pc.investor_id) setEdit({ ...base, investor_id: x.investor_id, investor_contribution: x.contribution ?? '' });
            else if (pc.investor_id === x.investor_id) setEdit({ ...base, investor_contribution: x.contribution ?? pc.investor_contribution ?? '' });
            else setEdit({ ...base, investor2_id: x.investor_id, investor2_contribution: x.contribution ?? '' });
          }}
          onEdit={(x) => setEditProp(x)}
          onDelete={async (x) => { if (confirm('Supprimer cette proposition ?')) { await api.deleteProposal(x.id); load(); } }}
          onCreate={(x) => setEdit({ title: x.title, brand: x.brand || '', size: x.size || '', photos: x.photos || [], purchase_price: x.purchase_price, target_price: x.target_price, investor_id: x.investor_id, investor_contribution: x.contribution ?? '', notes: x.note || '', status: 'achetee', _fromProp: x.id })} />}

        {tab === 'clients' && <Clients orders={orders} clients={clients} byId={byId} onOrder={(o) => setEditOrd(o)} onClient={(c) => setEditClient(c)} />}

        {tab === 'soldes' && <Soldes investors={investors} wds={wds} byId={byId}
          sumOf={(id) => investorSummary(piecesOf(id), mvts.filter((m) => m.investor_id === id), byId[id]?.share_pct ?? 60, exOf(id))}
          paid={mvts.filter((m) => m.investor_id && (m.type === 'retrait' || m.type === 'versement_gains'))}
          onPay={(x) => setPay(x)}
          onRefuse={async (w) => { if (confirm('Refuser cette demande de retrait ?')) { await api.updateWithdrawal(w.id, { status: 'refused' }); load(); } }} />}

        {tab === 'wallets' && (investors.length === 0 ? <div className="empty">Aucun partenaire.</div> : (
          <div className="wallets">{investors.map((i) => (
            <WalletCard key={i.id} name={i.full_name || i.email} s={investorSummary(piecesOf(i.id), mvts.filter((m) => m.investor_id === i.id), i.share_pct, exOf(i.id))} onClick={() => setEditInv(i)} />
          ))}</div>
        ))}

        {tab === 'investors' && (investors.length === 0 ? <div className="empty">Aucun partenaire.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Partenaire</th><th>Part</th><th className="r">Capital</th><th className="r">Engagé</th><th className="r">Gains réalisés</th><th className="r">Valeur</th><th></th></tr></thead>
            <tbody>{investors.map((i) => {
              const s = investorSummary(piecesOf(i.id), mvts.filter((m) => m.investor_id === i.id), i.share_pct, exOf(i.id));
              return (
                <tr key={i.id}>
                  <td style={{ cursor: 'pointer' }} onClick={() => setEditInv(i)}><b>{i.full_name || '—'}</b><div className="m" style={{ color: 'var(--muted)' }}>{i.email}</div></td>
                  <td>{i.share_pct} %</td>
                  <td className="r">{eur(s.capital)}</td>
                  <td className="r">{eur(s.engage)}</td>
                  <td className="r pos">{eur(s.gainsRealises, true)}</td>
                  <td className="r"><b>{eur(s.valeur)}</b></td>
                  <td className="r"><button className="btn ghost sm" onClick={() => setEditInv(i)}>Gérer</button></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ))}

        {tab === 'mvts' && (mvts.length === 0 ? <div className="empty">Aucun mouvement. Enregistre le premier apport.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Date</th><th>Pour</th><th>Mouvement</th><th>Mention</th><th className="r">Montant</th><th></th></tr></thead>
            <tbody>{mvts.map((m) => (
              <tr key={m.id}>
                <td>{new Date(m.date).toLocaleDateString('fr-FR')}</td>
                <td>{m.investor_id ? byId[m.investor_id]?.full_name || '—' : <b>Morgz (fonds propres)</b>}</td>
                <td><b>{MV[m.type]}</b></td>
                <td className="m" style={{ color: 'var(--muted)' }}>{m.note}</td>
                <td className="r"><b>{PLUS(m.type) ? '+' : '−'}{eur(m.amount)}</b></td>
                <td className="r" style={{ whiteSpace: 'nowrap' }}><button className="btn ghost sm" onClick={() => setEditMv(m)}>Modifier</button> <button className="btn danger sm" onClick={async () => { if (confirm('Supprimer ce mouvement ?')) { await api.deleteMovement(m.id); load(); } }}>Suppr.</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        ))}
        {tab === 'frais' && (
          <>
            <ExpenseList items={exps} pieceName={pieceName} share={shareOf} owner={(e) => (e.investor_id ? byId[e.investor_id]?.full_name : 'Perso')}
              actions={(e) => <><button className="btn ghost sm" onClick={() => setEditEx(e)}>Modifier</button>{' '}<button className="btn danger sm" onClick={async () => { if (confirm('Supprimer ce frais ?')) { await api.deleteExpense(e.id); load(); } }}>Suppr.</button></>} />
            <ExpenseRule share={60} />
          </>
        )}
        {tab === 'compte' && <MyAccount acc={acc} byId={byId} onOpen={(p) => setView(p)} onOrder={(o) => setEditOrd(o)} />}
        <Footer />
      </main>

      {view && (
        <PieceDetail p={view} share={shareP(view)} mine={!view.investor_id} owner={view.investor_id ? byId[view.investor_id]?.full_name : 'Morgz (moi)'} nb={hasTwo(view) ? morgzNumbers(view, shareOf) : undefined} partners={hasTwo(view) ? morgzNumbers(view, shareOf).parts.map((x) => ({ name: byId[x.id]?.full_name || 'Partenaire', share: shareOf(x.id), nb: x.nb })) : undefined} onClose={() => setView(null)} actions={<>
          <button className="btn" onClick={() => { setEdit(view); setView(null); }}>Modifier</button>
          <button className="btn ghost" onClick={() => { setEdit(duplicate(view)); setView(null); }}>Dupliquer</button>
          {view.status !== 'vendue' && !hasTwo(view) && <button className="btn ghost" onClick={() => { setEditProp({ piece_id: view.id, title: view.title, brand: view.brand || '', size: view.size || '', photos: view.photos || [], purchase_price: Number(view.purchase_price || 0) + Number(view.fees || 0), target_price: view.target_price, contribution: '', note: '' }); setView(null); }}>Proposer à un partenaire</button>}
          <button className="btn ghost" onClick={() => { setEditEx({ investor_id: view.investor_id || '', piece_id: view.id }); setView(null); }}>+ Frais</button>
          {view.status !== 'vendue' && <button className="btn ghost" onClick={() => { setEdit({ ...view, status: 'vendue', sale_price: view.target_price, sold_at: today() }); setView(null); }}>Marquer vendue</button>}
          <button className="btn danger" onClick={async () => { if (confirm('Supprimer cette pièce ?')) { await api.deletePiece(view.id); setView(null); load(); } }}>Supprimer</button>
        </>} />
      )}
      {edit && <PieceForm initial={edit} investors={investors} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {editProp && <ProposalForm initial={editProp} investors={investors} onClose={() => setEditProp(null)} onSaved={() => { setEditProp(null); load(); }} />}
      {pay && <PayoutForm initial={pay} investors={investors} sumOf={(id) => investorSummary(piecesOf(id), mvts.filter((m) => m.investor_id === id), byId[id]?.share_pct ?? 60, exOf(id))} onClose={() => setPay(null)} onSaved={() => { setPay(null); load(); }} />}
      {editOrd && <OrderForm initial={editOrd} clients={clients} onClose={() => setEditOrd(null)} onSaved={() => { setEditOrd(null); load(); }} />}
      {newClient && <InvestorForm client onClose={() => setNewClient(false)} onSaved={() => { setNewClient(false); load(); }} />}
      {editClient && <ClientEditor c={editClient} orders={orders.filter((o) => o.client_id === editClient.id)} onClose={() => setEditClient(null)} onSaved={() => { setEditClient(null); load(); }} />}
      {newInv && <InvestorForm onClose={() => setNewInv(false)} onSaved={() => { setNewInv(false); load(); }} />}
      {editInv && byId[editInv.id] && (
        <PartnerEditor inv={byId[editInv.id]} pieces={piecesOf(editInv.id)} mvts={mvts.filter((m) => m.investor_id === editInv.id)} exps={exOf(editInv.id)}
          onClose={() => setEditInv(null)} reload={load} onDeleted={() => { setEditInv(null); load(); }} />
      )}
      {editEx && <ExpenseForm initial={editEx} investors={investors} pieces={pieces} onClose={() => setEditEx(null)} onSaved={() => { setEditEx(null); load(); }} />}
      {editMv && <MovementForm investors={investors} initial={editMv} onClose={() => setEditMv(null)} onSaved={() => { setEditMv(null); load(); }} />}
      {newMv && <MovementForm investors={investors} onClose={() => setNewMv(false)} onSaved={() => { setNewMv(false); load(); }} />}
    </>
  );
}

function Field({ label, full, children }) {
  return <div className={full ? 'full' : ''}><label>{label}</label>{children}</div>;
}

/** Copie d'une pièce, prête à être modifiée puis enregistrée comme nouvelle pièce. */
function duplicate(p) {
  const { id, created_at, linked_expenses, extra_fees, co_partner_id, ...rest } = p;
  return { ...rest, status: p.status === 'vendue' ? 'achetee' : p.status, sale_price: '', sold_at: '', purchased_at: today(), proofs: [], _dup: true };
}

function PieceForm({ initial, investors, onClose, onSaved }) {
  const [p, setP] = useState({
    title: '', brand: '', size: '', condition: 'Neuf', status: 'achetee', purchase_price: '', target_price: '', sale_price: '',
    fees: 0, purchased_at: today(), target_days: 30, sold_at: '', photos: [], proofs: [], notes: '', investor_id: '',
    ...initial,
  });
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const num = (k) => (e) => setP({ ...p, [k]: e.target.value === '' ? '' : Number(e.target.value) });
  const shareOfI = (id) => investors.find((i) => i.id === id)?.share_pct ?? 60;
  const share = p.investor_id ? shareOfI(p.investor_id) : 0;
  const two = !!(p.investor_id && p.investor2_id);
  const nb = two ? morgzNumbers({ ...p }, shareOfI) : pieceNumbers({ ...p }, share);
  const [showTwo, setShowTwo] = useState(!!initial.investor2_id);

  const upload = (kind) => async (e) => {
    const files = [...e.target.files];
    await run(async () => {
      const urls = [];
      for (const f of files) urls.push({ name: f.name, url: await api.upload(f) });
      if (kind === 'photos') setP((x) => ({ ...x, photos: [...(x.photos || []), ...urls.map((u) => u.url)] }));
      else setP((x) => ({ ...x, proofs: [...(x.proofs || []), ...urls] }));
    });
    e.target.value = '';
  };

  return (
    <Modal onClose={onClose}>
      <h2>{initial.id ? 'Modifier la pièce' : initial._dup ? 'Copie de la pièce' : 'Nouvelle pièce'}</h2>
      {initial._dup && <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: -6 }}>Tout est recopié sauf la vente et les preuves. Change ce qu'il faut (taille, couleur, partenaire…) puis enregistre.</p>}
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        const setv = (v) => v !== '' && v !== null && v !== undefined;
        const row = { ...p, investor_amount: p.investor_id && setv(p.investor_amount) ? Number(p.investor_amount) : null, investor_contribution: p.investor_id && setv(p.investor_contribution) ? Number(p.investor_contribution) : null, purchase_price: Number(p.purchase_price) || 0, target_price: Number(p.target_price) || 0, fees: Number(p.fees) || 0, target_days: Number(p.target_days) || 30, sale_price: p.sale_price === '' ? null : Number(p.sale_price) };
        if (row.status !== 'vendue') { row.sale_price = null; row.sold_at = null; }
        // N'envoie la colonne que si elle sert (compatibilité avant la mise à jour de la base).
        if (row.investor_amount === null && (initial.investor_amount === undefined || initial.investor_amount === null)) delete row.investor_amount;
        if (row.investor_contribution === null && (initial.investor_contribution === undefined || initial.investor_contribution === null)) delete row.investor_contribution;
        if (!row.investor_id || !showTwo || !row.investor2_id) { row.investor2_id = null; row.investor2_contribution = null; }
        if (row.investor2_id && row.investor2_id === row.investor_id) throw new Error('Choisis 2 partenaires différents.');
        row.investor2_contribution = row.investor2_id && setv(p.investor2_contribution) ? Number(p.investor2_contribution) : null;
        if (row.investor2_id) delete row.investor_amount; // part forcée à la main : seulement avec 1 partenaire
        for (const k of ['investor2_id', 'investor2_contribution']) if (row[k] === null && (initial[k] === undefined || initial[k] === null)) delete row[k];
        const fromProp = row._fromProp; delete row._dup; delete row._fromProp;
        await api.savePiece(row);
        if (fromProp) await api.deleteProposal(fromProp).catch(() => {}); // la proposition devient une vraie pièce
        onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Marque"><input className="in-f" value={p.brand} onChange={set('brand')} placeholder="Chrome Hearts" /></Field>
          <Field label="Modèle"><input className="in-f" required value={p.title} onChange={set('title')} placeholder="Hoodie Scroll Logo" /></Field>
          <Field label="Taille"><input className="in-f" value={p.size} onChange={set('size')} /></Field>
          <Field label="État"><input className="in-f" value={p.condition} onChange={set('condition')} /></Field>
          <Field label="Pour qui ?">
            <select value={p.investor_id || ''} onChange={set('investor_id')}>
              <option value="">Morgz (moi) — 100 % de la marge</option>
              {investors.map((i) => <option key={i.id} value={i.id}>{i.full_name || i.email}</option>)}
            </select>
          </Field>
          <Field label="Statut">
            <select value={p.status} onChange={set('status')}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          </Field>
          <Field label="Prix d'achat (€)"><input className="in-f" type="number" step="0.01" min="0" value={p.purchase_price} onChange={num('purchase_price')} /></Field>
          <Field label="Prix de revente visé (€)"><input className="in-f" type="number" step="0.01" min="0" value={p.target_price} onChange={num('target_price')} /></Field>
          {p.investor_id ? <div style={{ gridColumn: '1 / -1' }}><label className="tog" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={!p.hide_morgz} onChange={(e) => setP({ ...p, hide_morgz: !e.target.checked })} /> Compter ma part ({100 - (Number(investors.find((i) => i.id === p.investor_id)?.share_pct) || 60)} %) dans Mes comptes</label><div className="m" style={{ color: 'var(--muted)', fontSize: 12, marginTop: 4 }}>{p.hide_morgz ? 'Décoché : le partenaire voit toujours sa part en %, mais ta part n\'entre pas dans Mes comptes.' : 'Coché : ta part est comptée dans Mes comptes à la vente.'}</div></div> : null}
          <Field label="Frais (port, plateforme, authentif.)"><input className="in-f" type="number" step="0.01" min="0" value={p.fees} onChange={num('fees')} /></Field>
          <Field label="Délai visé (jours)"><input className="in-f" type="number" min="1" value={p.target_days} onChange={num('target_days')} /></Field>
          <Field label="Date d'achat"><input className="in-f" type="date" value={p.purchased_at || ''} onChange={set('purchased_at')} /></Field>
          {p.investor_id ? <Field label={two ? `Mise de ${(investors.find((i) => i.id === p.investor_id)?.full_name || '1er partenaire').split(' ')[0]} (€)` : 'Mise du partenaire en € (vide = il finance tout)'}><input className="in-f" type="number" step="0.01" min="0" value={p.investor_contribution ?? ''} onChange={num('investor_contribution')} placeholder={two ? 'vide = moitié : ' + eur(nb.cost / 2) : 'ex. 500 sur ' + eur(nb.cost)} /></Field> : null}
          {p.investor_id && !showTwo ? <div style={{ alignSelf: 'end' }}><button type="button" className="btn ghost sm" onClick={() => setShowTwo(true)}>+ Ajouter un 2ᵉ partenaire</button></div> : null}
          {p.investor_id && showTwo ? <>
            <Field label="2ᵉ partenaire">
              <select value={p.investor2_id || ''} onChange={set('investor2_id')}>
                <option value="">Choisir…</option>
                {investors.filter((i) => i.id !== p.investor_id).map((i) => <option key={i.id} value={i.id}>{i.full_name || i.email}</option>)}
              </select>
            </Field>
            <Field label="Mise du 2ᵉ partenaire (€)"><input className="in-f" type="number" step="0.01" min="0" value={p.investor2_contribution ?? ''} onChange={num('investor2_contribution')} placeholder={'vide = moitié : ' + eur(nb.cost / 2)} /></Field>
            <div style={{ alignSelf: 'end' }}><button type="button" className="btn ghost sm" onClick={() => { setShowTwo(false); setP({ ...p, investor2_id: '', investor2_contribution: '' }); }}>Retirer le 2ᵉ partenaire</button></div>
          </> : null}
          {p.investor_id && !two ? <Field label="Part du partenaire en € (vide = calcul auto)"><input className="in-f" type="number" step="0.01" value={p.investor_amount ?? ''} onChange={num('investor_amount')} placeholder={'auto : ' + Math.round(pieceNumbers({ ...p, investor_amount: null }, share).investorPart * 100) / 100 + ' €'} /></Field> : null}
          {p.status === 'vendue' ? (
            <>
              <Field label="Prix de vente réel (€)"><input className="in-f" type="number" step="0.01" min="0" required value={p.sale_price ?? ''} onChange={num('sale_price')} /></Field>
              <Field label="Date de vente"><input className="in-f" type="date" required value={p.sold_at || ''} onChange={set('sold_at')} /></Field>
            </>
          ) : <div />}
          <Field label="Photos" full>
            <input type="file" accept="image/*" multiple onChange={upload('photos')} />
            <div className="thumbs">{(p.photos || []).map((u, i) => <span key={i}><img src={u} alt="" /><button type="button" onClick={() => setP({ ...p, photos: p.photos.filter((_, j) => j !== i) })}>×</button></span>)}</div>
          </Field>
          <Field label="Preuves d'authenticité (factures, certificats…)" full>
            <input type="file" multiple onChange={upload('proofs')} />
            <div className="chips" style={{ marginTop: 8 }}>{(p.proofs || []).map((f, i) => <span key={i} className="badge">{f.name} <button type="button" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setP({ ...p, proofs: p.proofs.filter((_, j) => j !== i) })}>×</button></span>)}</div>
          </Field>
          <Field label="Mentions / notes (visibles par le partenaire)" full><textarea value={p.notes || ''} onChange={set('notes')} /></Field>
        </div>
        <div className="kv">
          <div><div className="k">{p.status === 'vendue' ? 'Marge réelle' : 'Marge visée'}</div><div className="v">{eur(p.status === 'vendue' ? nb.marginReal ?? 0 : nb.marginTarget)}</div></div>
          {two ? <div><div className="k">Parts partenaires (2)</div><div className="v pos">{eur(nb.investorPart, true)}</div></div> : p.investor_id ? <div><div className="k">Part partenaire ({nb.forced ? 'fixée à la main' : nb.coFi ? `${Math.round(nb.ratio * 100)} % de la pièce × ${share} %` : share + ' %'})</div><div className="v pos">{eur(nb.investorPart, true)}</div></div> : <div><div className="k">Pour</div><div className="v">Morgz</div></div>}
          <div><div className="k">Ta part{nb.forced || nb.coFi ? '' : ` (${100 - share} %)`}</div><div className="v">{eur(nb.morgzPart, true)}</div></div>
        </div>
        {p.investor_id && nb.coFi && nb.mise > nb.cost ? <p className="m" style={{ color: 'var(--muted)', fontSize: 13, margin: '-4px 0 14px' }}>Sa mise dépasse le prix de la pièce : c'est toi qui décides, c'est bien enregistré. Vérifie juste le prix d'achat si c'est une erreur de frappe.</p> : null}
        {two ? (
          <div className="kv" style={{ marginTop: -6 }}>
            {nb.parts.map((x) => { const nm = (investors.find((i) => i.id === x.id)?.full_name || 'Partenaire').split(' ')[0]; return (
              <div key={x.id}><div className="k">{nm} · mise {eur(x.nb.mise)} · {shareOfI(x.id)} %</div><div className="v pos">{eur(x.nb.investorPart, true)}</div><div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>récupère {eur(x.nb.retour)}</div></div>
            ); })}
            <div><div className="k">Prix pièce · ta mise</div><div className="v">{eur(nb.cost)} · {eur(nb.morgzMise)}</div></div>
          </div>
        ) : p.investor_id && nb.coFi ? (
          <div className="kv" style={{ marginTop: -6 }}>
            <div><div className="k">Prix de la pièce</div><div className="v">{eur(nb.cost)}</div></div>
            <div><div className="k">Mise partenaire · ta mise</div><div className="v">{eur(nb.mise)} · {eur(nb.morgzMise)}</div></div>
            <div><div className="k">Il récupère</div><div className="v pos">{eur(nb.retour)}</div></div>
          </div>
        ) : null}
        <button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        {err && <div className="err">{err}</div>}
      </form>
    </Modal>
  );
}

function genPwd() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: 12 }, () => c[Math.floor(Math.random() * c.length)]).join('');
}

function InvestorForm({ initial, onClose, onSaved, client: isClient }) {
  const editing = !!initial;
  const [f, setF] = useState({ full_name: '', email: '', share_pct: 60, password: genPwd(), apport: '', ...initial });
  const [done, setDone] = useState(null);
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (done) return (
    <Modal onClose={onSaved}>
      <h2>{isClient ? 'Client créé ✅' : 'Partenaire créé ✅'}</h2>
      <p>Envoie-lui ces identifiants (il pourra changer son mot de passe ensuite) :</p>
      <div className="kv" style={{ gridTemplateColumns: '1fr' }}>
        <div><div className="k">Lien</div><div className="v" style={{ fontSize: 15 }}>{typeof location !== 'undefined' ? location.origin : ''}/login</div></div>
        <div><div className="k">Email</div><div className="v" style={{ fontSize: 15 }}>{done.email}</div></div>
        {!DEMO && <div><div className="k">Mot de passe</div><div className="v" style={{ fontSize: 15 }}>{done.password}</div></div>}
      </div>
      <button className="btn" onClick={() => navigator.clipboard?.writeText(`${isClient ? 'Suis ta commande morgzconservery.' : 'Ton espace morgzconservery. partner'} : ${location.origin}/login\nEmail : ${done.email}${DEMO ? '' : `\nMot de passe : ${done.password}`}`)}>Copier le message</button>
    </Modal>
  );

  return (
    <Modal onClose={onClose}>
      <h2>{isClient ? 'Nouveau client' : editing ? 'Modifier le partenaire' : 'Nouveau partenaire'}</h2>
      {isClient && <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: -6 }}>Il verra seulement ses commandes : où en est la pièce, le prix, l'acompte et la date prévue. Jamais tes coûts.</p>}
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        if (editing) { await api.updateInvestor({ id: f.id, full_name: f.full_name, share_pct: Number(f.share_pct) }); return onSaved(); }
        await api.createInvestor({ email: f.email.trim(), password: f.password, full_name: f.full_name, share_pct: isClient ? 0 : Number(f.share_pct), role: isClient ? 'client' : 'investor' });
        if (!isClient && Number(f.apport) > 0) {
          const inv = (await api.profiles()).find((x) => x.email === f.email.trim());
          if (inv) await api.saveMovement({ investor_id: inv.id, type: 'apport', amount: Number(f.apport), date: today(), note: 'Apport initial' });
        }
        setDone({ email: f.email.trim(), password: f.password });
      }); }}>
        <div className="fgrid">
          <Field label="Nom et prénom"><input className="in-f" required value={f.full_name} onChange={set('full_name')} /></Field>
          {isClient ? <div /> : <Field label="Part de la marge (%)"><input className="in-f" type="number" min="0" max="100" value={f.share_pct} onChange={set('share_pct')} /></Field>}
          {!editing && <>
            <Field label="Email"><input className="in-f" type="email" required value={f.email} onChange={set('email')} /></Field>
            {!DEMO ? <Field label="Mot de passe provisoire"><input className="in-f" required minLength={8} value={f.password} onChange={set('password')} /></Field> : <div />}
            {!isClient && <Field label="Apport initial (€, optionnel)"><input className="in-f" type="number" min="0" value={f.apport} onChange={set('apport')} /></Field>}
          </>}
        </div>
        <button className="btn" style={{ marginTop: 18 }} disabled={busy}>{busy ? '…' : editing ? 'Enregistrer' : 'Créer le compte'}</button>
        {err && <div className="err">{err}</div>}
      </form>
    </Modal>
  );
}

function MovementForm({ investors, initial, fixedInvestor, onClose, onSaved }) {
  const editing = !!initial?.id;
  const [m, setM] = useState({ investor_id: fixedInvestor || '', type: 'apport', amount: '', date: today(), note: '', ...initial });
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });
  return (
    <Modal onClose={onClose}>
      <h2>{editing ? 'Modifier le mouvement' : 'Nouveau mouvement'}</h2>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        const row = { investor_id: m.investor_id || null, type: m.type, amount: Number(m.amount), date: m.date, note: m.note || '' };
        if (editing) await api.updateMovement({ id: m.id, ...row }); else await api.saveMovement(row);
        onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Pour qui ?"><select value={m.investor_id || ''} onChange={set('investor_id')} disabled={!!fixedInvestor}>{!fixedInvestor && <option value="">Morgz (mes fonds propres)</option>}{investors.map((i) => <option key={i.id} value={i.id}>{i.full_name || i.email}</option>)}</select></Field>
          <Field label="Type"><select value={m.type} onChange={set('type')}>{Object.entries(MV).filter(([k]) => m.investor_id || !k.startsWith('gain_')).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Montant (€)"><input className="in-f" type="number" step="0.01" min="0" required value={m.amount} onChange={set('amount')} /></Field>
          <Field label="Date"><input className="in-f" type="date" required value={m.date} onChange={set('date')} /></Field>
          <Field label="Mention (visible par le partenaire)" full><textarea value={m.note || ''} onChange={set('note')} placeholder="Virement reçu, réf. PARTNER…" /></Field>
        </div>
        <button className="btn" style={{ marginTop: 18 }} disabled={busy}>Enregistrer</button>
        {err && <div className="err">{err}</div>}
      </form>
    </Modal>
  );
}

function PartnerEditor({ inv, pieces, mvts, exps = [], onClose, reload, onDeleted }) {
  const [ex, setEx] = useState(null);
  const [f, setF] = useState({ full_name: inv.full_name || '', email: inv.email || '', share_pct: inv.share_pct ?? 60, password: '' });
  const [saved, setSaved] = useState(false);
  const [mv, setMv] = useState(null);
  const [gainEdit, setGainEdit] = useState(null);
  const [capEdit, setCapEdit] = useState(null);
  const [del, setDel] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => { setSaved(false); setF({ ...f, [k]: e.target.value }); };
  const s = investorSummary(pieces, mvts, f.share_pct, exps);
  const active = pieces.filter((p) => p.status === 'achetee' || p.status === 'en_vente').length;

  if (ex) return <ExpenseForm initial={ex} investors={[inv]} pieces={pieces} onClose={() => setEx(null)} onSaved={async () => { setEx(null); await reload(); }} />;
  if (mv) return <MovementForm investors={[inv]} fixedInvestor={inv.id} initial={mv} onClose={() => setMv(null)} onSaved={async () => { setMv(null); await reload(); }} />;

  return (
    <Modal onClose={onClose}>
      <h2>{inv.full_name || inv.email}</h2>
      <div className="m" style={{ color: 'var(--muted)', marginTop: -8 }}>{inv.email}</div>

      <div className="kv">
        <div><div className="k">Capital investi</div><div className="v">{eur(s.capital)}</div><div className="m" style={{ fontSize: 12, color: 'var(--muted)' }}>apporté {eur(s.apports)}{s.retraits ? ' · retiré ' + eur(s.retraits) : ''}</div><button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setCapEdit({ value: Math.round(s.apports * 100) / 100 })}>Modifier</button></div>
        <div><div className="k">Engagé en pièces</div><div className="v">{eur(s.engage)}</div></div>
        <div><div className="k">Disponible</div><div className="v">{eur(s.disponible)}</div></div>
        <div><div className="k">Gains réalisés{s.ajust ? ' (dont ajust. ' + eur(s.ajust, true) + ')' : ''}</div><div className="v pos">{eur(s.gainsRealises, true)}</div><button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setGainEdit({ value: Math.round(s.gainsRealises * 100) / 100, note: '' })}>Modifier</button></div>
        <div><div className="k">Gains versés</div><div className="v">{eur(s.verses)}</div></div>
        <div><div className="k">Valeur actuelle</div><div className="v">{eur(s.valeur)}</div></div>
        <div><div className="k">Frais ({exps.length})</div><div className="v">{eur(s.fraisTotal)}</div></div>
        <div><div className="k">Sa part des frais</div><div className="v">{eur(s.fraisPart)}</div></div>
      </div>

      {capEdit && (
        <form className="msgcard" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); run(async () => {
          const target = Number(capEdit.value);
          if (!isFinite(target) || target < 0) throw new Error('Montant invalide.');
          const diff = Math.round((target - s.apports) * 100) / 100;
          if (diff === 0) { setCapEdit(null); return; }
          const aps = mvts.filter((m) => m.type === 'apport').sort((a, b) => String(a.date).localeCompare(String(b.date)));
          if (aps.length === 0) await api.saveMovement({ investor_id: inv.id, type: 'apport', amount: target, date: today(), note: 'Apport initial' });
          else if (aps.length === 1) await api.updateMovement({ id: aps[0].id, amount: target });
          else {
            const last = aps[aps.length - 1]; const nv = Math.round((Number(last.amount) + diff) * 100) / 100;
            if (nv <= 0) throw new Error('Il a plusieurs apports : corrige-les un par un dans la liste des mouvements ci-dessous.');
            await api.updateMovement({ id: last.id, amount: nv });
          }
          setCapEdit(null); await reload();
        }); }}>
          <b>Modifier la somme investie</b>
          <p className="m" style={{ color: 'var(--muted)', fontSize: 13, margin: '6px 0 12px' }}>Mets le total qu'il t'a réellement versé. Je corrige son apport (pas de nouvelle ligne dans son historique), et ses retraits restent déduits à part.</p>
          <div className="fgrid">
            <Field label="Total apporté (€)"><input className="in-f" type="number" step="0.01" min="0" required value={capEdit.value} onChange={(e) => setCapEdit({ value: e.target.value })} /></Field>
            <div style={{ alignSelf: 'end' }} className="m">{capEdit.value !== '' && Number(capEdit.value) !== s.apports ? <>Avant : {eur(s.apports)} → après : <b>{eur(Number(capEdit.value))}</b> · capital {eur(Number(capEdit.value) - s.retraits)}</> : null}</div>
          </div>
          {err && <div className="err">{err}</div>}
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button className="btn sm" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button type="button" className="btn ghost sm" onClick={() => setCapEdit(null)}>Annuler</button>
          </div>
        </form>
      )}

      {gainEdit && (
        <form className="msgcard" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); run(async () => {
          const target = Number(gainEdit.value);
          if (!isFinite(target)) throw new Error('Montant invalide.');
          const diff = Math.round((target - s.gainsRealises) * 100) / 100;
          if (diff === 0) { setGainEdit(null); return; }
          await api.saveMovement({ investor_id: inv.id, type: diff > 0 ? 'gain_plus' : 'gain_moins', amount: Math.abs(diff), date: today(), note: gainEdit.note || 'Ajustement des gains' });
          setGainEdit(null); await reload();
        }); }}>
          <b>Modifier ses gains réalisés</b>
          <p className="m" style={{ color: 'var(--muted)', fontSize: 13, margin: '6px 0 12px' }}>Mets le montant qu'il doit voir. L'écart est enregistré comme un ajustement (visible dans son historique) et déduit de ta part{' '}(ou ajouté si tu baisses).</p>
          <div className="fgrid">
            <Field label="Gains réalisés (€)"><input className="in-f" type="number" step="0.01" required value={gainEdit.value} onChange={(e) => setGainEdit({ ...gainEdit, value: e.target.value })} /></Field>
            <Field label="Mention (visible par lui)"><input className="in-f" value={gainEdit.note} onChange={(e) => setGainEdit({ ...gainEdit, note: e.target.value })} placeholder="ex. Bonus vente Chanel" /></Field>
          </div>
          {gainEdit.value !== '' && Number(gainEdit.value) !== Math.round(s.gainsRealises * 100) / 100 && <div className="m" style={{ marginTop: 8, fontSize: 13 }}>Ajustement : <b>{eur(Number(gainEdit.value) - s.gainsRealises, true)}</b></div>}
          {err && <div className="err">{err}</div>}
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button className="btn sm" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button type="button" className="btn ghost sm" onClick={() => setGainEdit(null)}>Annuler</button>
          </div>
        </form>
      )}

      <Releve s={s} pieces={pieces} mvts={mvts} exps={exps} share={f.share_pct} />

      <MessageBox inv={inv} reload={reload} />

      <h3 style={{ margin: '22px 0 10px', fontSize: 17 }}>Informations</h3>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        const body = { id: inv.id, full_name: f.full_name, share_pct: Number(f.share_pct) };
        if (f.email.trim() && f.email.trim() !== inv.email) body.email = f.email.trim();
        if (f.password) body.password = f.password;
        await api.updateInvestor(body); await reload(); setF({ ...f, password: '' }); setSaved(true);
      }); }}>
        <div className="fgrid">
          <Field label="Nom et prénom"><input className="in-f" required value={f.full_name} onChange={set('full_name')} /></Field>
          <Field label="Part de la marge (%)"><input className="in-f" type="number" min="0" max="100" value={f.share_pct} onChange={set('share_pct')} /></Field>
          <Field label="Email de connexion"><input className="in-f" type="email" required value={f.email} onChange={set('email')} /></Field>
          {!DEMO ? <Field label="Nouveau mot de passe (optionnel)"><input className="in-f" minLength={8} value={f.password} onChange={set('password')} placeholder="Laisser vide pour ne pas changer" /></Field> : <div />}
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14 }}>
          <button className="btn" disabled={busy}>{busy ? '…' : 'Enregistrer'}</button>
          {saved && <span className="pos" style={{ fontWeight: 600 }}>Enregistré ✓</span>}
        </div>
      </form>

      <div className="row" style={{ margin: '28px 0 10px' }}>
        <h3 style={{ margin: 0, fontSize: 17 }}>Argent investi et versements</h3>
        <button className="btn ghost sm" onClick={() => setMv({ type: 'apport' })}>+ Ajouter</button>
      </div>
      {mvts.length === 0 ? <div className="empty" style={{ padding: 24 }}>Aucun mouvement.</div> : (
        <div className="scroll"><table className="tbl" style={{ boxShadow: 'none', border: '1px solid var(--line)' }}>
          <thead><tr><th>Date</th><th>Type</th><th className="r">Montant</th><th></th></tr></thead>
          <tbody>{mvts.map((m) => (
            <tr key={m.id}>
              <td>{new Date(m.date).toLocaleDateString('fr-FR')}{m.note ? <div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>{m.note}</div> : null}</td>
              <td><b>{MV[m.type]}</b></td>
              <td className="r"><b>{PLUS(m.type) ? '+' : '−'}{eur(m.amount)}</b></td>
              <td className="r" style={{ whiteSpace: 'nowrap' }}>
                <button className="btn ghost sm" onClick={() => setMv(m)}>Modifier</button>{' '}
                <button className="btn danger sm" onClick={() => run(async () => { await api.deleteMovement(m.id); await reload(); })}>×</button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      <div className="row" style={{ margin: '28px 0 10px' }}>
        <h3 style={{ margin: 0, fontSize: 17 }}>Frais</h3>
        <button className="btn ghost sm" onClick={() => setEx({ investor_id: inv.id })}>+ Frais</button>
      </div>
      <ExpenseList items={exps} compact pieceName={(id) => { const p = pieces.find((x) => x.id === id); return p ? p.title : 'Pièce'; }}
        actions={(e) => <><button className="btn ghost sm" onClick={() => setEx(e)}>Modifier</button>{' '}<button className="btn danger sm" onClick={() => run(async () => { await api.deleteExpense(e.id); await reload(); })}>×</button></>} />

      <div style={{ marginTop: 30, padding: 18, borderRadius: 18, border: '1px solid #f3d3c4', background: '#fff8f5' }}>
        <b style={{ color: 'var(--warn)' }}>Supprimer ce partenaire</b>
        <p className="m" style={{ color: 'var(--ink-2)', fontSize: 13.5, margin: '6px 0 12px' }}>
          Son compte et tout son historique d'argent seront supprimés définitivement.
          {pieces.length > 0 && ` Ses ${pieces.length} pièce${pieces.length > 1 ? 's' : ''} resteront dans ta liste, en « Pour Morgz ».`}
          {active > 0 && ` Attention : ${active} pièce${active > 1 ? 's sont' : ' est'} encore en cours.`}
        </p>
        {!del ? <button className="btn danger sm" onClick={() => setDel(true)}>Supprimer…</button> : (
          <div>
            <label>Pour confirmer, tape son nom : <b>{inv.full_name || inv.email}</b></label>
            <div style={{ display: 'flex', gap: 10 }}>
              <input className="in-f" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} />
              <button className="btn" style={{ background: 'var(--warn)' }} disabled={busy || confirmName.trim() !== (inv.full_name || inv.email).trim()}
                onClick={() => run(async () => { await api.deleteInvestor(inv.id); onDeleted(); })}>Supprimer définitivement</button>
            </div>
          </div>
        )}
      </div>
      {err && <div className="err">{err}</div>}
    </Modal>
  );
}

function ExpenseForm({ initial, investors, pieces, onClose, onSaved }) {
  const editing = !!initial?.id;
  const [e, setE] = useState({ investor_id: investors[0]?.id ?? '', piece_id: '', type: 'train', amount: '', date: today(), label: '', status: 'regle', proof: null, note: '', ...initial, piece_id: initial?.piece_id || '' });
  const hasCustom = initial?.investor_amount !== null && initial?.investor_amount !== undefined && initial?.investor_amount !== '';
  const [split, setSplit] = useState(hasCustom ? 'custom' : 'auto');
  const [custom, setCustom] = useState(hasCustom ? initial.investor_amount : '');
  const { busy, err, run } = useBusy();
  const set = (k) => (ev) => setE({ ...e, [k]: ev.target.value });
  const own = pieces.filter((p) => (e.investor_id ? isPartnerOf(p, e.investor_id) : !p.investor_id));
  const piece = pieces.find((p) => p.id === e.piece_id);
  const already = piece ? (piece.linked_expenses || []).filter((x) => x.id !== e.id).reduce((a, x) => a + Number(x.amount || 0), 0) : 0;
  const cap = piece ? 0.1 * Number(piece.purchase_price || 0) : 0;
  const over = piece && cap > 0 && already + Number(e.amount || 0) > cap;
  const share = e.investor_id ? (investors.find((i) => i.id === e.investor_id)?.share_pct ?? 60) : 0;
  const amt = Number(e.amount || 0);
  const invAmount = !e.investor_id ? null : split === 'auto' ? null : split === 'partner' ? amt : split === 'morgz' ? 0 : (custom === '' ? null : Number(custom));
  const invPart = !e.investor_id ? 0 : invAmount === null ? amt * share / 100 : invAmount;

  return (
    <Modal onClose={onClose}>
      <h2>{editing ? 'Modifier le frais' : 'Nouveau frais'}</h2>
      <form onSubmit={(ev) => { ev.preventDefault(); run(async () => {
        if (invAmount !== null && (invAmount < 0 || invAmount > amt)) throw new Error('La part du partenaire doit être entre 0 et le montant du frais.');
        const row = { investor_id: e.investor_id || null, piece_id: e.piece_id || null, type: e.type, amount: amt, date: e.date, label: e.label || '', status: e.status, proof: e.proof || null, investor_amount: invAmount, note: e.note || '' };
        if (row.investor_amount === null && (initial?.investor_amount === undefined || initial?.investor_amount === null)) delete row.investor_amount;
        if (!row.note && !initial?.note) delete row.note;
        await api.saveExpense(editing ? { id: e.id, ...row } : row); onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Partenaire"><select value={e.investor_id || ''} onChange={(ev) => setE({ ...e, investor_id: ev.target.value, piece_id: '' })}>{investors.map((i) => <option key={i.id} value={i.id}>{i.full_name || i.email}</option>)}{investors.length !== 1 || !initial?.investor_id ? <option value="">Aucun — frais perso / pièce perso</option> : null}</select></Field>
          <Field label="Rattaché à">
            <select value={e.piece_id} onChange={set('piece_id')}>
              <option value="">Général (pas une pièce précise)</option>
              {own.map((p) => <option key={p.id} value={p.id}>{(p.brand ? p.brand + ' — ' : '') + p.title}</option>)}
            </select>
          </Field>
          <Field label="Type"><select value={e.type} onChange={set('type')}>{Object.entries(EXPENSE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Statut"><select value={e.status} onChange={set('status')}>{Object.entries(EXPENSE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Montant exact payé (€)"><input className="in-f" type="number" step="0.01" min="0" required value={e.amount} onChange={set('amount')} placeholder="ex. 47,90" /></Field>
          <Field label="Date"><input className="in-f" type="date" required value={e.date} onChange={set('date')} /></Field>
          <Field label="Libellé (visible par le partenaire)" full><input className="in-f" value={e.label} onChange={set('label')} placeholder="Moitié du billet de train Paris" /></Field>
          {e.investor_id ? <>
            <Field label="Qui paie ce frais ?">
              <select value={split} onChange={(ev) => setSplit(ev.target.value)}>
                <option value="auto">Selon la part ({share} / {100 - share})</option>
                <option value="custom">Je choisis le montant</option>
                <option value="partner">100 % le partenaire</option>
                <option value="morgz">100 % moi (Morgz)</option>
              </select>
            </Field>
            {split === 'custom' ? <Field label="Part payée par le partenaire (€)"><input className="in-f" type="number" step="0.01" min="0" value={custom} onChange={(ev) => setCustom(ev.target.value)} placeholder="ex. 25" /></Field> : <div />}
          </> : null}
          <Field label="Mention (visible par le partenaire)" full><textarea value={e.note || ''} onChange={set('note')} placeholder="ex. Billet partagé avec un autre achat, aller simple…" /></Field>
          <Field label="Justificatif (optionnel)" full>
            <input type="file" onChange={(ev) => { const f = ev.target.files[0]; if (!f) return; run(async () => { const url = await api.upload(f); setE((x) => ({ ...x, proof: { name: f.name, url } })); }); ev.target.value = ''; }} />
            {e.proof?.name && <div className="chips" style={{ marginTop: 8 }}><span className="badge">{e.proof.name} <button type="button" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setE({ ...e, proof: null })}>×</button></span></div>}
          </Field>
        </div>
        <div className="kv">
          <div><div className="k">Payé par le partenaire</div><div className="v">{eur(invPart)}</div></div>
          <div><div className="k">Payé par toi</div><div className="v">{eur(amt - invPart)}</div></div>
          {piece && <div><div className="k">Plafond 10 % pièce</div><div className={'v ' + (over ? 'neg' : '')}>{eur(cap)}</div></div>}
        </div>
        {over && <div className="err" style={{ marginTop: 0 }}>Au-dessus du plafond de 10 % du prix d'achat : à faire valider par le partenaire.</div>}
        {e.investor_id ? (split === 'auto' ? <ExpenseRule share={share} /> : <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>Répartition choisie à la main : le partenaire voit exactement ce montant.</p>) : <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>Frais perso : entièrement à ta charge, déduit de tes comptes.</p>}
        <button className="btn" style={{ marginTop: 6 }} disabled={busy}>{busy ? '…' : 'Enregistrer'}</button>
        {err && <div className="err">{err}</div>}
      </form>
    </Modal>
  );
}

function MyAccount({ acc, byId, onOpen, onOrder }) {
  const rows = [...acc.ledger].reverse();
  return (
    <>
      <div className="stats">
        <Stat dark k="Mon solde" v={eur(acc.solde)} h="Gains nets réalisés, après frais" />
        <Stat k="Ce mois-ci" v={eur(acc.mois, true)} h={new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} />
        <Stat k="En attente" v={eur(acc.pending, true)} h={`${acc.nbActive} pièce${acc.nbActive > 1 ? 's' : ''} en cours · visé, non garanti`} />
        <Stat k="Frais payés (ma part)" v={eur(acc.fraisPaid)} h={`${acc.nbSales} vente${acc.nbSales > 1 ? 's' : ''} · ${acc.winRate.toFixed(0)} % gagnantes`} />
      </div>
      <AccountChart ledger={acc.ledger} />
      <div className="kv" style={{ marginTop: 18 }}>
        <div><div className="k">Total gains</div><div className="v pos">{eur(acc.gains, true)}</div></div>
        <div><div className="k">Total pertes</div><div className="v neg">{eur(acc.pertes)}</div></div>
        <div><div className="k">Meilleure vente</div><div className="v" style={{ fontSize: 15 }}>{acc.best ? `${acc.best.label} · ${eur(acc.best.amount, true)}` : '—'}</div></div>
      </div>
      <div className="section">
        <h2>Journal de mes comptes</h2>
        {rows.length === 0 ? <div className="empty">Aucune opération pour le moment.</div> : (
          <div className="scroll"><table className="tbl journal">
            <thead><tr><th>Date</th><th>Opération</th><th>Partenaire</th><th className="r">Montant</th><th className="r">Solde</th></tr></thead>
            <tbody>{rows.map((x, i) => (
              <tr key={i} style={x.piece || x.order ? { cursor: 'pointer' } : null} onClick={() => (x.piece ? onOpen(x.piece) : x.order ? onOrder(x.order) : null)}>
                <td>{new Date(x.date).toLocaleDateString('fr-FR')}</td>
                <td><b>{x.kind === 'vente' ? 'Vente' : x.kind === 'client' ? 'Vente client' : x.kind === 'ajust' ? 'Ajustement gains' : 'Frais'}</b><div className="m" style={{ color: 'var(--muted)', fontSize: 12.5 }}>{x.label}{x.kind === 'vente' && x.margin != null ? ` · marge ${eur(x.margin)}` : ''}</div></td>
                <td className="m" style={{ color: 'var(--muted)' }}>{x.kind === 'client' ? 'Client · ' + (byId[x.client_id]?.full_name || '—') : x.investor_id ? byId[x.investor_id]?.full_name || '—' : 'Perso (100 %)'}</td>
                <td className={'r ' + (x.amount >= 0 ? 'pos' : 'neg')}><b>{eur(x.amount, true)}</b></td>
                <td className="r">{eur(x.balance)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>
          Ta part = 100 % moins la part du partenaire, sur la marge de chaque pièce vendue (100 % sur tes pièces perso), moins ta part des frais réglés. Les frais rattachés à une pièce sont déjà déduits de sa marge.
        </p>
      </div>
    </>
  );
}

function MessageBox({ inv, reload }) {
  const [msg, setMsg] = useState(inv.partner_message || '');
  const [ok, setOk] = useState(false);
  const { busy, err, run } = useBusy();
  const first = (inv.full_name || '').split(' ')[0] || 'ton partenaire';
  const save = (text) => run(async () => { await api.updateInvestor({ id: inv.id, partner_message: text }); await reload(); setOk(true); });
  return (
    <div style={{ marginTop: 22, padding: 18, borderRadius: 18, background: '#f5f5f7' }}>
      <b style={{ fontSize: 16 }}>Message pour {first}</b>
      <p className="m" style={{ color: 'var(--muted)', fontSize: 13, margin: '4px 0 10px' }}>Il le voit en haut de son espace dès qu'il se connecte.</p>
      <textarea value={msg} onChange={(e) => { setOk(false); setMsg(e.target.value); }} placeholder="Ex. Ton hoodie est en vente depuis lundi, j'ai déjà 2 demandes. Je te tiens au courant 🔥" style={{ minHeight: 90 }} />
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn sm" disabled={busy} onClick={() => save(msg.trim())}>{busy ? '…' : 'Publier le message'}</button>
        {inv.partner_message && <button className="btn ghost sm" disabled={busy} onClick={() => { setMsg(''); save(''); }}>Effacer</button>}
        {ok && <span className="pos" style={{ fontWeight: 600, fontSize: 14 }}>Publié ✓</span>}
        {inv.partner_message_at && !ok && <span className="m" style={{ color: 'var(--muted)', fontSize: 12.5 }}>Dernière mise à jour : {new Date(inv.partner_message_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span>}
      </div>
      {err && <div className="err">{err}</div>}
    </div>
  );
}


const PROP_ST = { pending: ['En attente', ''], accepted: ['Partant', 'ok'], declined: ['Pas pour lui', 'late'] };

/** Liste des propositions envoyées aux partenaires. */
function Proposals({ items, byId, shareOf, pieces = [], onEdit, onDelete, onCreate, onAssign }) {
  if (items.length === 0) return <div className="empty">Aucune proposition. Propose une pièce en sourcing à un ou plusieurs partenaires : ils la verront en se connectant et pourront dire s'ils sont partants.</div>;
  return (
    <div className="grid">{items.map((x) => {
      const share = shareOf(x.investor_id);
      const nb = pieceNumbers({ purchase_price: x.purchase_price, target_price: x.target_price, fees: 0, status: 'achetee', investor_id: x.investor_id, investor_contribution: x.contribution }, share);
      const [lbl, tone] = PROP_ST[x.status] || PROP_ST.pending;
      const pc = x.piece_id ? pieces.find((y) => y.id === x.piece_id) : null;
      return (
        <div key={x.id} className="card" style={{ cursor: 'default' }}>
          <div className="ph">
            <span style={{ position: 'absolute', top: 12, left: 12 }}><span className={'badge ' + tone}>{lbl}</span></span>
            {x.photos?.[0] ? <img src={x.photos[0]} alt="" /> : <span className="m">Photo à venir</span>}
          </div>
          <div className="bd">
            <div className="t">{x.brand ? x.brand + ' — ' : ''}{x.title}</div>
            <div className="m">{[x.size && 'Taille ' + x.size, 'Pour ' + (byId[x.investor_id]?.full_name || 'partenaire'), pc && 'Pièce déjà enregistrée'].filter(Boolean).join(' · ')}</div>
            <div className="row" style={{ marginTop: 12 }}>
              <div><div className="m">Achat</div><div style={{ fontWeight: 700 }}>{eur(x.purchase_price)}</div></div>
              <div><div className="m">Mise demandée</div><div style={{ fontWeight: 700 }}>{eur(nb.mise)}</div></div>
              <div style={{ textAlign: 'right' }}><div className="m">Sa part visée</div><div className="big pos">{eur(nb.investorPartTarget, true)}</div></div>
            </div>
            {x.responded_at && <div className="m" style={{ marginTop: 8, color: 'var(--muted)', fontSize: 12 }}>Réponse le {new Date(x.responded_at).toLocaleDateString('fr-FR')}</div>}
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              {x.status === 'accepted' && (pc
                ? <button className="btn sm" onClick={() => onAssign(x, pc)}>{pc.investor_id && pc.investor_id !== x.investor_id ? 'Ajouter en 2ᵉ partenaire' : 'Attribuer la pièce'}</button>
                : <button className="btn sm" onClick={() => onCreate(x)}>Créer la pièce</button>)}
              <button className="btn ghost sm" onClick={() => onEdit(x)}>Modifier</button>
              <button className="btn danger sm" onClick={() => onDelete(x)}>Suppr.</button>
            </div>
          </div>
        </div>
      );
    })}</div>
  );
}

/** Proposer une pièce en sourcing à un ou plusieurs partenaires. */
function ProposalForm({ initial, investors, onClose, onSaved }) {
  const [x, setX] = useState({ title: '', brand: '', size: '', photos: [], purchase_price: '', target_price: '', contribution: '', note: '', ...initial });
  const [to, setTo] = useState(initial.investor_id ? [initial.investor_id] : []);
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => setX({ ...x, [k]: e.target.value });
  const cost = Number(x.purchase_price || 0);
  const toggle = (id) => setTo((t) => (t.includes(id) ? t.filter((y) => y !== id) : [...t, id]));
  return (
    <Modal onClose={onClose}>
      <h2>{initial.id ? 'Modifier la proposition' : initial.piece_id ? 'Proposer cette pièce' : 'Proposer une pièce'}</h2>
      {initial.piece_id && !initial.id && <p className="m" style={{ fontSize: 13, marginTop: -6 }}>Pièce déjà enregistrée : si le partenaire est partant, tu cliques « Attribuer la pièce » et elle passe à son nom (ou en 2ᵉ partenaire).</p>}
      <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: -6 }}>Le partenaire la voit en haut de son espace et répond « Je suis partant » ou « Pas pour moi ».</p>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        if (!x.title) throw new Error('Mets au moins un nom de pièce.');
        if (!initial.id && to.length === 0) throw new Error('Choisis au moins un partenaire.');
        const base = { ...(x.piece_id ? { piece_id: x.piece_id } : {}), title: x.title, brand: x.brand || null, size: x.size || null, photos: x.photos || [], purchase_price: Number(x.purchase_price || 0), target_price: Number(x.target_price || 0), contribution: x.contribution === '' || x.contribution == null ? null : Number(x.contribution), note: x.note || null };
        const rows = initial.id ? [{ id: initial.id, ...base }] : to.map((id) => ({ ...base, investor_id: id }));
        await api.saveProposals(rows); onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Marque"><input value={x.brand || ''} onChange={set('brand')} placeholder="ex. Chanel" /></Field>
          <Field label="Pièce"><input value={x.title} onChange={set('title')} placeholder="ex. Sac 22 noir" /></Field>
          <Field label="Taille"><input value={x.size || ''} onChange={set('size')} /></Field>
          <Field label="Prix d'achat (€)"><input type="number" step="0.01" min="0" value={x.purchase_price} onChange={set('purchase_price')} /></Field>
          <Field label="Revente visée (€)"><input type="number" step="0.01" min="0" value={x.target_price} onChange={set('target_price')} /></Field>
          <Field label="Mise demandée (€)"><input type="number" step="0.01" min="0" value={x.contribution ?? ''} onChange={set('contribution')} placeholder={cost ? 'vide = tout : ' + eur(cost) : 'vide = il finance tout'} /></Field>
          <Field full label="Message pour le partenaire"><textarea rows={2} value={x.note || ''} onChange={set('note')} placeholder="ex. Dispo en boutique jusqu'à samedi, revente rapide." /></Field>
          <Field full label="Photos">
            <input type="file" accept="image/*" multiple onChange={(e) => { const files = [...e.target.files]; run(async () => { const urls = []; for (const f of files) urls.push(await api.upload(f)); setX((y) => ({ ...y, photos: [...(y.photos || []), ...urls] })); }); e.target.value = ''; }} />
            {x.photos?.length > 0 && <div className="gal" style={{ marginTop: 10 }}>{x.photos.map((u, i) => <a key={i} onClick={() => setX({ ...x, photos: x.photos.filter((_, j) => j !== i) })} title="Retirer"><img src={u} alt="" /></a>)}</div>}
          </Field>
          {!initial.id && (
            <Field full label="Envoyer à">
              <div className="chips">{investors.map((i) => <button type="button" key={i.id} className={'btn sm ' + (to.includes(i.id) ? '' : 'ghost')} onClick={() => toggle(i.id)}>{i.full_name || i.email}</button>)}</div>
            </Field>
          )}
        </div>
        {err && <div className="err">{err}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button className="btn" disabled={busy}>{initial.id ? 'Enregistrer' : `Envoyer${to.length > 1 ? ' à ' + to.length + ' partenaires' : ''}`}</button>
          <button type="button" className="btn ghost" onClick={onClose}>Annuler</button>
        </div>
      </form>
    </Modal>
  );
}


/** Relevé du partenaire : ce que j'ai acheté pour lui, ce que j'ai dépensé, ce qu'il lui reste. */
function Releve({ s, pieces, mvts, exps, share }) {
  const [open, setOpen] = useState(true);
  const d = (x) => (x ? new Date(x).toLocaleDateString('fr-FR') : '—');
  const nm = (p) => (p.brand ? p.brand + ' — ' : '') + p.title;
  const active = pieces.filter((p) => p.status === 'achetee' || p.status === 'en_vente');
  const sold = pieces.filter((p) => p.status === 'vendue');
  const other = pieces.filter((p) => !active.includes(p) && !sold.includes(p));
  const general = exps.filter((e) => !e.piece_id);
  const linked = exps.filter((e) => e.piece_id);
  const row = (k, v, strong, cls) => <div className="row" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', fontWeight: strong ? 800 : 500 }}><span>{k}</span><span className={cls}>{v}</span></div>;
  return (
    <div style={{ marginTop: 22 }}>
      <div className="row"><h3 style={{ margin: 0, fontSize: 17 }}>Relevé : où est passé son argent</h3><button type="button" className="btn ghost sm" onClick={() => setOpen(!open)}>{open ? 'Masquer' : 'Afficher'}</button></div>
      {open && <>
        <div style={{ marginTop: 10, background: '#f7f7f8', borderRadius: 18, padding: '8px 18px' }}>
          {row('Argent qu\'il t\'a confié (apports − retraits)', eur(s.capital))}
          {row(`Dans les pièces en cours (${active.length})`, '− ' + eur(s.engage))}
          {row(`Frais généraux avancés (${general.length})`, '− ' + eur(s.fraisGeneraux.all))}
          {row('Il lui reste à investir', eur(s.disponible), true, s.disponible < 0 ? 'neg' : '')}
          {row('Gains réalisés non versés', eur(s.gainsADispo, true), false, 'pos')}
        </div>

        <h4 style={{ margin: '18px 0 8px', fontSize: 15 }}>Pièces achetées pour lui</h4>
        {pieces.length === 0 ? <div className="m" style={{ color: 'var(--muted)' }}>Aucune pièce.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Achat</th><th>Pièce</th><th>Statut</th><th className="r">Prix pièce</th><th className="r">Sa mise</th><th className="r">Résultat</th></tr></thead>
            <tbody>{[...active, ...sold, ...other].map((p) => {
              const nb = pieceNumbers(p, share);
              return (
                <tr key={p.id}>
                  <td>{d(p.purchased_at)}</td>
                  <td><b>{nm(p)}</b><div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>{[p.size && 'Taille ' + p.size, p.co_partner_id && 'à 2 partenaires'].filter(Boolean).join(' · ')}</div></td>
                  <td><Badge status={p.status} /></td>
                  <td className="r">{eur(nb.cost)}</td>
                  <td className="r"><b>{eur(nb.mise)}</b></td>
                  <td className="r">{nb.sold ? <span className="pos">récupère {eur(nb.retour)}<div className="m" style={{ fontSize: 12 }}>dont {eur(nb.investorPart, true)}</div></span> : <span className="m" style={{ color: 'var(--muted)' }}>en cours · visé {eur(nb.investorPartTarget, true)}</span>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}

        <h4 style={{ margin: '18px 0 8px', fontSize: 15 }}>Dépenses faites pour lui</h4>
        {exps.length === 0 ? <div className="m" style={{ color: 'var(--muted)' }}>Aucune dépense.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Date</th><th>Dépense</th><th>Rattachée à</th><th className="r">Montant</th><th className="r">Sa part</th></tr></thead>
            <tbody>{[...general, ...linked].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((e) => {
              const pc = e.piece_id ? pieces.find((p) => p.id === e.piece_id) : null;
              return (
                <tr key={e.id}>
                  <td>{d(e.date)}</td>
                  <td><b>{EXPENSE_TYPES[e.type] || 'Frais'}</b><div className="m" style={{ color: 'var(--muted)', fontSize: 12 }}>{e.label}{e.status === 'prevu' ? ' · prévu' : ''}</div></td>
                  <td className="m">{pc ? nm(pc) : 'Général'}</td>
                  <td className="r">{eur(e.amount)}</td>
                  <td className="r"><b>{eur(partnerPortion(e, share))}</b></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
        <p className="m" style={{ color: 'var(--muted)', fontSize: 12, marginTop: 8 }}>Une pièce vendue lui rend sa mise + sa part : elle n'est plus comptée dans « en cours ». Les frais rattachés à une pièce sont déjà retirés de la marge de cette pièce.</p>
      </>}
    </div>
  );
}


/* ------------------------------------------------------------------ */
/* Clients : commandes sourcées pour un acheteur                       */
/* ------------------------------------------------------------------ */
const ORD_TONE = { demande: '', sourcing: 'warn', trouvee: 'warn', achetee: 'ok', expediee: 'ok', livree: 'ok', annulee: 'late' };

function Clients({ orders, clients, byId, onOrder, onClient }) {
  const [f, setF] = useState('open');
  const open = orders.filter(ORDER_OPEN);
  const done = orders.filter((o) => o.status === 'livree');
  const sum = (arr, k) => arr.reduce((a, o) => a + orderNumbers(o)[k], 0);
  const shown = orders.filter((o) => (f === 'open' ? ORDER_OPEN(o) : f === 'all' ? true : o.status === f));
  return (
    <>
      <div className="stats">
        <Stat dark k="Commandes en cours" v={String(open.length)} h={`${clients.length} client${clients.length > 1 ? 's' : ''}`} />
        <Stat k="Reste à encaisser" v={eur(sum(open, 'reste'))} h={`acomptes reçus : ${eur(sum(open, 'deposit'))}`} />
        <Stat k="Marge prévue" v={eur(sum(open, 'marge'), true)} h="sur les commandes en cours" />
        <Stat k="Marge réalisée" v={eur(sum(done, 'marge'), true)} h={`${done.length} livrée${done.length > 1 ? 's' : ''} · dans Mes comptes`} />
      </div>

      {clients.length > 0 && (
        <div className="chips" style={{ marginBottom: 16 }}>
          {clients.map((c) => { const nb = orders.filter((o) => o.client_id === c.id && ORDER_OPEN(o)).length; return (
            <button key={c.id} className="btn ghost sm" onClick={() => onClient(c)}>{c.full_name || c.email}{nb ? ` · ${nb}` : ''}</button>
          ); })}
        </div>
      )}

      <div className="filters">
        <select value={f} onChange={(e) => setF(e.target.value)}>
          <option value="open">En cours</option>
          <option value="all">Toutes</option>
          {Object.entries(ORDER_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>

      {clients.length === 0 ? <div className="empty">Aucun client. Crée d'abord un compte client (« + Client ») : il pourra suivre sa commande en se connectant.</div>
        : shown.length === 0 ? <div className="empty">Aucune commande ici.</div> : (
        <div className="grid">{shown.map((o) => {
          const nb = orderNumbers(o);
          return (
            <div key={o.id} className="card" onClick={() => onOrder(o)}>
              <div className="ph">
                <span style={{ position: 'absolute', top: 12, left: 12 }}><span className={'badge ' + (ORD_TONE[o.status] || '')}>{ORDER_STATUS[o.status]}</span></span>
                {o.photos?.[0] ? <img src={o.photos[0]} alt="" /> : <span className="m">Photo à venir</span>}
              </div>
              <div className="bd">
                <div className="t">{o.brand ? o.brand + ' — ' : ''}{o.title}</div>
                <div className="m">{['Pour ' + (byId[o.client_id]?.full_name || 'client'), o.size && 'Taille ' + o.size, o.eta && ORDER_OPEN(o) && 'prévue le ' + new Date(o.eta).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}</div>
                <div className="bar" style={{ marginTop: 10 }}><i style={{ width: Math.min(100, Number(o.progress || 0)) + '%' }} /></div>
                <div className="row" style={{ marginTop: 12 }}>
                  <div><div className="m">Prix client</div><div style={{ fontWeight: 700 }}>{eur(nb.price)}</div></div>
                  <div><div className="m">Reste dû</div><div style={{ fontWeight: 700 }}>{eur(nb.reste)}</div></div>
                  <div style={{ textAlign: 'right' }}><div className="m">Ma marge</div><div className={'big ' + (nb.marge >= 0 ? 'pos' : 'neg')}>{nb.hasCost ? eur(nb.marge, true) : '—'}</div></div>
                </div>
              </div>
            </div>
          );
        })}</div>
      )}
    </>
  );
}

function OrderForm({ initial, clients, onClose, onSaved }) {
  const [o, setO] = useState({ title: '', brand: '', size: '', reference: '', photos: [], status: 'demande', price: '', deposit: '', eta: '', progress: 0, client_note: '', purchase_price: '', fees: '', internal_note: '', ...initial });
  const { busy, err, run } = useBusy();
  const set = (k) => (e) => setO({ ...o, [k]: e.target.value });
  const nb = orderNumbers(o);
  const step = ORDER_STEPS.indexOf(o.status);
  const setStatus = (st) => {
    const i = ORDER_STEPS.indexOf(st);
    const auto = i >= 0 ? Math.round((i / (ORDER_STEPS.length - 1)) * 100) : o.progress;
    setO({ ...o, status: st, progress: Math.max(Number(o.progress || 0), auto), delivered_at: st === 'livree' ? (o.delivered_at || today()) : o.delivered_at });
  };
  return (
    <Modal onClose={onClose}>
      <h2>{initial.id ? 'Commande client' : 'Nouvelle commande client'}</h2>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        if (!o.client_id) throw new Error('Choisis le client.');
        if (!o.title) throw new Error('Mets au moins le nom de la pièce.');
        const row = { ...o, price: o.price === '' ? null : Number(o.price), deposit: o.deposit === '' ? 0 : Number(o.deposit), progress: Number(o.progress || 0),
          purchase_price: o.purchase_price === '' || o.purchase_price == null ? null : Number(o.purchase_price), fees: o.fees === '' || o.fees == null ? null : Number(o.fees) };
        await api.saveOrder(row); onSaved();
      }); }}>
        <h4 style={{ margin: '4px 0 10px' }}>Ce que voit le client</h4>
        <div className="fgrid">
          <Field label="Client">
            <select value={o.client_id || ''} onChange={set('client_id')}>
              <option value="">Choisir…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name || c.email}</option>)}
            </select>
          </Field>
          <Field label="Statut">
            <select value={o.status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(ORDER_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Marque"><input className="in-f" value={o.brand || ''} onChange={set('brand')} placeholder="ex. Louis Vuitton" /></Field>
          <Field label="Pièce"><input className="in-f" value={o.title} onChange={set('title')} placeholder="ex. Keepall 50" /></Field>
          <Field label="Taille / coloris"><input className="in-f" value={o.size || ''} onChange={set('size')} /></Field>
          <Field label="Référence"><input className="in-f" value={o.reference || ''} onChange={set('reference')} /></Field>
          <Field label="Prix pour le client (€)"><input className="in-f" type="number" step="0.01" min="0" value={o.price ?? ''} onChange={set('price')} /></Field>
          <Field label="Acompte reçu (€)"><input className="in-f" type="number" step="0.01" min="0" value={o.deposit ?? ''} onChange={set('deposit')} /></Field>
          <Field label="Date prévue (sourcée / livrée)"><input className="in-f" type="date" value={o.eta || ''} onChange={set('eta')} /></Field>
          <Field label={`Avancement : ${Number(o.progress || 0)} %`}><input type="range" min="0" max="100" step="5" value={o.progress || 0} onChange={set('progress')} /></Field>
          <Field full label="Où j'en suis (message pour le client)"><textarea rows={2} value={o.client_note || ''} onChange={set('client_note')} placeholder="ex. J'ai trouvé la pièce en boutique, je la récupère jeudi." /></Field>
          <Field full label="Photos">
            <input type="file" accept="image/*" multiple onChange={(e) => { const files = [...e.target.files]; run(async () => { const urls = []; for (const f of files) urls.push(await api.upload(f)); setO((y) => ({ ...y, photos: [...(y.photos || []), ...urls] })); }); e.target.value = ''; }} />
            {o.photos?.length > 0 && <div className="gal" style={{ marginTop: 10 }}>{o.photos.map((u, i) => <a key={i} onClick={() => setO({ ...o, photos: o.photos.filter((_, j) => j !== i) })} title="Retirer"><img src={u} alt="" /></a>)}</div>}
          </Field>
        </div>

        <h4 style={{ margin: '18px 0 10px' }}>Pour moi seulement <span className="m" style={{ fontWeight: 500, color: 'var(--muted)' }}>· le client ne le voit jamais</span></h4>
        <div className="fgrid">
          <Field label="Prix d'achat (€)"><input className="in-f" type="number" step="0.01" min="0" value={o.purchase_price ?? ''} onChange={set('purchase_price')} /></Field>
          <Field label="Frais (train, livraison…) (€)"><input className="in-f" type="number" step="0.01" min="0" value={o.fees ?? ''} onChange={set('fees')} /></Field>
          <Field full label="Note interne"><input className="in-f" value={o.internal_note || ''} onChange={set('internal_note')} placeholder="ex. boutique, contact, n° de commande…" /></Field>
        </div>
        <div className="kv" style={{ marginTop: 12 }}>
          <div><div className="k">Reste à payer (client)</div><div className="v">{eur(nb.reste)}</div></div>
          <div><div className="k">Coût total</div><div className="v">{eur(nb.cost)}</div></div>
          <div><div className="k">Ma marge {o.status === 'livree' ? '(réalisée)' : '(prévue)'}</div><div className={'v ' + (nb.marge >= 0 ? 'pos' : 'neg')}>{eur(nb.marge, true)}</div></div>
        </div>
        <p className="m" style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 8 }}>Quand tu passes la commande en « Livrée », la marge entre dans Mes comptes à la date de livraison.</p>
        {err && <div className="err">{err}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
          <button className="btn" disabled={busy}>Enregistrer</button>
          <button type="button" className="btn ghost" onClick={onClose}>Annuler</button>
          {initial.id && <button type="button" className="btn danger" style={{ marginLeft: 'auto' }} onClick={() => run(async () => { if (confirm('Supprimer cette commande ?')) { await api.deleteOrder(initial.id); onSaved(); } })}>Supprimer</button>}
        </div>
      </form>
    </Modal>
  );
}

function ClientEditor({ c, orders, onClose, onSaved }) {
  const [f, setF] = useState({ full_name: c.full_name || '', email: c.email || '', password: '' });
  const { busy, err, run } = useBusy();
  const open = orders.filter(ORDER_OPEN);
  const total = orders.filter((o) => o.status !== 'annulee').reduce((a, o) => a + orderNumbers(o).price, 0);
  return (
    <Modal onClose={onClose}>
      <h2>{c.full_name || c.email}</h2>
      <div className="kv">
        <div><div className="k">Commandes</div><div className="v">{orders.length} · {open.length} en cours</div></div>
        <div><div className="k">Total commandé</div><div className="v">{eur(total)}</div></div>
        <div><div className="k">Reste à encaisser</div><div className="v">{eur(open.reduce((a, o) => a + orderNumbers(o).reste, 0))}</div></div>
      </div>
      <form style={{ marginTop: 16 }} onSubmit={(e) => { e.preventDefault(); run(async () => {
        await api.updateInvestor({ id: c.id, full_name: f.full_name, ...(f.email !== c.email ? { email: f.email } : {}), ...(f.password ? { password: f.password } : {}) });
        onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Nom et prénom"><input className="in-f" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Email"><input className="in-f" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          {!DEMO && <Field label="Nouveau mot de passe (optionnel)"><input className="in-f" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>}
        </div>
        {err && <div className="err">{err}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <button className="btn" disabled={busy}>Enregistrer</button>
          <button type="button" className="btn ghost" onClick={onClose}>Fermer</button>
          <button type="button" className="btn danger" style={{ marginLeft: 'auto' }} onClick={() => run(async () => { if (confirm('Supprimer ce client et ses commandes ?')) { await api.deleteInvestor(c.id); onSaved(); } })}>Supprimer le client</button>
        </div>
      </form>
    </Modal>
  );
}


/* ------------------------------------------------------------------ */
/* Soldes & retraits : ce que je dois, ce que j'ai rendu               */
/* ------------------------------------------------------------------ */
function Soldes({ investors, wds, byId, sumOf, paid, onPay, onRefuse }) {
  const rows = investors.map((i) => ({ i, s: sumOf(i.id) })).map((x) => ({ ...x, p: payout(x.s) }));
  const tot = (k) => rows.reduce((a, x) => a + x.p[k], 0);
  const pending = wds.filter((w) => w.status === 'pending');
  const d = (x) => new Date(x).toLocaleDateString('fr-FR');
  return (
    <>
      <div className="stats">
        <Stat dark k="Je dois aux partenaires" v={eur(tot('du'))} h="Capital + gains pas encore versés" />
        <Stat k="Retirable tout de suite" v={eur(tot('retirable'))} h="Hors argent bloqué dans les pièces" />
        <Stat k="Bloqué dans les pièces" v={eur(tot('bloque'))} h="Revient à la vente" />
        <Stat k="Déjà remboursé" v={eur(tot('rembourse'))} h="Retraits de capital + gains versés" />
      </div>

      {pending.length > 0 && (
        <div className="section">
          <h2>Demandes de retrait</h2>
          <div style={{ display: 'grid', gap: 12 }}>{pending.map((w) => {
            const x = rows.find((r) => r.i.id === w.investor_id);
            const over = x && Number(w.amount) > x.p.retirable;
            return (
              <div key={w.id} className="msgcard" style={{ background: '#fff', color: 'var(--ink)', border: '1px solid var(--line)', marginBottom: 0 }}>
                <div className="row" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <b>{byId[w.investor_id]?.full_name || 'Partenaire'}</b> demande <b>{eur(w.amount)}</b>
                    <div className="m" style={{ color: 'var(--muted)', fontSize: 13 }}>Le {d(w.created_at)}{w.note ? ` · « ${w.note} »` : ''}</div>
                    {x && <div className="m" style={{ fontSize: 13, marginTop: 4, color: over ? 'var(--warn)' : 'var(--muted)' }}>Retirable tout de suite : {eur(x.p.retirable)}{over ? ` · ${eur(Number(w.amount) - x.p.retirable)} sont encore dans des pièces en cours` : ''}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn sm" onClick={() => onPay({ investor_id: w.investor_id, amount: w.amount, request_id: w.id, note: 'Retrait demandé le ' + d(w.created_at) })}>Payer</button>
                    <button className="btn ghost sm" onClick={() => onRefuse(w)}>Refuser</button>
                  </div>
                </div>
              </div>
            );
          })}</div>
        </div>
      )}

      <div className="section">
        <h2>Par partenaire</h2>
        {rows.length === 0 ? <div className="empty">Aucun partenaire.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Partenaire</th><th className="r">Apporté</th><th className="r">Gains réalisés</th><th className="r">Déjà rendu</th><th className="r">Bloqué</th><th className="r">Retirable</th><th className="r">Je lui dois</th><th></th></tr></thead>
            <tbody>{rows.map(({ i, s, p }) => (
              <tr key={i.id}>
                <td><b>{i.full_name || i.email}</b></td>
                <td className="r">{eur(s.apports)}</td>
                <td className="r pos">{eur(s.gainsRealises, true)}</td>
                <td className="r">{eur(p.rembourse)}</td>
                <td className="r">{eur(p.bloque)}</td>
                <td className="r">{eur(p.retirable)}</td>
                <td className="r"><b>{eur(p.du)}</b></td>
                <td className="r"><button className="btn ghost sm" onClick={() => onPay({ investor_id: i.id })}>Retrait</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="section">
        <h2>Remboursements effectués</h2>
        {paid.length === 0 ? <div className="empty">Aucun remboursement pour le moment.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Date</th><th>Partenaire</th><th>Type</th><th>Mention</th><th className="r">Montant</th></tr></thead>
            <tbody>{paid.map((m) => (
              <tr key={m.id}>
                <td>{d(m.date)}</td>
                <td>{byId[m.investor_id]?.full_name || '—'}</td>
                <td>{m.type === 'retrait' ? 'Capital rendu' : 'Gains versés'}</td>
                <td className="m" style={{ color: 'var(--muted)' }}>{m.note || '—'}</td>
                <td className="r"><b>{eur(m.amount)}</b></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}

function PayoutForm({ initial, investors, sumOf, onClose, onSaved }) {
  const [f, setF] = useState({ investor_id: '', amount: '', date: today(), note: '', ...initial });
  const { busy, err, run } = useBusy();
  const s = f.investor_id ? sumOf(f.investor_id) : null;
  const p = s ? payout(s) : null;
  const sp = s ? splitPayout(f.amount, s) : { gains: 0, capital: 0 };
  return (
    <Modal onClose={onClose}>
      <h2>Enregistrer un retrait</h2>
      <p className="m" style={{ color: 'var(--muted)', fontSize: 13, marginTop: -6 }}>Le montant est pris d'abord sur ses gains disponibles, puis sur son capital. Il le verra dans son historique.</p>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => {
        const a = Number(f.amount);
        if (!f.investor_id) throw new Error('Choisis le partenaire.');
        if (!(a > 0)) throw new Error('Montant invalide.');
        if (sp.gains > 0) await api.saveMovement({ investor_id: f.investor_id, type: 'versement_gains', amount: sp.gains, date: f.date, note: f.note || 'Retrait' });
        if (sp.capital > 0) await api.saveMovement({ investor_id: f.investor_id, type: 'retrait', amount: sp.capital, date: f.date, note: f.note || 'Retrait' });
        if (f.request_id) await api.updateWithdrawal(f.request_id, { status: 'paid' });
        onSaved();
      }); }}>
        <div className="fgrid">
          <Field label="Partenaire">
            <select value={f.investor_id} onChange={(e) => setF({ ...f, investor_id: e.target.value })} disabled={!!f.request_id}>
              <option value="">Choisir…</option>
              {investors.map((i) => <option key={i.id} value={i.id}>{i.full_name || i.email}</option>)}
            </select>
          </Field>
          <Field label="Montant versé (€)"><input className="in-f" type="number" step="0.01" min="0" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Date"><input className="in-f" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Mention"><input className="in-f" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="ex. Virement du 9 nov." /></Field>
        </div>
        {p && (
          <div className="kv" style={{ marginTop: 12 }}>
            <div><div className="k">Je lui dois</div><div className="v">{eur(p.du)}</div></div>
            <div><div className="k">Retirable tout de suite</div><div className="v">{eur(p.retirable)}</div><div className="m" style={{ fontSize: 12, color: 'var(--muted)' }}>{eur(p.bloque)} bloqués dans les pièces</div></div>
            <div><div className="k">Ce retrait</div><div className="v">{eur(Number(f.amount || 0))}</div><div className="m" style={{ fontSize: 12, color: 'var(--muted)' }}>{eur(sp.gains)} de gains · {eur(sp.capital)} de capital</div></div>
          </div>
        )}
        {p && Number(f.amount) > p.retirable && <p className="m" style={{ color: 'var(--warn)', fontSize: 13, marginTop: 8 }}>Attention : c'est plus que ce qui est libre ({eur(p.retirable)}). La différence est encore dans des pièces en cours, donc tu l'avances de ta poche.</p>}
        {err && <div className="err">{err}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button className="btn" disabled={busy}>Enregistrer le retrait</button>
          <button type="button" className="btn ghost" onClick={onClose}>Annuler</button>
        </div>
      </form>
    </Modal>
  );
}
