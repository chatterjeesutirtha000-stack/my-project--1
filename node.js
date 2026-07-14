const input = document.getElementById('username');
const runBtn = document.getElementById('runBtn');
const statusEl = document.getElementById('status');
const output = document.getElementById('output');

const LANG_COLORS = {
  JavaScript:'#f2b544', TypeScript:'#57cbb0', Python:'#7fb3e8', Java:'#e8688a',
  'C++':'#c792ea', C:'#8a8fa3', 'C#':'#82c99a', Go:'#5ad1c7', Rust:'#e69a5c',
  HTML:'#e37b7b', CSS:'#7f9ce8', Shell:'#a3d977', Ruby:'#e8556f', PHP:'#8b8fe0',
  Swift:'#f2a65a', Kotlin:'#b98af0', Dart:'#4fd0d9', Vue:'#6fdc9a'
};
const FALLBACK_COLORS = ['#f2b544','#57cbb0','#e8688a','#7fb3e8','#c792ea','#a3d977'];

function colorFor(lang, idx){
  return LANG_COLORS[lang] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

function setStatus(text, isError){
  statusEl.className = 'status-line' + (isError ? ' error' : '');
  statusEl.innerHTML = text ? (text + '<span class="caret"></span>') : '';
}

function fmt(n){
  if(n >= 1000) return (n/1000).toFixed(1).replace(/\.0$/,'') + 'k';
  return n;
}

async function fetchJSON(url){
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if(!res.ok){
    if(res.status === 404) throw new Error('user not found');
    if(res.status === 403) throw new Error('rate limited by GitHub API — try again shortly');
    throw new Error('request failed (' + res.status + ')');
  }
  return res.json();
}

async function run(){
  const username = input.value.trim();
  if(!username){ setStatus('enter a username first', true); return; }

  runBtn.disabled = true;
  output.classList.remove('visible');
  setStatus('fetching /users/' + username + ' …');

  try{
    const user = await fetchJSON('https://api.github.com/users/' + encodeURIComponent(username));
    setStatus('fetching repositories …');
    const repos = await fetchJSON('https://api.github.com/users/' + encodeURIComponent(username) + '/repos?per_page=100&sort=updated');

    renderProfile(user, repos);
    setStatus('done — rendered ' + repos.length + ' repositories');
  }catch(err){
    setStatus('error: ' + err.message, true);
  }finally{
    runBtn.disabled = false;
  }
}

function renderProfile(user, repos){
  // language totals (by repo count, ignoring forks)
  const langCount = {};
  let totalStars = 0;
  repos.forEach(r=>{
    if(!r.fork && r.language){
      langCount[r.language] = (langCount[r.language] || 0) + 1;
    }
    totalStars += r.stargazers_count || 0;
  });
  const langs = Object.entries(langCount).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const langTotal = langs.reduce((s,[,c])=>s+c, 0) || 1;

  const topRepos = [...repos]
    .filter(r=>!r.fork)
    .sort((a,b)=>b.stargazers_count - a.stargazers_count)
    .slice(0,5);

  const joined = new Date(user.created_at).toLocaleDateString(undefined,{ year:'numeric', month:'short' });

  output.innerHTML = `
    <div class="card">
      <div class="card-top">
        <img class="avatar" src="${user.avatar_url}" alt="${user.login} avatar" />
        <div class="id-block">
          <p class="name">${escapeHtml(user.name || user.login)}</p>
          <p class="login">@${escapeHtml(user.login)}</p>
          ${user.bio ? `<p class="bio">${escapeHtml(user.bio)}</p>` : ''}
          <div class="meta-row">
            ${user.location ? `<span>📍 ${escapeHtml(user.location)}</span>` : ''}
            ${user.company ? `<span>🏢 ${escapeHtml(user.company)}</span>` : ''}
            <span>joined ${joined}</span>
            <a href="${user.html_url}" target="_blank" rel="noopener">↗ view on github.com</a>
          </div>
        </div>
      </div>

      <div class="stats">
        <div class="stat"><span class="num">${fmt(user.public_repos)}</span><span class="label">Repos</span></div>
        <div class="stat"><span class="num">${fmt(totalStars)}</span><span class="label">Stars</span></div>
        <div class="stat"><span class="num">${fmt(user.followers)}</span><span class="label">Followers</span></div>
        <div class="stat"><span class="num">${fmt(user.following)}</span><span class="label">Following</span></div>
      </div>

      ${langs.length ? `
      <div class="section">
        <p class="section-title">top languages</p>
        ${langs.map(([lang,count], i)=>{
          const pct = Math.round((count/langTotal)*100);
          const c = colorFor(lang, i);
          return `
          <div class="lang-row">
            <div class="lang-head">
              <span class="lang-name"><span class="dot" style="background:${c}"></span>${escapeHtml(lang)}</span>
              <span class="lang-pct">${pct}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:${c}"></div></div>
          </div>`;
        }).join('')}
      </div>` : ''}

      ${topRepos.length ? `
      <div class="section">
        <p class="section-title">top repositories</p>
        ${topRepos.map(r=>`
          <div class="repo">
            <div>
              <a class="repo-name" href="${r.html_url}" target="_blank" rel="noopener">${escapeHtml(r.name)}</a>
              ${r.description ? `<p class="repo-desc">${escapeHtml(r.description)}</p>` : ''}
            </div>
            <span class="repo-stars">★ ${fmt(r.stargazers_count)}</span>
          </div>
        `).join('')}
      </div>` : ''}

      <div class="section">
        <p class="section-title">contribution activity</p>
        <div class="heatmap-wrap">
          <img src="https://ghchart.rshah.org/f2b544/${encodeURIComponent(user.login)}" alt="${user.login} contribution graph" loading="lazy" />
        </div>
      </div>
    </div>
  `;

  output.classList.add('visible');
}

function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

runBtn.addEventListener('click', run);
input.addEventListener('keydown', e=>{ if(e.key === 'Enter') run(); });

// load a default example on first paint
input.value = 'torvalds';
run();