"use client";

import { useState } from "react";
import { FormMessage, PendingProvider, SubmitButton, useActionForm } from "@/components/ui/form";
import type { AppSettings, Tranche } from "@/lib/settings-defaults";
import { ASSISTANCE_TYPE_LABELS } from "@/lib/format";
import { TWO_FACTOR_POLICIES, TWO_FACTOR_POLICY_LABELS } from "@/lib/security-policy";
import { saveSettingsAction } from "../actions";

function Section<K extends keyof AppSettings>({ section, value, children }: { section: K; value: AppSettings[K]; children: React.ReactNode }) {
  const { state, onSubmit, pending } = useActionForm(saveSettingsAction);
  return (
    <PendingProvider pending={pending}>
    <form onSubmit={onSubmit} className="space-y-4">
      {state?.message ? <FormMessage ok={state.ok} message={state.message} /> : null}
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="payload" value={JSON.stringify(value)} />
      {children}
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
    </PendingProvider>
  );
}

function Num({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type="number" className="input" value={Number.isFinite(value) ? value : 0} min={0} onChange={(e) => onChange(Number(e.target.value))} />
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}
function Txt({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (s: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type={type} className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function AssociationForm({ initial }: { initial: AppSettings["association"] }) {
  const [v, setV] = useState(initial);
  const set = (k: keyof typeof v) => (s: string) => setV({ ...v, [k]: s });
  return (
    <Section section="association" value={v}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Txt label="Nom officiel" value={v.name} onChange={set("name")} />
        <Txt label="Sigle" value={v.acronym} onChange={set("acronym")} />
        <Txt label="Devise" value={v.motto} onChange={set("motto")} />
        <Txt label="Slogan" value={v.slogan} onChange={set("slogan")} />
        <Txt label="Adresse" value={v.address} onChange={set("address")} />
        <Txt label="Ville, pays" value={v.city} onChange={set("city")} />
        <Txt label="Téléphone public" value={v.phone} onChange={set("phone")} />
        <Txt label="E-mail public" value={v.email} onChange={set("email")} type="email" />
        <Txt label="Date d'adoption des statuts" value={v.statutesAdoptedOn} onChange={set("statutesAdoptedOn")} type="date" />
      </div>
    </Section>
  );
}

export function DuesForm({ initial }: { initial: AppSettings["dues"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="dues" value={v}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Num label="Cotisation mensuelle (F CFA)" value={v.monthlyAmount} onChange={(n) => setV({ ...v, monthlyAmount: n })} />
        <Txt label="Début du suivi des cotisations (AAAA-MM)" value={v.startPeriod} onChange={(s) => setV({ ...v, startPeriod: s })} />
        <Num label="Tolérance avant retard (mois)" value={v.graceMonths} onChange={(n) => setV({ ...v, graceMonths: n })} hint="1 = le mois en cours peut rester impayé sans perdre la qualité de membre en règle." />
        <Num label="Mois de début de l'exercice (1-12)" value={v.fiscalYearStartMonth} onChange={(n) => setV({ ...v, fiscalYearStartMonth: n })} hint="9 = septembre (année scolaire)." />
      </div>
    </Section>
  );
}

export function FinesForm({ initial }: { initial: AppSettings["fines"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="fines" value={v}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Num label="Absence au décès d'un membre (F CFA)" value={v.absenceMemberDeath} onChange={(n) => setV({ ...v, absenceMemberDeath: n })} hint="Article 13 RI : 5 000 F" />
        <Num label="Absence dans les autres cas (F CFA)" value={v.absenceOther} onChange={(n) => setV({ ...v, absenceOther: n })} hint="Article 13 RI : 1 500 F" />
      </div>
    </Section>
  );
}

export function GovernanceForm({ initial }: { initial: AppSettings["governance"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="governance" value={v}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Num label="Durée du mandat du BEX (ans)" value={v.bexMandateYears} onChange={(n) => setV({ ...v, bexMandateYears: n })} />
        <Num label="Quorum des réunions (%)" value={v.quorumPercent} onChange={(n) => setV({ ...v, quorumPercent: n })} />
        <Num label="Délai des élections partielles (jours)" value={v.partialElectionDelayDays} onChange={(n) => setV({ ...v, partialElectionDelayDays: n })} />
      </div>
    </Section>
  );
}

export function SecurityForm({ initial }: { initial: AppSettings["security"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="security" value={v}>
      <fieldset className="space-y-2">
        <legend className="label">Double authentification obligatoire pour</legend>
        {TWO_FACTOR_POLICIES.map((p) => (
          <label key={p} className="flex items-start gap-2.5 text-sm">
            <input type="radio" name="mandatory2fa" className="mt-0.5 size-4 accent-brand-700" checked={v.mandatory2fa === p} onChange={() => setV({ mandatory2fa: p })} />
            <span>{TWO_FACTOR_POLICY_LABELS[p]}</span>
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-muted">Les titulaires concernés configurent leur application d&apos;authentification à la connexion suivante ; ils ne peuvent plus la désactiver eux-mêmes.</p>
    </Section>
  );
}

function TrancheRows({ tranches, onChange }: { tranches: Tranche[]; onChange: (t: Tranche[]) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tranches.map((t, i) => (
        <label key={i} className="block rounded-xl border border-border p-2">
          <span className="block text-[11px] font-semibold text-muted">
            {t.max === null ? `${t.min} ans et +` : `${t.min} à ${t.max} ans`}
          </span>
          <input
            type="number"
            min={0}
            className="input mt-1 px-2 py-1.5"
            value={t.amount}
            onChange={(e) => onChange(tranches.map((x, k) => (k === i ? { ...x, amount: Number(e.target.value) } : x)))}
          />
        </label>
      ))}
    </div>
  );
}

export function SeparationForm({ initial }: { initial: AppSettings["separation"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="separation" value={v}>
      <Num label="Ancienneté minimale (ans)" value={v.minYears} onChange={(n) => setV({ ...v, minYears: n })} hint="Article 14 RI : 10 ans d'ancienneté ininterrompue." />
      <p className="label">Main levée par membre selon l&apos;ancienneté du partant</p>
      <TrancheRows tranches={v.tranches} onChange={(t) => setV({ ...v, tranches: t })} />
    </Section>
  );
}

export function AssistanceForm({ initial }: { initial: AppSettings["assistance"] }) {
  const [v, setV] = useState(initial);
  return (
    <Section section="assistance" value={v}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Num label="Délai de réponse (heures ouvrables)" value={v.slaBusinessHours} onChange={(n) => setV({ ...v, slaBusinessHours: n })} hint="Article 12 RI : 48 h" />
        <Num label="Ancienneté pour contribution spéciale (ans)" value={v.specialContributionMinYears} onChange={(n) => setV({ ...v, specialContributionMinYears: n })} hint="Article 11 RI : plus de 4 ans" />
        <Num label="Délégation max. hors Yaoundé" value={v.delegationMaxOutsideYaounde} onChange={(n) => setV({ ...v, delegationMaxOutsideYaounde: n })} hint="Article 13 RI : 5 membres" />
      </div>
      <div className="space-y-4">
        <p className="label">Barème des assistances par ancienneté (F CFA)</p>
        {Object.keys(v.bareme).map((type) => (
          <div key={type}>
            <p className="mb-1.5 text-sm font-semibold">{ASSISTANCE_TYPE_LABELS[type] ?? type}</p>
            <TrancheRows tranches={v.bareme[type]} onChange={(t) => setV({ ...v, bareme: { ...v.bareme, [type]: t } })} />
          </div>
        ))}
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-border p-3">
        <input type="checkbox" className="mt-1 size-4 accent-brand-700" checked={v.baremeConfirmed} onChange={(e) => setV({ ...v, baremeConfirmed: e.target.checked })} />
        <span className="text-sm">
          <span className="font-semibold">Barème conforme à l&apos;article 13 du règlement intérieur</span>
          <span className="block text-xs text-muted">Cochez après vérification : l&apos;avertissement « barème provisoire » disparaîtra des dossiers.</span>
        </span>
      </label>
    </Section>
  );
}
