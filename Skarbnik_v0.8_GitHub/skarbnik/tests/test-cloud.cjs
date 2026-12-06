const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let rows=new Map(),session=null,authCb,who='alpha';
const copy=v=>JSON.parse(JSON.stringify(v));
function query(){let filters={},operation='select',payload;
 const q={select(){return q},eq(k,v){filters[k]=v;return q},insert(v){operation='insert';payload=v;return q},update(v){operation='update';payload=v;return q},single(){return run(true)},maybeSingle(){return run(false)}};
 async function run(single){let id=filters.user_id||payload?.user_id;if(id!==who)return {data:null,error:{message:'RLS'}};let row=rows.get(id);if(operation==='insert'){if(row)return {data:null,error:{code:'23505'}};row=copy(payload);rows.set(id,row)}else if(operation==='update'){if(!row||row.rev!==filters.rev)return {data:null,error:null};Object.assign(row,copy(payload))};return {data:row?copy(row):null,error:single&&!row?{message:'missing'}:null}}
 return q;
}
const sdk={createClient:()=>({auth:{onAuthStateChange(f){authCb=f},getSession:async()=>({data:{session}}),getUser:async()=>({data:{user:session?.user}}),signInWithOAuth:async()=>({data:{}}),signOut:async()=>{session=null;return {data:{}}}},from:query})};
const c=vm.createContext({supabase:sdk,URL,location:{href:'https://example.github.io/skarbnik/',reload(){}},setTimeout,console});
vm.runInContext(fs.readFileSync('initial-state.js','utf8')+'\n'+fs.readFileSync('cloud.js','utf8'),c);const api=c.cloudApi;
(async()=>{await assert.rejects(api('/api/state'),/NO_SESSION/);session={user:{id:'alpha',email:'a@example.org'}};let x=await api('/api/state');assert.equal(x.rev,0);assert.equal(x.state.accounts.length,2);x.state.accounts[0].opening=100000;assert.equal((await api('/api/state',{state:x.state,rev:0})).rev,1);await assert.rejects(api('/api/state',{state:x.state,rev:0}),/innym urządzeniu/);assert.equal((await api('/api/state')).state.accounts[0].opening,100000);who='beta';session={user:{id:'beta'}};await assert.rejects(api('/api/state',{state:x.state,rev:1}),/Konto się zmieniło/);let b=await api('/api/state');assert.equal(b.state.accounts[0].opening,0);assert.equal(b.rev,0);await api('/api/logout',{});await assert.rejects(api('/api/state'),/NO_SESSION/);console.log('PASS mock: signed out, account initialization, read/write, revision conflict, account switch, logout')})().catch(e=>{console.error(e);process.exit(1)});
