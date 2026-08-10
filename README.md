# Registre Scolaire — Guide de mise en production

Application de gestion scolaire (élèves, enseignants, comptabilité, emploi du
temps, notes, bulletins) en **HTML / CSS / JS pur**, sans framework, sans
serveur obligatoire. Multilingue FR / EN / AR (avec RTL automatique pour l'arabe).

Ce document répond à trois questions :
1. Comment sécuriser un minimum l'application ?
2. Comment l'héberger **gratuitement (0 FCFA)** ?
3. Le fait de ne pas utiliser de serveur va-t-il poser problème si le nombre
   d'élèves augmente ? Et si oui, comment basculer vers **WampServer** ?

---

## 0. Comprendre comment fonctionne l'app aujourd'hui (important)

Toutes les données (élèves, notes, paiements…) sont stockées dans le
**`localStorage`** du navigateur qui ouvre la page. Il n'y a **aucune base de
données centrale** et **aucun serveur** qui reçoit ces données.

Conséquence directe à bien comprendre avant de déployer :

> 📌 **Chaque appareil / navigateur a SA PROPRE copie des données.**
> Si la secrétaire saisit un élève sur son PC, ce même élève **n'apparaîtra
> pas** sur le PC du directeur, ni sur un téléphone, même si tout le monde
> ouvre exactement la même URL.

C'est très bien pour un usage **mono-poste** (un seul ordinateur qui sert de
poste de gestion), mais ça ne convient pas si plusieurs personnes doivent
travailler sur les mêmes données en même temps. On y revient à la section 3.

---

## 1. Sécurisation

### 1.1 Ce qui est déjà en place
- Un écran de connexion (mot de passe) bloque l'accès à l'interface.
- Le mot de passe n'est jamais stocké en clair : il est haché (SHA-256) avant
  d'être enregistré dans le navigateur.
- Mot de passe par défaut : **`admin123`** — **à changer immédiatement** dans
  `Paramètres > Sécurité`.

### 1.2 Les limites à connaître (honnêteté avant tout)
Comme il n'y a pas de serveur, cette protection est **dissuasive**, pas
**inviolable** : une personne qui sait ouvrir les outils développeur de son
navigateur (F12) peut techniquement lire les données stockées localement ou
contourner l'écran de connexion. Pour une école, dans la pratique, ce niveau
de protection est suffisant pour empêcher un élève ou un visiteur curieux
d'accéder aux données — mais **ce n'est pas une sécurité de niveau bancaire**.

### 1.3 Bonnes pratiques à appliquer dès maintenant
- [ ] Changer le mot de passe par défaut (`Paramètres > Sécurité`).
- [ ] Ne pas partager l'URL/le mot de passe publiquement.
- [ ] Si le site est hébergé en ligne (voir section 2), activer **HTTPS**
      (automatique sur toutes les solutions listées ci-dessous).
- [ ] Faire des **sauvegardes régulières** : `Élèves`, `Enseignants` et
      `Comptabilité` ont chacun un bouton **Exporter CSV** — à faire au moins
      une fois par semaine et à conserver sur une clé USB ou un Drive.
- [ ] Éviter d'utiliser un ordinateur public/partagé pour la comptabilité.
- [ ] Si vous passez à une version avec serveur (section 3), c'est **là** que
      vous pourrez mettre une vraie sécurité (mots de passe par utilisateur,
      rôles, journal des connexions, sauvegardes automatiques côté serveur).

---

## 2. Hébergement gratuit (0 FCFA)

Comme l'app est 100% statique (HTML/CSS/JS, pas de backend), elle peut être
hébergée gratuitement à vie sur plusieurs plateformes. Voici la plus simple :

### Option recommandée : GitHub Pages

1. Créer un compte gratuit sur [github.com](https://github.com).
2. Créer un nouveau dépôt (repository), par ex. `registre-scolaire`.
3. Mettre les 6 fichiers du projet à la racine du dépôt :
   `index.html`, `style.css`, `i18n.js`, `db.js`, `auth.js`, `app.js`.
4. Aller dans **Settings > Pages** du dépôt.
5. Dans **Branch**, choisir `main` puis `/ (root)`, cliquer **Save**.
6. Après 1-2 minutes, le site est en ligne à une adresse du type :
   `https://votre-nom-utilisateur.github.io/registre-scolaire/`
7. HTTPS est automatique et gratuit.

### Alternatives tout aussi gratuites
- **Netlify** (netlify.com) : glisser-déposer le dossier du projet sur leur
  interface (« Deploy manually ») → site en ligne en quelques secondes.
- **Vercel** (vercel.com) : même principe, import du dossier ou du dépôt GitHub.
- **Cloudflare Pages** (pages.cloudflare.com) : très rapide, gratuit, bon choix
  si vous avez déjà un compte Cloudflare.

Les quatre solutions ci-dessus sont gratuites indéfiniment pour ce type de
site (pas de carte bancaire demandée), avec HTTPS automatique et une bonne
disponibilité même en Afrique de l'Ouest.

### ⚠️ Point important sur l'hébergement statique
Rappel : héberger le site en ligne **ne partage pas les données entre
utilisateurs** (voir section 0). Chaque personne qui ouvre le site en ligne
aura son propre `localStorage`, vide au départ. L'hébergement en ligne est
utile pour : rendre le site accessible sans installation, faire une démo, ou
un usage mono-utilisateur depuis plusieurs appareils différents **à des
moments différents** (mais les données ne se synchronisent pas entre eux).

---

## 3. Que faire si le nombre d'élèves augmente (ou si plusieurs personnes
doivent utiliser le site en même temps) ?

