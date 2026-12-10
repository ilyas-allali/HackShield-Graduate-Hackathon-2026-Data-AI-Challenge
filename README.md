# ClaimShield AI — équipe ED_AND_EDDY

ClaimShield transforme un dossier de sinistre automobile (formulaire, photos, devis PDF, déclaration vocale) en une décision traçable. Chaque conclusion cite une preuve de l'EvidenceStore ; le score de fraude est expliqué signal par signal ; les cas incertains partent en revue humaine.

## Lancer la démo

Prérequis : Docker Compose, Make et Python 3.

```sh
make setup
```

Ouvrir **http://127.0.0.1:3001**. L’interface s’ouvre en français. Pour tester le parcours client ou enquêteur, choisir **Assuré** ou **Gestionnaire**, puis **Se connecter**. Ces deux comptes de démonstration sont préremplis. Pour le portail d’administration, choisir **Mon propre compte**, saisir `demo-admin` et le mot de passe affiché dans le terminal par `make setup`. Le sélecteur de langue permet de passer à l’anglais à tout moment.

Pour activer la détection des dommages, l'OCR des scans et l'audio, copier `.env.example` en `.env`, y renseigner `GEMINI_API_KEY` et `GEMINI_MODEL`, puis relancer `make setup` (seuls les réglages Gemini de `.env` sont repris ; les mots de passe de la démo restent ceux de `.env.judges`) ; sans clé, ces pièces produisent une revue humaine au lieu d'une décision. Détails : [docs/PORTALS.md](docs/PORTALS.md).

## Reproduire les résultats du jury

Exécuter `make evaluate` dans ce dépôt avec Docker Compose, Make et Python 3. Cette commande utilise une base temporaire dédiée et les quatre dossiers officiels. Elle affiche les décisions, les routes, la validité des citations et les latences, puis ferme sa pile. Le premier dossier est couvert automatiquement à hauteur de 1 550 € en triage. Le portail de règlement exige des justificatifs supplémentaires avant tout paiement.

## Ce qu'il faut regarder

