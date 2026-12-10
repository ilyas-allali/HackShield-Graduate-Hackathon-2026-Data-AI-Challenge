# Mesures, coût, latence, limites et risques

Le triage de couverture du 10 décembre obtient 4/4 sur les routes et décisions publiques, avec 42/42 citations résolues. Les mentions de 3/4 ci-dessous concernent le règlement avec contrôles de paiement. Les quatre niveaux de risque concordent aussi. Le dernier test fraude hors ligne, sur douze cas tenus à l’écart, donne un F1 de 0,8571, deux abstentions et un faux négatif ([mesures](evaluation/submission-fraud-offline.json)). Comparaison et mesures : [résultats](../results/README.md).


Toutes les valeurs viennent des exécutions enregistrées dans `docs/evaluation/` et `results/`. Aucune n'est estimée.

## Ce qui a été mesuré

| Mesure | Hors ligne (sans Gemini) | Avec Gemini | Source |
| --- | --- | --- | --- |
| Décision et routage corrects sur les 4 cas publics | 3/4 depuis le correctif de sécurité du 10 décembre (4/4 avant) | 4/4 avant le correctif, non remesuré | `results/public-cases.json` ; avant : `phase6-offline.json`, `phase6-provider.json` |
| Citations de décision résolues dans l'EvidenceStore | 100 % (42/42) | 100 % | idem, `docs/PHASE4.md` |
| Clauses obligatoires citées | oui | oui | idem |
| Taux de revue humaine ou fraude | 75 % (3/4) depuis le correctif (50 % avant) | 50 % avant le correctif | idem |
| Benchmark de décision tenu à l'écart (30 dossiers synthétiques étiquetés avant le premier passage) | 15/30 décision et route ; décision seule 26/30 ; montant exact 10/10 ; routes automatiques 6/6 justes. 10 des 15 écarts sont des dossiers couverts mis en revue par la règle C1 (illustrations SVG) ; 5 sont de vraies erreurs (2 exclusions jugées indéterminées, 3 fraudes envoyées en revue humaine au lieu de revue fraude) | — | `docs/evaluation/decision-benchmark-scores.json` |
| Signaux de fraude, jeu de développement (12 scénarios étiquetés) | — | 6 VP, 5 VN, 0 FP, 0 FN, 1 abstention : précision 100 %, rappel 100 % | `docs/evaluation/fraud-risk-1.1.json` |
| Signaux de fraude, jeu de test tenu à l'écart (12 scénarios) | — | 4 VP, 6 VN, 0 FP, 1 FN, 1 abstention : précision 100 %, rappel 80 %, taux de faux positifs 0 % ; 0,9 s en moyenne, 6,3 s au p95 | idem |
| Échecs d'agents d'extraction | 0 % | 0 % | idem |
| Latence de traitement, moyenne / p95 (4 dossiers) | 1,1 s / 1,5 s | 2,0 s / 2,3 s | idem (de l'appel `process` au dernier événement SSE, hors upload) |
| Citations du chat résolues | 26/26 | 26/26 | `docs/PHASE5.md` |
| Scénarios dégradés (flou, PDF scanné, montants contradictoires, fichier corrompu, injection, doublon, devis absent, panne mécanique) | 9/9 terminés sans blocage | — | `docs/evaluation/end-to-end.md` |
| Portail client, devis scanné, OCR | — | couvert, 1 550 EUR, 17 s (automatique lors de la mesure ; au-dessus de 1 000 EUR il attend désormais un relecteur) | `end-to-end.md` |
| Détection de dommages sur une vraie photo | — | 6/6 dommages corrects, 18,5 s, contrôle visuel | `end-to-end.md` |
| Détection de dommages, 50 photos VehiDE (validation, tirage aléatoire) | — | dommage présent reconnu sur 47/49 photos (rappel 96 %) ; boîtes à IoU ≥ 0,5 : précision 47,5 %, rappel 29 % ; type correct 76 % des boîtes appariées ; 11,7 s en moyenne, 1 échec fournisseur | `docs/evaluation/vehide-val50.json` |
| Fausses alertes de dommage, 29 photos de voitures garées (Wikimedia Commons, licences libres) | — | 27/29 sans alerte (spécificité 93 %) ; les 2 alertes visent la même vieille voiture, rouillée et à la peinture écaillée ; 5,7 s par photo | `docs/evaluation/intact-cars.json` |
| Transcription audio, 10 clips FLEURS en français | — | 9/10 transcrits, WER moyen 3,7 %, CER 2,2 %, langue correcte 9/9, 4 à 9 s par clip | `docs/evaluation/audio-fleurs.json` |
| Transcription audio, 20 clips DVOICE en darija | — | 20/20 transcrits, langue « ary » reconnue 19/20 (l'autre « ar ») ; WER moyen 99,6 %, CER 60,7 % (orthographe unifiée : WER 89,5 %, CER 57,1 %) ; 9 s par clip | `docs/evaluation/audio-dvoice-darija.json` |

Quatre dossiers forment un test de bout en bout, pas une estimation d'exactitude. Les étiquettes attendues ne servent qu'à noter une exécution terminée, jamais pendant le traitement.

## Protocole d'évaluation

Chaque mesure a son propre jeu de données. Les jeux de test n'ont servi ni à écrire les règles ni à régler les seuils.

| Jeu | Contenu | Rôle | Utilisé pendant le développement ? |
| --- | --- | --- | --- |
| 4 cas publics (`data/synthetic-dataset/`) | dossiers complets, étiquettes de décision | test de bout en bout, démonstration | oui : ce sont aussi les cas de la démo, donc un test de non-régression, pas une estimation d'exactitude |
| Scénarios de fraude, développement | 12 dossiers courts étiquetés | mise au point des règles | oui |
| Scénarios de fraude, test | 12 dossiers différents (autres formats, langues, véhicules) | mesure de la fraude | non, inchangés depuis la phase 3 |
| Scénarios dégradés | 9 perturbations des cas publics (flou, scan, montants contradictoires, fichier corrompu, injection, doublon, pièce absente) | robustesse | non, exécutés une fois |
| VehiDE, validation | 50 photos tirées au hasard (graine 0) parmi 2 324 | détection de dommages | non, aucune photo de validation n'a servi au réglage |
| VehiDE, entraînement | 20 photos tirées au hasard (graine 7) parmi 11 621 | essai de deux variantes du prompt | oui, uniquement pour cet essai |
| Voitures sans dommage visible | 29 photos Wikimedia Commons (CC0, domaine public, CC BY, CC BY-SA), choisies à l'œil | fausses alertes | non |
| FLEURS, test (français) | 10 enregistrements lus avec leur transcription officielle | transcription audio | non |
| DVOICE v1.1, test (darija, CC BY 4.0) | 20 clips tirés au hasard (graine 0) parmi les 270 de 3 s et 4 mots ou plus | transcription audio en darija | non |

Les étiquettes attendues ne sont lues que par les scripts de mesure, jamais par le système en fonctionnement.

**Erreurs par étape observées :**

| Étape | Erreurs mesurées |
| --- | --- |
| Réception et validation des pièces | fichier corrompu refusé à l'envoi ; WAV 32 bits refusé (`invalid_input`) |
| Photo | 1 échec fournisseur sur 50 (`model_unavailable`) ; délai dépassé avec la limite de 15 s, corrigé à 60 s dans la démo |
| Audio | 1 enregistrement très faible refusé comme silence sur 10 (`low_quality`) |
| Devis | montant contradictoire détecté et envoyé en revue fraude |
| Fraude | 1 faux négatif sur 5 cas à revoir du jeu de test, 0 faux positif |
| Décision | 3/4 décisions et routages conformes aux étiquettes (CLM-SYN-001 : couverture et montant corrects, mais mis en revue au lieu d'être réglé automatiquement) ; chaque échec d'extraction mène à une revue humaine, jamais à une décision inventée |

## Coût

Le prototype compte les appels au fournisseur. Le prix n'est connu que si `MODEL_PRICING_JSON` est configuré ; sinon le tableau de bord affiche *Unknown* au lieu d'un montant inventé.

| Opération | Appels Gemini |
| --- | --- |
| Indexation d'un contrat (une fois) | 5 embeddings |
| Traitement d'un dossier (recherche de clauses) | environ 2 embeddings (8 pour les 4 cas publics) |
| Photo réelle (détection des dommages) | 1 génération par photo |
| PDF scanné (OCR) | 1 génération par page, 5 pages au maximum |
| Déclaration vocale | 1 génération par enregistrement |
| Question au chat | 1 génération |
| Formulaire, PDF avec texte, règles de couverture, score de fraude, arbitre | 0 (déterministe) |

## Ce qui est déterministe et ce qui est probabiliste

- **Déterministe :** lecture du formulaire et des PDF avec texte, contrôle de qualité des photos, empreintes et doublons, calcul de couverture, franchise et montant éligible, règles de fraude, arbitre, routage.
- **Probabiliste (Gemini) :** détection des dommages, OCR des scans, transcription audio, classement sémantique des clauses, choix du sujet et des citations dans le chat. Chaque sortie passe un schéma strict ; une sortie invalide devient une erreur classée (`schema_invalid`, `model_unavailable`) et le dossier part en revue.

## Questions de soutenance

**Comment l'arbitre est-il empêché d'utiliser une pièce brute ?** Il reçoit uniquement l'EvidenceStore validé. Il tourne dans un conteneur sans réseau et en lecture seule, sans accès aux fichiers ni à la recherche. Les quatre décisions ont été rejouées avec les pièces brutes physiquement indisponibles.

**Comment une citation inventée est-elle détectée ?** Chaque citation doit être un identifiant de preuve existant dans l'EvidenceStore du dossier et de la version de décision. Le chat choisit ses citations dans une liste fournie par le serveur. Une revue humaine qui cite une preuve inexistante ou insuffisante est refusée. Des citations fabriquées et des citations d'un autre dossier sont testées.

**Quels cas passent obligatoirement par un humain ?** Risque de fraude élevé ou moyen (revue fraude), police non résolue, pièce requise manquante, extraction partielle ou échouée, contradiction entre sources, évaluation du risque incomplète. Un signal de fraude est une raison de revue, jamais une conclusion.

**Qu'est-ce qui n'est pas mesuré ?**

- Usure ancienne et dommage du sinistre : le modèle signale la rouille et la peinture écaillée comme des dommages ; il ne distingue pas un dommage ancien d'un dommage récent.
- Transcription audio en darija : mesurée sur 20 clips DVOICE, l'erreur est élevée (WER 99,6 %, CER 60,7 %). Le chiffre surestime l'erreur : la darija n'a pas d'orthographe fixée (chiffres ou lettres, ة ou ه) et les transcriptions du modèle comptent 1,3 fois plus de mots que les références, dont certaines semblent partielles. La langue est en revanche reconnue (19/20). Les montants et dates dits en darija doivent donc être vérifiés par une personne. L'arabe standard et les vraies déclarations de sinistre ne sont pas mesurés.
- Exactitude de l'OCR : vérifiée sur deux scans synthétiques seulement.
- Fraude sur de vrais dossiers : les 24 scénarios étiquetés sont synthétiques et courts. Le rappel de 80 % et l'absence de faux positif ne valent que pour eux.
- Calibration des confiances : les confiances sont des valeurs fixes par règle ou celles déclarées par le modèle.

## Limites connues

- Les quatre cas publics utilisent des illustrations SVG ; leurs dommages viennent des métadonnées de l'illustration, pas d'une détection.
- **Compromis accepté : CLM-SYN-001 n'est plus réglé automatiquement.** L'étiquette attendue est « accepter automatiquement », mais ses pièces (l'illustration SVG publique et un devis tapé en `.txt`) sont exactement celles qu'une revue de sécurité a réutilisées pour obtenir trois paiements automatiques (1 550, 8 700 et 11 500 EUR). Le règlement automatique exige maintenant une vraie photo, un devis paginé et un montant d'au plus `AUTO_SETTLEMENT_LIMIT_EUR` (1 000 EUR par défaut) ; sinon le dossier reste couvert, avec son montant, et attend un relecteur. D'où 3/4 au lieu de 4/4 (`docs/SECURITY-REVIEW.md`, C1).
- Les seuils de qualité photo ont été calibrés sur des scènes générées, pas sur des photos de sinistres.
- Le document lit des lignes `Libellé : valeur` en français ou en anglais ; tableaux et texte libre ne sont pas analysés.
- Les dates ambiguës sont lues au format européen `JJ/MM/AAAA`.
- Une photo réutilisée déclenche une revue seulement si c'est exactement le même fichier (SHA-256) et si les deux sinistres ont des dates connues et différentes. Une photo seulement ressemblante, ou une date manquante, reste une information dans le graphe.
- Les fichiers WAV en virgule flottante (32 bits) sont refusés (`invalid_input`). Un enregistrement de téléphone (m4a, ogg) ou un WAV PCM passe.
- Un enregistrement très faible (moyenne -62 dB) est refusé comme silence (`low_quality`) alors qu'il contient de la parole : 1 cas sur 10 dans FLEURS.
- Une pièce dont l'extraction a échoué pour une raison passagère (délai dépassé, fournisseur indisponible, réponse invalide) se relance depuis le portail enquêteur (bouton **Retry failed extraction**), sans nouvel envoi. Une pièce refusée comme invalide (fichier corrompu, format non pris en charge) demande toujours un nouveau fichier.
- Pas de masques de segmentation : les dommages sont localisés par des boîtes. VehiDE annote 130 zones sur 49 photos, le modèle en propose 80 et regroupe souvent plusieurs zones voisines en une seule boîte, d'où un rappel de 29 % au niveau des boîtes. Deux variantes du prompt qui demandent une boîte par zone, essayées sur 20 photos du jeu d'entraînement, n'ont pas amélioré le rappel (0,26 contre 0,255) et ont baissé la précision ; le prompt d'origine est conservé (`docs/evaluation/vehide-prompt-trial.json`). La décision utilise le type et l'emplacement du dommage, pas la boîte exacte.
- La démo des jurys crée des comptes partagés ; elle ne doit recevoir que des données synthétiques.

## Risques

- **Injection dans les pièces :** le texte des pièces reste une donnée. Une consigne écrite dans un devis ou une description n'a modifié aucun champ ni aucune décision dans les tests.
- **Dépendance au fournisseur :** sans Gemini, les photos réelles, les scans et l'audio ne produisent pas de preuve ; le dossier part en revue au lieu d'être décidé.
- **Faux positifs et faux négatifs de fraude :** un écart de montant suffit à envoyer en revue fraude ; le dossier n'est jamais refusé automatiquement pour ce motif. Aucun faux positif sur les 11 scénarios légitimes notés (photo partagée non vérifiée, même véhicule pour un autre sinistre, formats de date et de montant différents). Le seul faux négatif est un écart de 1 550 € déclarés pour 200 € au devis : 1 350 € reste sous le seuil absolu de 1 500 €, choisi pour ne pas envoyer en revue les petits écarts. Les seuils sont configurables (`FRAUD_CONFIG_JSON`).
- **Données personnelles :** les métadonnées EXIF et GPS sont retirées avant envoi au modèle, la clé Gemini reste côté serveur, et le dépôt ne contient que des données synthétiques.
