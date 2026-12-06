from pathlib import Path
from playwright.sync_api import sync_playwright
import json
base=Path(__file__).resolve().parents[1]
mock='''window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'test'}}}}),getUser:async()=>({data:{user:{id:'test',email:'test@example.invalid'}}})},from:()=>{let kind='select',value,filters={};let q={select(){return q},eq(k,v){filters[k]=v;return q},insert(v){kind='insert';value=v;return q},update(v){kind='update';value=v;return q},single:async()=>run(),maybeSingle:async()=>run()};function run(){if(kind==='insert')window.mockrow=structuredClone(value);if(kind==='update'){if(window.mockrow.rev!==filters.rev)return {data:null,error:null};Object.assign(window.mockrow,structuredClone(value))}return {data:window.mockrow?structuredClone(window.mockrow):null,error:null}}return q}})};'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);pg=b.new_page(viewport={'width':390,'height':844});errors=[];pg.on('pageerror',lambda e: errors.append(str(e)));pg.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><dialog id="modal"></dialog><div id="toast"></div>');pg.add_style_tag(path=str(base/'style.css'));pg.add_script_tag(content=mock)
 for file in ('initial-state.js','cloud.js','app.js'):pg.add_script_tag(path=str(base/file))
 pg.locator('#setupform').wait_for();pg.locator('[name=amount]').nth(0).fill('1000');pg.locator('[name=amount]').nth(1).fill('200');
 for _ in range(6):pg.get_by_role('button',name='Dalej').click()
 pg.get_by_role('button',name='Zapisz konfigurację').click();pg.locator('.bottom-nav').wait_for();assert pg.evaluate('bankBalance()')==100000;assert pg.evaluate('walletBalance()')==20000
 pg.locator('.bottom-nav [data-action=quick]').click();pg.locator('#modal [name=amount]').fill('25.50');pg.locator('#modal').get_by_role('button',name='Jedzenie',exact=True).click();pg.locator('#modal').get_by_role('button',name='Zapisz').click();pg.locator('#modal').wait_for(state='hidden');assert pg.evaluate('bankBalance()')==97450;assert pg.evaluate('window.mockrow.state.transactions[0].amount')==2550
 for name in ['dashboard','transactions','budget','debts','goals','purchases','calendar','subscriptions','cars','forecast','history','settings']:
  pg.evaluate('(x)=>{page=x;render()}',name)
 assert not errors,errors
 print('PASS mock browser: onboarding, bank/cash, quick expense, 12 views')
 b.close()