| Sujet | Où |
| --- | --- |
| **Rapport final (PDF, anglais)** | [docs/report/ClaimShield-report.pdf](docs/report/ClaimShield-report.pdf) |
| Résultats des 4 cas publics : 4/4 en triage de couverture ; 3/4 en mode règlement | [results/](results/) |
| Protocole, mesures (VehiDE, audio, fraude), coût, latence, limites, risques, questions de soutenance | [docs/LIMITES.md](docs/LIMITES.md) |
| Scénarios dégradés et répétition avec Gemini | [docs/evaluation/end-to-end.md](docs/evaluation/end-to-end.md) |
| Présentation de soutenance (9 diapositives, notes de l'orateur) | [docs/presentation/ClaimShield-soutenance.pptx](docs/presentation/ClaimShield-soutenance.pptx) |
| Script de démonstration | [docs/DEMO.md](docs/DEMO.md) |
| Architecture et contrats | [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md), [docs/INTERFACES.md](docs/INTERFACES.md), [contracts/](contracts/) |
| Agents d'extraction (formulaire, document, OCR, vision, audio) | [docs/EXTRACTION.md](docs/EXTRACTION.md) |
| Journal de développement | [docs/WORKLOG.md](docs/WORKLOG.md) |

## Architecture en bref

1. **Extraction** (`backend/extractors/`) : un agent par modalité écrit des observations sourcées et un reçu de traitement.
2. **Orchestration** (`backend/claimshield/`) : recherche hybride des clauses, règles de couverture déterministes, score de fraude, graphe d'enquête.
3. **Arbitre aveugle** : un conteneur sans réseau qui ne voit que l'EvidenceStore validé, jamais les pièces brutes.
4. **Interface** (`frontend/`) : portails client, enquêteur et administrateur ; suivi en direct, preuves, graphe, chat cité en trois langues, simulateur, lettre client, rapport PDF, analytique.

---

# VeriClaim Hackathon

VeriClaim est un prototype de tri et d'arbitrage de sinistres d'assurance. Le systeme recoit un dossier de sinistre automobile et produit une decision traceable, un score de risque de fraude et un projet de lettre.

Ce depot est le kit de depart des equipes. Il contient le sujet, le perimetre recommande, les contrats d'echange, un dossier de demonstration et la grille d'evaluation.

## Demarrage rapide

1. Lire [BRIEF.md](BRIEF.md), puis choisir un niveau d'ambition.
2. Prendre connaissance du contrat [contracts/evidence-store.schema.json](contracts/evidence-store.schema.json).
3. Executer la chaine sur [data/sample-claim](data/sample-claim/).
4. Mesurer le resultat avec [EVALUATION.md](EVALUATION.md).
5. Pour noter les equipes, suivre [EVALUATOR_GUIDE.md](EVALUATOR_GUIDE.md).
6. Completer [SUBMISSION.md](SUBMISSION.md) avant la soutenance.
7. Pour le workflow des branches et les acces directs, suivre [COLLABORATION.md](COLLABORATION.md).
8. Pour les resultats et metriques a fournir, suivre [RESULTS_EXPECTATIONS.md](RESULTS_EXPECTATIONS.md).

## Travail demande aux equipes

Construire un prototype qui transforme un dossier de sinistre automobile en decision exploitable et verifiable.

Le prototype doit au minimum :

- recevoir et valider un dossier de sinistre ;
- analyser au moins deux modalites, par exemple formulaire + image ou formulaire + document ;
- produire des conclusions structurees dans l'EvidenceStore ;
- rechercher les clauses pertinentes du contrat et citer les preuves utilisees ;
- calculer un score de risque de fraude avec des signaux explicables ;
- prendre une decision ou orienter le dossier vers une revue humaine ;
- gerer au moins un fichier manquant, une information contradictoire ou une sortie invalide ;
- fournir une demonstration, des tests et des mesures ;
- documenter les choix techniques, les limites, la latence et le cout estime.

Les equipes peuvent choisir le niveau de base, intermediaire ou avance decrit dans [BRIEF.md](BRIEF.md). Elles doivent privilegier une chaine complete et mesuree plutot qu'une couverture superficielle de toutes les modalites.

## Dataset principal recommande

Le projet recommande **VehiDE** pour l'analyse des dommages automobiles. Il contient environ 13 945 photos haute resolution et plus de 32 000 instances annotees. La page du dataset indique une licence Apache 2.0. Les instructions de telechargement reproductibles sont dans [data/vehide/README.md](data/vehide/README.md).

Les images ne sont pas incluses dans GitHub en raison de leur taille ; chaque equipe les telecharge localement.

Le pack de cas synthetiques inclut aussi des declarations, polices, clauses de contrat et resultats attendus pour tester le flux complet : [data/synthetic-dataset/README.md](data/synthetic-dataset/README.md).



## Principes non negociables

- Les donnees de demonstration sont synthetiques : ne jamais deposer de donnees personnelles reelles.
- L'arbitre ne lit que l'EvidenceStore, jamais les pieces brutes.
- Toute affirmation de decision doit citer un `evidence_id` existant.
- Une sortie invalide doit etre rejetee explicitement et rester observable.
- Les secrets restent dans un fichier `.env` local et ne sont jamais commites.

## Structure

```text
BRIEF.md                 Sujet et objectifs
ARCHITECTURE.md          Architecture cible et flux de demo
DATASETS.md              Donnees autorisees et regles de confidentialite
EVALUATION.md            Mesures et grille de notation
SUBMISSION.md            Checklist de rendu des equipes
EVALUATOR_GUIDE.md       Procedure de notation commune
contracts/               Contrats JSON de l'interface entre agents
data/sample-claim/       Dossier synthetique de demonstration
data/synthetic-dataset/  Cas, polices et contrat synthetiques
data/vehide/             Instructions pour le dataset image principal
```

## Services optionnels

Une implementation locale est acceptable. Les services suivants sont facultatifs : un fournisseur LLM, Supabase pour la persistance et Langfuse pour la tracabilite. Les equipes doivent documenter leurs choix et les limites de leur prototype.

## Licence des donnees

Chaque equipe doit verifier la licence des jeux de donnees externes utilises et l'indiquer dans sa presentation. Le dossier `data/sample-claim` est synthetique et fourni uniquement pour la demonstration.

## ClaimShield AI team prototype

From the repository root, copy `.env.example` to `.env`, set a local alphanumeric `POSTGRES_PASSWORD` and run `docker compose up --build -d`. Open http://localhost:8000/docs for the evidence API. The synthetic fixture works without model credentials. See [setup and tests](docs/DEVELOPMENT_PLAN.md) and [integration contracts](docs/INTERFACES.md).
