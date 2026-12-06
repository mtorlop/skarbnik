'use strict';
// Local modes are isolated from the authenticated cloud transport.
window.skarbnikLocal = (()=>{
  const MODE='skarbnik-v085-local-mode', GUEST='skarbnik-v085-guest-state', DEMO='skarbnik-v085-demo-state';
  let current=null;
  function mode(){return current}
  function storedMode(){try{const m=sessionStorage.getItem(MODE);return ['guest','demo'].includes(m)?m:null}catch{return null}}
  function storage(m){return m==='guest'?localStorage:sessionStorage}
  function key(m){return m==='guest'?GUEST:DEMO}
  function label(m){return m==='guest'?'Gość · lokalnie':'Demo · przykładowe dane'}
  function sample(){
    const s=initialState(),now=today(),m=ym(now),first=m+'-01';
    s.settings.onboarding='skipped';s.accounts[0].opening=160000;s.accounts[1].opening=20000;
    s.transactions=[
      {id:'demo-pay',type:'income',date:first,account:'main',amount:450000,note:'Wynagrodzenie (przykład)'},
      {id:'demo-food',type:'expense',date:now,account:'main',amount:22000,category:'Jedzenie',note:'Zakupy spożywcze'},
      {id:'demo-fuel',type:'expense',date:now,account:'main',amount:24000,category:'Samochód',car:'demo-car',liters:40,odometer:120400,full:true,note:'Tankowanie'},
      {id:'demo-cash',type:'expense',date:now,account:'cash',amount:3500,category:'Jedzenie',note:'Kawa i przekąski'},
      {id:'demo-debtpay',type:'debt_payment',date:now,account:'main',amount:30000,principal:30000,debt:'demo-debt',note:'Spłata pożyczki'}
    ];
    s.budgets[m]={Jedzenie:80000,Samochód:60000,Rozrywka:25000,Elektronika:30000,Abonamenty:15000};
    s.debts=[{id:'demo-debt',name:'Pożyczka przykładowa',initial:300000,monthly:30000,note:'Dane demonstracyjne'}];
    s.goals=[{id:'demo-goal',name:'Poduszka finansowa',target:500000,saved:100000,monthly:40000,priority:1,deadline:dateAdd(now,300),note:''},{id:'demo-trip',name:'Wyjazd w góry',target:120000,saved:20000,monthly:15000,priority:2,deadline:dateAdd(now,120),note:''}];
    s.goalEvents=[{id:'demo-reserve',goal:'demo-goal',date:now,delta:100000},{id:'demo-reserve2',goal:'demo-trip',date:now,delta:20000}];
    s.purchases=[{id:'demo-purchase',name:'Słuchawki',amount:29900,created:now,due:dateAdd(now,7),status:'waiting',note:'Przykład odliczania'},{id:'demo-cancel',name:'Nowa klawiatura',amount:19900,created:dateAdd(now,-7),due:now,status:'cancelled',decided:now,note:''}];
    s.cars=[{id:'demo-car',name:'Samochód przykładowy',price:1200000,date:dateAdd(now,-120),note:''}];
    const r=(id,name,start,type,amount,extra={})=>({id,name,start,end:'',repeat:'monthly',interval:7,type,amount,account:'main',category:'Inne',person:'',debt:'',principal:0,car:'',notice:7,subscription:false,note:'',goal:'',completed:[],moves:{},...extra});
    s.reminders=[r('demo-stream','Serwis streamingowy',dateAdd(now,2),'expense',3990,{subscription:true,category:'Abonamenty'}),r('demo-phone','Telefon',dateAdd(now,5),'expense',3500,{subscription:true,category:'Abonamenty'}),r('demo-insurance','Termin OC',dateAdd(now,20),'task',0,{repeat:'yearly',car:'demo-car',category:'Samochód'}),r('demo-salary','Wynagrodzenie',dateAdd(first,32),'income',450000),r('demo-installment','Rata pożyczki',dateAdd(now,10),'debt_payment',30000,{debt:'demo-debt',principal:30000,end:dateAdd(now,250)}),r('demo-saving','Wpłata na poduszkę',dateAdd(now,8),'task',40000,{goal:'demo-goal'})];
    s.forecast={income:0,living:180000,extraDebt:0,save:0};return s;
  }
  function read(m){const raw=storage(m).getItem(key(m));if(raw===null)return null;let x;try{x=JSON.parse(raw)}catch{throw Error('Lokalny zapis jest uszkodzony. Nie został nadpisany.')}if(!x||!Number.isSafeInteger(x.rev)||x.rev<0||x.state?.version!==1||!Array.isArray(x.state.accounts)||!Array.isArray(x.state.transactions)||!x.state.settings)throw Error('Lokalny zapis jest nieprawidłowy. Nie został nadpisany.');return x}
  function write(m,row){try{storage(m).setItem(key(m),JSON.stringify(row))}catch{throw Error('Nie można zapisać danych lokalnie. Sprawdź dostęp do pamięci witryny lub wolne miejsce.')}}
  function locked(m,fn){return m==='guest'&&navigator.locks?.request?navigator.locks.request(GUEST,fn):Promise.resolve().then(fn)}
  async function enter(m){if(!['guest','demo'].includes(m))throw Error('Nieznany tryb.');try{const row=await locked(m,()=>{let x=read(m);if(!x){x={state:m==='demo'?sample():initialState(),rev:0};write(m,x)}return x});sessionStorage.setItem(MODE,m);current=m;return {...row,login:label(m)}}catch(e){if(e.name==='SecurityError')throw Error('Przeglądarka blokuje pamięć lokalną. Tryb lokalny wymaga jej włączenia.');throw e}}
  async function api(path,data){const m=current;if(!m)throw Error('Brak trybu lokalnego.');if(path==='/api/logout'){sessionStorage.removeItem(MODE);if(m==='demo')sessionStorage.removeItem(DEMO);current=null;return {ok:true}}if(path!=='/api/state')throw Error('Nieznana operacja.');return locked(m,()=>{const row=read(m);if(!row)throw Error('Brak lokalnego zapisu. Wyjdź i uruchom tryb ponownie.');if(data===undefined)return {...row,login:label(m)};if(!Number.isSafeInteger(data.rev)||data.rev!==row.rev)throw Error('Dane zmieniły się w innej karcie. Odśwież dane i ponów operację.');if(data.state?.version!==1)throw Error('Nieprawidłowe dane.');const next={state:data.state,rev:row.rev+1};write(m,next);return {rev:next.rev}})}
  return Object.freeze({mode,storedMode,enter,api});
})();