### Est-ce que ça va poser problème ?

Deux choses bien distinctes à séparer :

**a) Performance pure (beaucoup d'élèves, un seul poste) :**
`localStorage` supporte jusqu'à ~5 Mo de données par navigateur, ce qui
représente **plusieurs milliers d'élèves** avec notes et paiements sur
plusieurs années — largement suffisant pour un seul établissement. Sur ce
point précis, **pas de souci à prévoir**, même en grandissant.

**b) Multi-utilisateurs (plusieurs postes : secrétariat, direction, censeur…)**
C'est **là** que ça pose problème, indépendamment du nombre d'élèves : dès
que **deux personnes** doivent voir/modifier les **mêmes données** depuis
**deux ordinateurs différents**, il faut un vrai serveur avec une vraie base
de données partagée. C'est le cas d'usage où **WampServer** devient utile.

👉 En résumé : si c'est un seul poste de gestion → la version actuelle suffit
très largement, même avec beaucoup d'élèves. Si plusieurs postes doivent
partager les mêmes données → il faut passer à une architecture serveur.

### 3.1 Solution locale gratuite : WampServer

WampServer transforme un PC Windows en petit serveur local (Apache + MySQL +
PHP), gratuit, sans connexion Internet nécessaire une fois installé.

**Étapes générales :**
1. Télécharger et installer [WampServer](https://www.wampserver.com/) (gratuit).
2. Lancer WampServer (icône devient verte = serveur actif).
3. Créer une base de données MySQL via **phpMyAdmin**
   (`http://localhost/phpmyadmin`) avec des tables : `eleves`, `enseignants`,
   `paiements`, `notes`, `emploi_du_temps`, etc. (reprenant les mêmes champs
   que dans `db.js` de la version actuelle).
4. Remplacer les fonctions de `db.js` (qui lisent/écrivent dans
   `localStorage`) par des appels **fetch()** vers des scripts PHP qui, eux,
   lisent/écrivent dans MySQL (ex : `save_student.php`, `get_students.php`).
5. Placer les fichiers PHP + le dossier du site dans
   `C:\wamp64\www\registre-scolaire\`.
6. Sur le réseau local de l'école (même Wi-Fi/câble), les autres postes
   accèdent au site via l'adresse IP locale du PC serveur, par ex. :
   `http://192.168.1.10/registre-scolaire/` — tout le monde voit alors les
   **mêmes données en temps réel**.

> C'est un vrai changement d'architecture (ajout d'un backend PHP), pas
> juste une configuration — mais la structure actuelle du code (une fonction
> par action : `saveStudent`, `getStudents`, `addPayment`…) a été pensée pour
> que ce remplacement se fasse fichier par fichier sans tout réécrire.
> Dites-moi si vous voulez qu'on fasse cette migration ensemble : je peux
> générer les scripts PHP et la structure MySQL correspondants.

### 3.2 Solution en ligne (si vous voulez éviter d'installer un serveur physique)
Une fois la version « avec base de données » prête (via WampServer en local
pour développer/tester), elle peut être mise en ligne **gratuitement** sur un
hébergement qui supporte PHP + MySQL, par exemple :
- **InfinityFree** (infinityfree.net) — PHP + MySQL gratuits à vie.
- **000webhost** (000webhost.com) — PHP + MySQL gratuits (avec quelques limites).

Ainsi, plusieurs postes (secrétariat, direction…) accèdent aux mêmes données
depuis n'importe quel endroit avec Internet, sans avoir à garder un PC allumé
en permanence comme serveur.

---

## 4. Optimisations possibles dès maintenant (sans changer d'architecture)

Même en restant sur la version actuelle (sans serveur), quelques
améliorations sont possibles si le volume de données grossit beaucoup :
- Ajouter une **pagination** dans les tableaux (afficher 50 élèves à la fois
  au lieu de tout charger) si la liste dépasse quelques centaines de lignes.
- Archiver les années scolaires précédentes dans des exports CSV séparés
  plutôt que de tout garder dans le `localStorage` actif.
- Ajouter une sauvegarde automatique périodique (export CSV programmé) pour
  éviter toute perte de données liée à un vidage du cache du navigateur.

---

## 5. Résumé express

| Besoin | Solution |
|---|---|
| Sécuriser l'accès | Mot de passe déjà en place → le changer + exports CSV réguliers |
| Héberger gratuitement | GitHub Pages / Netlify / Vercel / Cloudflare Pages |
| Un seul poste, beaucoup d'élèves | Aucun changement nécessaire, `localStorage` suffit largement |
| Plusieurs postes, données partagées | Passer par WampServer (local) puis, si besoin, un hébergement PHP+MySQL gratuit (InfinityFree, 000webhost) |
