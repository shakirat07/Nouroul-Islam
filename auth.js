// ===================== auth.js =====================
// NOTE: This is a *basic* client-side gate to keep casual visitors out of the
// interface. Because everything runs in the browser (no server), a technically
// skilled person can bypass it via the browser console. Do NOT rely on this
// alone to protect sensitive data — see README.md "Sécurité" section for how
// to add real protection when you move to a hosted/server version.

const AUTH_KEY = 'rs_auth_hash';
const AUTH_SESSION_KEY = 'rs_auth_session';
const DEFAULT_PASSWORD = 'Nour2026';

async function sha256(text){
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function ensureAuthSeed(){
  if(!localStorage.getItem(AUTH_KEY)){
    const hash = await sha256(DEFAULT_PASSWORD);
    localStorage.setItem(AUTH_KEY, hash);
  }
}

function isLoggedIn(){
  return sessionStorage.getItem(AUTH_SESSION_KEY) === '1';
}

function logout(){
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  location.reload();
}

async function tryLogin(password){
  const hash = await sha256(password);
  const stored = localStorage.getItem(AUTH_KEY);
  if(hash === stored){
    sessionStorage.setItem(AUTH_SESSION_KEY, '1');
    return true;
  }
  return false;
}

async function changePassword(oldPass, newPass){
  const ok = await tryLogin(oldPass);
  if(!ok) return false;
  const newHash = await sha256(newPass);
  localStorage.setItem(AUTH_KEY, newHash);
  return true;
}

function renderLoginScreen(onSuccess){
  const overlay = document.createElement('div');
  overlay.id = 'loginOverlay';
  overlay.className = 'login-overlay';
  overlay.innerHTML = `
    <div class="login-box">
      <div class="login-mark"><img src="logo.jpeg" alt="Logo"></div>
      <h2 data-i18n="login.title">Connexion</h2>
      <p class="text-muted" data-i18n="login.sub">Accès réservé à l'administration</p>
      <form id="loginForm">
        <div class="form-field">
          <label data-i18n="login.password">Mot de passe</label>
          <input type="password" name="password" id="loginPassword" required autofocus>
        </div>
        <p class="login-error" id="loginError" style="display:none;"></p>
        <button type="submit" class="btn btn-primary" style="width:100%; justify-content:center;" data-i18n="login.submit">Se connecter</button>
      </form>
      <p class="login-hint" data-i18n="login.hint">Mot de passe par défaut : admin123 (à changer dans Paramètres)</p>
    </div>
  `;
  document.body.appendChild(overlay);
  applyStaticTranslations();

  document.getElementById('loginForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const pass = document.getElementById('loginPassword').value;
    const ok = await tryLogin(pass);
    const errEl = document.getElementById('loginError');
    if(ok){
      overlay.remove();
      onSuccess();
    }else{
      errEl.textContent = t('login.error');
      errEl.style.display = 'block';
    }
  });
}
