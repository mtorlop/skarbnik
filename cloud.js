'use strict';
// Private scope: app.js also defines UI helpers such as check().
(() => {
const PROJECT_URL = 'https://shzfquzwwdfqrvkqvkzp.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_KD6iAk9u43juT4bLVu7D-Q_dJtbPXM7';
const AUTH_STORAGE_KEY='skarbnik-v081-auth';
const LOGIN_PENDING_KEY=AUTH_STORAGE_KEY+'-pending';
let cloudClient, cloudUser, callbackTask, signInTask;
function browserStorage(){
  try {
    const st=globalThis.localStorage;
    const probe=AUTH_STORAGE_KEY+'-probe';
    st.setItem(probe,'1');
    if(st.getItem(probe)!=='1')throw Error('storage');
    st.removeItem(probe);
    return st;
  }catch{throw Error('Przeglądarka blokuje pamięć lokalną. Zezwól na dane witryny i spróbuj ponownie.');}
}
function cleanCallback(url){
  for(const key of ['code','sb_flow_id','error','error_code','error_description','state'])url.searchParams.delete(key);
  url.hash='';
  window.history.replaceState(null,'',url.href);
}
function client(){
  if (!globalThis.supabase) throw Error('Nie załadowano biblioteki logowania. Sprawdź połączenie z internetem.');
  if (!cloudClient){
    cloudClient=globalThis.supabase.createClient(PROJECT_URL,PUBLISHABLE_KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:AUTH_STORAGE_KEY,storage:browserStorage()}});
    cloudClient.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT' || (cloudUser && session?.user?.id && session.user.id!==cloudUser.id)) {
        cloudUser=null; setTimeout(()=>location.reload(),0);
      }
    });
  }
  return cloudClient;
}
function unwrapSupabaseResult(r){if(r.error) throw Error(r.error.message||'Błąd połączenia z Supabase.');return r.data}
function finishLogin(c){
  if(callbackTask) return callbackTask;
  callbackTask=(async()=>{
    const url=new URL(location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const error=url.searchParams.get('error_description')||hash.get('error_description')||url.searchParams.get('error')||hash.get('error');
    const code=url.searchParams.get('code');
    if(!error&&!code)return;
    const st=browserStorage();
    try{
      if(error) throw Error(error);
      let pending=null;
      try{pending=JSON.parse(st.getItem(LOGIN_PENDING_KEY)||'null')}catch{}
      // The SDK owns the verifier storage format and validates the PKCE exchange.
      const flowId=url.searchParams.get('sb_flow_id')||(pending?.origin===url.origin?pending.flowId:null);
      // Only this function exchanges the code; automatic URL detection is disabled.
      const result=await (flowId?c.auth.exchangeCodeForSession(code,{flowId}):c.auth.exchangeCodeForSession(code));
      if(result.error)throw Error(result.error.message||'Nie udało się utworzyć sesji.');
      if(!result.data?.session)throw Error('Supabase nie zwrócił sesji.');
    }catch(e){throw Error('Logowanie / Supabase: '+e.message)}
    finally{
      st.removeItem(LOGIN_PENDING_KEY);
      cleanCallback(url);
    }
  })();
  return callbackTask;
}
async function cloudSignIn(provider='github'){
  if(!['github','google'].includes(provider))throw Error('Nieobsługiwany dostawca logowania.');
  if(signInTask)return signInTask;
  signInTask=(async()=>{
    const c=client();
    // Wait until SDK initialization is finished before creating a verifier.
    await c.auth.getSession();
    const st=browserStorage();
    const current=new URL(location.href);
    cleanCallback(current);
    const redirectTo=new URL('./',current.href).href;
    st.removeItem(LOGIN_PENDING_KEY);
    const data=unwrapSupabaseResult(await c.auth.signInWithOAuth({provider,options:{redirectTo,skipBrowserRedirect:true}}));
    if(!data?.url)throw Error('Supabase nie zwrócił adresu logowania.');
    st.setItem(LOGIN_PENDING_KEY,JSON.stringify({origin:current.origin,flowId:data.flowId||null}));
    if(!st.getItem(LOGIN_PENDING_KEY))throw Error('Nie udało się zapisać stanu logowania.');
    const destination=new URL(data.url);
    if(destination.origin!==new URL(PROJECT_URL).origin)throw Error('Nieprawidłowy adres autoryzacji.');
    location.assign(destination.href);
  })();
  try{return await signInTask}catch(e){signInTask=null;throw e;}
}
async function cloudApi(path,data){
  const c=client();
  if(path==='/api/logout'){unwrapSupabaseResult(await c.auth.signOut({scope:'local'}));cloudUser=null;return {ok:true}}
  await finishLogin(c);
  const {session}=unwrapSupabaseResult(await c.auth.getSession());
  if(!session) throw Error('NO_SESSION');
  const user=unwrapSupabaseResult(await c.auth.getUser()).user;
  if(!user || user.id!==session.user.id) throw Error('Sesja wygasła. Zaloguj się ponownie.');
  if(data!==undefined && cloudUser?.id!==user.id) throw Error('Konto się zmieniło. Odśwież aplikację.');
  const id=user.id;
  const table=()=>c.from('skarbnik_state');
  if(path!=='/api/state')throw Error('Nieznana operacja.');
  if(data===undefined){
    let row=unwrapSupabaseResult(await table().select('state,rev').eq('user_id',id).maybeSingle());
    if(!row){
      const created=await table().insert({user_id:id,state:initialState(),rev:0}).select('state,rev').single();
      if(created.error?.code==='23505') row=unwrapSupabaseResult(await table().select('state,rev').eq('user_id',id).single());
      else row=unwrapSupabaseResult(created);
    }
    cloudUser=user;
    return {...row,login:user.email||user.user_metadata?.user_name||'Skarbnik'};
  }
  if(!Number.isSafeInteger(data.rev)||data.rev<0||!data.state||typeof data.state!=='object')throw Error('Nieprawidłowe dane.');
  const row=unwrapSupabaseResult(await table().update({state:data.state,rev:data.rev+1}).eq('user_id',id).eq('rev',data.rev).select('rev').maybeSingle());
  if(!row)throw Error('Dane zostały zmienione na innym urządzeniu. Odśwież dane w ustawieniach i ponów operację.');
  return row;
}

// Push uses the already authenticated client and separate RLS tables.
async function cloudPush(action,sub){
 const c=client();
 const user=unwrapSupabaseResult(await c.auth.getUser()).user;
 if(!user||cloudUser?.id!==user.id)throw Error('Zaloguj się ponownie.');
 const table=()=>c.from('skarbnik_push_subscriptions');
 if(action==='key')return unwrapSupabaseResult(await c.from('skarbnik_push_config').select('public_key').eq('id',1).single()).public_key;
 const ep=sub?.endpoint;if(!ep)throw Error('Brak subskrypcji na tym urządzeniu.');
 const own=()=>table().select('id').eq('user_id',user.id).eq('endpoint',ep).maybeSingle();
 if(action==='enable'){
  const row=unwrapSupabaseResult(await own());
  if(row)unwrapSupabaseResult(await table().update({subscription:sub}).eq('id',row.id).eq('user_id',user.id));
  else unwrapSupabaseResult(await table().insert({user_id:user.id,endpoint:ep,subscription:sub}));
  return true;
 }
 if(action==='status')return !!unwrapSupabaseResult(await own());
 if(action==='disable'){unwrapSupabaseResult(await table().delete().eq('user_id',user.id).eq('endpoint',ep));return true}
 if(action==='test'){
  const row=unwrapSupabaseResult(await own());if(!row)throw Error('Najpierw włącz powiadomienia.');
  unwrapSupabaseResult(await table().update({test_requested_at:new Date().toISOString()}).eq('id',row.id).eq('user_id',user.id));return true;
 }
 throw Error('Nieznana operacja powiadomień.');
}
window.cloudPush=cloudPush;
// Only the two supported integration functions are public.
window.cloudApi = cloudApi;
window.cloudSignIn = cloudSignIn;
})();
