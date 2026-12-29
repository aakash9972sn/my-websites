const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='http://127.0.0.1:4173/';
fs.mkdirSync('preview',{recursive:true});
async function noOverflow(page,label){
  const dims=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
  assert.ok(dims.scroll<=dims.client+1 && dims.body<=dims.client+1,label+' overflows: '+JSON.stringify(dims));
}
async function text(page,selector,value){
  await page.waitForFunction(([s,v])=>document.querySelector(s)?.textContent.trim()===v,[selector,value]);
}
async function screenshot(page,name){await page.screenshot({path:'preview/'+name+'.png',fullPage:true,animations:'disabled'});}
async function offline(ctx){await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
   const ctx=await browser.newContext({colorScheme:'dark',reducedMotion:'reduce'});
   await offline(ctx);const page=await ctx.newPage();
   for(const width of [320,390,1280]){
     await page.setViewportSize({width,height:width<=390?844:900});
     await page.goto(base,{waitUntil:'domcontentloaded'});
     await noOverflow(page,'archive '+width);
     assert.match(await page.locator('main').innerText(),/design experiment, not a paid test service/i);
     assert.doesNotMatch(await page.locator('body').innerText(),/pay with razorpay|payment successful|₹299/i);
     assert.equal(await page.getByRole('link',{name:'Open Test Centre',exact:false}).first().getAttribute('href'),'https://aakash9972sn.github.io/aakash-portfolio/test-centre/');
     await page.getByRole('button',{name:'Try countdown demo'}).click();
     assert.equal(await page.locator('#preview').evaluate(el=>el.open),true);
     assert.equal(await page.locator('#real-test').isVisible(),false);
     await noOverflow(page,'modal '+width);
     await page.getByRole('button',{name:'Close preview'}).click();
     assert.equal(await page.locator('#preview').evaluate(el=>el.open),false);
     assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Try countdown demo ▶');
     if(width===390)await screenshot(page,'mobile');
     if(width===1280)await screenshot(page,'desktop');
   }
   await page.getByRole('button',{name:'Try countdown demo'}).click();
   await text(page,'#clock','GO!');
   assert.equal(await page.locator('#real-test').isVisible(),true);
   assert.equal(await page.locator('#real-test').getAttribute('href'),'https://aakash9972sn.github.io/aakash-portfolio/test-centre/');
   await screenshot(page,'countdown-complete');
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#preview').evaluate(el=>el.open),false);
   await page.getByRole('button',{name:'Try countdown demo'}).click();
   await page.getByRole('button',{name:'Close preview'}).click();
   await page.waitForTimeout(3400);
   assert.equal(await page.locator('#real-test').isVisible(),false,'cancelled timer must not reveal link');
   assert.equal(await page.locator('#clock').innerText(),'3','cancelled timer must stop');
   console.log('PASS: 320/390/1280 layouts, focus, native countdown, cancellation, real link, misleading payment absent');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
