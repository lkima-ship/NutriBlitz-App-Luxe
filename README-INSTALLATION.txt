NUTRIBLITZ PRO - INSTALLATION

1. Ajouter package.json, server.js, schema.sql, client-integration.js a la racine du depot GitHub. Ne PAS envoyer .env avec des secrets.
2. Executer schema.sql dans Supabase SQL Editor. La table peut deja exister.
3. Dans Render, Node / main / npm install / npm start. Ajouter les 5 variables de .env.example avec leurs vraies valeurs dans Environment Variables (pas dans GitHub).
4. Deployer. Verifier https://VOTRE-SERVICE.onrender.com/health.
5. Stripe Workbench > webhooks > destination HTTPS : https://VOTRE-SERVICE.onrender.com/stripe-webhook. Selectionner les evenements checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted. Copier le secret whsec dans Render puis redeployer.
6. Remplacer API_URL dans client-integration.js et ajouter ce fichier au site. Charger APRES le script module qui cree window.nutriblitzSupabase.
7. IMPORTANT: Remplacer les boutons de paiement existants (liens buy.stripe.com) par des boutons qui appellent nutriblitzCheckout('starter'), ('pro'), ('elite'). Le client doit etre connecte et son email confirme AVANT paiement. Ne pas utiliser les anciens liens directs pour les nouveaux achats.
8. Sur dashboard.html, appeler await window.nutriblitzAccess() avant de charger les donnees payantes. Les donnees premium doivent etre fournies par un backend ou une politique RLS et non incluses en clair dans un fichier HTML public. Un simple redirect JavaScript n'est pas une protection des fonctionnalites.
9. Pour la gestion des abonnements, ajouter un bouton qui appelle nutriblitzPortal(). Activer le portail client dans Stripe.
10. TESTER EN MODE TEST avec des prix et des cles TEST correspondants (les price_ fournis peuvent etre LIVE). Verifier creation, paiement, renouvellement, annulation, webhook et acces.
11. IMPORTANT: ce prototype gere UN abonnement principal par utilisateur. Ne pas utiliser tel quel pour migrer des clients existants ou des abonnements multiples sans logique de reconciliation. Les anciens clients payants doivent etre rapproches manuellement ou via une migration securisee.
12. Ne pas promettre un acces securise aux jauges si elles restent entierement dans du HTML public. Le backend controle l'abonnement; les fonctionnalites et donnees payantes doivent aussi etre protegees cote serveur.
