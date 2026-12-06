'use strict';
const PROJECT_URL = 'https://shzfquzwwdfqrvkqvkzp.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_KD6iAk9u43juT4bLVu7D-Q_dJtbPXM7';
let cloudClient, cloudUser, callbackTask;
function client(){
  if (!globalThis.supabase) throw Error('Nie załadowano biblioteki logowania. Sprawdź połączenie z internetem.');
  if (!cloudClient){
    cloudClient=globalThis.supabase.createClient(PROJECT_URL,PUBLISHABLE_KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'skarbnik-v08-auth'}});
    cloudClient.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT' || (cloudUser && session?.user?.id && session.user.id!==cloudUser.id)) {
        cloudUser=null; setTimeout(()=>location.reload(),0);
      }
    });
  }
  return cloudClient;
}
function check(r){if(r.error) throw Error(r.error.message||'Błąd połączenia z Supabase.');return r.data}
function finishLogin(c){
  if(callbackTask) return callbackTask;
  callbackTask=(async()=>{
    const url=new URL(location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const error=url.searchParams.get('error_description')||hash.get('error_description')||url.searchParams.get('error')||hash.get('error');
    const code=url.searchParams.get('code');
    if(!error&&!code)return;
    try{
      if(error) throw Error(error);
      const flowId=url.searchParams.get('sb_flow_id');
      const result=await (flowId?c.auth.exchangeCodeForSession(code,{flowId}):c.auth.exchangeCodeForSession(code));
      if(result.error)throw Error(result.error.message||'Nie udało się utworzyć sesji.');
      if(!result.data?.session)throw Error('Supabase nie zwrócił sesji.');
    }catch(e){throw Error('Logowanie GitHub / Supabase: '+e.message)}
    finally{
      for(const key of ['code','sb_flow_id','error','error_code','error_description','state'])url.searchParams.delete(key);
      url.hash='';
      if(globalThis.history?.replaceState) history.replaceState(null,'',url.href);
    }
  })();
  return callbackTask;
}
async function cloudSignIn(){
  const redirectTo=new URL('./',location.href).href;
  check(await client().auth.signInWithOAuth({provider:'github',options:{redirectTo}}));
}
async function cloudApi(path,data){
  const c=client();
  if(path==='/api/logout'){check(await c.auth.signOut({scope:'local'}));cloudUser=null;return {ok:true}}
  await finishLogin(c);
  const {session}=check(await c.auth.getSession());
  if(!session) throw Error('NO_SESSION');
  const user=check(await c.auth.getUser()).user;
  if(!user || user.id!==session.user.id) throw Error('Sesja wygasła. Zaloguj się ponownie.');
  if(data!==undefined && cloudUser?.id!==user.id) throw Error('Konto się zmieniło. Odśwież aplikację.');
  const id=user.id;
  const table=()=>c.from('skarbnik_state');
  if(path!=='/api/state')throw Error('Nieznana operacja.');
  if(data===undefined){
    let row=check(await table().select('state,rev').eq('user_id',id).maybeSingle());
    if(!row){
      const created=await table().insert({user_id:id,state:initialState(),rev:0}).select('state,rev').single();
      if(created.error?.code==='23505') row=check(await table().select('state,rev').eq('user_id',id).single());
      else row=check(created);
    }
    cloudUser=user;
    return {...row,login:user.email||user.user_metadata?.user_name||'Skarbnik'};
  }
  if(!Number.isSafeInteger(data.rev)||data.rev<0||!data.state||typeof data.state!=='object')throw Error('Nieprawidłowe dane.');
  const row=check(await table().update({state:data.state,rev:data.rev+1}).eq('user_id',id).eq('rev',data.rev).select('rev').maybeSingle());
  if(!row)throw Error('Dane zostały zmienione na innym urządzeniu. Odśwież dane w ustawieniach i ponów operację.');
  return row;
}
