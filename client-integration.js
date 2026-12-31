'use strict';

// NutriBlitz Pro - Connexion API Render
// Gestion des abonnements Stripe

const API_URL = 'https://nutriblitz-api.onrender.com';

// Récupérer le client Supabase
function getSupabase() {
  const sb = window.nutriblitzSupabase;

  if (!sb) {
    throw new Error(
      'Supabase indisponible. Recharge la page.'
    );
  }

  return sb;
}

// Communication sécurisée avec Render
async function callApi(path, options = {}) {
  const sb = getSupabase();

  const {
    data: { session },
    error
  } = await sb.auth.getSession();

  if (error || !session) {
    throw new Error(
      'Connecte-toi à ton compte avant de continuer.'
    );
  }

  const response = await fetch(API_URL + path, {
    ...options,
    headers: {
      'Authorization': 'Bearer ' + session.access_token,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || 'Erreur de communication avec le serveur.'
    );
  }

  return data;
}

// Paiement Stripe
window.nutriblitzCheckout = async function(plan) {
  try {
    const plans = ['starter', 'pro', 'elite'];

    if (!plans.includes(plan)) {
      throw new Error('Abonnement invalide.');
    }

    const data = await callApi('/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan })
    });

    if (!data.url) {
      throw new Error('Lien de paiement indisponible.');
    }

    const destination = new URL(data.url);

    if (
      destination.protocol !== 'https:' ||
      !(
        destination.hostname === 'stripe.com' ||
        destination.hostname.endsWith('.stripe.com')
      )
    ) {
      throw new Error('Adresse de paiement invalide.');
    }

    window.location.assign(destination.href);

  } catch (error) {
    console.error('Erreur paiement :', error);
    alert(error.message);
  }
};

// Vérifier l'abonnement
window.nutriblitzAccess = async function() {
  try {
    const data = await callApi('/me/subscription');

    return {
      access: data.access === true,
      plan: data.plan || null,
      error: null
    };

  } catch (error) {
    console.error('Erreur abonnement :', error);

    return {
      access: false,
      plan: null,
      error: error.message
    };
  }
};

// Gérer l'abonnement Stripe
window.nutriblitzPortal = async function() {
  try {
    const data = await callApi('/billing-portal', {
      method: 'POST'
    });

    if (!data.url) {
      throw new Error(
        'Portail de gestion indisponible.'
      );
    }

    const destination = new URL(data.url);

    if (
      destination.protocol !== 'https:' ||
      !(
        destination.hostname === 'stripe.com' ||
        destination.hostname.endsWith('.stripe.com')
      )
    ) {
      throw new Error('Adresse du portail invalide.');
    }

    window.location.assign(destination.href);

  } catch (error) {
    console.error('Erreur portail :', error);
    alert(error.message);
  }
};

console.log('NutriBlitz Pro : module API chargé.');
