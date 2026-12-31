/* Run against an actual built dist: SKILLS_DIST=dist node site/tests/navigation.e2e.cjs.
 * Requires Playwright + Chromium from the QA environment, not a site dependency.
 * Set CHROMIUM_PATH if Playwright's bundled Chromium is not installed.
 * This HTTP preview models cleanUrls and 404.html; deployment smoke must repeat status checks. */
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dist = path.resolve(process.env.SKILLS_DIST || 'dist');
const exists = f => fs.existsSync(f) && fs.statSync(f).isFile();
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.svg':'image/svg+xml', '.md':'text/markdown', '.txt':'text/plain' };
const server = http.createServer((req,res)=>{
  const u = new URL(req.url,'http://localhost');
  let p;
  try { p=path.join(dist,decodeURIComponent(u.pathname)); } catch { p=path.join(dist,'missing'); }
  if (p!==dist && !p.startsWith(dist+path.sep)) { res.writeHead(404);res.end();return; }
  const file=[p,path.join(p,'index.html'),p.replace(/\/$/,'')+'.html'].find(exists);
  if (file) {
    res.writeHead(200,{'content-type':(mime[path.extname(file)]||'application/octet-stream')+'; charset=utf-8'});
    fs.createReadStream(file).pipe(res);
  } else if(exists(path.join(dist,'404.html'))){
    res.writeHead(404,{'content-type':'text/html; charset=utf-8'});
    fs.createReadStream(path.join(dist,'404.html')).pipe(res);
  } else { res.writeHead(404);res.end('NOT_FOUND'); }
});
const checks=[];
async function check(name,body){
  try{await body();checks.push({name,pass:true});}
  catch(error){checks.push({name,pass:false,error:error.message});}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    const page=await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const waitView=async(title)=>{
      await page.waitForFunction(title=>document.title===title,title);
      await page.waitForFunction(()=>document.activeElement.matches('#skill-detail h1'));
    };
    const home=async()=>{
      await page.goto(origin+'/');
      await page.waitForSelector('a.skill-card[href="/specialist/persistent-craft"],a.skill-card[href="#/specialist/persistent-craft"]');
      await page.waitForFunction(()=>document.querySelector('#filters').children.length>0);
    };
    const heading=()=>page.locator('#skill-detail h1').textContent();
    const alias='persistent-craft';
    const guides=JSON.parse(fs.readFileSync(path.join(dist,'skill-index.json'),'utf8'));
    const reasoning=guides.find(s=>s.slug==='reasoning').name;
    const engineering=guides.find(s=>s.slug==='engineering').name;
    const title=name=>name+' · Hayalows Skills';
    await check('legacy guide prefix alias and percent-encoding',async()=>{
      await page.goto(origin+'/#/skill/%70ersistent-craft/old/suffix');
      await waitView(title(reasoning));
      assert.equal(page.url(),origin+'/skill/reasoning');
      assert.equal(await heading(),reasoning);
    });
    await check('legacy specialist route and master alias',async()=>{
      await page.goto(origin+'/#/specialist/persistent-craft');
      await waitView(title('Persistent Craft'));
      assert.equal(page.url(),origin+'/specialist/persistent-craft');
      await page.goto(origin+'/#/specialist/master-craft');
      await waitView(title('Master Craft'));assert.equal(page.url(),origin+'/skill/master-craft');
    });
    await check('route-shaped malformed and unknown fragments do not silently show directory',async()=>{
      for(const fragment of ['#/unknown','#/skill/absent','#/specialist/absent','#/skill/%E0%A4%A']){
        await page.goto(origin+'/'+fragment);
        await waitView(title('Page not found'));
        assert.match(await heading(),/isn’t here/);
        assert.equal(await page.locator('#skill-detail a[href="/"]').count(),1);
      }
      await page.locator('#skill-detail a[href="/"]').click();
      await page.waitForFunction(()=>document.title==='Hayalows Skills'&&document.activeElement.matches('#hero-title,#search-input'));
      assert.equal(page.url(),origin+'/');
    });
    await check('keyboard navigation, skip link, ordinary hash, back and forward',async()=>{
      await home();
      const card=page.locator('a.skill-card[href="/specialist/'+alias+'"]');
      await card.focus();
      await card.scrollIntoViewIfNeeded();
      const prior=await page.evaluate(()=>scrollY);
      await page.keyboard.press('Enter');await waitView(title('Persistent Craft'));
      assert.equal(page.url(),origin+'/specialist/'+alias);
      await page.locator('.skip-link').focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>location.hash==='#main');
      assert.equal(await page.title(),title('Persistent Craft'));
      assert.equal(await heading(),'Persistent Craft');
      await page.goBack();await page.waitForFunction(()=>location.hash==='');
      assert.equal(await heading(),'Persistent Craft');
      await page.goBack();await page.waitForFunction(()=>document.title==='Hayalows Skills');
      assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/specialist/'+alias);
      assert.ok(Math.abs(await page.evaluate(()=>scrollY)-prior)<80);
      await page.goForward();await waitView(title('Persistent Craft'));
    });
    await check('direct native detail, guide back to library, and modifier new tab',async()=>{
      let r=await page.goto(origin+'/skill/engineering');assert.equal(r.status(),200);
      await waitView(title(engineering));
      assert.equal(await heading(),engineering);
      await page.locator('.back-link').click();
      await page.waitForFunction(()=>document.activeElement.matches('#hero-title'));
      assert.equal(page.url(),origin+'/');
      const [newPage]=await Promise.all([ctx.waitForEvent('page'),page.locator('a.skill-card[href="/skill/master-craft"]').click({modifiers:['Control']})]);
      await newPage.waitForLoadState();await newPage.waitForFunction(()=>document.title==='Master Craft · Hayalows Skills');
      assert.equal(page.url(),origin+'/');assert.equal(newPage.url(),origin+'/skill/master-craft');
      await newPage.close();
    });
    await check('outdated asynchronous response cannot overwrite current route',async()=>{
      let unblock;const gate=new Promise(y=>{unblock=y});
      let finish;const finished=new Promise(y=>{finish=y});
      await page.route('**/skills/reasoning.json',async r=>{
        await gate;
        try { await r.continue(); } catch { /* The browser may already have canceled the stale request. */ }
        finally { finish(); }
      });
      try {
        await home();
        const request=page.waitForRequest('**/skills/reasoning.json');
        await page.evaluate(()=>location.hash='#/skill/reasoning');
        await request;
        await page.waitForFunction(()=>location.pathname==='/skill/reasoning');
        await page.evaluate(()=>location.hash='#/unknown');
        await waitView(title('Page not found'));unblock();await finished;
        await page.waitForTimeout(300);assert.equal(await page.title(),title('Page not found'));
      } finally {
        unblock();await page.unroute('**/skills/reasoning.json');
      }
    });
    await check('unknown native paths preserve true 404 and usable keyboard home',async()=>{
      for(const slug of ['/skill/absent','/specialist/absent','/something/nested']){
        const r=await page.goto(origin+slug);assert.equal(r.status(),404);
        assert.equal(await page.title(),'Page not found · Hayalows Skills');
        assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex, follow');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#main');
        await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/');
      }
    });
    await check('native deep links and home work with JavaScript disabled',async()=>{
      const noJS=await browser.newContext({javaScriptEnabled:false});
      const p=await noJS.newPage();
      try {
        const r=await p.goto(origin+'/skill/engineering');
        assert.equal(r.status(),200);assert.equal(await p.locator('#skill-detail h1').textContent(),engineering);
        await p.locator('.back-link').click();assert.equal(p.url(),origin+'/');
        const card=p.locator('a.skill-card[href="/specialist/persistent-craft"]');
        await card.click();assert.equal(p.url(),origin+'/specialist/persistent-craft');
        assert.equal(await p.locator('#skill-detail h1').textContent(),'Persistent Craft');
      }finally{await noJS.close()}
    });
    await check('static catalogue and direct reading remain usable if data fetch fails',async()=>{
      await page.route('**/*index.json',r=>r.abort());
      try{
        await page.goto(origin+'/');await page.waitForFunction(()=>!document.querySelector('#load-error').hidden);
        assert.ok(await page.locator('a.skill-card[href="/specialist/persistent-craft"]').isVisible());
        await page.locator('a.skill-card[href="/specialist/persistent-craft"]').click();
        await page.waitForURL(origin+'/specialist/persistent-craft');
        assert.equal(await heading(),'Persistent Craft');
      }finally{await page.unroute('**/*index.json')}
    });
    await check('direct static guide survives guide fetch failure',async()=>{
      await page.route('**/skills/engineering.json',r=>r.abort());
      try{await page.goto(origin+'/skill/engineering');await page.waitForFunction(()=>document.querySelector('#skill-detail [role="alert"]')?.textContent.includes('interactive reading'));
        assert.equal(await heading(),engineering);
        assert.ok(await page.locator('#skill-detail .skill-document').textContent());
      }finally{await page.unroute('**/skills/engineering.json')}
    });
    await check('SPA metadata follows indexable, source-only, missing and home routes',async()=>{
      await page.goto(origin+'/#/specialist/personal-craft');await waitView(title('Personal Craft'));
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex, follow');
      await page.evaluate(()=>location.hash='#/skill/engineering');await waitView(title(engineering));
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'index, follow');
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://skills.hayalows.com/skill/engineering');
      assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'),title(engineering));
      await page.evaluate(()=>location.hash='#/missing');await waitView(title('Page not found'));
      assert.equal(await page.locator('link[rel="canonical"]').count(),0);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex, follow');
    });
    await check('no unhandled browser exceptions',()=>assert.deepEqual(errors,[]));
    await ctx.close();
  }finally{if(browser)await browser.close();server.close()}
  console.log(JSON.stringify({checks,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length},null,2));
  if(checks.some(c=>!c.pass))process.exitCode=1;
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
