"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { ActionForm, CheckboxField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { submitContactAction, submitMembershipAction } from "@/app/(public)/actions";

function Trap() {
  const [t] = useState(() => Date.now());
  return (
    <>
      <input type="hidden" name="t" value={t} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Site web <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
    </>
  );
}

export function MembershipForm() {
  return (
    <ActionForm action={submitMembershipAction} resetOnSuccess className="relative grid gap-4 sm:grid-cols-2">
      <Trap />
      <SelectField
        name="type"
        label="Type de demande"
        className="sm:col-span-2"
        options={[
          { value: "ADHESION", label: "Première adhésion" },
          { value: "READMISSION", label: "Réadmission (ancien membre)" },
        ]}
      />
      <TextField name="firstName" label="Prénom(s)" required autoComplete="given-name" maxLength={100} />
      <TextField name="lastName" label="Nom" required autoComplete="family-name" maxLength={100} />
      <TextField name="phone" label="Téléphone" required inputMode="tel" placeholder="6 77 00 00 00" autoComplete="tel" pattern="\+?[0-9 ]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 6 77 00 00 00" />
      <TextField name="email" type="email" label="E-mail (facultatif)" autoComplete="email" />
      <TextField name="collegeFunction" label="Fonction au Collège Vogt" required placeholder="Ex. enseignant de mathématiques" className="sm:col-span-2" />
      <SelectField
        name="category"
        label="Catégorie souhaitée"
        className="sm:col-span-2"
        options={[
          { value: "ORDINAIRE", label: "Membre ordinaire (personnel du collège)" },
          { value: "SYMPATHISANT", label: "Sympathisant" },
        ]}
      />
      <TextareaField name="message" label="Message (facultatif)" className="sm:col-span-2" rows={3} maxLength={1500} />
      <CheckboxField
        required
        name="consent"
        className="sm:col-span-2"
        label="J'accepte que l'APECOV utilise ces informations pour traiter ma demande."
        hint="Données consultées uniquement par le Bureau exécutif. Voir la page Confidentialité."
      />
      <div className="sm:col-span-2">
        <SubmitButton size="lg" pendingLabel="Envoi…">
          <Send className="size-4" /> Envoyer ma demande
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function ContactForm() {
  return (
    <ActionForm action={submitContactAction} resetOnSuccess className="relative grid gap-4 sm:grid-cols-2">
      <Trap />
      <TextField name="name" label="Nom complet" required className="sm:col-span-2" autoComplete="name" maxLength={150} />
      <TextField name="email" type="email" label="E-mail" autoComplete="email" />
      <TextField name="phone" label="Téléphone" inputMode="tel" autoComplete="tel" pattern="\+?[0-9 ]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 6 77 00 00 00" />
      <TextField name="subject" label="Objet" required className="sm:col-span-2" maxLength={190} />
      <TextareaField name="message" label="Message" required rows={6} className="sm:col-span-2" minLength={10} maxLength={3000} />
      <div className="sm:col-span-2">
        <SubmitButton size="lg" pendingLabel="Envoi…">
          <Send className="size-4" /> Envoyer
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
