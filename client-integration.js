// Ajouter ce fichier dans index.html avec <script type="module" src="./client-integration.js"></script>
// Remplacer API_URL par la vraie URL Render apres deploiement.
const API_URL = 'https://nutriblitz-api.onrender.com';
const sb = window.nutriblitzSupabase;
if (!sb) console.warn('Supabase client non disponible : charger ce module apres son initialisation.');
async function callApi(path,options={}) {
 const {data:{session}}=await sb.auth.getSession();
 if(!session) throw new Error('Connecte-toi avant de payer.');
 const response=await fetch(API_URL+path,{...options,headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json',...(options.headers||{})}});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Erreur serveur');return data;
}
window.nutriblitzCheckout=async plan=>{try{const {url}=await callApi('/checkout',{method:'POST',body:JSON.stringify({plan})});location.href=url;}catch(e){alert(e.message)}};
window.nutriblitzAccess=async()=>{try{return await callApi('/me/subscription')}catch(e){return {access:false,plan:null,error:e.message}}};
window.nutriblitzPortal=async()=>{try{const {url}=await callApi('/billing-portal',{method:'POST'});location.href=url}catch(e){alert(e.message)}};
