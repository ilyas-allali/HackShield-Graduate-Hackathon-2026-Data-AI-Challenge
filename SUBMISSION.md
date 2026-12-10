# Checklist de rendu

## Remise sur le fork

Branche de l’équipe : [BRANCH_Ed_and_eddy](https://github.com/ilyas-allali/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge/tree/BRANCH_Ed_and_eddy). Le courriel des organisateurs demande une remise sur le fork avant le 11 décembre à minuit.

- [x] Code et installation : [README](README.md), `make setup` pour les portails, `make evaluate` pour les quatre dossiers publics.
- [x] Prototype exécuté sur les quatre dossiers officiels, avec [décisions complètes](results/triage-decisions.json) et [mesures](results/triage-metrics.json).
- [x] [Contrat EvidenceStore](contracts/evidence-store.schema.json) et [exemple de décision avec citations](results/example-decision.json). Les 42 références des décisions publiques ont été retrouvées dans leurs dossiers.
- [x] Risque expliqué et cas dégradés : dossier 003 en revue fraude, dossier 002 en revue humaine ; [essais avec pièces manquantes ou illisibles](docs/evaluation/end-to-end.md).
- [x] Protocole, mesures, limites, coût, latence et risques : [rapport PDF](docs/report/ClaimShield-report.pdf) et [résultats détaillés](docs/LIMITES.md).
- [x] Support de soutenance : [9 diapositives avec notes](docs/presentation/ClaimShield-soutenance.pptx), [parcours et chronométrage](docs/DEMO.md).
- [x] Contrôles de publication : fichiers d’environnement locaux exclus, documents de sinistre de démonstration synthétiques, vérification ciblée des identifiants locaux et [audit de sécurité](docs/PHASE6.md). Les courriels personnels des membres sont omis du PDF public.

## Format de demonstration

1. Presenter le dossier entrant.
2. Montrer les sorties des specialistes.
3. Montrer l'EvidenceStore et les identifiants de preuves.
4. Afficher la decision, les citations et le score de fraude.
5. Executer un cas degrade et expliquer le comportement attendu.

## Questions de soutenance

- Quelle partie est deterministe et quelle partie est probabiliste ?
- Comment empechez-vous l'arbitre d'utiliser une piece brute ?
- Comment detectez-vous une citation inventee ?
- Quels cas doivent obligatoirement etre transmis a un humain ?
- Qu'avez-vous mesure, et quelles erreurs restent non mesurees ?