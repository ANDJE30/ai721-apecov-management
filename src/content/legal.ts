/**
 * Statuts et règlement intérieur de l'APECOV, transcrits de la brochure « Statuts et Règlement intérieur ».
 * La version numérique fournie ne contient que les pages paires de la brochure (24 pages) :
 * les articles des pages manquantes sont créés comme « à compléter » et peuvent être saisis
 * par le Secrétariat général depuis l'espace de gestion (menu Textes officiels).
 */

export type LegalSeed = {
  doc: "STATUTS" | "REGLEMENT";
  section: string | null;
  number: string;
  heading: string | null;
  body: string;
  isComplete: boolean;
};

const missing = (page: number) =>
  `Texte à saisir depuis la page ${page} de la brochure imprimée (page absente de la version numérique).`;

export const STATUTS: LegalSeed[] = [
  {
    doc: "STATUTS",
    section: "TITRE I : DES DISPOSITIONS GÉNÉRALES",
    number: "1 à 3",
    heading: "Dénomination, siège et durée",
    body: missing(3),
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE I : DES DISPOSITIONS GÉNÉRALES",
    number: "4",
    heading: "Du but",
    body: `Le but de l'Association du Personnel du Collège Vogt est :
- promouvoir l'unité du Personnel du Collège pour une action éducative plus efficace ;
- œuvrer à son épanouissement spirituel et professionnel, agir dans le sens du bien-être de ses membres pour les rendre toujours plus aptes à accomplir leurs tâches.`,
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE I : DES DISPOSITIONS GÉNÉRALES",
    number: "5",
    heading: "Des objectifs",
    body: `L'A.PE.CO.V. a pour objectifs :
- de faire régner un climat d'entente et de solidarité entre tous ses membres ;
- de contribuer à faire rayonner la flamme vogtoise tant à l'intérieur qu'à l'extérieur du Cameroun ;
- d'œuvrer pour l'édification d'une véritable Famille vogtoise.`,
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE I : DES DISPOSITIONS GÉNÉRALES",
    number: "6",
    heading: "Des membres",
    body: `L'A.PE.CO.V. est ouverte à tout le personnel du Collège Vogt sans exclusive. Elle regroupe en son sein plusieurs catégories de membres :
- les membres d'honneur ;
- les membres ordinaires ;
- les sympathisants.

L'adhésion à l'A.PE.CO.V. est libre.

Les membres d'honneur
Ils sont désignés par le président pour la durée du mandat en cours, après consultation du président d'honneur et avis favorable du BEX.
Les membres d'honneur ne peuvent participer aux activités de l'APECOV que sur invitation du BEX.
En cas d'évènements, ils bénéficient d'une assistance physique, morale et spirituelle.

[Suite de l'article (membres ordinaires et sympathisants) : ${missing(5).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE I : DES DISPOSITIONS GÉNÉRALES",
    number: "7",
    heading: "De la perte de la qualité de membre",
    body: `[Début de l'article : ${missing(5).toLowerCase()}]

[…] Toute réadmission au sein de l'association fait l'objet d'une demande écrite adressée au Bureau Exécutif.`,
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT · Chapitre I : De l'organisation",
    number: "8",
    heading: "Des organes",
    body: `L'Association du personnel du Collège Vogt comprend quatre (04) organes :
- l'Assemblée Générale ;
- le Bureau Exécutif ;
- le Commissariat aux comptes ;
- la Commission de contrôle.`,
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT · Chapitre I : De l'organisation",
    number: "9",
    heading: "De l'Assemblée Générale",
    body: `L'Assemblée Générale est l'organe suprême de l'A.PE.CO.V. ; elle réunit l'ensemble des membres en règle vis-à-vis de l'Association.

L'Assemblée Générale a pour Président d'honneur le Principal du Collège Vogt.`,
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT · Chapitre I : De l'organisation",
    number: "10",
    heading: "Du Bureau Exécutif (composition)",
    body: `Le Bureau Exécutif de l'A.PE.CO.V. se compose de :
- un Président Exécutif ;
- un Vice-président Exécutif ;
- un Secrétaire Général ;
- un Secrétaire Général Adjoint ;
- un Trésorier.

[Suite de la liste : ${missing(7).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT",
    number: "11",
    heading: null,
    body: missing(7),
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT",
    number: "12",
    heading: "Des sessions de l'Assemblée Générale",
    body: `[Alinéas a et b : ${missing(7).toLowerCase()}]

c) Elle peut siéger en séance extraordinaire sur convocation du Président Exécutif, du Président d'honneur ou à la demande de deux tiers des membres en règle.

d) L'Assemblée Générale tient toutes ses assises au Collège Vogt.`,
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT",
    number: "13",
    heading: "Du Bureau Exécutif",
    body: `Le Bureau Exécutif (BEX) est chargé de :
- veiller à l'application des décisions prises par l'Assemblée générale ;
- préparer et, après vote, exécuter fidèlement le budget de l'A.PE.CO.V. ;
- initier tout projet susceptible d'accroître les ressources et le patrimoine de l'A.PE.CO.V. ;
- rendre compte à chaque Assemblée Générale.

Le Bureau Exécutif se réunit au moins une fois par mois, au Collège Vogt.

Le mandat du Bureau Exécutif court normalement de son élection jusqu'aux nouvelles élections.

Le Bureau Exécutif peut, en raison de l'influence ou de l'aura de certains membres, nommer ces derniers au poste de chargé de mission. Ils ont ainsi mandat d'effectuer des missions à eux confiées au nom de l'Association.`,
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT",
    number: "14",
    heading: "De la Commission de contrôle",
    body: "Le fonctionnement de la commission de contrôle est défini par le règlement intérieur.",
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "TITRE III : DES RESSOURCES",
    number: "15",
    heading: "Des ressources",
    body: `Les ressources de l'A.PE.CO.V. sont constituées par :
- les cotisations des membres selon les modalités définies par le règlement intérieur ;
- les contributions volontaires ;

[Suite de la liste : ${missing(9).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "TITRE III : DES RESSOURCES",
    number: "16 à 21",
    heading: null,
    body: missing(9),
    isComplete: false,
  },
  {
    doc: "STATUTS",
    section: "DISPOSITIONS FINALES",
    number: "22",
    heading: "Dispositions finales",
    body: "Les présents Statuts peuvent être révisés sur proposition du Bureau Exécutif ou à la demande du 1/3 des membres en règle de l'Association.",
    isComplete: true,
  },
  {
    doc: "STATUTS",
    section: "DISPOSITIONS FINALES",
    number: "23",
    heading: "Abrogation",
    body: `Sont et demeurent abrogées toutes les dispositions antérieures contraires aux présents statuts.

Adopté à Vogt en Assemblée Générale, le 22 janvier 2020.`,
    isComplete: true,
  },
];

export const REGLEMENT: LegalSeed[] = [
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "1",
    heading: "De l'Assemblée Générale",
    body: `[Début de l'article : ${missing(11).toLowerCase()}]

Le dernier mercredi du mois de mai, l'Assemblée générale se réunira pour faire un premier bilan de l'exercice et préparer la fin d'année. Le cas échéant, une Assemblée générale extraordinaire sera convoquée dans les meilleurs délais conformément aux dispositions des statuts en vigueur.

L'Assemblée Générale peut, si elle le juge nécessaire, exiger la démission ou le remplacement d'un ou de plusieurs membres défaillants du Bureau Exécutif en cours d'exercice. Le Bureau ainsi constitué ne sera valable que pendant la période restante de l'exercice en cours.

Les membres de l'Assemblée Générale sont répartis en équipes : Équipes Mobiles d'Intervention (EMI). Elles représentent l'Association dans les missions que pourrait leur confier le Bureau Exécutif. Chaque EMI est animée par un capitaine et un vice-capitaine qui dressent un compte rendu après toute intervention.`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "2",
    heading: "Du Bureau Exécutif",
    body: `Le Bureau Exécutif fonctionne conformément à l'article 13 des statuts. Les attributions des membres du Bureau exécutif sont définies dans les articles 3, 4, 5, 6 et 7 du présent règlement intérieur.

La durée du mandat du Bureau Exécutif est de deux (2) ans, renouvelable.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "3",
    heading: "Du Président Exécutif",
    body: `a. Le Président Exécutif représente l'Association dans tous les actes civils.
b. Il préside toutes les réunions du Bureau Exécutif.
c. Il veille à la bonne marche et à la coordination de toutes les activités de l'A.PE.CO.V.
d. Il convoque les réunions du Bureau et les Assemblées Générales.
e. Il nomme, après accord du Bureau Exécutif, les Conseillers et les différents délégués […]

[Suite de l'article : ${missing(13).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "4",
    heading: "Du Vice-président Exécutif",
    body: `[Début de l'article : ${missing(13).toLowerCase()}]

En cas de démission en cours d'exercice, des élections partielles sont organisées par le Président Exécutif dans un délai de 2 semaines pour élire un nouveau Vice-président dont le mandat s'achèvera en fin d'exercice.`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "5",
    heading: "Du Secrétaire Général",
    body: `Le Secrétaire Général est responsable de tous les travaux de Secrétariat et d'archives de l'A.PE.CO.V. À ce titre :
a. Il prépare l'ordre du jour des assemblées générales et des réunions du Bureau Exécutif.
b. Il élabore régulièrement les comptes rendus des travaux du Bureau exécutif et de l'Assemblée générale en trois exemplaires dont un sera affiché, un adressé au Président d'honneur et un autre conservé dans les archives de l'Association.
c. Il assiste le Vice-Président dans la préparation des cérémonies organisées sous l'égide de l'A.PE.CO.V.
d. En cas d'indisponibilité du Président Exécutif et du Vice-Président, il les remplace de plein droit.
e. Il coordonne les activités des délégués de l'APECOV ainsi que celles des EMI.

En cas de démission en cours d'exercice, des élections partielles sont organisées par le Président dans un délai de 2 semaines pour élire un nouveau Secrétaire général dont le mandat s'achèvera en fin d'exercice.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "6",
    heading: "Du Secrétaire Général Adjoint",
    body: `a. Le Secrétaire Général Adjoint assiste le Secrétaire Général dans la réalisation de sa mission.
Par ailleurs :
b. Il élabore les projets de correspondance de l'APECOV.
c. Il assiste le Trésorier dans l'établissement du bilan mensuel des cotisations des adhérents […]

[Suite de l'article : ${missing(15).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "7",
    heading: "Du Trésorier",
    body: missing(15),
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "8",
    heading: "Des décaissements",
    body: `[Début de l'article : ${missing(15).toLowerCase()}]

L'ordre de paiement de l'A.PE.CO.V. et l'O.D. du Principal sont libellés directement au nom du bénéficiaire qui touche personnellement à la caisse contre reçu. En l'absence du Principal, le Vice-Principal ou le Comptable signe les O.D. pour les décaissements de l'APECOV.

Les membres du Bureau Exécutif signataires des O.P. de l'APECOV sont solidairement responsables des erreurs de gestion de l'Association.`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE I : DES ORGANES",
    number: "9",
    heading: "Du Commissariat aux comptes",
    body: `Le commissariat aux comptes est composé de deux commissaires aux comptes qui ne sont pas membres du Bureau Exécutif.

Ils ont pour mission de veiller à la bonne gestion du patrimoine de l'A.PE.CO.V. ; à ce titre, ils ont pouvoir de contrôle inopiné sur la comptabilité de l'Association. Ils ont accès à tout moment aux documents de l'A.PE.CO.V.

Ils sont tenus de présenter un rapport trimestriel en 3 exemplaires adressés respectivement au Président de l'Association, au Président d'honneur et à l'Assemblée générale par affichage.

En cas de défaillance dans l'exercice de leurs fonctions, les commissaires aux comptes sont solidairement responsables des erreurs de gestion du Bureau Exécutif.

En cas de démission en cours d'exercice, des élections partielles sont organisées par le Président dans un délai de 2 semaines pour élire un nouveau commissaire aux comptes dont le mandat s'achèvera en fin d'exercice.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE II : DES RESSOURCES ET DE LA SOLIDARITÉ",
    number: "10",
    heading: null,
    body: `[Début de l'article : ${missing(17).toLowerCase()}]

[…] au Président et aux archives de l'Association. Les signataires de cette lettre répondent solidairement des sommes débloquées.`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE II : DES RESSOURCES ET DE LA SOLIDARITÉ",
    number: "11",
    heading: "Des contributions volontaires (mains levées) et des contributions spéciales",
    body: `Les contributions volontaires peuvent être initiées dans des cas non prévus à l'article 13 du présent règlement intérieur. Elles sont l'expression de la solidarité agissante devant régner entre les personnes en service au collège Vogt, qu'elles soient membres ou non de l'A.PE.CO.V.

Les contributions volontaires se font sur la base d'une liste sur manifold à 3 feuillets dont un exemplaire sera remis au bénéficiaire et les deux autres destinés au trésorier et au commissaire aux comptes.

Les contributions spéciales, quant à elles, sont celles que les membres de l'association doivent apporter lors du décès d'un membre dont l'ancienneté est de plus de 4 ans. Elles sont fixées après le calcul du montant à allouer au membre concerné conformément aux dispositions de l'article 13 du règlement intérieur, associé aux frais supplémentaires de déplacement de la délégation ou des membres volontaires.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE II : DES RESSOURCES ET DE LA SOLIDARITÉ",
    number: "12",
    heading: "De l'assistance aux membres",
    body: `Tout membre en règle a droit à l'assistance morale et/ou matérielle en cas d'évènements heureux ou malheureux. Le montant de l'aide varie en fonction de l'ancienneté conformément aux dispositions de l'article 13 du présent règlement intérieur.

En cas d'événement malheureux, un dossier simple constitué d'une pièce officielle (à photocopier par le Bureau lui-même) attestant du lien de parenté avec la personne décédée et d'une demande manuscrite non timbrée sera constitué rapidement par le membre sinistré et transmis au Président ou au Vice-président de l'Association.

Tout dossier d'assistance pour sinistre sera traité selon la procédure d'urgence et la réponse sera donnée au membre sinistré dans les 48 heures ouvrables suivant le dépôt du dossier.

En cas de décès, l'assistance doit être financière et morale. Trois types de décès sont visés […]

[Suite de l'article : ${missing(19).toLowerCase()}]`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE II : DES RESSOURCES ET DE LA SOLIDARITÉ",
    number: "13",
    heading: "Du barème d'assistance et des obligations de présence",
    body: `[Barème selon l'ancienneté et cas d.1 (décès d'un membre) : ${missing(19).toLowerCase()}]

d.2 – Décès d'un enfant légitime ou légitimé d'un membre :
- présence à la levée de corps (cas où la levée a lieu à Yaoundé) ;
- présence à la veillée funèbre et à l'enterrement (si ces cérémonies ont lieu à Yaoundé) ;
- pour les enterrements hors de Yaoundé, mise sur pied d'une délégation officielle de 5 membres maximum dont les frais de déplacement seront supportés par la caisse de l'Association.

d.3 – Décès d'un parent (le père ou la mère) :
- présence à la levée de corps pour les membres libres ou libérés de leurs obligations professionnelles (cas où la levée a lieu à Yaoundé) ;
- présence à la veillée funèbre (cas où la veillée a lieu à Yaoundé) ;
- pour les enterrements hors de Yaoundé, mise sur pied d'une délégation officielle de 5 membres maximum dont les frais de déplacement seront supportés par la caisse de l'Association.

d.4 – Les naissances :
Ici, ne sont concernés que les enfants légitimes nés au foyer ou juridiquement reconnus. L'Association présente alors ses félicitations au couple.

Cas d'un mariage :
L'A.PE.CO.V. accorde une seule fois l'assistance mariage ou d'ordination à ses membres. Ces derniers doivent alors choisir d'être assistés à l'occasion du mariage civil, du mariage religieux ou de l'ordination. L'Association se fera représenter par une délégation officielle de 2 à 3 membres aux frais de l'Association.

Les chefs de délégation de l'A.PE.CO.V. sont responsables des fonds débloqués pour le déplacement des membres de la délégation et ont obligation de rendre compte au retour.

Le non-respect de ces obligations par un membre sera sanctionné par une amende de 5 000 F pour le décès d'un membre et 1 500 F pour les autres cas.`,
    isComplete: false,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE II : DES RESSOURCES ET DE LA SOLIDARITÉ",
    number: "14",
    heading: "Prime de bonne séparation",
    body: `Tout membre ayant accumulé une ancienneté ininterrompue d'au moins dix (10) ans dans l'APECOV bénéficiera, au moment de son départ du collège, d'une prime de bonne séparation sur la base d'une cotisation supplémentaire par membre :
- de 6 à 10 ans : 2 000 F CFA de main levée par membre ;
- de 11 à 20 ans : 2 000 F CFA de main levée par membre ;
- à plus de 20 ans : 3 000 F CFA de main levée par membre.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE IV : DE LA RESPONSABILITÉ ET DES SANCTIONS DES MEMBRES ET DES MEMBRES DU BUREAU EXÉCUTIF",
    number: "15",
    heading: "Responsabilité du Bureau Exécutif",
    body: "Les membres du Bureau Exécutif sont chargés de la bonne gestion de l'A.PE.CO.V., notamment sur le plan éthique et financier. Ils devront assurer la maintenance du patrimoine mobilier de l'association en bons pères de famille conformément aux textes statutaires et réglementaires de l'Association.",
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE IV : DE LA RESPONSABILITÉ ET DES SANCTIONS DES MEMBRES ET DES MEMBRES DU BUREAU EXÉCUTIF",
    number: "16",
    heading: "Sanctions en cas de malversations",
    body: `En cas de malversations financières, les membres coupables pourront se voir infliger l'une et/ou l'autre des sanctions ci-après :
- retenue à la source des sommes dues ;
- suspension d'activités au Bureau Exécutif ;
- déchéance d'une durée maximale de 5 ans en ce qui concerne toute fonction au sein de l'A.PE.CO.V.`,
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE IV : DE LA RESPONSABILITÉ ET DES SANCTIONS DES MEMBRES ET DES MEMBRES DU BUREAU EXÉCUTIF",
    number: "17",
    heading: "Direction des réunions",
    body: "Toutes les réunions de l'association sont dirigées par le Président. Il peut déléguer expressément les pouvoirs à un membre du BEX qui jouera alors le rôle de modérateur des travaux.",
    isComplete: true,
  },
  {
    doc: "REGLEMENT",
    section: "TITRE IV : DE LA RESPONSABILITÉ ET DES SANCTIONS DES MEMBRES ET DES MEMBRES DU BUREAU EXÉCUTIF",
    number: "18 et suivants",
    heading: null,
    body: missing(23),
    isComplete: false,
  },
];
