// ===================== app.js =====================
document.addEventListener('DOMContentLoaded', async ()=>{
  ensureSeed();
  await ensureAuthSeed();
  applyStaticTranslations();

  function startApp(){
    bindNav();
    bindLangSwitch();
    bindModal();
    document.getElementById('logoutBtn').addEventListener('click', logout);
    render('dashboard');
  }

  if(isLoggedIn()){
    startApp();
  }else{
    renderLoginScreen(startApp);
  }
});

let CURRENT_VIEW = 'dashboard';

function bindNav(){
  document.querySelectorAll('.nav-item').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      render(btn.dataset.view);
    });
  });
}

function bindLangSwitch(){
  document.querySelectorAll('.lang-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      CURRENT_LANG = btn.dataset.lang;
      localStorage.setItem('rs_lang', CURRENT_LANG);
      applyStaticTranslations();
      render(CURRENT_VIEW);
    });
  });
}

function bindModal(){
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', (e)=>{
    if(e.target.id==='modalOverlay') closeModal();
  });
}
function openModal(title, bodyHtml){
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalOverlay').classList.add('open');
}
function closeModal(){
  document.getElementById('modalOverlay').classList.remove('open');
}
function showToast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'), 2400);
}

function setTopbar(titleKey, subKey, actionsHtml){
  document.getElementById('viewTitle').textContent = t(titleKey);
  document.getElementById('viewSubtitle').textContent = subKey ? t(subKey) : '';
  document.getElementById('topbarActions').innerHTML = actionsHtml || '';
}

function render(view){
  CURRENT_VIEW = view;
  const c = document.getElementById('viewContainer');
  c.innerHTML = '';
  switch(view){
    case 'dashboard': renderDashboard(c); break;
    case 'students': renderStudents(c); break;
    case 'teachers': renderTeachers(c); break;
    case 'accounting': renderAccounting(c); break;
    case 'schedule': renderSchedule(c); break;
    case 'grades': renderGrades(c); break;
    case 'bulletins': renderBulletins(c); break;
    case 'settings': renderSettings(c); break;
  }
}

