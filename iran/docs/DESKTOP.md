# Logiciel PC (Windows / macOS)

Le logiciel de la réception : Spotihotel dans sa fenêtre avec internet, **réception de secours**
(clients présents, arrivées, départs, chambres, soldes, registre de police, impression) et caisse
des restaurants quand internet coupe.

Voir [`desktop/README.md`](../../desktop/README.md) : installation, données des clients (chiffrées,
effacées au retrait du PC), fonctionnement, synchronisation et publication des installateurs.

## Téléchargement et miroir

Les boutons du site (page Vidéos → « Windows et Mac », tableau de bord → « Logiciel Windows et Mac »,
Réglages) pointent vers `/api/v1/download/windows` et `/api/v1/download/mac`. Cette route sert la
copie des installateurs gardée sur le disque du site (`.storage/desktop/<version>/`, le disque Liara),
donc depuis spotihotel.ir, joignable d'Iran même quand GitHub est lent ou bloqué ; les téléchargements
interrompus reprennent (requêtes Range).

- La copie se fait toute seule depuis la dernière release GitHub : au premier clic (ce visiteur part
  encore vers GitHub), à la visite de la page du tableau de bord, et à chaque appel du cron. Une
  nouvelle version est copiée une fois, puis l'ancienne est supprimée. Elle demande environ 350 Mo
  libres (sinon elle n'est pas faite et GitHub reste utilisé).
- `DESKTOP_WINDOWS_URL` / `DESKTOP_MAC_URL` = une adresse https : la route y redirige (autre miroir) ;
  `off` masque le bouton. `DESKTOP_MIRROR=off` désactive la copie sur le disque.
- Avec `STORAGE_DRIVER=s3`, pas de copie : GitHub ou les variables ci-dessus.

## Signature des installateurs

Le workflow `.github/workflows/desktop.yml` signe dès que les certificats sont dans les secrets du
dépôt (GitHub → Settings → Secrets and variables → Actions) ; sans eux, il construit des installateurs
non signés (à la première ouverture, Windows SmartScreen et macOS Gatekeeper demandent confirmation).

| Secret                                                     | Contenu                                                                                   |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `WIN_CSC_LINK`                                             | certificat de signature de code Windows (.pfx), encodé en base64                          |
| `WIN_CSC_KEY_PASSWORD`                                     | son mot de passe                                                                          |
| `MAC_CSC_LINK`                                             | certificat « Developer ID Application » (.p12), encodé en base64                          |
| `MAC_CSC_KEY_PASSWORD`                                     | son mot de passe                                                                          |
| `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` | notarisation Apple (compte développeur, mot de passe d'application, identifiant d'équipe) |

Encoder un certificat : `base64 -i certificat.p12 | pbcopy` (macOS) ou
`[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx"))` (PowerShell).

Sur macOS le workflow passe alors en signature Developer ID avec le « hardened runtime »
(`desktop/build/entitlements.mac.plist`) et fait notariser l'application par Apple. Pour publier les
installateurs signés : augmentez `version` dans `desktop/package.json`, puis Actions → _Desktop app_
→ _Run workflow_ ; le site copie la nouvelle version sur son disque tout seul.
