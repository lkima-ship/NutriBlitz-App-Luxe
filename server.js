import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const required = ['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY'];
for (const key of required) if (!process.env[key]) throw new Error(`Variable manquante: ${key}`);
const SITE = 'https://lkima-ship.github.io/NutriBlitz-App-Luxe/';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const admin = createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const auth = createClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const prices = {starter:'price_1UrYpdJ9PYrZBJNi0mpJQOGX',pro:'price_1UrYshJ9PYrZBJNiZAsxPSgV',elite:'price_1UrYx6J9PYrZBJNiqIKd2vSH'};
const planFromPrice = id => Object.keys(prices).find(p=>prices[p]===id) || null;
const app=express(); app.disable('x-powered-by');
app.use(cors({
  origin: 'https://lkima-ship.github.io',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.get('/health',(_,res)=>res.json({ok:true}));
async function saveSubscription(subscription, userId){
 const priceId=subscription.items.data[0]?.price?.id;
 const plan=planFromPrice(priceId);
 if(!plan) return;
 const customerId=typeof subscription.customer==='string'?subscription.customer:subscription.customer.id;
 let uid=userId || subscription.metadata?.supabase_user_id;
 if(!uid){
  const {data,error}=await admin.from('subscriptions').select('user_id').eq('stripe_customer_id',customerId).maybeSingle();
  if(error) throw error;
  uid=data?.user_id;
 }
 if(!uid){console.warn('Abonnement sans utilisateur associe',subscription.id);return;}
 const end=subscription.items.data[0]?.current_period_end || subscription.current_period_end;
 const row={user_id:uid,stripe_customer_id:customerId,stripe_subscription_id:subscription.id,price_id:priceId,plan,status:subscription.status,current_period_end:end?new Date(end*1000).toISOString():null,updated_at:new Date().toISOString()};
 const {error}=await admin.from('subscriptions').upsert(row,{onConflict:'user_id'});
 if(error) throw error;
}
// Le corps brut est indispensable a la verification de signature Stripe.
app.post('/stripe-webhook',express.raw({type:'application/json'}),async(req,res)=>{
 let event;
 try {event=stripe.webhooks.constructEvent(req.body,req.headers['stripe-signature'],process.env.STRIPE_WEBHOOK_SECRET)}
 catch(e){return res.status(400).send('Signature invalide')}
 try{
  if(event.type==='checkout.session.completed' || event.type==='checkout.session.async_payment_succeeded'){
   const session=event.data.object;
   if(session.mode==='subscription' && session.subscription){
    const sub=await stripe.subscriptions.retrieve(session.subscription);
    await saveSubscription(sub,session.client_reference_id || session.metadata?.supabase_user_id);
   }
  }
  if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)) await saveSubscription(event.data.object);
  res.json({received:true});
 }catch(e){console.error('Webhook:',e);res.status(500).send('Erreur temporaire')}
});
app.use(express.json({limit:'20kb'}));
async function requireUser(req,res,next){
 const token=(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];
 if(!token)return res.status(401).json({error:'Connexion requise'});
 const {data,error}=await auth.auth.getUser(token);
 if(error||!data.user||!data.user.email_confirmed_at)return res.status(401).json({error:'Compte non confirme'});
 req.user=data.user;next();
}
app.post('/checkout',requireUser,async(req,res)=>{
 try{
  const plan=req.body?.plan;
  if(!Object.hasOwn(prices,plan))return res.status(400).json({error:'Forfait invalide'});
  const {data:existing,error}=await admin.from('subscriptions').select('*').eq('user_id',req.user.id).maybeSingle();
  if(error)throw error;
  if(existing?.status==='active')return res.status(409).json({error:'Abonnement deja actif : utilisez le portail client'});
  const session=await stripe.checkout.sessions.create({mode:'subscription',line_items:[{price:prices[plan],quantity:1}],customer:existing?.stripe_customer_id||undefined,customer_email:existing?.stripe_customer_id?undefined:req.user.email,client_reference_id:req.user.id,metadata:{supabase_user_id:req.user.id},subscription_data:{metadata:{supabase_user_id:req.user.id}},success_url:SITE+'?paiement=retour',cancel_url:SITE+'#tarifs'});
  res.json({url:session.url});
 }catch(e){console.error(e);res.status(500).json({error:'Paiement indisponible'})}
});
app.get('/me/subscription',requireUser,async(req,res)=>{
 try{
  const {data,error}=await admin.from('subscriptions').select('plan,status,current_period_end,stripe_subscription_id').eq('user_id',req.user.id).maybeSingle();
  if(error)throw error;
  // Verification en direct chez Stripe, sans faire confiance a la base seule.
  if(!data?.stripe_subscription_id)return res.json({access:false,plan:null,status:'inactive'});
  const sub=await stripe.subscriptions.retrieve(data.stripe_subscription_id);
  await saveSubscription(sub,req.user.id);
  const plan=planFromPrice(sub.items.data[0]?.price?.id);
  res.json({access:sub.status==='active'&&!!plan,plan,status:sub.status});
 }catch(e){console.error(e);res.status(503).json({error:'Verification indisponible'});}
});
app.post('/billing-portal',requireUser,async(req,res)=>{
 try{
  const {data,error}=await admin.from('subscriptions').select('stripe_customer_id').eq('user_id',req.user.id).maybeSingle();
  if(error)throw error;
  if(!data?.stripe_customer_id)return res.status(404).json({error:'Aucun abonnement'});
  const portal=await stripe.billingPortal.sessions.create({customer:data.stripe_customer_id,return_url:SITE});
  res.json({url:portal.url});
 }catch(e){console.error(e);res.status(500).json({error:'Portail indisponible'})}
});
app.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('NutriBlitz API demarree'));
