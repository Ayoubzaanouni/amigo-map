# Sécurité et confidentialité

La confidentialité est au cœur d'Amigo : l'application manipule des adresses et des positions GPS.

## Principes

1. **Privé par défaut** : profil `private`, aucune localisation partagée, aucune notification intrusive.
2. **Autorisation explicite** : partager un groupe avec quelqu'un ne donne **jamais** accès à sa position. Seule une autorisation (`location_grants`) ou un partage temporaire (`location_shares`) le permet.
3. **Moindre précision** : une personne autorisée au niveau « ville » ne reçoit jamais les coordonnées exactes, même indirectement.
4. **Le serveur décide** : toutes les règles sont appliquées dans PostgreSQL (RLS, contraintes, fonctions). L'application mobile n'est jamais considérée comme fiable.
5. **Révocation et expiration immédiates** : vérifiées à chaque requête (`expires_at > now()`), sans dépendre d'une tâche planifiée.

## Mesures

| Domaine                | Mesure                                                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentification       | Supabase Auth (email + mot de passe, Google, Apple), JWT courts rafraîchis automatiquement                                                   |
| Session sur l'appareil | Chiffrée : clé AES-256 dans le trousseau sécurisé (Keychain / Android Keystore via `expo-secure-store`), données chiffrées dans AsyncStorage |
| Autorisations          | RLS sur **toutes** les tables `public`, testée par pgTAP en CI                                                                               |
| Validation             | Zod côté client ; contraintes `CHECK`, types et fonctions SQL côté serveur                                                                   |
| Secrets                | Seule la clé `anon` est embarquée. `service_role` et clés tierces : secrets des Edge Functions et GitHub Secrets                             |
| Coordonnées GPS        | Jamais journalisées ; historique uniquement si la personne l'active (désactivé par défaut)                                                   |
| Conversations          | Lecture/écriture réservées aux membres (`is_conversation_member`)                                                                            |
| Fichiers               | Buckets Storage avec politiques par dossier utilisateur et taille/type limités                                                               |
| Services externes      | Géocodage via proxy serveur (le fournisseur ne voit pas l'identité de l'utilisateur)                                                         |

## Contrôles par fonctionnalité

| Fonctionnalité        | Garantie serveur                                                                                                                                                                    | Tests                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Profils               | Privé par défaut ; profil complet visible par les relations uniquement ; identité minimale par pseudo exact                                                                         | `001_profiles`                    |
| Groupes               | Lecture membres et invités ; écriture par fonctions avec contrôle des rôles ; propriétaire unique et toujours présent                                                               | `003_friendships_groups`          |
| Localisation          | Table lisible par le propriétaire seul ; `get_visible_locations` n'expose les coordonnées précises qu'au niveau « précis » ; un groupe ne donne rien sans autorisation              | `004_locations`                   |
| Position en direct    | Destinataires explicites ; expiration vérifiée à chaque lecture ; historique sur option ; Realtime filtré par RLS                                                                   | `005_live_location`               |
| Sorties               | Organisateur et invités uniquement ; invités = amis ou co-membres                                                                                                                   | `006_events_notifications`        |
| Notifications         | Lecture des siennes uniquement ; création par triggers serveur ; push signé par secret partagé                                                                                      | `006_events_notifications` + Deno |
| Chat                  | Membres uniquement (y compris Realtime) ; écriture par fonction ; photos dans un bucket privé (URL signées)                                                                         | `007_chat`                        |
| Blocage               | Bloquer coupe dans les deux sens : amitié, invitations, partages, localisation, profil ; messages et notifications masqués ; garde-fous par triggers à l'insertion                  | `009_moderation`                  |
| Fonctions d'aide      | Les vérifications entre deux personnes (blocage, amitié, partage) ne sont pas exécutables depuis l'API ; les politiques passent par des variantes limitées à l'utilisateur connecté | `025`                             |
| Visiteur non connecté | Aucune fonction exécutable, sauf `is_username_available`                                                                                                                            | `001`, `004`                      |

## Compromis documentés

| Sujet               | Choix                                                                                            | Justification                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Avatars             | Bucket en lecture publique, fichiers nommés par UUID aléatoire                                   | Mise en cache des images, pas d'URL signée à renouveler. L'URL n'est connue que de ceux qui lisent `avatar_path`. À revoir si un besoin d'avatars strictement privés apparaît. |
| Pseudos             | Disponibilité vérifiable sans compte, recherche par pseudo exact pour les utilisateurs connectés | Nécessaire à l'inscription et aux invitations ; seule l'identité minimale est exposée, jamais la bio ni la localisation.                                                       |
| Confirmation e-mail | Obligatoire                                                                                      | Empêche l'usurpation d'adresse ; en local, les e-mails arrivent dans Mailpit.                                                                                                  |
| Mots de passe       | 8 caractères minimum, lettres et chiffres                                                        | Politique Supabase Auth (`config.jsonc`), revérifiée côté client par Zod.                                                                                                      |

## RGPD

| Droit               | Mise en œuvre                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Information         | Écran de confidentialité expliquant ce qui est partagé et avec qui                                                     |
| Accès / portabilité | Export JSON de toutes ses données (Edge Function `export-data`)                                                        |
| Rectification       | Édition du profil et de la localisation à tout moment                                                                  |
| Effacement          | Suppression du compte (Edge Function `delete-account`) : suppression en cascade + fichiers                             |
| Minimisation        | Historique de positions désactivé par défaut et purgé selon la durée choisie, rétentions limitées (voir `DATABASE.md`) |
| Consentement        | Permissions de localisation demandées au moment de l'usage, avec explication                                           |

Politique de confidentialité destinée aux utilisateurs : [PRIVACY.md](PRIVACY.md) · Conditions d'utilisation : [TERMS.md](TERMS.md) · Modération : [MODERATION.md](MODERATION.md).

## Signaler une vulnérabilité

Ne créez pas d'issue publique. Utilisez l'onglet **Security → Report a vulnerability** du dépôt GitHub.