/* ===================================================
   CSV EXPORT
=================================================== */
function toCsvValue(v){
  const s = (v===undefined||v===null) ? '' : String(v);
  if(/[",\n;]/.test(s)) return '"' + s.replace(/"/g,'""') + '"';
  return s;
}
function downloadCSV(filename, headers, rows){
  const lines = [headers.map(toCsvValue).join(';')];
  rows.forEach(r=> lines.push(r.map(toCsvValue).join(';')));
  const csv = '\uFEFF' + lines.join('\r\n'); // BOM for Excel accents
  const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function exportStudentsCSV(){
  const list = getStudents();
  downloadCSV('eleves.csv',
    [t('students.id'),t('students.lastname'),t('students.firstname'),t('students.dob'),t('students.gender'),t('students.class'),t('students.phone'),t('students.parent'),t('students.parentPhone'),t('students.address')],
    list.map(s=>[s.id,s.nom,s.prenom,s.dateNaissance,s.sexe,s.classe,s.telephone,s.parentNom,s.parentTelephone,s.adresse])
  );
}
function exportTeachersCSV(){
  const list = getTeachers();
  downloadCSV('enseignants.csv',
    [t('teachers.id'),t('teachers.lastname'),t('teachers.firstname'),t('teachers.subject'),t('teachers.grade'),t('teachers.salary'),t('teachers.phone'),t('teachers.address')],
    list.map(s=>[s.id,s.nom,s.prenom,s.matiere,s.grade,s.salaire,s.telephone,s.adresse])
  );
}
function exportAccountingCSV(){
  const settings = getSettings();
  const students = getStudents();
  const rows = students.map(s=>{
    const acc = getAccountFor(s.id, settings.year);
    const paid = acc.payments.reduce((sum,p)=>sum+p.amount,0);
    return [s.id, `${s.prenom} ${s.nom}`, s.classe, acc.total, paid, Math.max(acc.total-paid,0)];
  });
  downloadCSV('comptabilite.csv',
    [t('students.id'),t('acct.student'),t('common.class'),t('acct.total'),t('acct.paid'),t('acct.remaining')],
    rows
  );
}

function fmtMoney(n){
  return (n||0).toLocaleString(CURRENT_LANG==='fr'?'fr-FR':(CURRENT_LANG==='ar'?'ar-TN':'en-US')) + ' FCFA';
}

/* ===================================================
   DASHBOARD
=================================================== */
function renderDashboard(c){
  setTopbar('nav.dashboard','dash.sub','');
  const students = getStudents();
  const teachers = getTeachers();
  const accounts = getAccounts();
  const settings = getSettings();

  let totalCollected = 0, totalDue = 0;
  accounts.forEach(a=>{
    const paid = a.payments.reduce((s,p)=>s+p.amount,0);
    totalCollected += paid;
    totalDue += Math.max(a.total - paid, 0);
  });

  const classCounts = {};
  students.forEach(s=>{ classCounts[s.classe] = (classCounts[s.classe]||0)+1; });

  const recentPayments = [];
  accounts.forEach(a=>{
    a.payments.forEach(p=>{
      const st = students.find(s=>s.id===a.studentId);
      recentPayments.push({ ...p, studentName: st ? `${st.prenom} ${st.nom}` : a.studentId, year:a.year });
    });
  });
  recentPayments.sort((a,b)=> new Date(b.date) - new Date(a.date));

  c.innerHTML = `
    <div class="kpi-row">
      <div class="kpi-card"><div class="kpi-label">${t('dash.students')}</div><div class="kpi-value">${students.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">${t('dash.teachers')}</div><div class="kpi-value">${teachers.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">${t('dash.collected')}</div><div class="kpi-value green">${fmtMoney(totalCollected)}</div></div>
      <div class="kpi-card"><div class="kpi-label">${t('dash.due')}</div><div class="kpi-value red">${fmtMoney(totalDue)}</div></div>
    </div>
    <div class="panel">
      <h3 class="panel-title">${t('dash.classesOverview')}</h3>
      ${settings.classes.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t('common.class')}</th><th>${t('dash.students')}</th></tr></thead><tbody>
        ${settings.classes.map(cl=>`<tr><td>${cl}</td><td>${classCounts[cl]||0}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty-state">${t('dash.noData')}</div>`}
    </div>
    <div class="panel">
      <h3 class="panel-title">${t('dash.recentPayments')}</h3>
      ${recentPayments.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t('common.date')}</th><th>${t('acct.student')}</th><th>${t('common.amount')}</th></tr></thead><tbody>
        ${recentPayments.slice(0,8).map(p=>`<tr><td>${p.date}</td><td>${p.studentName}</td><td>${fmtMoney(p.amount)}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty-state">${t('dash.noData')}</div>`}
    </div>
  `;
}

/* ===================================================
   STUDENTS
=================================================== */
function renderStudents(c){
  const settings = getSettings();
  setTopbar('nav.students','students.sub', `
    <button class="btn" id="exportStudentsBtn">⬇ ${t('common.exportCsv')}</button>
    <button class="btn btn-primary" id="addStudentBtn">+ ${t('students.add')}</button>
  `);
  document.getElementById('exportStudentsBtn').addEventListener('click', exportStudentsCSV);

  c.innerHTML = `
    <div class="filter-bar">
      <input type="text" id="stuSearch" placeholder="${t('common.search')}">
      <select id="stuClassFilter"><option value="">${t('common.all')}</option>${settings.classes.map(cl=>`<option value="${cl}">${cl}</option>`).join('')}</select>
    </div>
    <div class="table-wrap" id="studentsTableWrap"></div>
  `;

  document.getElementById('addStudentBtn').addEventListener('click', ()=>openStudentForm());
  document.getElementById('stuSearch').addEventListener('input', drawStudentsTable);
  document.getElementById('stuClassFilter').addEventListener('change', drawStudentsTable);
  drawStudentsTable();
}

function drawStudentsTable(){
  const search = (document.getElementById('stuSearch')?.value||'').toLowerCase();
  const classFilter = document.getElementById('stuClassFilter')?.value||'';
  let list = getStudents().filter(s=>{
    const matchesSearch = !search || `${s.nom} ${s.prenom} ${s.id}`.toLowerCase().includes(search);
    const matchesClass = !classFilter || s.classe===classFilter;
    return matchesSearch && matchesClass;
  });
  const wrap = document.getElementById('studentsTableWrap');
  if(!list.length){ wrap.innerHTML = `<div class="empty-state">${t('common.noResults')}</div>`; return; }
  wrap.innerHTML = `
    <table class="data-table">
      <thead><tr>
        <th>${t('students.id')}</th><th>${t('students.lastname')}</th><th>${t('students.firstname')}</th>
        <th>${t('students.class')}</th><th>${t('students.phone')}</th><th>${t('common.actions')}</th>
      </tr></thead>
      <tbody>
        ${list.map(s=>`
          <tr>
            <td><span class="id-tag">${s.id}</span></td>
            <td>${s.nom}</td><td>${s.prenom}</td><td>${s.classe||'—'}</td><td>${s.telephone||'—'}</td>
            <td class="row-actions">
              <button class="icon-btn" onclick="openStudentForm('${s.id}')" title="${t('common.edit')}">✎</button>
              <button class="icon-btn" onclick="confirmDeleteStudent('${s.id}')" title="${t('common.delete')}">🗑</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function openStudentForm(id){
  const settings = getSettings();
  const s = id ? getStudents().find(x=>x.id===id) : {};
  openModal(t('students.formTitle'), `
    <form id="studentForm" class="form-grid">
      <div class="form-field"><label>${t('students.lastname')}</label><input required name="nom" value="${s.nom||''}"></div>
      <div class="form-field"><label>${t('students.firstname')}</label><input required name="prenom" value="${s.prenom||''}"></div>
      <div class="form-field"><label>${t('students.dob')}</label><input type="date" name="dateNaissance" value="${s.dateNaissance||''}"></div>
      <div class="form-field"><label>${t('students.gender')}</label>
        <select name="sexe">
          <option value="M" ${s.sexe==='M'?'selected':''}>${t('students.gender.m')}</option>
          <option value="F" ${s.sexe==='F'?'selected':''}>${t('students.gender.f')}</option>
        </select>
      </div>
      <div class="form-field"><label>${t('students.class')}</label>
        <select name="classe">
          <option value="">${t('common.select')}</option>
          ${settings.classes.map(cl=>`<option value="${cl}" ${s.classe===cl?'selected':''}>${cl}</option>`).join('')}
        </select>
      </div>
      <div class="form-field"><label>${t('students.enrollDate')}</label><input type="date" name="dateInscription" value="${s.dateInscription||''}"></div>
      <div class="form-field"><label>${t('students.phone')}</label><input name="telephone" value="${s.telephone||''}"></div>
      <div class="form-field"><label>${t('students.parent')}</label><input name="parentNom" value="${s.parentNom||''}"></div>
      <div class="form-field"><label>${t('students.parentPhone')}</label><input name="parentTelephone" value="${s.parentTelephone||''}"></div>
      <div class="form-field full"><label>${t('students.address')}</label><textarea name="adresse" rows="2">${s.adresse||''}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn" id="cancelStudent">${t('common.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('common.save')}</button>
      </div>
    </form>
  `);
  document.getElementById('cancelStudent').addEventListener('click', closeModal);
  document.getElementById('studentForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());
    if(id) data.id = id;
    saveStudent(data);
    closeModal();
    showToast(t('toast.saved'));
    render('students');
  });
}

function confirmDeleteStudent(id){
  if(confirm(t('common.confirmDelete'))){
    deleteStudent(id);
    showToast(t('toast.deleted'));
    render('students');
  }
}

/* ===================================================
   TEACHERS
=================================================== */
function renderTeachers(c){
  setTopbar('nav.teachers','teachers.sub', `
    <button class="btn" id="exportTeachersBtn">⬇ ${t('common.exportCsv')}</button>
    <button class="btn btn-primary" id="addTeacherBtn">+ ${t('teachers.add')}</button>
  `);
  document.getElementById('exportTeachersBtn').addEventListener('click', exportTeachersCSV);
  c.innerHTML = `
    <div class="filter-bar">
      <input type="text" id="teaSearch" placeholder="${t('common.search')}">
    </div>
    <div class="table-wrap" id="teachersTableWrap"></div>
  `;
  document.getElementById('addTeacherBtn').addEventListener('click', ()=>openTeacherForm());
  document.getElementById('teaSearch').addEventListener('input', drawTeachersTable);
  drawTeachersTable();
}

function drawTeachersTable(){
  const search = (document.getElementById('teaSearch')?.value||'').toLowerCase();
  let list = getTeachers().filter(tt=> !search || `${tt.nom} ${tt.prenom} ${tt.id} ${tt.matiere}`.toLowerCase().includes(search));
  const wrap = document.getElementById('teachersTableWrap');
  if(!list.length){ wrap.innerHTML = `<div class="empty-state">${t('common.noResults')}</div>`; return; }
  wrap.innerHTML = `
    <table class="data-table">
      <thead><tr>
        <th>${t('teachers.id')}</th><th>${t('teachers.lastname')}</th><th>${t('teachers.firstname')}</th>
        <th>${t('teachers.subject')}</th><th>${t('teachers.grade')}</th><th>${t('teachers.salary')}</th><th>${t('common.actions')}</th>
      </tr></thead>
      <tbody>
        ${list.map(tt=>`
          <tr>
            <td><span class="id-tag">${tt.id}</span></td>
            <td>${tt.nom}</td><td>${tt.prenom}</td><td>${tt.matiere||'—'}</td><td>${tt.grade||'—'}</td>
            <td>${fmtMoney(tt.salaire||0)}</td>
            <td class="row-actions">
              <button class="icon-btn" onclick="openTeacherForm('${tt.id}')" title="${t('common.edit')}">✎</button>
              <button class="icon-btn" onclick="confirmDeleteTeacher('${tt.id}')" title="${t('common.delete')}">🗑</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function openTeacherForm(id){
  const settings = getSettings();
  const tt = id ? getTeachers().find(x=>x.id===id) : {};
  openModal(t('teachers.formTitle'), `
    <form id="teacherForm" class="form-grid">
      <div class="form-field"><label>${t('teachers.lastname')}</label><input required name="nom" value="${tt.nom||''}"></div>
      <div class="form-field"><label>${t('teachers.firstname')}</label><input required name="prenom" value="${tt.prenom||''}"></div>
      <div class="form-field"><label>${t('teachers.subject')}</label>
        <select name="matiere">
          <option value="">${t('common.select')}</option>
          ${settings.subjects.map(sub=>`<option value="${sub}" ${tt.matiere===sub?'selected':''}>${sub}</option>`).join('')}
        </select>
      </div>
      <div class="form-field"><label>${t('teachers.grade')}</label><input name="grade" value="${tt.grade||''}"></div>
      <div class="form-field"><label>${t('teachers.salary')}</label><input type="number" min="0" name="salaire" value="${tt.salaire||''}"></div>
      <div class="form-field"><label>${t('teachers.hireDate')}</label><input type="date" name="dateEmbauche" value="${tt.dateEmbauche||''}"></div>
      <div class="form-field"><label>${t('teachers.phone')}</label><input name="telephone" value="${tt.telephone||''}"></div>
      <div class="form-field full"><label>${t('teachers.address')}</label><textarea name="adresse" rows="2">${tt.adresse||''}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn" id="cancelTeacher">${t('common.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('common.save')}</button>
      </div>
    </form>
  `);
  document.getElementById('cancelTeacher').addEventListener('click', closeModal);
  document.getElementById('teacherForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());
    data.salaire = parseFloat(data.salaire)||0;
    if(id) data.id = id;
    saveTeacher(data);
    closeModal();
    showToast(t('toast.saved'));
    render('teachers');
  });
}

function confirmDeleteTeacher(id){
  if(confirm(t('common.confirmDelete'))){
    deleteTeacher(id);
    showToast(t('toast.deleted'));
    render('teachers');
  }
}

/* ===================================================
   ACCOUNTING
=================================================== */
function renderAccounting(c){
  const settings = getSettings();
  setTopbar('nav.accounting','acct.sub', `<button class="btn" id="exportAcctBtn">⬇ ${t('common.exportCsv')}</button>`);
  document.getElementById('exportAcctBtn').addEventListener('click', exportAccountingCSV);
  const students = getStudents();

  c.innerHTML = `
    <div class="filter-bar">
      <input type="text" id="acctSearch" placeholder="${t('common.search')}">
      <span class="text-muted">${t('acct.year')}: <b>${settings.year}</b></span>
    </div>
    <div class="table-wrap" id="acctTableWrap"></div>
  `;
  document.getElementById('acctSearch').addEventListener('input', drawAcctTable);
  drawAcctTable();
}

function drawAcctTable(){
  const settings = getSettings();
  const search = (document.getElementById('acctSearch')?.value||'').toLowerCase();
  let students = getStudents().filter(s=> !search || `${s.nom} ${s.prenom} ${s.id}`.toLowerCase().includes(search));
  const wrap = document.getElementById('acctTableWrap');
  if(!students.length){ wrap.innerHTML = `<div class="empty-state">${t('common.noResults')}</div>`; return; }

  wrap.innerHTML = `
    <table class="data-table">
      <thead><tr>
        <th>${t('students.id')}</th><th>${t('acct.student')}</th><th>${t('common.class')}</th>
        <th>${t('acct.total')}</th><th>${t('acct.paid')}</th><th>${t('acct.remaining')}</th>
        <th>${t('acct.status')}</th><th>${t('common.actions')}</th>
      </tr></thead>
      <tbody>
        ${students.map(s=>{
          const acc = getAccountFor(s.id, settings.year);
          const paid = acc.payments.reduce((sum,p)=>sum+p.amount,0);
          const remaining = Math.max(acc.total-paid,0);
          let statusBadge;
          if(acc.total>0 && remaining<=0) statusBadge = `<span class="badge badge-green">${t('acct.status.paid')}</span>`;
          else if(paid>0) statusBadge = `<span class="badge badge-gold">${t('acct.status.partial')}</span>`;
          else statusBadge = `<span class="badge badge-red">${t('acct.status.unpaid')}</span>`;
          return `<tr>
            <td><span class="id-tag">${s.id}</span></td>
            <td>${s.prenom} ${s.nom}</td><td>${s.classe||'—'}</td>
            <td>${fmtMoney(acc.total)}</td><td>${fmtMoney(paid)}</td><td>${fmtMoney(remaining)}</td>
            <td>${statusBadge}</td>
            <td class="row-actions">
              <button class="icon-btn" onclick="openAccountModal('${s.id}')" title="${t('common.edit')}">💰</button>
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

function openAccountModal(studentId){
  const settings = getSettings();
  const s = getStudents().find(x=>x.id===studentId);
  const acc = getAccountFor(studentId, settings.year);
  const paid = acc.payments.reduce((sum,p)=>sum+p.amount,0);
  const remaining = Math.max(acc.total-paid,0);

  openModal(`${s.prenom} ${s.nom} — ${settings.year}`, `
    <div class="panel" style="margin-bottom:16px; padding:16px;">
      <div class="form-grid">
        <div class="form-field"><label>${t('acct.totalTuitionLabel')}</label>
          <input type="number" min="0" id="tuitionTotal" value="${acc.total}">
        </div>
        <div class="form-field" style="justify-content:flex-end;">
          <button class="btn btn-primary" id="saveTuitionTotal">${t('acct.setTotal')}</button>
        </div>
      </div>
      <p class="section-note">${t('acct.paid')}: <b>${fmtMoney(paid)}</b> — ${t('acct.remaining')}: <b>${fmtMoney(remaining)}</b></p>
    </div>

    <div class="panel" style="margin-bottom:16px; padding:16px;">
      <h3 class="panel-title" style="font-size:14px;">${t('acct.addPayment')}</h3>
      <form id="paymentForm" class="form-grid">
        <div class="form-field"><label>${t('common.amount')}</label><input type="number" min="1" required name="amount"></div>
        <div class="form-field"><label>${t('common.date')}</label><input type="date" required name="date" value="${new Date().toISOString().slice(0,10)}"></div>
        <div class="form-field full"><label>${t('acct.paymentNote')}</label><input name="note"></div>
        <div class="form-actions"><button type="submit" class="btn btn-primary">${t('common.save')}</button></div>
      </form>
    </div>

    <h3 class="panel-title" style="font-size:14px;">${t('acct.history')}</h3>
    <div class="table-wrap">
      ${acc.payments.length ? `
      <table class="data-table">
        <thead><tr><th>${t('common.date')}</th><th>${t('common.amount')}</th><th>${t('acct.paymentNote')}</th></tr></thead>
        <tbody>${acc.payments.slice().reverse().map(p=>`<tr><td>${p.date}</td><td>${fmtMoney(p.amount)}</td><td>${p.note||'—'}</td></tr>`).join('')}</tbody>
      </table>` : `<div class="empty-state">${t('acct.noPayments')}</div>`}
    </div>
  `);

  document.getElementById('saveTuitionTotal').addEventListener('click', ()=>{
    const val = parseFloat(document.getElementById('tuitionTotal').value)||0;
    setAccountTotal(studentId, settings.year, val);
    showToast(t('toast.saved'));
    openAccountModal(studentId);
    drawAcctTable();
  });

  document.getElementById('paymentForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    addPayment(studentId, settings.year, parseFloat(fd.get('amount')), fd.get('date'), fd.get('note'));
    showToast(t('toast.saved'));
    openAccountModal(studentId);
    drawAcctTable();
  });
}

/* ===================================================
   SCHEDULE
=================================================== */
const SCHED_DAYS = ['mon','tue','wed','thu','fri','sat'];

function renderSchedule(c){
  const settings = getSettings();
  setTopbar('nav.schedule','sched.sub', `<button class="btn btn-primary" id="addSchedBtn">+ ${t('sched.add')}</button>`);

  c.innerHTML = `
    <div class="filter-bar">
      <select id="schedMode">
        <option value="class">${t('sched.viewClass')}</option>
        <option value="teacher">${t('sched.viewTeacher')}</option>
      </select>
      <select id="schedTarget"></select>
    </div>
    <div id="schedGridWrap"></div>
  `;

  const modeSel = document.getElementById('schedMode');
  const targetSel = document.getElementById('schedTarget');

  function refreshTargets(){
    const mode = modeSel.value;
    if(mode==='class'){
      targetSel.innerHTML = settings.classes.map(cl=>`<option value="${cl}">${cl}</option>`).join('');
    }else{
      const teachers = getTeachers();
      targetSel.innerHTML = teachers.length
        ? teachers.map(tt=>`<option value="${tt.id}">${tt.prenom} ${tt.nom}</option>`).join('')
        : `<option value="">—</option>`;
    }
    drawScheduleGrid();
  }

  modeSel.addEventListener('change', refreshTargets);
  targetSel.addEventListener('change', drawScheduleGrid);
  document.getElementById('addSchedBtn').addEventListener('click', ()=>openScheduleForm());

  refreshTargets();
}

function drawScheduleGrid(){
  const mode = document.getElementById('schedMode').value;
  const target = document.getElementById('schedTarget').value;
  const wrap = document.getElementById('schedGridWrap');
  const entries = getSchedule().filter(e => mode==='class' ? e.classe===target : e.teacherId===target);
  const teachers = getTeachers();

  const timeSlots = Array.from(new Set(entries.map(e=>e.start))).sort();
  const baseSlots = timeSlots.length ? timeSlots : ['08:00','09:00','10:00','11:00','14:00','15:00'];

  let html = `<div class="tt-grid">`;
  html += `<div class="tt-cell head"></div>`;
  SCHED_DAYS.forEach(d=> html += `<div class="tt-cell head">${t('sched.'+d)}</div>`);

  baseSlots.forEach(slot=>{
    html += `<div class="tt-cell time">${slot}</div>`;
    SCHED_DAYS.forEach(d=>{
      const match = entries.filter(e=>e.day===d && e.start===slot);
      html += `<div class="tt-cell">`;
      match.forEach(e=>{
        const teacher = teachers.find(x=>x.id===e.teacherId);
        html += `<div class="tt-slot" onclick="openScheduleForm('${e.id}')">
          <b>${e.subject}</b>
          ${mode==='class' ? (teacher?`${teacher.prenom} ${teacher.nom}`:'') : e.classe}
          ${e.room?` · ${e.room}`:''}
        </div>`;
      });
      html += `</div>`;
    });
  });
  html += `</div>`;
  wrap.innerHTML = html;
}

function openScheduleForm(id){
  const settings = getSettings();
  const teachers = getTeachers();
  const e = id ? getSchedule().find(x=>x.id===id) : {};
  openModal(t('sched.add'), `
    <form id="schedForm" class="form-grid">
      <div class="form-field"><label>${t('sched.day')}</label>
        <select name="day">${SCHED_DAYS.map(d=>`<option value="${d}" ${e.day===d?'selected':''}>${t('sched.'+d)}</option>`).join('')}</select>
      </div>
      <div class="form-field"><label>${t('sched.class')}</label>
        <select name="classe">${settings.classes.map(cl=>`<option value="${cl}" ${e.classe===cl?'selected':''}>${cl}</option>`).join('')}</select>
      </div>
      <div class="form-field"><label>${t('sched.start')}</label><input type="time" name="start" required value="${e.start||'08:00'}"></div>
      <div class="form-field"><label>${t('sched.end')}</label><input type="time" name="end" required value="${e.end||'09:00'}"></div>
      <div class="form-field"><label>${t('sched.subject')}</label>
        <select name="subject">${settings.subjects.map(sub=>`<option value="${sub}" ${e.subject===sub?'selected':''}>${sub}</option>`).join('')}</select>
      </div>
      <div class="form-field"><label>${t('sched.teacher')}</label>
        <select name="teacherId"><option value="">${t('common.select')}</option>${teachers.map(tt=>`<option value="${tt.id}" ${e.teacherId===tt.id?'selected':''}>${tt.prenom} ${tt.nom}</option>`).join('')}</select>
      </div>
      <div class="form-field"><label>${t('sched.room')}</label><input name="room" value="${e.room||''}"></div>
      <div class="form-actions">
        ${id?`<button type="button" class="btn btn-danger" id="deleteSched">${t('common.delete')}</button>`:''}
        <button type="button" class="btn" id="cancelSched">${t('common.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('common.save')}</button>
      </div>
    </form>
  `);
  document.getElementById('cancelSched').addEventListener('click', closeModal);
  if(id){
    document.getElementById('deleteSched').addEventListener('click', ()=>{
      deleteScheduleEntry(id);
      closeModal();
      showToast(t('toast.deleted'));
      drawScheduleGrid();
    });
  }
  document.getElementById('schedForm').addEventListener('submit', (ev)=>{
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const data = Object.fromEntries(fd.entries());
    if(id) data.id = id;
    saveScheduleEntry(data);
    closeModal();
    showToast(t('toast.saved'));
    drawScheduleGrid();
  });
}

/* ===================================================
   GRADES
=================================================== */
function renderGrades(c){
  const settings = getSettings();
  const students = getStudents();
  setTopbar('nav.grades','grades.sub','');

  c.innerHTML = `
    <div class="filter-bar">
      <select id="gStudent"><option value="">${t('common.select')}</option>${students.map(s=>`<option value="${s.id}">${s.prenom} ${s.nom} — ${s.classe||''}</option>`).join('')}</select>
      <select id="gSubject"><option value="">${t('common.select')}</option>${settings.subjects.map(sub=>`<option value="${sub}">${sub}</option>`).join('')}</select>
      <select id="gTerm">
        <option value="T1">${t('grades.term1')}</option>
        <option value="T2">${t('grades.term2')}</option>
        <option value="T3">${t('grades.term3')}</option>
      </select>
    </div>
    <div id="gradesContent"></div>
  `;
  ['gStudent','gSubject','gTerm'].forEach(id=>document.getElementById(id).addEventListener('change', drawGradesContent));
  drawGradesContent();
}

function drawGradesContent(){
  const studentId = document.getElementById('gStudent').value;
  const subject = document.getElementById('gSubject').value;
  const term = document.getElementById('gTerm').value;
  const wrap = document.getElementById('gradesContent');

  if(!studentId || !subject){
    wrap.innerHTML = `<div class="empty-state">${t('grades.selectFirst')}</div>`;
    return;
  }

  const list = gradesFor(studentId, subject, term);
  const avg = subjectAverage(studentId, subject, term);

  wrap.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">${t('grades.addNote')}</h3>
      <form id="gradeForm" class="form-grid">
        <div class="form-field"><label>${t('grades.type')}</label><input name="type" placeholder="Devoir, Composition…" required></div>
        <div class="form-field"><label>${t('grades.value')}</label><input type="number" name="value" min="0" max="20" step="0.25" required></div>
        <div class="form-field"><label>${t('grades.coef')}</label><input type="number" name="coef" min="1" step="1" value="1" required></div>
        <div class="form-actions"><button type="submit" class="btn btn-primary">${t('common.add')}</button></div>
      </form>
    </div>
    <div class="panel">
      <h3 class="panel-title">${t('grades.average')}: ${avg!==null ? avg.toFixed(2)+'/20' : '—'}</h3>
      ${list.length ? `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>${t('grades.type')}</th><th>${t('grades.value')}</th><th>${t('grades.coef')}</th><th>${t('common.actions')}</th></tr></thead>
        <tbody>${list.map(g=>`<tr><td>${g.type}</td><td>${g.value}/20</td><td>${g.coef}</td>
          <td><button class="icon-btn" onclick="removeGrade('${g.id}')" title="${t('common.delete')}">🗑</button></td></tr>`).join('')}</tbody>
      </table></div>` : `<div class="empty-state">${t('grades.noGrades')}</div>`}
    </div>
  `;

  document.getElementById('gradeForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    addGrade(studentId, subject, term, fd.get('type'), fd.get('value'), fd.get('coef'));
    showToast(t('toast.saved'));
    drawGradesContent();
  });
}

function removeGrade(id){
  deleteGrade(id);
  showToast(t('toast.deleted'));
  drawGradesContent();
}

/* ===================================================
   BULLETINS
=================================================== */
function renderBulletins(c){
  const students = getStudents();
  setTopbar('nav.bulletins','bul.sub','');
  c.innerHTML = `
    <div class="filter-bar">
      <select id="bStudent"><option value="">${t('bul.selectStudent')}</option>${students.map(s=>`<option value="${s.id}">${s.prenom} ${s.nom} — ${s.classe||''}</option>`).join('')}</select>
      <select id="bTerm">
        <option value="T1">${t('grades.term1')}</option>
        <option value="T2">${t('grades.term2')}</option>
        <option value="T3">${t('grades.term3')}</option>
      </select>
      <button class="btn btn-primary" id="genBulletinBtn">${t('bul.generate')}</button>
      <button class="btn" id="printBulletinBtn" style="display:none;">🖨 ${t('common.print')}</button>
      <button class="btn btn-gold" id="pdfBulletinBtn" style="display:none;">⬇ ${t('bul.downloadPdf')}</button>
    </div>
    <div id="bulletinOutput"></div>
  `;
  document.getElementById('genBulletinBtn').addEventListener('click', drawBulletin);
  document.getElementById('printBulletinBtn').addEventListener('click', ()=>window.print());
  document.getElementById('pdfBulletinBtn').addEventListener('click', downloadBulletinPDF);
}

async function downloadBulletinPDF(){
  const node = document.querySelector('.bulletin');
  if(!node) return;
  const btn = document.getElementById('pdfBulletinBtn');
  const originalText = btn.textContent;
  btn.textContent = '…';
  btn.disabled = true;
  try{
    const canvas = await html2canvas(node, { scale:2, backgroundColor:'#ffffff' });
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p','mm','a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const imgHeight = (canvas.height * pageWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 10, pageWidth, imgHeight);
    const studentSel = document.getElementById('bStudent');
    const studentName = studentSel.options[studentSel.selectedIndex]?.textContent?.trim().replace(/\s+/g,'_') || 'bulletin';
    pdf.save(`bulletin_${studentName}.pdf`);
  }catch(err){
    showToast('PDF: ' + err.message);
  }finally{
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

function appreciationFor(avg){
  if(avg>=16) return t('bul.excellent');
  if(avg>=12) return t('bul.good');
  if(avg>=10) return t('bul.average2');
  return t('bul.weak');
}

function drawBulletin(){
  const studentId = document.getElementById('bStudent').value;
  const term = document.getElementById('bTerm').value;
  const out = document.getElementById('bulletinOutput');
  const printBtn = document.getElementById('printBulletinBtn');

  if(!studentId){ out.innerHTML = `<div class="empty-state">${t('bul.selectStudent')}</div>`; printBtn.style.display='none'; return; }

  const settings = getSettings();
  const student = getStudents().find(s=>s.id===studentId);
  const { rows, general } = generalAverage(studentId, term);

  const pdfBtn = document.getElementById('pdfBulletinBtn');
  if(!rows.length){
    out.innerHTML = `<div class="empty-state">${t('bul.noData')}</div>`;
    printBtn.style.display='none';
    pdfBtn.style.display='none';
    return;
  }
  printBtn.style.display='inline-flex';
  pdfBtn.style.display='inline-flex';

  out.innerHTML = `
    <div class="bulletin">
      <div class="bulletin-head">
        <img src="logo.jpeg" alt="Logo">
        <h2>${settings.schoolName}</h2>
        <div>${t('bul.reportCard')} — ${settings.year}</div>
      </div>
      <div class="bulletin-meta">
        <div><b>${t('bul.name')}:</b> ${student.prenom} ${student.nom}</div>
        <div><b>${t('bul.matricule')}:</b> ${student.id}</div>
        <div><b>${t('bul.class')}:</b> ${student.classe||'—'}</div>
        <div><b>${t('bul.term')}:</b> ${t('grades.term'+term.slice(1))}</div>
      </div>
      <table class="bulletin-table">
        <thead><tr><th>${t('bul.subject')}</th><th>${t('bul.average')}</th><th>${t('bul.coef')}</th><th>${t('bul.weighted')}</th></tr></thead>
        <tbody>
          ${rows.map(r=>`<tr><td>${r.subject}</td><td>${r.average.toFixed(2)}</td><td>${r.coef}</td><td>${(r.average*r.coef).toFixed(2)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="bulletin-summary">
        <span>${t('bul.generalAverage')}: <b>${general!==null?general.toFixed(2):'—'}/20</b></span>
        <span>${t('bul.appreciation')}: <b>${general!==null?appreciationFor(general):'—'}</b></span>
      </div>
    </div>
  `;
}

/* ===================================================
   SETTINGS
=================================================== */
function renderSettings(c){
  setTopbar('nav.settings','settings.sub','');
  const s = getSettings();
  c.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">${t('settings.title')}</h3>
      <form id="settingsForm" class="form-grid">
        <div class="form-field"><label>${t('settings.schoolName')}</label><input name="schoolName" value="${s.schoolName}" required></div>
        <div class="form-field"><label>${t('settings.year')}</label><input name="year" value="${s.year}" required></div>
        <div class="form-field full"><label>${t('settings.classes')}</label><textarea name="classes" rows="2">${s.classes.join(', ')}</textarea><span class="text-muted">${t('settings.classesHelp')}</span></div>
        <div class="form-field full"><label>${t('settings.subjects')}</label><textarea name="subjects" rows="2">${s.subjects.join(', ')}</textarea><span class="text-muted">${t('settings.subjectsHelp')}</span></div>
        <div class="form-actions"><button type="submit" class="btn btn-primary">${t('settings.save')}</button></div>
      </form>
    </div>
    <div class="panel">
      <h3 class="panel-title">${t('settings.security')}</h3>
      <form id="passwordForm" class="form-grid">
        <div class="form-field"><label>${t('settings.currentPassword')}</label><input type="password" name="oldPass" required></div>
        <div class="form-field"><label>${t('settings.newPassword')}</label><input type="password" name="newPass" required minlength="4"></div>
        <div class="form-actions"><button type="submit" class="btn btn-primary">${t('settings.changePassword')}</button></div>
      </form>
    </div>
    <div class="panel">
      <h3 class="panel-title">${t('settings.dataTitle')}</h3>
      <p class="section-note">${t('settings.resetWarning')}</p>
      <button class="btn btn-danger" id="resetDataBtn">${t('settings.reset')}</button>
    </div>
  `;

  document.getElementById('passwordForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const ok = await changePassword(fd.get('oldPass'), fd.get('newPass'));
    if(ok){ showToast(t('settings.passwordChanged')); e.target.reset(); }
    else{ showToast(t('settings.passwordWrong')); }
  });

  document.getElementById('settingsForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const newSettings = {
      schoolName: fd.get('schoolName'),
      year: fd.get('year'),
      classes: fd.get('classes').split(',').map(x=>x.trim()).filter(Boolean),
      subjects: fd.get('subjects').split(',').map(x=>x.trim()).filter(Boolean)
    };
    saveSettings(newSettings);
    showToast(t('toast.settingsSaved'));
    render('settings');
  });

  document.getElementById('resetDataBtn').addEventListener('click', ()=>{
    if(confirm(t('common.confirmDelete'))){
      Object.values(DB_KEYS).forEach(k=>localStorage.removeItem(k));
      ensureSeed();
      showToast(t('toast.reset'));
      render('dashboard');
    }
  });
}
