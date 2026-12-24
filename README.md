# Le Seigneur des Anneaux : Voyages en Terre du Milieu — Compagnon Plateau & Decks

Application web compagnon pour jouer à **Voyages en Terre du Milieu** (Boîte de base + *Sombres Chemins*, *Guerre Ouverte*, *Fléaux de l'Eriador*, *Habitants des Ténèbres*, *Fléaux des Terres Désolées*) sans encombrer la table, en complément direct de l'application officielle FFG.

## Les 3 Modes d'entrée
1. **Plateau seul** : Simule uniquement le plateau (tuiles de Voyage et Plateaux de Combat emboîtables, pions d'exploration/fouille/menace/ténèbres, terrains, figurines héros et ennemis avec PV/élites/états). Idéal si vous jouez avec vos cartes physiques.
2. **Deck seul** : Simule uniquement les decks de compétences de votre troupe (1 à 5 héros), tests de compétences avec conversion Destin → Succès via Inspiration, Phase de Ralliement, Éclairer, cartes préparées, Dégâts/Peurs, Équipement, Faiblesses, Titres et XP. Idéal si vous jouez sur le plateau physique.
3. **Deck + Plateau** : Vue complète combinée (split-screen PC/Tablette, onglets rapides sur mobile).

## Connexion Google & Sauvegarde Supabase
- L'application fonctionne **immédiatement en local** (`localStorage`).
- Pour activer la sauvegarde cloud avec **Google Auth** :
  1. Copiez `.env.example` en `.env` avec votre `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
  2. Exécutez `supabase/schema.sql` dans **Supabase → SQL Editor** (les tables sont préfixées `vtm_` pour cohabiter sans conflit sur un projet Supabase partagé).
  3. Vérifiez dans **Supabase → Authentication → Providers → Google** que l'URL de redirection de votre site est autorisée.

## Importer vos scans de tuiles
Dans le mode **Plateau**, ouvrez l'onglet **Scans** de la palette et sélectionnez vos images de tuiles (PNG/WebP/JPG).  
Si les fichiers contiennent le code de tuile (ex. `100A.png`, `201B.webp`, `C1A.jpg`), ils sont automatiquement associés et enregistrés localement dans le navigateur (IndexedDB).

## Développement local
```bash
npm install
npm run dev
```
