// ===================== db.js =====================
// Simple localStorage-backed data store.

const DB_KEYS = {
  students: 'rs_students',
  teachers: 'rs_teachers',
  accounts: 'rs_accounts',       // tuition per student per year
  schedule: 'rs_schedule',
  grades: 'rs_grades',
  settings: 'rs_settings'
};

function dbGet(key){
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }catch(e){ return null; }
}
function dbSet(key, value){
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureSeed(){
  if(!dbGet(DB_KEYS.settings)){
    dbSet(DB_KEYS.settings, {
      schoolName: "École Nouroul-Islam",
      year: "2025-2026",
      classes: ["CP1","CP2","CE1","CE2","CM1","CM2","6ème","5ème","4ème","3ème"],
      subjects: ["Français","Anglais","Mathématiques","Sciences","Histoire-Géo","Éducation Islamique","Arabe","EPS"]
    });
  }
  if(!dbGet(DB_KEYS.students)) dbSet(DB_KEYS.students, []);
  if(!dbGet(DB_KEYS.teachers)) dbSet(DB_KEYS.teachers, []);
  if(!dbGet(DB_KEYS.accounts)) dbSet(DB_KEYS.accounts, []);
  if(!dbGet(DB_KEYS.schedule)) dbSet(DB_KEYS.schedule, []);
  if(!dbGet(DB_KEYS.grades)) dbSet(DB_KEYS.grades, []);
}

function getSettings(){ return dbGet(DB_KEYS.settings); }
function saveSettings(s){ dbSet(DB_KEYS.settings, s); }

// ---- generic collection helpers ----
function getAll(key){ return dbGet(key) || []; }
function saveAll(key, arr){ dbSet(key, arr); }

function genId(prefix, list){
  const year = new Date().getFullYear();
  let n = 1;
  const existingNums = list
    .map(x => x.id && x.id.startsWith(prefix) ? parseInt(x.id.slice(-4)) : 0)
    .filter(x => !isNaN(x));
  if(existingNums.length) n = Math.max(...existingNums) + 1;
  return `${prefix}${year}${String(n).padStart(4,'0')}`;
}

// ---- Students ----
function getStudents(){ return getAll(DB_KEYS.students); }
function saveStudent(student){
  const list = getStudents();
  if(student.id){
    const idx = list.findIndex(s=>s.id===student.id);
    if(idx>-1){ list[idx] = student; }
    else list.push(student);
  }else{
    student.id = genId('EL', list);
    list.push(student);
  }
  saveAll(DB_KEYS.students, list);
  return student;
}
function deleteStudent(id){
  saveAll(DB_KEYS.students, getStudents().filter(s=>s.id!==id));
  saveAll(DB_KEYS.accounts, getAll(DB_KEYS.accounts).filter(a=>a.studentId!==id));
  saveAll(DB_KEYS.grades, getAll(DB_KEYS.grades).filter(g=>g.studentId!==id));
  saveAll(DB_KEYS.schedule, getAll(DB_KEYS.schedule)); // schedule tied to class, not id
}

// ---- Teachers ----
function getTeachers(){ return getAll(DB_KEYS.teachers); }
function saveTeacher(teacher){
  const list = getTeachers();
  if(teacher.id){
    const idx = list.findIndex(s=>s.id===teacher.id);
    if(idx>-1){ list[idx] = teacher; }
    else list.push(teacher);
  }else{
    teacher.id = genId('EN', list);
    list.push(teacher);
  }
  saveAll(DB_KEYS.teachers, list);
  return teacher;
}
function deleteTeacher(id){
  saveAll(DB_KEYS.teachers, getTeachers().filter(t=>t.id!==id));
  saveAll(DB_KEYS.schedule, getAll(DB_KEYS.schedule).filter(s=>s.teacherId!==id));
}

// ---- Accounting ----
function getAccounts(){ return getAll(DB_KEYS.accounts); }
function getAccountFor(studentId, year){
  const list = getAccounts();
  let acc = list.find(a=>a.studentId===studentId && a.year===year);
  if(!acc){
    acc = { studentId, year, total:0, payments:[] };
    list.push(acc);
    saveAll(DB_KEYS.accounts, list);
  }
  return acc;
}
function setAccountTotal(studentId, year, total){
  const list = getAccounts();
  let acc = list.find(a=>a.studentId===studentId && a.year===year);
  if(!acc){ acc = { studentId, year, total:0, payments:[] }; list.push(acc); }
  acc.total = total;
  saveAll(DB_KEYS.accounts, list);
}
function addPayment(studentId, year, amount, date, note){
  const list = getAccounts();
  let acc = list.find(a=>a.studentId===studentId && a.year===year);
  if(!acc){ acc = { studentId, year, total:0, payments:[] }; list.push(acc); }
  acc.payments.push({ amount, date, note: note||'' });
  saveAll(DB_KEYS.accounts, list);
}

// ---- Schedule ----
function getSchedule(){ return getAll(DB_KEYS.schedule); }
function saveScheduleEntry(entry){
  const list = getSchedule();
  if(entry.id){
    const idx = list.findIndex(s=>s.id===entry.id);
    if(idx>-1) list[idx]=entry; else list.push(entry);
  }else{
    entry.id = 'SL'+Date.now();
    list.push(entry);
  }
  saveAll(DB_KEYS.schedule, list);
  return entry;
}
function deleteScheduleEntry(id){
  saveAll(DB_KEYS.schedule, getSchedule().filter(s=>s.id!==id));
}

// ---- Grades ----
function getGrades(){ return getAll(DB_KEYS.grades); }
function addGrade(studentId, subject, term, type, value, coef){
  const list = getGrades();
  list.push({ id:'GR'+Date.now()+Math.floor(Math.random()*1000), studentId, subject, term, type, value:parseFloat(value), coef:parseFloat(coef)||1 });
  saveAll(DB_KEYS.grades, list);
}
function deleteGrade(id){
  saveAll(DB_KEYS.grades, getGrades().filter(g=>g.id!==id));
}
function gradesFor(studentId, subject, term){
  return getGrades().filter(g=>g.studentId===studentId && g.subject===subject && g.term===term);
}
function subjectAverage(studentId, subject, term){
  const list = gradesFor(studentId, subject, term);
  if(!list.length) return null;
  const sumCoef = list.reduce((s,g)=>s+g.coef,0);
  const sumVal = list.reduce((s,g)=>s+g.value*g.coef,0);
  return sumCoef ? (sumVal/sumCoef) : null;
}
function generalAverage(studentId, term){
  const settings = getSettings();
  const subjects = settings.subjects;
  let totalPoints = 0, totalCoef = 0;
  const rows = [];
  subjects.forEach(subj=>{
    const avg = subjectAverage(studentId, subj, term);
    if(avg!==null){
      const coef = 1; // subject-level coefficient in bulletin, default 1
      rows.push({ subject:subj, average:avg, coef });
      totalPoints += avg*coef;
      totalCoef += coef;
    }
  });
  return { rows, general: totalCoef ? (totalPoints/totalCoef) : null };
}
